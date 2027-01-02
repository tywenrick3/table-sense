// review.js — looking back at a finished game of poker, hand by hand. What each choice was worth comes
// from analysis.js, and the card beside the table from js/card.js. The ridge above it shows your chips.

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* storage is full or off */ } },
};
const safe = text => String(text).replace(/[<>&"]/g, '');
const SYMBOL = { mistake: '?', blunder: '??' };
const WHERE = ['before the flop', 'on the flop', 'on the turn', 'on the river'];
const tag = c => `<i class="cb-tag" style="color:${draw.hue(c)}">${draw.RANKS[draw.rank(c)]}<svg viewBox="-11 -12 22 24" aria-hidden="true"><path d="${draw.SUITS[draw.suit(c)]}"/></svg></i>`;
const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${chips(Math.abs(n))}`;

const review = {
  games: [],
  item: null,     // the game being looked at
  steps: null,    // every choice of yours and the end of every hand, from analysis.replay()
  turns: [],      // what each choice was worth, or null at the end of a hand
  at: null,       // the step on the table, or null for the whole game
  tried: null,    // what you chose when trying a mistake again
  seen: new Set(), // the mistakes whose answer you have found or looked at
  asking: false,  // you want to play the other side, and a game is under way

  start() {
    lake.picker($('light'));
    const saved = store.get('ts-poker-finished');
    this.games = (Array.isArray(saved) ? saved : []).filter(g => g && analysis.replay(g)).reverse();
    $('games').innerHTML = card.games(this.games, g => g.winner === null ? 'drew' : g.winner === g.me ? 'won' : 'lost');
    $('games').addEventListener('change', () => this.open(this.games[$('games').value]));
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do], [data-act]');
      if (!b || b.disabled) return;
      if (b.dataset.act) this.choose(Number(b.dataset.act)); else this[b.dataset.do](b.dataset.turn && Number(b.dataset.turn));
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

  open(item, at = null) {
    Object.assign(this, { item, steps: item ? analysis.replay(item) : null, turns: [], at: null, tried: null, seen: new Set(), asking: false });
    $('pick').hidden = !item;
    if (!item) {
      $('table').innerHTML = this.table.draw(holdem.view(holdem.start(odds.chance(7), 1), 0));
      ridge.empty($('graph'), 'steam', $('panel'));
      return;
    }
    coach.NAMES.usual = this.them;
    coach.sit(item.names ? item.names.map(safe) : null);
    $('games').value = this.games.indexOf(item);
    history.replaceState(null, '', `?game=${item.when}`);
    if (at in this.steps) this.at = at;
    this.heights = analysis.heights(item, this.steps);
    this.render();
    this.study();
  },
  // What the others are called together, and each by seat
  get many() { return Boolean(this.item) && Array.isArray(this.item.who); },
  name(i) { return this.many ? coach.called({ seat: i, who: this.item.who[i] }) : this.them; },
  get them() { return this.many ? 'the others' : this.item && this.item.friend ? safe(this.item.friend) : this.item ? coach.NAMES[this.item.who] : 'Computer'; },

  // Weigh up every choice in turn
  async study() {
    const { item, steps } = this;
    let drawn = 0;
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i], x = s.kind === 'choice' ? await brain.study(s.see, item.who) : null;
      if (this.item !== item) return;
      this.turns[i] = x && analysis.weigh(s, x, item.who);
      if (i === steps.length - 1) this.finish();
      if (this.at === i || i === steps.length - 1) { this.tried = null; this.render(); }
      else if (this.at !== null && steps[this.at].kind === 'end' && steps[this.at].hand === s.hand && steps[i + 1].kind === 'end') this.render();
      else if (performance.now() - drawn > 120) { drawn = performance.now(); this.drawGraph(); if (this.at === null) this.renderPanel(); }
    }
  },
  finish() {
    const { item, steps, turns } = this, all = store.get('ts-poker-accuracy') || {};
    this.sum = analysis.summary(item, steps, turns);
    all[item.when] = analysis.accuracy(turns);
    store.set('ts-poker-accuracy', Object.fromEntries(this.games.filter(g => g.when in all).map(g => [g.when, all[g.when]])));
  },
  get reading() { return this.turns.length < this.steps.length; },

  // ---- moving through the game ----
  show(i, sound) {
    if (!this.steps || (i === this.at && !this.tried)) return;
    this.at = i;
    this.tried = null;
    if (sound) sfx.play('card');
    this.render();
  },
  next() { if (this.steps && this.at !== this.steps.length - 1) this.show(this.at === null ? 0 : this.at + 1, true); },
  back() { if (this.steps && this.at) this.show(this.at - 1); },
  overview() { Object.assign(this, { at: null, tried: null }); this.render(); },
  open_turn(i) { this.show(i); this.toTable(); },
  // On a phone the panel is below the table
  toTable() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },

  // ---- trying a mistake again ----
  get wrong() { return this.at !== null && analysis.bad(this.turns[this.at]); },
  get choosing() { return this.wrong && !this.seen.has(this.at) && !this.tried; },
  // Every choice there was, in the order they are at the table
  get ways() { return think.WAYS.flatMap(w => this.turns[this.at].x.list.filter(m => m.way === w)); },
  choose(k) {
    const m = this.ways[k], s = this.steps[this.at], t = this.turns[this.at], a = m.to ? { type: 'raise', to: m.to } : { type: m.way === 'fold' ? 'fold' : s.see.call ? 'call' : 'check' };
    this.tried = analysis.weigh({ ...s, a }, t.x, this.item.who);
    if (!this.tried.bad) this.seen.add(this.at);
    sfx.play(m.to ? 'counters' : m.way === 'fold' ? 'cardlift' : 'check');
    this.render();
  },
  retry() { this.seen.delete(this.at); this.tried = null; this.render(); this.toTable(); },
  showBetter() { this.seen.add(this.at); this.tried = null; sfx.play('turn'); this.render(); },

  // ---- drawing ----
  table: { ...talk, name: (v, i) => review.name(i) },
  render() { this.drawGraph(); this.drawTable(); this.renderPanel(); },
  drawGraph() {
    if (!this.item) return ridge.empty($('graph'), 'steam', $('panel'));
    const { steps, turns, heights } = this, bad = turns.map((t, i) => i).filter(i => analysis.bad(turns[i])), worst = this.reading ? [] : this.sum.worst;
    ridge.draw($('graph'), { heights, total: steps.length, at: this.at, middle: 'Even', tags: bad.filter(i => worst.includes(i)).map(i => [i, SYMBOL[turns[i].name]]), dots: bad.filter(i => !worst.includes(i)),
      text: i => `${this.place(i)}. ${this.told(i)}` });
  },
  drawTable() {
    const { at, steps } = this, s = steps[at === null ? steps.length - 1 : at], v = s.kind === 'end' ? s.v : s.see;
    $('table').innerHTML = this.table.draw(v) + (this.choosing ? `<div class="dl-buttons rv-choose">${this.ways.map((m, k) => `<button type="button" class="lk-btn" data-act="${k}">${m.to === this.turns[at].x.c.most ? `All in: ${chips(m.to)}` : coach.label(this.turns[at].x, m)}</button>`).join('')}</div>` : '');
    if (s.kind === 'end') for (const i of this.hid(s)) $('table').querySelector(`[data-place="seat${i}"]`).classList.add('hid'); // cards nobody showed, turned up for you now
    $('status').textContent = this.choosing ? `${this.told(at)} What would have been better?` : this.told(at === null ? steps.length - 1 : at);
    const to = at === null ? null : steps[at + 1];
    $('actions').innerHTML = card.steps(at, 'choice', at, to && (s.kind === 'end' ? 'Next hand' : to.kind === 'end' ? 'End of the hand' : 'Next choice'));
  },
  hid(s) { return s.v.stacks.map((_, i) => i).filter(i => i !== s.v.me && !s.v.show.open.includes(i) && s.v.hands[i].length && s.v.hands[i][0] !== null); }, // who did not show what they had
  unseen(s) { return this.hid(s).length > 0; },
  place(i) { const s = this.steps[i]; return `Hand ${s.hand + 1}${s.kind === 'end' ? '' : `, ${WHERE[s.street]}`}`; },
  // What has happened since your last choice, and what you did then, or how the hand ended
  told(i) {
    const s = this.steps[i], { me } = this.item, out = [];
    let street = s.since.length ? s.since[0].street : 0;
    const turn = to => { for (; street < to; street++) out.push(['The flop comes.', 'The turn comes.', 'The river comes.'][street]); };
    s.since.forEach((a, k) => {
      turn(a.street);
      if (k || a.seat !== me) out.push(`${talk.did(a.seat === me ? 'You' : this.name(a.seat), a.seat === me, a.kind, a.to)}.`); // your own last choice has been said
    });
    if (s.kind === 'end') { if (s.v.show.open.length) turn(3); return [...out.slice(s.v.show.open.length ? 0 : out.length), this.many ? talk.endedMany(s.v, x => this.name(x)) : talk.ended(s.v, this.them)].join(' '); }
    turn(s.street);
    if (!s.see.hand.acts.length || (!out.length && !s.street)) out.push(`${s.see.dealer === me ? 'You deal' : `${this.name(s.see.dealer)} deals`}.`);
    if (!this.choosing) out.push(`${talk.did('You', true, s.see.to && s.a.type === 'raise' ? 'raise' : s.a.type === 'raise' ? 'bet' : s.a.type, s.a.to)}.`);
    return out.join(' ');
  },

  renderPanel() {
    $('panel').setAttribute('aria-busy', this.reading); // one announcement, not one per choice
    const open = [...$('panel').querySelectorAll('details[data-keep]')].map(d => [d.dataset.keep, d.open]);
    $('panel').innerHTML = this.at === null ? this.summaryText() : this.steps[this.at].kind === 'end' ? this.handText() : this.choiceText();
    for (const [name, is] of open) { const d = $('panel').querySelector(`details[data-keep="${name}"]`); if (d) d.open = is; }
  },

  // ---- one choice ----
  // Neither clearly right nor a mistake: that is not praised
  called: t => t.clear || t.name === 'best' ? gamecard.NAMES[t.name] : 'Close',
  lesson(i) { return teach.lesson(this.turns[i], this.steps[i].street); },
  // What they could have had, as the coach shows it at the table
  could(i) {
    const s = this.steps[i], { x } = this.turns[i];
    return `<details class="pk-read" data-keep="read" open><summary>What they could have</summary>${coach.shown(coach.reading(s.see, x), x, '', null)}</details>`;
  },
  // The coach's reason for a choice, and the other good one beside it if yours was not the best
  reason(i, t) {
    const s = this.steps[i], { x, best, mine } = t, { who } = this.item, why = coach.why(s.see, x, mine, who);
    return t.name === 'best' ? why : t.clear || coach.kind(best) === coach.kind(mine) ? `${why} ${coach.doing(x, best)} would have done about as well.` : `${coach.doing(x, best)} may have been a little better, but this was too close to call a mistake. ${coach.why(s.see, x, best, who)}`;
  },
  choiceText() {
    const i = this.at, s = this.steps[i], t = this.turns[i], { who } = this.item, worst = this.reading ? [] : this.sum.worst, { n, prev, next } = card.around(worst, i), to = turn => turn === undefined ? null : { do: 'open_turn', turn };
    const top = (title, more = '') => card.top(title, `${this.place(i)}${more}`, to(prev), to(next));
    if (t === undefined) return `${top('Still reading')}<p>I have not reached this hand yet.</p>`;
    if (!t) return `${top('Only one choice')}<p>There was nothing to decide.</p>`;
    const title = `${gamecard.mark(t.name)}${this.called(t)}`;
    if (!t.bad) return `${top(title)}<p>${this.reason(i, t)}</p>${this.could(i)}`;

    const { x, best, mine, lost } = t, a = this.tried, known = this.seen.has(i), again = a && a.bad, cost = `${chips(Math.max(5, Math.round(lost / 5) * 5))} chips`;
    const two = card.two(again ? { do: 'retry', name: 'Try again', what: 'Put it back', ask: true } : known ? { do: 'retry', name: coach.label(x, mine), what: 'You chose', on: false } : { do: 'retry', name: coach.label(x, mine), what: 'You chose', on: true },
      known ? { do: 'showBetter', name: coach.label(x, best), what: 'Better', on: true } : { do: 'showBetter', name: 'Show me', what: 'What was better', ask: true });
    const same = again && a.mine === mine, said = again ? `<strong>${same ? 'That is what you chose.' : 'Not that one.'}</strong> ${coach.question(s.see, who)}`
      : a ? `<strong>${a.name === 'best' ? 'You found it.' : 'That works too.'}</strong> ${this.reason(i, a)}` : known ? `${coach.doing(x, best)} was better. ${coach.why(s.see, x, best, who)}` : `It gave away about ${cost}, over many hands like this one. ${coach.question(s.see, who)}`;
    const learn = (known || a) && this.lesson(i); // its name could give the answer away
    return `${top(title, n ? `, ${n} of ${worst.length} to try` : '')}${two}${t.name === 'blunder' ? gamecard.blunder(`${this.item.when}:${i}`, 'choice') : ''}<p>${said}</p>${this.could(i)}${learn ? card.lesson('poker', learn, this.item.when, i) : ''}`;
  },

  // ---- one hand ----
  ends() { return this.steps.map((s, i) => i).filter(i => this.steps[i].kind === 'end'); },
  // A choice as a row says it
  row(i) {
    const { x, mine, name, lost, bad } = this.turns[i], s = this.steps[i];
    return { turn: i, mark: gamecard.mark(name), text: `<span>${coach.label(x, mine)} ${WHERE[s.street]}</span>`, cost: bad ? `−${chips(Math.max(5, Math.round(lost / 5) * 5))}` : this.called(this.turns[i]) };
  },
  handText() {
    const i = this.at, s = this.steps[i], ends = this.ends(), k = ends.indexOf(i), to = (j, label) => j === undefined ? null : { do: 'open_turn', turn: j, label }, gain = this.item.log[s.hand].gain[this.item.me];
    const top = card.top(gain ? `You ${gain > 0 ? 'won' : 'lost'} ${chips(Math.abs(gain))}` : 'You got your chips back', `Hand ${s.hand + 1} of ${ends.length}`, to(ends[k - 1], 'Previous hand'), to(ends[k + 1], 'Next hand'));
    if (this.turns.length < i) return `${top}<p>I have not reached this hand yet.</p>`;
    const h = analysis.hand(this.item, this.steps, this.turns, s.hand), notes = analysis.notes(h, this.them), list = h.choices.filter(j => this.turns[j]);
    return `${top}${notes.both ? `<p>${notes.both}</p>` : ''}
      <h3>Your choices</h3><p>${notes.choices}</p>${list.length ? card.list(list.map(j => this.row(j))) : ''}
      <h3>Your luck</h3><p>${notes.luck}</p>${this.unseen(s) ? `<p class="rv-note">${this.many ? talk.upper(talk.listed(this.hid(s).map(x => this.name(x)))) : this.them} did not show these cards at the table.</p>` : ''}`;
  },

  // ---- the whole game ----
  summaryText() {
    if (this.reading) return `<h2>Reading the game…</h2><p>${this.turns.length} of ${this.steps.length} steps. The ridge above the table is your chips, hand by hand.</p>`;
    const { item, them, turns, sum: s } = this, wide = Math.max(200, Math.abs(s.cards), Math.abs(s.play)), right = analysis.proudest(turns), hardest = [...s.worst].sort((a, b) => turns[b].lost - turns[a].lost)[0];
    const bar = (name, v) => { const w = Math.min(50, Math.abs(v) / wide * 50); return `<b>${name}</b><span class="bar"><i style="width:${w}%;left:${v < 0 ? 50 - w : 50}%"></i></span><span class="num">${signed(Math.round(v))}</span>`; };
    const mine = i => { const r = this.row(i); return { ...r, text: `<span>Hand ${this.steps[i].hand + 1}: ${coach.label(turns[i].x, turns[i].mine)} ${WHERE[this.steps[i].street]}</span>` }; };
    const one = card.lessonFor(s.worst.map(i => ({ title: this.lesson(i), cost: turns[i].lost })));
    return gamecard.summary({ facts: this.facts(), headline: analysis.headline(s, item, them), them,
      about: `${s.hidden === s.hands.length ? '' : `<div class="rv-bars"><span class="ends"><span>Helped ${them}</span><span>Helped you</span></span>${bar('Luck', s.cards)}${bar('Choices', s.play)}</div>
        <p class="rv-note">In chips. Luck is the cards that came and what ${them} turned out to have. Choices are what ${this.many ? 'everyone' : 'you both'} did with them.${s.hidden ? ` In ${s.hidden} ${s.hidden === 1 ? 'hand' : 'hands'} you never saw ${this.many ? 'all of their' : `${them}’s`} cards, and those count as choices.` : ''}</p>`}${this.hands()}`,
      right: right !== undefined && mine(right), hardest: hardest !== undefined && mine(hardest), more: s.worst.filter(i => i !== hardest).map(mine),
      also: `${s.worst.length ? '<p class="rv-note">The number is how many chips a choice gave away, on average.</p>' : ''}${one ? card.lesson('poker', one.title, item.when, undefined, one.covers) : ''}${this.other()}`,
      mine: analysis.tally(turns.map(t => t && t.name)), theirs: null, others: [0, 0] });
  },
  // Every hand, with your two cards, the worst you did in it and what it brought you
  hands() {
    const { item, turns, steps, sum: s } = this, ends = this.ends();
    return `<details class="gc-more pk-hands" data-keep="hands" ${s.hands.length <= 10 ? 'open' : ''}><summary>Every hand</summary>${card.list(s.hands.map(h => {
      const worst = ['blunder', 'mistake'].find(n => h.wrong.some(i => turns[i].name === n));
      return { turn: ends[h.n], mark: worst ? gamecard.mark(worst) : '<span class="gc-mark"></span>', text: `<span>${h.n + 1}. ${item.log[h.n].hands[item.me].map(tag).join('')}</span>`, cost: signed(h.gain) };
    }))}</details>`;
  },
  // Where you ended among three or four
  ranked() {
    const { log, me } = this.item, h = log[log.length - 1], chips = h.stacks.map((x, i) => x + h.gain[i]), n = `${log.length} ${log.length === 1 ? 'hand' : 'hands'}`, above = chips.filter(x => x > chips[me]).length, level = chips.filter(x => x === chips[me]).length > 1;
    return !chips[me] ? `You were out of chips after ${n}` : `You finished ${level ? 'level ' : ''}${['first', 'second', 'third', 'fourth'][above]} of ${chips.length} after ${n}`;
  },
  facts() {
    const { item, steps, turns } = this, old = store.get('ts-poker-accuracy') || {}, names = turns.filter(Boolean).map(t => t.name), level = item.winner === null;
    return gamecard.facts({ game: 'Poker', bird: analysis.bird(item, steps, turns), list: names, accuracy: analysis.accuracy(turns), before: this.games.filter(g => g.when < item.when && old[g.when]).map(g => old[g.when]).slice(0, 10),
      won: level ? null : item.winner === item.me, moves: item.log.length, word: 'hand', thing: 'choice', them: this.them, ...(this.many ? { ended: this.ranked() } : level && { ended: `Level after ${item.log.length} hands` }) });
  },
  share() { gamecard.picture(this.facts()).catch(() => { $('status').textContent = 'The picture could not be made on this device.'; }); },

  // ---- the same cards from their side ----
  other() {
    const { item, them } = this, later = item.again ? null : this.games.find(g => analysis.isAgain(g.again) && g.again.when === item.when);
    const pair = analysis.isAgain(item.again) ? analysis.sides(item.again.gains, item.log, item.me) : later ? analysis.sides(later.again.gains, later.log, later.me) : null;
    const table = pair && `<h3>Both sides of the same cards</h3><p>${analysis.together(pair)}</p><details class="gc-more"><summary>Hand by hand</summary><table class="pk-sides"><thead><tr><th scope="col">Hand</th><th scope="col">First side</th><th scope="col">Other side</th><th scope="col">Both</th></tr></thead><tbody>${pair.list.map(r => `<tr><th scope="row">${r.n + 1}</th><td>${signed(r.first)}</td><td>${signed(r.then)}</td><td><b>${signed(r.first + r.then)}</b></td></tr>`).join('')}</tbody></table></details>`;
    if (!analysis.turnable(item)) return table || '';
    const n = item.log.length, game = store.get('ts-poker-game'), on = game && game.s && game.n && game.s.phase !== 'over' && game.s.round;
    return `${table || '<h3>The same cards, from their side</h3>'}<p>${table ? 'You can play them once more' : `Play ${n === 1 ? 'this hand' : `these ${n} hands`} again with ${them}’s cards`}, and ${them} gets yours. You then see how you did with both.</p>${this.asking ? `<p><strong>You are on hand ${on} of another game. Starting this one ends it.</strong></p><div class="dl-buttons"><a class="lk-btn primary" href="./?side=${item.when}">Start anyway</a><button type="button" class="lk-btn" data-do="keepGame">Keep my game</button></div>`
      : `<div class="dl-buttons">${on ? '<button type="button" class="lk-btn" data-do="askSide" data-key="side">Play their cards</button>' : `<a class="lk-btn" href="./?side=${item.when}">Play their cards</a>`}</div>`}`;
  },
  askSide() { this.asking = true; this.renderPanel(); },
  keepGame() { this.asking = false; this.renderPanel(); },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
review.start();
