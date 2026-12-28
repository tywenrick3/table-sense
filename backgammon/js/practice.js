// practice.js — one position after another, from your own mistakes or ready-made: find a good
// move for the roll. The coach waits to be asked, hints first and shows after that. Which
// ones come up, and when they return, is in js/drill.js; what is kept of each, in moments.js.

const $ = id => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* full or off */ } },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const same = (a, b) => a.join() === b.join();
const percent = n => `${Math.round(n * 100)}%`;
const btn = (what, label, primary) => `<button type="button" class="lk-btn ${primary ? 'primary' : ''}" data-do="${what}">${label}</button>`;
const link = (to, label, primary) => `<a class="lk-btn ${primary ? 'primary' : ''}" href="${to}">${label}</a>`;
const buttons = (...list) => `<div class="dl-buttons">${list.join('')}</div>`;

const practice = {
  round: [],      // the names of the positions in this round
  results: [],    // 'found', 'hint', 'missed', or nothing if it was left out
  n: 0,
  id: null,
  now: null,      // { before, dice, match, a: what was played in the game, w: when }
  moves: null,    // the engine's answer, best first
  asked: new Map(),
  failed: false,
  attempt: null,  // { game, selected, done, busy, cost, grade, odds }
  hinted: false,  // the coach has given its hint
  told: false,    // the better move may be said
  slip: null,     // the first wrong move tried here
  shown: null,    // which move is played out on the board: 'mine' or 'best'

  start() {
    lake.picker($('light'));
    $('graph').innerHTML = lake.scene('lake');
    document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this[b.dataset.do](); });
    const toBoard = e => { const r = $('carry').getBoundingClientRect(), k = 1020 / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
    drag.mount($('board'), $('drag-layer'), toBoard, {
      targets: i => this.trying() ? this.attempt.game.options().filter(o => o.from === i).map(o => o.to) : [],
      position: () => this.attempt.game.board(0),
      drop: (i, to, at) => this.move(i, to, at),
    });
    $('board').addEventListener('click', e => this.tap(e.target.closest('.hit[role], .grab')));
    $('board').addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      this.tap(e.target.closest('.hit[role]'));
    });
    this.games = (l => (Array.isArray(l) ? l : []).filter(s => s && s.game))(store.get('ts-bg-finished'));
    this.save(all => drill.add(all, moments.gather(this.games, store.get('ts-bg-reviews'))));
    this.again();
  },

  // Read again each time: another tab, or another device, may have changed them
  get cards() { return drill.tidy(store.get('ts-bg-practice')); },
  save(change) { store.set('ts-bg-practice', change(this.cards)); },

  again() {
    Object.assign(this, { round: drill.round(this.cards, starters, drill.today()), results: [], n: 0 });
    if (this.round.length) this.open(); else this.rest();
  },
  open() {
    const id = this.round[this.n], card = this.cards[id] || { a: '', w: 0 };
    Object.assign(this, { id, now: { ...moments.open(id), match: moments.match(card.m), a: card.a && moments.read(card.a), w: card.w }, moves: null, hinted: false, told: false, shown: null, slip: null });
    this.attempt = this.fresh();
    this.render();
    this.look();
  },
  fresh() {
    const game = new BackgammonGame();
    game.turn = 0;
    game.waitForRoll(this.now.before);
    game.startMove(this.now.dice);
    return { game, selected: null };
  },
  // The engine reads a position while you look at it, and the one after it too
  ask(id) {
    if (!this.asked.has(id)) {
      const { before, dice } = moments.open(id), { m } = this.cards[id] || {};
      const answer = engine.analyze(before, dice).then(l => cube.forMatch(l.map(x => ({ ...x, position: [...x.position] })), moments.match(m)));
      answer.catch(() => this.asked.delete(id));
      this.asked.set(id, answer);
    }
    return this.asked.get(id);
  },
  async look() {
    const { id } = this;
    this.failed = false;
    const moves = await this.ask(id).catch(() => null);
    if (this.id !== id) return;
    if (!moves) { this.failed = true; this.renderPanel(); return; }
    this.moves = moves;
    if (this.round[this.n + 1]) this.ask(this.round[this.n + 1]).catch(() => {});
    if (this.attempt && this.attempt.busy) this.check(); else if (this.attempt) this.renderPanel();
  },
  retryLook() { this.look(); this.renderPanel(); },

  // The first thing that happens is what counts
  settle(how) {
    if (this.results[this.n]) return;
    this.results[this.n] = how;
    const day = drill.today();
    this.save(all => ({ ...all, [this.id]: drill.mark(all[this.id] || { a: '', w: 0, s: 0, t: 0, d: 0 }, how, day) }));
  },

  // ---- trying ----
  trying() { return Boolean(this.attempt) && !this.attempt.done && !this.shown; },
  tap(el) {
    if (!el || !this.trying()) return;
    const a = this.attempt, i = Number(el.dataset.i), options = a.game.options();
    if (a.selected !== null && a.selected !== i && options.some(o => o.from === a.selected && o.to === i)) { this.move(a.selected, i); return; }
    a.selected = a.selected === i || !options.some(o => o.from === i) ? null : i;
    if (a.selected !== null) sfx.play('lift');
    this.render();
  },
  move(from, to, at) {
    const a = this.attempt, before = a.game.board(0);
    if (!this.trying() || !a.game.play(from, to)) return;
    a.selected = null;
    if (a.game.canFinish()) Object.assign(a, { done: true, busy: true }); // the roll is used up
    this.render();
    this.slide(before, { from, to }, at);
    if (a.done && this.moves) this.check();
  },
  undo() { if (this.trying() && this.attempt.game.undo()) { this.attempt.selected = null; this.render(); } },
  retry() { Object.assign(this, { attempt: this.fresh(), shown: null }); this.render(); this.toBoard(); },

  check() {
    const a = this.attempt, [best] = this.moves, tried = this.moves.find(m => same(m.position, a.game.position));
    Object.assign(a, { busy: false, cost: Math.max(0, best.equity - tried.equity), odds: tried.probabilities });
    a.grade = same(best.position, tried.position) ? 'best' : coach.gradeOf(a.cost);
    if (analysis.bad(a)) { this.settle('missed'); this.slip ||= tried.position; }
    else { this.settle(this.hinted ? 'hint' : 'found'); this.told = true; sfx.play('turn'); }
    // the words only: the last checker may still be on its way
    this.drawFoot();
    this.renderPanel();
  },

  // ---- the coach, when asked ----
  hint() { this.hinted = true; this.renderPanel(); },
  show() { this.settle('missed'); this.told = true; this.retry(); },
  play(which) { Object.assign(this, { shown: this.shown === which ? null : which, attempt: this.fresh() }); this.render(); this.toBoard(); },
  playMine() { this.play('mine'); },
  playBest() { this.play('best'); },

  next() {
    this.n++;
    if (this.n < this.round.length) { this.open(); this.toBoard(); } else this.finish();
  },
  toBoard() { if ($('graph').getBoundingClientRect().top < 0) $('graph').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); },

  // ---- drawing ----
  render() { this.drawBoard(); this.drawFoot(); this.renderPanel(); },
  steps(after) { const { before, dice } = this.now, found = after && legalSequences(before, ...dice).find(s => same(s.position, after)); return found ? found.steps : []; },

  drawBoard() {
    const focus = document.activeElement && document.activeElement.closest('#board') ? document.activeElement.dataset.i : undefined;
    const { now, attempt: a, shown } = this, all = now.dice[0] === now.dice[1] ? Array(4).fill(now.dice[0]) : now.dice, best = this.told && this.moves ? this.moves[0].position : null;
    let table = { dice: all.map(n => ({ n })), diceMine: true, sources: [], targets: [], selected: null };
    if (shown) table = { ...table, position: shown === 'best' ? best : now.a, last: this.steps(shown === 'best' ? best : now.a), lastMine: true };
    else {
      const left = a.game.diceLeft(), options = this.trying() ? a.game.options() : [];
      table = { ...table, position: a.game.board(0), selected: a.selected, sources: [...new Set(options.map(o => o.from))],
        targets: options.filter(o => o.from === a.selected).map(o => o.to),
        dice: all.map(n => { const k = left.indexOf(n); if (k >= 0) left.splice(k, 1); return { n, used: k < 0 }; }),
        ...(a.done ? { last: a.game.steps, lastMine: true } : {}) };
      if (best && !a.game.steps.length && a.selected === null) {
        table.hint = this.steps(best);
        if (now.a) table.played = this.steps(now.a).filter(s => !table.hint.some(h => h.from === s.from && h.to === s.to));
      }
    }
    table.off = [checkersOff(table.position), opponentOff(table.position)];
    $('board').innerHTML = board.draw(table);
    if (focus !== undefined) { const el = $('board').querySelector(`.hit[data-i="${focus}"][role]`); if (el) el.focus(); }
  },
  slide(before, { from, to }, at) {
    if (!calm) {
      const svg = $('board').firstElementChild, a = at || board.topOf(before, from), ms = at ? 110 : 320;
      if (to === 'off' || to === 0) board.bearOff(svg, a, true, ms);
      else {
        if (before[to] < 0) board.knock(svg, 0, to, ms * .7);
        board.slide(svg, to, a, ms);
      }
    }
    sfx.play('place', { after: calm ? 0 : .22 });
  },

  // Said beside the board too: on a phone the panel is out of sight below it
  verdict() {
    const a = this.attempt;
    return a.busy ? (this.failed ? '' : 'Checking your move…') : a.grade === 'best' ? 'You found it.' : !analysis.bad(a) ? 'That works too.' : this.now.a && same(a.game.position, this.now.a) ? 'That is the move you played in the game.' : 'Not that one.';
  },
  drawFoot() {
    const a = this.attempt, last = this.n === this.round.length - 1, settled = this.results[this.n], good = a.done && !a.busy && !analysis.bad(a), rolled = `You rolled ${this.now.dice.join('-')}.`;
    $('status').textContent = this.shown ? `${this.shown === 'best' ? 'The better move' : 'You played'}: ${moments.move(this.steps(this.shown === 'best' ? this.moves[0].position : this.now.a), this.now.before)}.` : a.done ? this.verdict() : rolled;
    $('actions').innerHTML = `${this.trying() && a.game.steps.length ? btn('undo', 'Undo') : ''}${btn('next', settled ? (last ? 'Finish' : 'Next') : 'Skip', good || this.told)}`;
  },

  dots() {
    const what = r => r === 'missed' ? 'missed' : r ? 'found' : '';
    return `<div class="pr-dots" aria-hidden="true">${this.round.map((id, i) => `<i class="${what(this.results[i])} ${i === this.n ? 'now' : ''}"></i>`).join('')}</div>`;
  },
  // What a move was for, in the coach's words
  idea(after) {
    const { before } = this.now, [best] = this.moves, { title, text } = coach.explain(before, after), m = this.moves.find(x => same(x.position, after));
    return title === 'Make a quiet move' ? (same(after, best.position) ? (this.now.a && !same(this.now.a, best.position) ? coach.compare(before, best.position, this.now.a, this.worse(), [best.probabilities, this.old().probabilities]).text : text) : coach.compare(before, best.position, after, best.equity - m.equity, [best.probabilities, m.probabilities]).text)
      : `The idea is to ${title[0].toLowerCase()}${title.slice(1)}. ${text}`;
  },
  old() { return this.moves.find(m => same(m.position, this.now.a)); },
  worse() { return Math.max(0, this.moves[0].equity - this.old().equity); },
  back() {
    const c = this.cards[this.id], day = drill.today();
    return !this.results[this.n] || !c ? '' : this.results[this.n] === 'missed' ? 'You will see this one again tomorrow.' : `You will see this one again ${drill.when(c.d, day)}.`;
  },

  renderPanel() {
    const { now, attempt: a, moves } = this, from = now.w ? `your game on ${new Date(now.w).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : 'ready-made';
    const top = title => `<div class="rv-top"><h2>${title}<small>${this.n + 1} of ${this.round.length}, ${from}</small></h2></div>${this.dots()}`;
    $('panel').setAttribute('aria-busy', Boolean(a.busy && !this.failed));
    $('panel').innerHTML = this.failed && (a.done || this.hinted) ? `${top('The engine did not load')}<p>Check your connection, then try again.</p>${buttons(btn('retryLook', 'Try again', true))}` : this.text(top, moves, a, now);
  },
  text(top, moves, a, now) {
    const wrong = a.done && !a.busy && analysis.bad(a), good = a.done && !a.busy && !wrong, waits = '<p>One moment…</p>';
    if (this.told && moves) {
      const [best] = moves, says = after => `<i>${moments.parts(this.steps(after), now.before).map(p => `<u>${p}</u>`).join(', ')}</i>`, wins = m => `${percent(m.probabilities.win)} to win`;
      const key = c => `<svg viewBox="0 0 18 10" class="${c}" aria-hidden="true"><path d="M0 3.6H11V.5L18 5L11 9.5V6.4H0Z"/></svg>`, old = now.a && this.old();
      const two = old ? card.two({ do: 'playMine', name: says(now.a), what: 'You played this', stand: wins(old), key: key('mine'), on: this.shown === 'mine' }, { do: 'playBest', name: says(best.position), what: 'Better move', stand: wins(best), key: key('told'), on: this.shown === 'best' }) : '';
      const slip = now.a || this.slip, learn = slip && this.results[this.n] === 'missed' && teach.lesson(now.before, best.position, slip);
      const said = wrong ? coach.trouble(now.before, best.position, a.game.position, [best.probabilities, a.odds]) : this.idea(good ? a.game.position : best.position);
      return `${top(good ? this.verdict().slice(0, -1) : wrong ? 'Not that one' : 'A better move')}${two}<p>${said}${good && a.grade !== 'best' ? ` ${a.cost < .02 ? 'It is as good as the best move.' : 'It is close to the best move.'}` : ''}</p><p class="rv-note">${this.back()}</p>${wrong ? buttons(btn('retry', 'Try again')) : ''}${learn ? card.lesson('backgammon', learn, null) : ''}`;
    }
    if (a.busy) return `${top('What would you play?')}<p>Checking your move…</p>`;
    if (wrong) return `${top(this.verdict().slice(0, -1))}<p>${coach.trouble(now.before, moves[0].position, a.game.position, [moves[0].probabilities, a.odds])}</p>${buttons(btn('retry', 'Try again', true), btn('show', 'Show me'))}`;
    const score = now.match && `<p>This was in a match. You needed ${coach.points ? coach.points(now.match.away[0]) : now.match.away[0]} to win it, and they needed ${now.match.away[1]}.</p>`;
    const nudge = this.hinted && moves && coach.hint(now.before, moves[0].position);
    return `${top('What would you play?')}${this.hinted ? (nudge ? `<p><strong>${nudge.title}.</strong> ${nudge.text}</p>` : waits) : `<p>You rolled ${now.dice.join('-')}. Move your checkers when you have seen a good move.</p>${score || ''}`}${this.hinted && !moves ? '' : buttons(btn(this.hinted ? 'show' : 'hint', this.hinted ? 'Show me' : 'Give me a hint'))}`;
  },

  // ---- between rounds ----
  waiting() { const read = store.get('ts-bg-reviews') || {}; return this.games.filter(g => !read[g.when]).sort((a, b) => b.when - a.when)[0]; },
  // Where new ones come from, for someone with games that nobody has looked through
  more() { const g = this.waiting(); return g ? `<p>You have a finished game that has not been reviewed. Its mistakes join your practice once you <a href="review.html?game=${Number(g.when)}">review it</a>.</p>` : this.games.length ? '<p>New ones come from the games you review.</p>' : '<p>When you have finished a game, review it. Your mistakes from it will come up here.</p>'; },
  finish() {
    const day = drill.today(), n = r => this.results.filter(x => x === r).length, [found, hint, missed] = ['found', 'hint', 'missed'].map(n), tried = found + hint + missed, next = drill.next(this.cards, day), more = drill.round(this.cards, starters, day).length;
    const line = !tried ? 'You left them all for another time.' : `You found ${found === tried ? (tried === 1 ? 'it' : `all ${tried}`) : `${found} of ${tried}`} on your own${hint ? `, and ${hint} more with a hint` : ''}.`;
    this.n = this.round.length;
    $('panel').setAttribute('aria-busy', false);
    $('panel').innerHTML = `<div class="rv-top"><h2>That is the round</h2></div>${this.dots()}<p>${line}${missed ? ` The ${missed === 1 ? 'one' : missed} you missed ${missed === 1 ? 'comes' : 'come'} back tomorrow.` : next ? ` The next one comes back ${drill.when(next, day)}.` : ''}</p>${this.more()}${buttons(more ? btn('again', 'Another round', true) : link('./', 'Play a game', true))}`;
    this.close(line);
  },
  rest() {
    const day = drill.today(), next = drill.next(this.cards, day);
    $('board').innerHTML = board.draw({ position: START_POSITION, off: [0, 0], sources: [], targets: [] });
    $('panel').innerHTML = `<h2>Nothing to practice today</h2><p>${next ? `The next position comes back ${drill.when(next, day)}.` : ''}</p>${this.more()}${buttons(link('./', 'Play a game', true))}`;
    this.close('');
  },
  close(line) { this.attempt = null; $('status').textContent = line; $('actions').innerHTML = ''; this.toBoard(); },
};

document.addEventListener('pointerdown', () => { sfx.wake().catch(() => {}); }, true);
practice.start();
