// play.js — poker at the table: what you see, press and hear

const player = () => document.getElementById('level').value;
// who sits across from you: a computer player by name, or your friend
const rival = () => shell.hold || shell.duel.net ? shell.label() : talk.upper(player());

const game = {
  ...talk,
  id: 'poker',
  scene: lake.scene('steam'),
  rules: holdem,
  coach: { choose: v => v.phase === 'bet' ? brain.move(v, player()) : { type: 'ready' } },
  side: null,     // the cards of a game you have played, to play from the other side: see analysis.turned()
  options(friends) {
    const { side } = game;
    game.side = null; // once: Play again deals new cards
    return !friends && side ? { ...side, reveal: true } : { length: Number(shell.pref('length')), reveal: !friends };
  },
  raising: false, // choosing how much to bet
  before: null,   // the table as it was before what is happening now
  guess: null,    // how often you think you win, if you have said
  looked: null,   // what the coach last showed of their hands
  kept: null,     // when the game that has just ended was put away for review.html
  closed: false,  // you have looked at the last hand of a finished game

  reset() { Object.assign(this, { raising: false, before: null, closed: false, guess: null, looked: null, truth: '', kept: null }); },
  // Keep the last games for review.html
  finished(v) {
    const { net } = shell.duel;
    if (v.log) this.kept = finished.keep('poker', { me: v.me, who: net ? 'usual' : player(), winner: v.winner, length: v.length, log: v.log, ...(v.again && { again: v.again }), ...(net && { friend: shell.them() }) }, Boolean(net));
  },
  // The last hand stays on the table until you have seen it
  covering(v) { return v.phase === 'over' && !this.closed; },
  recall(t) { this.closed = t.counted === t.n; },
  close() {
    this.closed = true;
    if (!shell.duel.net) { const { t } = shell.duel; t.counted = t.n; shell.duel.keep(t); }
    shell.due = true;
    shell.render();
  },
  along: v => v.length ? (v.round - 1) / v.length : Math.max(...v.stacks) / (holdem.CHIPS * v.stacks.length) * 2 - 1,
  lost: s => `You are on hand ${s.round}${s.length ? ` of ${s.length}` : ''}, with ${chips(s.stacks[0] + (s.show ? 0 : s.put[0]))} chips to their ${chips(s.stacks[1] + (s.show ? 0 : s.put[1]))}. Starting a new game ends this one.`,

  // ---- dealing ----
  gap: 170,
  sample: 'counters',
  name: rival,
  aside: () => `${rival()} to play.`,
  slow: () => `${rival()} is thinking…`,
  speed: () => 1, // a tap while things happen hurries them along
  dealing(v) {
    if (v.phase !== 'bet' || v.street || v.hand.acts.length) return null;
    const n = v.hands.length, cards = i => [...document.querySelectorAll(`#table [data-place="seat${i}"] .card`)].map(el => i === v.me ? { el, turn: 'last' } : { el });
    const round = v.hands.map((_, i) => cards((v.dealer + 1 + i) % n)).filter(l => l.length); // the dealer's cards come last
    return [0, 1].flatMap(k => round.map(l => l[k]));
  },
  from(card, e, v) { return e.type === 'board' && v.board.includes(Number(card)) ? 'deck' : null; },

  // ---- the counters move: a bet goes out, the bets go to the middle, and the pot to whoever won it ----
  moved(e, v) {
    const was = this.before, at = place => document.querySelector(`#table [data-place="${place}"]`);
    if (calm || document.hidden || !was) return;
    const fly = (amount, from, to, wait = 0) => {
      // a pile of someone's own, a place where bets lie, or the pot
      const pile = place => place.startsWith('seat') ? at(place).previousElementSibling.querySelector('svg, p') : at(place), a = pile(from), b = pile(to);
      if (!a || !b || !amount) return;
      const host = document.getElementById('table'), h = host.getBoundingClientRect(), x = a.getBoundingClientRect(), y = b.getBoundingClientRect(), el = document.createElement('span');
      el.className = 'pk-fly';
      el.innerHTML = draw.counters(amount);
      host.append(el);
      const spot = (r, place) => `translate(${(r.left - h.left + (place.startsWith('bet') ? 0 : (r.width - el.offsetWidth) / 2)).toFixed(1)}px, ${(r.top + r.height / 2 - h.top - el.offsetHeight / 2).toFixed(1)}px)`;
      el.animate([{ transform: spot(x, from), opacity: 1 }, { transform: spot(y, to), opacity: 1, offset: .85 }, { transform: spot(y, to), opacity: 0 }], { duration: 420, delay: wait, easing: 'cubic-bezier(.3, .6, .3, 1)', fill: 'both' }).onfinish = () => el.remove();
    };
    if (e.type === 'act' && e.amount) {
      fly(e.amount, `seat${e.seat}`, `bet${e.seat}`);
      if (!was.bets[e.seat]) { const put = at(`bet${e.seat}`).firstElementChild; if (put) put.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], 420); }
    }
    if (e.type === 'board' || e.type === 'show') was.bets.forEach((x, i) => fly(x, `bet${i}`, 'pot'));
    if (e.type === 'show') e.won.forEach((x, i) => fly(x, 'pot', `seat${i}`, 430));
    v.hands.forEach((h, i) => { // cards that have just been turned up
      if (i !== v.me && h.length && h[0] !== null && was.hands[i][0] === null) for (const c of at(`seat${i}`).children) c.animate([{ transform: 'scaleX(.04)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    });
  },

  draw(v, ui) {
    document.body.classList.toggle('pk-choosing', this.raising);
    return talk.draw.call(this, v, ui);
  },

  // ---- what you can do ----
  tap() {},
  status(v) {
    if (v.phase !== 'bet') return shell.said ? '' : this.ended(v); // after a reload nobody has said who won
    const c = holdem.choices(v, v.me);
    if (!c) return '';
    if (this.raising) return v.to ? 'How much do you raise it to?' : 'How much do you bet?';
    return (v.hand.acts.length || shell.said ? '' : `${this.blinds(v)} `) + (c.call ? `It costs you ${chips(c.call)} to stay in.` : v.to ? 'You can check or raise.' : 'You can check or bet.'); // nobody announced the first hand
  },
  do(a) { this.raising = false; shell.act(a); },
  actions(v) {
    if (v.phase === 'over') return [['See how it ended', () => this.close(), true]];
    if (v.phase === 'show') return [['Next hand', () => shell.act({ type: 'ready' }), true]];
    const c = holdem.choices(v, v.me);
    if (!c) return [];
    const bets = this.bets(v, c), bet = ([label, to]) => [`${label}: ${chips(to)}`, () => this.do({ type: 'raise', to })];
    if (this.raising && bets.length) return [...bets.map(bet), ['Back', () => { this.raising = false; shell.render(); }]];
    const stay = c.check ? ['Check', () => this.do({ type: 'check' }), true] : [`Call ${chips(c.call)}${c.call === v.stacks[v.me] ? ', all in' : ''}`, () => this.do({ type: 'call' }), true];
    return [...(c.check ? [] : [['Fold', () => this.do({ type: 'fold' })]]), stay,
      ...(bets.length > 1 ? [[v.to ? 'Raise' : 'Bet', () => { this.raising = true; shell.render(); }]] : bets.map(bet))];
  },
  // The bets you can choose between, the same as the computer's: [[what it is called, what it takes the bet to]]
  bets(v, c) {
    const list = habits.sizes({ ...c, to: v.to }), all = v.bets[v.me] + v.stacks[v.me];
    const name = (x, k) => x === c.most ? x === all ? 'All in' : 'All they have' : ['Half the pot', 'The pot'][k];
    return list.map((x, k) => [name(x, k), x]).filter(([, x], k) => list.indexOf(x) === k);
  },

  // ---- what happened ----
  told(e, v) {
    this.before = shell.shown;
    this.raising = false;
    const mine = e.seat === v.me, them = rival(), who = mine ? 'You' : them, s = mine ? '' : 's';
    switch (e.type) {
      case 'deal': this.closed = false; this.looked = null; this.truth = ''; return { say: this.blinds(v), pace: 300 };
      case 'act': {
        const all = e.all ? mine ? ' That is all you have.' : ' That is all they have.' : '';
        if (e.kind === 'fold') return { say: `${who} fold${s}.`, sound: 'cardlift', pace: 700 };
        if (e.kind === 'check') return { say: `${who} check${s}.`, sound: 'check', pace: 800 };
        return { say: `${who} ${e.kind}${s} ${e.kind === 'raise' ? `to ${chips(e.to)}` : chips(e.amount)}.${all}`, sound: 'counters', pace: 950 };
      }
      case 'board': {
        const first = e.open.length && !this.before.open ? 'Nobody can bet any more, so both hands are turned up. ' : '';
        return { say: first + ['', 'The flop: three cards you share.', 'The turn: a fourth card.', 'The river: the last card.'][e.street], sound: 'cardturn', pace: e.open.length ? first ? 2600 : 2000 : 1100 };
      }
      case 'show': this.truth = this.found(v); return { say: this.ended(v), sound: 'gather', pace: 900 };
      case 'ready': return mine ? { say: `Waiting for ${rival()}.` } : null;
    }
    return null;
  },
  blinds(v) {
    const small = chips(v.put[v.small]), big = chips(v.put[v.big]), them = rival();
    if (v.round > 1) return v.small === v.me ? 'You deal.' : `${them} deals.`;
    return v.small === v.me ? `You deal. You put in the small blind, ${small}, and ${them} the big blind, ${big}.` : `${them} deals and puts in the small blind, ${small}. You put in the big blind, ${big}.`;
  },
  ended: v => talk.ended(v, rival()),

  // ---- the coach ----
  intro(v) { return coach.intro(v, player(), !shell.duel.net, v.show ? this.truth : ''); },
  asks: v => v.phase === 'bet' && v.turn === v.me,
  study(v) { if (!shell.duel.net && this.asks(v)) brain.study(v, player()); }, // ready before you ask
  // First a question and a guess, then what they could have and your chance, then what to do
  hints: () => 3,
  async hint(v, level) {
    const who = player();
    if (level === 1) {
      this.guess = null;
      brain.study(v, who);
      return { title: v.hand.acts.some(a => a[0] !== v.me) ? 'What could they have?' : 'Before you choose', text: coach.question(v, who), more: () => coach.slide(this.guess), next: 'Answer' };
    }
    const x = await brain.study(v, who);
    if (level > 2) return coach.advice(v, x, who);
    const r = coach.reading(v, x), { guess } = this, old = store.get('ts-poker-guesses') || [];
    if (guess !== null) store.set('ts-poker-guesses', [...old, [guess, r.chance]].slice(-30));
    this.looked = { groups: x.groups, board: v.board, street: v.street };
    return { title: 'What they could have', text: r.text, more: () => coach.shown(r, x, coach.NAMES[who], guess) + (guess === null ? '' : `<p>${coach.guessing([...old, [guess, r.chance]].slice(-30))}</p>`), next: 'Show me' };
  },
  judge(v, a) {
    const who = player(), { round } = v, more = () => this.truth && shell.shown.show && shell.shown.round === round ? `<p>${this.truth}</p>` : '';
    return brain.study(v, who).then(x => { const said = coach.judge(v, a, x, who); return said && { ...said, more }; });
  },
  // What they really had, if it was shown and you had asked
  found(v) {
    const them = 1 - v.me, l = this.looked;
    if (!l || shell.duel.net || !v.show.open.includes(them)) return '';
    const pair = v.hands[them], stand = think.board(l.board).at[odds.number(...pair)];
    return coach.truth(l.groups, think.group(pair, l.board, stand), l.street, player());
  },
  result(v) {
    const { stacks, me } = v, other = stacks[1 - me], them = rival(), hands = `${v.round} ${v.round === 1 ? 'hand' : 'hands'}`;
    const { net } = shell.duel, kept = this.kept ? `?game=${this.kept}` : '', alone = !net && this.kept && !v.again;
    const more = v.log && `<a class="lk-btn" href="review.html${kept}" ${net ? 'target="_blank"' : ''}>Review this game</a>${alone ? `<a class="lk-btn" href="./?side=${this.kept}">Play their cards</a>` : ''}`;
    // after the same cards from the other side: how you did with both
    const both = analysis.isAgain(v.again) && v.log ? ` ${analysis.together(analysis.sides(v.again.gains, v.log, me))}` : '';
    if (v.winner === null) return { title: 'Level', text: `You both finished with ${chips(stacks[me])} chips.${both}`, more };
    const title = v.winner === me ? 'You win' : `${them} wins`;
    if (!other) return { title, text: `You have every chip after ${hands}.${both}`, more };
    if (!stacks[me]) return { title, text: `Your chips were gone after ${hands}.${both}`, more };
    return { title, text: `After ${hands} you have ${chips(stacks[me])} chips, and ${them} has ${chips(other)}.${both}`, more };
  },
};
document.addEventListener('input', e => {
  if (e.target.id !== 'pk-guess') return;
  game.guess = Number(e.target.value);
  const said = `${game.guess} times in 100`;
  e.target.setAttribute('aria-valuetext', said);
  e.target.nextElementSibling.textContent = said;
});

document.getElementById('ranks').innerHTML = talk.ranks();

let swapped = false;
// From a finished game, to play the same cards from the other side. The review asks first if another game is under way
{
  const when = Number(new URLSearchParams(location.search).get('side')), all = when && store.get('ts-poker-finished'), item = Array.isArray(all) && all.find(g => g && g.when === when);
  if (when) history.replaceState(null, '', location.pathname);
  if (item && analysis.replay(item) && analysis.turnable(item)) {
    store.set('ts-poker-prefs', { ...store.get('ts-poker-prefs'), level: item.who });
    store.set('ts-poker-game', null);
    game.side = analysis.turned(item);
    swapped = true;
  }
}

shell.start(game);
if (swapped && !shell.duel.net) shell.duel.keep(shell.duel.t); // or a reload before your first move would deal other cards
