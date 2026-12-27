// review.js — looks back at a finished game of mahjong, simple or full riichi: the ridge, each
// choice you had, how every round ended, and another try at the choices that cost the most. The
// sums are in analysis.js, the names of the choices in names.js, and the table is drawn as in play
// (js/ui.js and table.js).

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = n => Math.round(n).toLocaleString('en'), round = n => Math.abs(n) < 100 ? Math.max(1, Math.round(n)) : Math.round(n / 10) * 10;
const upper = s => s[0].toUpperCase() + s.slice(1);
const small = (t, v) => `<span class="mj-tag">${tileHTML(t, { cls: v && table.on(v) ? table.dora(v, t) : [] })}</span>`;

const review = {
  games: [],
  item: null,       // the saved game, see analysis.js
  steps: null,      // your choices, and the end of every round
  heights: [],      // for each step read so far, how you stood after it
  points: [],       // the same in points
  rated: [],        // the same: every choice there was, or null
  turns: [],        // those weighed against what you chose
  names: [],        // what each choice is called, or null, see names.js
  at: null,         // the step on the table, or null for the summary
  shown: null,      // whose choice is marked: 'mine' or 'best'
  seen: null,       // steps whose better choice may be told
  attempt: null,    // a costly choice waits for another try: { t }
  aiming: false,    // on another try: the tile will be thrown with riichi

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-mahjong-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(g => g && Number.isSafeInteger(g.when) && analysis.replay(g, true)).reverse();
    $('games').innerHTML = card.games(this.games.map(g => ({ when: g.when, g })), ({ g }) => this.how(g));
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-act], #table button[data-tile]');
      if (!b || b.disabled) return;
      if (b.dataset.do) this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn)); else if (b.dataset.act) this.buttons[Number(b.dataset.act)].press(); else this.tap(b.dataset.tile);
    });
    document.addEventListener('keydown', e => {
      if (e.target.closest('select') || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft') this.back(); else if (e.key === 'ArrowRight') this.next(); else return;
      e.preventDefault();
    });
    ridge.follow($('graph'), () => this.steps ? this.steps.length : 0, i => this.show(i));
    new ResizeObserver(() => this.drawGraph()).observe($('graph'));
    const asked = new URLSearchParams(location.search), wanted = Number(asked.get('game')), item = this.games.find(g => g.when === wanted);
    this.open(item || this.games[0], item && asked.has('at') ? Number(asked.get('at')) : null); // back from a lesson
  },
  // How a game ended, for the list of them
  came(g) { return `you ${analysis.shared(g) ? 'shared' : 'came'} ${['first', 'second', 'third', 'fourth'][analysis.place(g) - 1]}${analysis.shared(g) ? ' place' : ''}`; },
  how(g) {
    const people = (Array.isArray(g.friends) ? g.friends : []).map(cleanName).filter(Boolean);
    return `${analysis.full(g) ? 'full riichi, ' : ''}${this.came(g)}${people.length ? `, with ${people.length > 1 ? `${people.slice(0, -1).join(', ')} and ` : ''}${people[people.length - 1]}` : ''}`;
  },

  open(item, at = null) {
    Object.assign(this, { item, steps: item ? analysis.replay(item) : null, heights: [], points: [], rated: [], turns: [], names: [], at: null, shown: null, seen: new Set(), attempt: null, aiming: false });
    $('pick').hidden = !item;
    if (!item) {
      const v = new MahjongEngine({ seats: ['You', 'Mei', 'Kenji', 'Hana'].map(name => ({ name, human: true })), rounds: 4 }).view();
      this.board(v, 0);
      this.drawGraph();
      return;
    }
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    if (at in this.steps) this.at = at;
    this.render();
    this.study();
  },
  get rich() { return Boolean(this.item) && analysis.full(this.item); },

  // Judge every choice in turn, and let the page breathe in between
  async study() {
    const { item, steps, rich } = this;
    let drawn = performance.now(), rested = drawn;
    for (let i = this.turns.length; i < steps.length; i++) {
      const s = steps[i], rated = analysis.rate(s, rich), t = rated && analysis.weigh(s, s.a, rated, rich);
      this.rated[i] = rated;
      this.turns[i] = t;
      this.names[i] = names.one(t);
      this.points[i] = analysis.outlook(s, t, item.me);
      this.heights[i] = analysis.height(this.points[i], rich);
      const last = i === steps.length - 1, now = performance.now();
      if (last) this.keep();
      if (this.at === i) this.enter(); else if (now - drawn > 120 || last) { drawn = now; this.drawGraph(); if (!this.attempt) this.renderPanel(); }
      if (now - rested > 24) { await new Promise(go => setTimeout(go)); if (this.item !== item) return; rested = performance.now(); }
    }
  },
  // The game is read afresh each time, but how accurate it was is kept, to set later games beside
  keep() {
    const all = { ...(store.get('ts-mahjong-accuracy') || {}), [this.item.when]: names.accuracy(this.turns, this.rich) };
    store.set('ts-mahjong-accuracy', Object.fromEntries(this.games.filter(g => g.when in all).map(g => [g.when, all[g.when]])));
  },
  get reading() { return this.turns.length < this.steps.length; },

  // ---- moving through the game ----
  show(i, sound) {
    if (!this.steps || (i === this.at && !this.shown && !(this.attempt && this.attempt.t))) return;
    this.at = i;
    if (sound) sfx.play('discard');
    this.enter();
  },
  // A costly choice stays unmarked, ready for another try
  enter() {
    Object.assign(this, { shown: null, aiming: false, attempt: this.at !== null && analysis.bad(this.turns[this.at]) ? { t: null } : null });
    this.render();
  },
  moments() { return analysis.summary(this.turns).worst; },
  next() { if (this.steps && this.at !== this.steps.length - 1) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.steps && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, shown: null, attempt: null, aiming: false }); this.render(); },
  open_turn(i) { this.show(i); this.toTable(); },
  // On a phone the panel is below the table
  toTable() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },
  showBetter() { this.seen.add(this.at); this.raise('best', true); },
  // Mark one of the two choices, or put it back
  raise(which, stay) {
    Object.assign(this, { shown: this.shown !== which || stay ? which : null, attempt: { t: null }, aiming: false });
    sfx.play('draw');
    this.render();
    this.toTable();
  },
  playMine() { this.raise('mine'); },
  playBest() { this.raise('best'); },

  // ---- another try ----
  retry() { this.enter(); this.toTable(); },
  trying() { return Boolean(this.attempt) && !this.attempt.t; },
  tap(tile) { if (this.trying()) this.choose({ type: 'discard', tile, riichi: this.aiming }); },
  choose(a) {
    const s = this.steps[this.at], t = analysis.weigh(s, a, this.rated[this.at], this.rich);
    Object.assign(this, { shown: null, aiming: false });
    this.attempt.t = t;
    if (!analysis.bad(t)) this.seen.add(this.at);
    sfx.play(analysis.bad(t) ? 'discard' : 'call');
    this.render();
  },
  // The buttons for a choice that is not a tile of yours
  choices(s) {
    const { v, offer } = s, b = (label, press, primary) => ({ label, press, primary }), go = (label, a, primary) => b(label, () => this.choose(a), primary);
    if (s.kind === 'turn') {
      const { riichi = [], tsumo } = v.options || { tsumo: s.prize > 0 };
      if (this.aiming) return [b('Without riichi', () => { this.aiming = false; this.render(); })];
      return [...(tsumo ? [go('Win (tsumo)', 'tsumo', true)] : []), ...(riichi.length ? [b('Declare riichi', () => { this.aiming = true; this.render(); })] : [])];
    }
    return [...(offer.ron ? [go('Win (ron)', 'ron', true)] : []), ...(offer.chi || []).map(l => go(`Chi <span class="r-pair">${l.map(t => tileHTML(t)).join('')}</span>`, { type: 'chi', tiles: l })), ...(offer.pon ? [go('Pon', 'pon')] : []), go('Pass', 'pass')];
  },

  // ---- drawing ----
  render() { this.drawGraph(); this.drawTable(); this.renderPanel(); },

  // The table as in play. marks: { tile, cls, tap(t) } for your own hand; under: what comes below it
  board(v, me, { tile = null, cls = [], tap = null } = {}, under = '') {
    ui.seat = me;
    ui.state = v;
    const you = v.players[me], rich = table.on(v), w = ui.windOf(you), mine = v.phase === 'discard' && v.current === me && !v.roundOver;
    const tiles = sortHand(you.hand.filter(Boolean)), drawn = mine && v.drawnTile && tiles.includes(v.drawnTile) ? tiles.splice(tiles.indexOf(v.drawnTile), 1)[0] : null;
    let left = tile;
    const one = (t, last) => {
      const on = t === left && (last || drawn !== t), more = rich ? table.dora(v, t) : []; // the tile just drawn stands for its kind
      if (on) left = null;
      const all = { cls: [...more, ...(last ? ['drawn'] : []), ...(on ? cls : []), ...(tap && !tap(t) ? ['shut'] : [])] };
      return tap && tap(t) ? tileHTML(t, { tag: 'button', ...all }) : tileHTML(t, all);
    };
    $('table').innerHTML = `<div class="table ${rich ? 'full' : ''}">${ui.renderSeat(v, ui.seatAt(2))}${ui.renderSeat(v, ui.seatAt(3))}
      <div class="center">${[2, 3].map(d => ui.renderPond(v, ui.seatAt(d))).join('')}${ui.renderCompass(v)}${ui.renderPond(v, ui.seatAt(1))}${ui.renderPond(v, me)}</div>${ui.renderSeat(v, ui.seatAt(1))}
      <div class="you ${mine ? 'active' : ''}"><div class="plate"><span class="wind" title="${w.name} seat">${w.symbol}<i>${w.key}</i></span><span class="who"><strong>You</strong><span class="pts">${num(v.scores[me])}</span></span></div>
        <div class="hand-row"><div class="hand ${drawn ? '' : ['', 'short', 'open'][tiles.length % 3]}">${tiles.map(t => one(t)).join('')}${drawn ? one(drawn, true) : ''}</div>${you.melds.length ? `<div class="melds">${you.melds.map(m => ui.renderMeld(m)).join('')}</div>` : ''}</div></div></div>${under}`;
  },
  drawTable() {
    const { at, attempt: a, shown, steps, item } = this, s = steps[at === null ? steps.length - 1 : at], t = this.turns[at], trying = this.trying();
    const mark = a ? a.t ? a.t.a : shown === 'mine' ? s.a : shown === 'best' ? t.best.a : null : s.a, good = shown === 'best' || (a && a.t && !analysis.bad(a.t));
    this.buttons = trying && !shown ? this.choices(s) : [];
    const { riichi = [], barred = [] } = s.v.options || {};
    this.board(s.v, item.me, { tile: mark && mark.tile && mark.type === 'discard' ? mark.tile : null, cls: good ? ['up', 'suggest'] : ['up', 'picked'],
      tap: trying && !shown && s.kind === 'turn' ? x => this.aiming ? riichi.includes(x) : !barred.includes(x) : null },
    `<div class="dl-buttons rv-choose">${this.buttons.map((b, i) => `<button type="button" class="lk-btn ${b.primary ? 'primary' : ''}" data-act="${i}">${b.label}</button>`).join('')}</div>`);
    $('status').textContent = a ? (a.t ? this.verdict(a.t) : this.aiming ? 'Riichi: which tile will you throw?' : `${s.name}: ${this.told(at)}${this.seen.has(at) || shown ? '' : ' What would have been better?'}`)
      : at === null ? this.ended() : `${s.name}: ${this.told(at)}`;
    $('actions').innerHTML = card.steps(at, 'choice', at, at !== steps.length - 1);
  },
  ended() { const { item, steps } = this; return `${upper(this.came(item))} with ${num(item.scores[item.me])} points, after ${steps[steps.length - 1].round + 1} rounds.`; },
  // What a choice was, in words that follow "You"
  did(s, a) {
    const k = analysis.type(a);
    if (k === 'discard') return `${a.riichi ? 'declared riichi and ' : ''}threw ${tileName(a.tile)}`;
    if (k === 'kan' && a.tile) return `made a kan with ${tileName(a.tile)}`;
    return { tsumo: 'won with it', ron: 'won with it', pass: 'passed', pon: 'called pon', kan: 'called kan', chi: 'called chi' }[k];
  },
  // How a round ended, in words
  result(v) {
    const who = i => i === this.item.me ? 'you' : v.players[i].name, wins = v.winners && v.winners.length ? v.winners : v.winner ? [v.winner] : [];
    if (!wins.length) return 'the wall ran out, and nobody won.';
    const from = wins[0].from, names = wins.map(w => who(w.idx)), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    return `${list} won ${wins[0].type === 'tsumo' ? 'by drawing the tile' : `on ${from === this.item.me ? 'your' : `${who(from)}’s`} discard`}.`;
  },
  told(i) {
    const s = this.steps[i], { v, tile, a } = s;
    if (s.kind === 'end') return this.result(v);
    if (s.kind === 'claim') return `${v.players[v.claim.from].name} ${v.claim.rob ? 'made a kan with' : 'threw'} ${tileName(tile)}. You ${this.did(s, a)}.`;
    return tile ? `you drew ${tileName(tile)} and ${this.did(s, a)}.` : `you ${this.did(s, a)}.`;
  },
  verdict(t) { return t.grade === 'best' ? 'You found it.' : !analysis.bad(t) ? 'That works too.' : analysis.same(t.a, this.steps[this.at].a) ? 'That is what you did.' : t.cost < this.turns[this.at].cost * .6 ? 'Better, but not there yet.' : 'Not that one.'; },

  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'harbour', $('panel'));
    const worst = this.moments(), bad = this.turns.map((t, i) => i).filter(i => analysis.bad(this.turns[i]));
    ridge.draw($('graph'), { heights: this.heights, total: this.steps.length, at: this.at, middle: num(analysis.START),
      tags: bad.filter(i => worst.includes(i)).map(i => [i, this.turns[i].grade === 'blunder' ? '??' : '?']), dots: bad.filter(i => !worst.includes(i)), text: i => `${this.steps[i].name}, ${this.told(i)}${this.points[i] === undefined ? '' : ` About ${num(this.points[i])} points`}` });
  },

  renderPanel() {
    $('panel').setAttribute('aria-busy', this.reading); // one announcement, not one per choice
    $('panel').innerHTML = this.at === null ? this.summaryText() : this.turnText();
  },
  cost(t) { return `${num(round(t.cost))} points`; },
  // A choice as a row says it
  short(i) {
    const { a, v, tile } = this.steps[i], k = analysis.type(a);
    if (k === 'discard') return `${a.riichi ? 'riichi, ' : ''}threw ${small(a.tile, v)}`;
    return `${{ tsumo: 'won with', ron: 'won with', pass: 'passed on', pon: 'pon with', kan: 'kan with', chi: 'chi with' }[k]} ${small(a.tile || tile, v)}`;
  },

  summaryText() {
    if (this.reading) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${this.steps.length} choices. The ridge above the table shows your points, and it fills in as I go.</p>`;
    const { item, steps, turns, rich } = this, s = analysis.summary(turns), { worst, lost } = s;
    const mark = i => gamecard.mark(this.names[i]), text = i => `<span>${steps[i].name}: ${this.short(i)}</span>`, trial = i => ({ turn: i, mark: mark(i), text: text(i), cost: this.cost(turns[i]) });
    const right = names.proudest(this.names, turns, rich), hardest = [...worst].sort((a, b) => turns[b].cost - turns[a].cost)[0], none = turns.filter((t, i) => t && !this.names[i]).length;
    const ways = [['tiles', 'choosing the wrong tile'], ['calls', 'what you called or let go'], ['risks', 'throwing a dangerous tile'], ['riichi', 'not declaring riichi'], ['wins', 'letting a win go']].filter(([k]) => lost[k] >= 50).sort((a, b) => lost[b[0]] - lost[a[0]]).map(([k, word]) => `<li><span>${upper(word)}</span><b>${num(round(lost[k]))}</b></li>`);
    const one = card.lessonFor(worst.map(i => ({ title: this.lesson(i), cost: turns[i].cost })));
    const rounds = steps.map((x, i) => i).filter(i => steps[i].kind === 'end').map(i => { const n = steps[i].changes[item.me]; return { turn: steps.findIndex(x => x.round === steps[i].round), symbol: steps[i].round + 1, text: `<span>${steps[i].name}: ${this.result(steps[i].v).replace(/\.$/, '')}</span>`, cost: n ? `${n > 0 ? '+' : '−'}${num(Math.abs(n))}` : '0' }; });
    return gamecard.summary({ facts: this.facts(), headline: analysis.headline(s, item), them: '',
      about: ways.length ? `<p>On average, your mistakes gave up about ${num(round(s.cost))} points in this game:</p><ul class="mj-lost">${ways.join('')}</ul>` : '',
      right: right !== undefined && { turn: right, mark: mark(right), text: text(right), cost: gamecard.NAMES[this.names[right]] },
      hardest: hardest !== undefined && trial(hardest), more: worst.filter(i => i !== hardest).map(trial),
      also: `${worst.length ? '<p class="rv-note">“300 points” means the better choice brings 300 points more in that round, on average.</p>' : ''}${one ? card.lesson('mahjong', one.title, item.when, undefined, one.covers) : ''}<h3>Round by round</h3>${card.list(rounds)}`,
      mine: names.tally(this.names), theirs: null, others: [none, 0] });
  },

  // The lesson on a mistake, if one fits
  lesson(i) { return teach.lesson(this.steps[i], this.turns[i], this.rich); },

  // What the card about the whole game says
  facts() {
    const { item, turns, heights, rich, steps } = this, rounds = steps[steps.length - 1].round + 1, own = this.names.filter((n, i) => turns[i]), old = store.get('ts-mahjong-accuracy') || {}, won = analysis.place(item) === 1;
    return gamecard.facts({ game: 'Mahjong', bird: names.bird(own, Math.min(...heights), won, rounds), list: own, accuracy: names.accuracy(turns, rich), before: this.games.filter(g => g.when < item.when && old[g.when] && analysis.full(g) === rich).map(g => old[g.when]).slice(0, 10),
      won, moves: rounds, word: 'round', thing: 'choice', them: '', ended: `${upper(this.came(item))} after ${rounds} rounds` });
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  // What a choice does, in words that can begin a sentence
  named(s, a) {
    const k = analysis.type(a);
    if (k === 'discard') return `${a.riichi ? 'Declaring riichi and throwing' : 'Throwing'} ${tileName(a.tile)}`;
    return { tsumo: 'Winning', ron: 'Winning', pass: 'Passing', pon: 'Calling pon', kan: 'Calling kan', chi: `Calling chi${a.tiles ? ` with ${a.tiles.map(tileName).join(' and ')}` : ''}` }[k];
  },
  // Why the best choice is the best, as the coach says it at the table. how: 'was right', 'was better' or 'would have been a little better'
  because(i, how) {
    const s = this.steps[i], { best } = this.turns[i], { see, tile } = s, k = analysis.type(best.a), rich = this.rich, left = t => see.left[t];
    if (k === 'ron' || k === 'tsumo') return `${this.named(s, best.a)} ${how}. The hand was worth ${num(s.prize)} points.`;
    if (k === 'discard') {
      const list = this.rated[i].filter((x, n, l) => x.m && analysis.type(x.a) === 'discard' && l.findIndex(y => y.a.tile === x.a.tile && analysis.type(y.a) === 'discard') === n).map(x => x.m).sort((a, b) => b.score - a.score);
      return `${this.named(s, best.a)} ${how}. ${rich ? guide.reason(see, list, s.v.options) : coach.reason(list, see.hand, left, see.table)}`;
    }
    const said = rich ? guide.advise(see, s.offer, tile) : coach.claimAdvice(see.hand, tile, left, see.wind, see.table);
    if (said.startsWith('Pass') !== (k === 'pass')) return `${this.named(s, best.a)} ${how}.`;
    // what the coach says before you choose, said afterwards
    const past = t => t.replace('It doesn’t bring', 'The call wouldn’t have brought').replace('It would bring', 'The call would have brought').replace('you would give up', 'you would have given up').replace('hand would have no', 'hand would have had no').replace('unless you want ', 'unless you wanted ');
    return k === 'pass' ? past(said.replace(/^Pass/, `Passing ${how}`)) : said.replace(/^Take it(?: with (pon|kan|chi)(?:, using [^.]*)?)?/, `${this.named(s, best.a)} ${how}`);
  },

  // The hands nobody showed when a round ended
  held(v) {
    const open = i => i === this.item.me || (v.winners && v.winners.length ? v.winners.some(w => w.idx === i) : v.drawn ? v.drawn.near.includes(i) : Boolean(v.winner) && v.winner.idx === i), rest = [1, 2, 3].map(ui.seatAt, ui).filter(i => !open(i));
    return rest.length ? `<h3>What the others held</h3>${rest.map(i => `<div class="mj-held"><b>${v.players[i].name}</b><span>${sortHand(v.players[i].hand).map(t => tileHTML(t)).join('')}</span></div>`).join('')}` : '';
  },

  turnText() {
    const i = this.at, s = this.steps[i], t = this.turns[i], a = this.attempt, worst = this.moments(), { n, prev, next } = card.around(worst, i), { item, rich } = this;
    const to = turn => turn === undefined ? null : { do: 'open_turn', turn };
    const label = name => `${gamecard.mark(name)}${gamecard.NAMES[name]}`, name = this.names[i];
    const top = title => card.top(title, `${s.name}, ${{ turn: 'your turn', claim: 'a tile you could take', end: 'the end of the round' }[s.kind]}${a && n && !this.reading ? `, ${n} of ${worst.length} to try` : ''}`, to(prev), to(next));
    if (t === undefined) return `${top('Still reading')}<p>I have not reached this choice yet.</p>`;
    if (s.kind === 'end') {
      const gain = s.changes[item.me];
      return `${top(gain ? `${gain > 0 ? 'You gained' : 'You lost'} ${num(Math.abs(gain))}` : 'No points for you')}<div class="mj-end">${ui.renderWin(s.v)}${this.held(s.v)}</div>`;
    }

    if (!a) {
      const k = analysis.type(s.a), title = name ? label(name) : t ? 'Nothing to gain here' : 'Only one choice';
      const text = !t ? 'There was nothing to decide.' : t.mine && t.mine.value === undefined ? `A kan gives you another tile${rich ? ', and turns over another dora that counts for everyone' : ''}. I don’t judge whether it was worth it.`
        : !name ? 'It made little difference what you did here.' : k === 'ron' || k === 'tsumo' ? `You won ${num(s.prize)} points.`
          : t.grade === 'best' ? analysis.same(t.a, t.best.a) || (k === 'discard' && t.a.tile === t.best.a.tile) ? this.because(i, 'was right') : `This was as good as anything. ${this.because(i, 'would have done the same')}` : this.because(i, 'would have been a little better');
      return `${top(title)}<p>${text}</p><dl class="rv-path"><dt>Your points, and what your hand was worth</dt><dd>${num(this.points[i])}</dd></dl>`;
    }

    const known = this.seen.has(i), tried = a.t, wrong = tried && analysis.bad(tried), k = x => analysis.type(x), stand = x => { const n = Math.round(x / 10) * 10; return `${n < 0 ? '−' : ''}${num(Math.abs(n))} points`; };
    const show = x => k(x) === 'discard' ? `${small(x.tile, s.v)}${x.riichi ? 'Riichi' : ''}` : k(x) === 'chi' ? `Chi${x.tiles.map(c => small(c, s.v)).join('')}` : { tsumo: 'Win', ron: 'Win', pass: 'Pass', pon: 'Pon', kan: 'Kan' }[k(x)];
    const two = card.two(wrong ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : { do: 'playMine', name: show(s.a), what: 'You chose', stand: stand(t.after), on: this.shown === 'mine' },
      known ? { do: 'playBest', name: show(t.best.a), what: 'Better', stand: stand(t.before), on: this.shown === 'best' } : { do: 'showBetter', name: 'Show me', what: 'What was better', ask: true });
    const said = tried ? `<strong>${this.verdict(tried)}</strong> ${wrong ? tried.said.text : analysis.same(tried.a, t.best.a) ? this.because(i, 'was right') : `It is nearly as good as the best. ${this.because(i, 'would have been a little better')}`}`
      : known ? this.because(i, 'was better') : `It cost you about ${this.cost(t)}. ${t.said.text}`;
    // Not before you have tried or looked: its name could give the answer away
    const learn = (known || tried) && this.lesson(i);
    return `${top(label(name))}${two}${name === 'blunder' ? gamecard.blunder(`${item.when}:${i}`, 'choice') : ''}<p>${said}</p>${learn ? card.lesson('mahjong', learn, item.when, i) : ''}`;
  },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
review.start();
