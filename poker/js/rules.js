// rules.js — Texas hold 'em with no limit, for two to four players. Pure rules: no screen, no network.
// A card is a number from 0 to 51: suit * 13 + rank, where rank 0 is the ace.
// Two-player order, the smallest raise and short all-ins follow the Tournament Directors Association's rules (2026: 36, 45 and 49).

const holdem = (() => {
  const ranks = typeof odds !== 'undefined' ? odds : require('./odds.js');
  const CHIPS = 1000, SMALL = 10, BIG = 20, LENGTHS = [10, 20, 0]; // 0: until someone has every chip
  const ON_BOARD = [0, 3, 4, 5];
  const sum = l => l.reduce((a, b) => a + b, 0);

  // ---- who is who ----
  const count = s => s.stacks.length;
  const after = (s, seat, ok) => { for (let k = 1; k <= count(s); k++) { const i = (seat + k) % count(s); if (ok(i)) return i; } return null; };
  const inGame = (s, i) => s.hands[i].length > 0;              // was dealt into this hand
  const live = (s, i) => inGame(s, i) && !s.folded[i];         // can still win it
  const able = (s, i) => live(s, i) && s.stacks[i] > 0;        // and has chips to bet
  const seats = (s, ok) => s.stacks.map((_, i) => i).filter(i => ok(s, i));

  // What this seat has to match. Against players who are all in for less, only what they put in
  function level(s, seat) {
    const others = seats(s, live).filter(i => i !== seat);
    return others.some(i => s.stacks[i] > 0) ? s.to : Math.max(0, ...others.map(i => s.bets[i]));
  }
  const toCall = (s, seat) => Math.min(s.stacks[seat], Math.max(0, level(s, seat) - s.bets[seat]));
  const pot = s => sum(s.put);

  // ---- dealing ----
  function shuffled(random) {
    const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }

  // deals: the cards of every hand, decided beforehand, to play the same ones again: [{ hands, board }]. first is who
  // dealt the first of them, and again is what play.js wants to remember about the game they came from.
  // whos: with several computer players, how each of them plays, by seat
  function start(random, dealer, { players = 2, length = 10, deals = null, first = null, again = null, reveal = false, whos = null } = {}) {
    const n = [2, 3, 4].includes(players) ? players : 2, seat = Number.isInteger(dealer) ? dealer : first;
    const s = { stacks: Array(n).fill(CHIPS), dealer: Number.isInteger(seat) && seat >= 0 && seat < n ? seat : Math.floor(random() * n), round: 0, length: LENGTHS.includes(length) ? length : 10, winner: null, phase: 'bet',
      reveal: Boolean(reveal), deals, ...(again && { again }), ...(whos && { whos }), log: [] }; // reveal: cards nobody showed may be looked at once the game is over, as against the computer
    deal(s, random);
    return s;
  }
  function deal(s, random, emit = () => {}) {
    const n = count(s), d = shuffled(random), set = s.deals && s.deals[s.round], playing = s.stacks.map(x => x > 0);
    s.round++;
    Object.assign(s, { phase: 'bet', street: 0, hands: playing.map((p, i) => p ? set ? [...set.hands[i]] : d.splice(0, 2) : []), deck: set ? [...set.board] : d.splice(0, 5), board: [],
      bets: Array(n).fill(0), put: Array(n).fill(0), folded: Array(n).fill(false), seen: Array(n).fill(null), to: BIG, raise: BIG, open: false, show: null, ready: Array(n).fill(true) });
    // with two players the dealer puts in the small blind, and acts first before the flop and last after it
    const small = playing.filter(Boolean).length === 2 ? s.dealer : after(s, s.dealer, i => playing[i]), big = after(s, small, i => playing[i]);
    s.small = small; s.big = big;
    s.log.push({ dealer: s.dealer, small, big, stacks: [...s.stacks], hands: s.hands.map(h => [...h]), board: [...s.deck], acts: [] });
    pay(s, small, SMALL); pay(s, big, BIG);
    emit({ type: 'deal', seat: s.dealer, small, big });
    go(s, big, emit);
  }
  function pay(s, seat, amount) {
    const x = Math.min(s.stacks[seat], amount);
    s.stacks[seat] -= x; s.bets[seat] += x; s.put[seat] += x;
    return x;
  }

  // ---- whose turn, and the cards in the middle ----
  const owes = (s, i) => able(s, i) && (toCall(s, i) > 0 || (s.seen[i] === null && seats(s, able).length > 1));
  function go(s, from, emit) {
    for (;;) {
      if (seats(s, live).length === 1) { settle(s, emit); return; }
      s.turn = after(s, from, i => owes(s, i));
      if (s.turn !== null) return;
      if (s.street === 3) { settle(s, emit); return; }
      s.street++;
      s.board = s.deck.slice(0, ON_BOARD[s.street]);
      Object.assign(s, { bets: s.bets.map(() => 0), seen: s.seen.map(() => null), to: 0, raise: BIG });
      s.open = seats(s, able).length < 2; // once nobody can bet any more, the cards of everyone still in are turned up
      emit({ type: 'board', street: s.street, cards: s.board.slice(ON_BOARD[s.street - 1]), open: s.open ? seats(s, live) : [] });
      from = s.dealer;
    }
  }

  // Everything this seat may do: what a call costs, and the least and the most it may raise to (null if it may not raise)
  function choices(s, seat) {
    if (s.phase !== 'bet' || s.turn !== seat) return null;
    const call = toCall(s, seat), others = seats(s, able).filter(i => i !== seat), mine = s.bets[seat] + s.stacks[seat];
    // no use in betting more than anyone else could call
    const most = others.length ? Math.min(mine, Math.max(...others.map(i => s.bets[i] + s.stacks[i]))) : 0;
    // after you have acted, a short all-in does not let you raise again until what you face has grown by a full raise
    const open = s.seen[seat] === null || s.to - s.seen[seat] >= s.raise;
    const may = open && most > s.to;
    return { call, check: call === 0, least: may ? Math.min(most, s.to + s.raise) : null, most: may ? most : null, pot: pot(s) };
  }

  // Returns false if this is not allowed now. emit({ type, … }) reports each thing that happens, in order; nothing secret goes in there
  function act(s, seat, a, emit = () => {}, random = Math.random) {
    if (!a || typeof a !== 'object' || !Number.isInteger(seat) || !(seat in s.stacks)) return false;
    if (a.type === 'ready' && s.phase === 'show' && !s.ready[seat]) {
      s.ready[seat] = true;
      if (!s.ready.every(Boolean)) { emit({ type: 'ready', seat }); return true; }
      s.dealer = after(s, s.dealer, i => s.stacks[i] > 0);
      deal(s, random, emit);
      return true;
    }
    const can = choices(s, seat);
    if (!can) return false;
    const note = (kind, amount) => {
      s.log[s.log.length - 1].acts.push([seat, kind, s.bets[seat]]);
      s.seen[seat] = s.to;
      emit({ type: 'act', seat, kind, amount, to: s.bets[seat], all: s.stacks[seat] === 0 && kind !== 'fold' });
    };
    if (a.type === 'fold') { if (can.check) return false; s.folded[seat] = true; note('fold', 0); }
    else if (a.type === 'check') { if (!can.check) return false; note('check', 0); }
    else if (a.type === 'call') { if (can.check) return false; note('call', pay(s, seat, can.call)); }
    else if (a.type === 'raise') {
      if (can.least === null || !Number.isInteger(a.to) || a.to < can.least || a.to > can.most) return false;
      const kind = s.to ? 'raise' : 'bet', amount = pay(s, seat, a.to - s.bets[seat]), more = a.to - s.to;
      if (more >= s.raise) s.raise = more;
      s.to = a.to;
      note(kind, amount);
    } else return false;
    go(s, seat, emit);
    return true;
  }

  // ---- who gets what ----
  // Chips nobody matched go back. The rest is split into pots, one for each amount someone is all in for
  function pots(put, isLive) {
    const order = put.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]), extra = order[0][0] - order[1][0];
    const back = extra ? { seat: order[0][1], amount: extra } : null, paid = put.map((x, i) => back && back.seat === i ? x - extra : x);
    const still = paid.map((_, i) => i).filter(isLive), list = [];
    let from = 0;
    for (const to of [...new Set(still.map(i => paid[i]))].sort((a, b) => a - b)) {
      if (!to) continue;
      list.push({ amount: sum(paid.map(x => Math.min(x, to) - Math.min(x, from))), seats: still.filter(i => paid[i] >= to) });
      from = to;
    }
    if (list.length) list[list.length - 1].amount += sum(paid.map(x => Math.max(0, x - from))); // from someone who put in more, and then folded
    return { pots: list, back };
  }

  function settle(s, emit) {
    if (s.ghost) return; // a hand gone over again without knowing the cards, see steps()
    const n = count(s), still = seats(s, live), called = still.length > 1, { pots: list, back } = pots(s.put, i => live(s, i));
    const won = Array(n).fill(0), best = s.hands.map((h, i) => called && live(s, i) ? ranks.best([...h, ...s.board]) : null);
    for (const p of list) {
      const top = called ? Math.max(...p.seats.map(i => best[i].score)) : 0;
      p.winners = called ? p.seats.filter(i => best[i].score === top) : still;
      const each = Math.floor(p.amount / p.winners.length);
      let odd = p.amount - each * p.winners.length;
      p.winners.forEach(i => { won[i] += each; });
      for (let i = after(s, s.dealer, j => p.winners.includes(j)); odd > 0; odd--, i = after(s, i, j => p.winners.includes(j))) won[i]++; // odd chips go to the first winner after the dealer
    }
    if (back) s.stacks[back.seat] += back.amount;
    won.forEach((x, i) => { s.stacks[i] += x; });
    s.show = { open: called ? still : [], pots: list, back, best, gain: won.map((x, i) => x - s.put[i] + (back && back.seat === i ? back.amount : 0)), won };
    s.turn = null;
    const last = s.log[s.log.length - 1];
    last.gain = [...s.show.gain]; last.open = [...s.show.open]; last.seen = s.board.length;
    const tell = () => emit({ type: 'show', open: s.show.open, won, gain: s.show.gain, folded: !called });
    const rich = seats(s, (_, i) => s.stacks[i] > 0);
    // against the computer it ends once you, in seat 0, have no chips left: there is nobody else to play on for
    if (rich.length > 1 && !(s.length && s.round >= s.length) && !(s.reveal && !s.stacks[0])) { s.phase = 'show'; s.ready = s.stacks.map(x => x === 0); tell(); return; }
    s.phase = 'over';
    const top = Math.max(...s.stacks), first = s.stacks.map((_, i) => i).filter(i => s.stacks[i] === top);
    s.winner = first.length === 1 ? first[0] : null; // null: level at the end
    tell();
  }

  // The hand so far, bet by bet: [{ seat, kind, to, before }], where before is the table as that player saw it, without any cards held
  function steps(v, hand = v.hand) {
    const s = { ghost: true, stacks: [...hand.stacks], dealer: hand.dealer, round: 0, length: 0, log: [], deals: [{ hands: hand.stacks.map(() => [-1, -1]), board: [...v.board, -1, -1, -1, -1, -1].slice(0, 5) }] }, out = [];
    deal(s, () => 0);
    for (const [seat, kind, to] of hand.acts) {
      const before = { ...s, stacks: [...s.stacks], bets: [...s.bets], put: [...s.put], folded: [...s.folded], seen: [...s.seen], board: [...s.board] };
      for (const key of ['ghost', 'deck', 'log', 'deals', 'hands']) delete before[key];
      out.push({ seat, kind, to, before: { ...before, hands: hand.stacks.map(x => x ? [null, null] : []), call: toCall(s, seat), pot: pot(s) } });
      if (!act(s, seat, kind === 'bet' || kind === 'raise' ? { type: 'raise', to } : { type: kind })) return null;
    }
    return out;
  }

  // The end of a hand that was kept, as the table then stood. Cards nobody may see stay null. Null if it could not have gone that way
  function ended(hand, me) {
    const s = { stacks: [...hand.stacks], dealer: hand.dealer, round: 0, length: 0, winner: null, reveal: false, log: [], deals: [{ hands: hand.hands.map(h => h.length ? h : [null, null]), board: hand.board }] };
    deal(s, () => 0);
    for (const [seat, kind, to] of hand.acts) if (!act(s, seat, kind === 'bet' || kind === 'raise' ? { type: 'raise', to } : { type: kind })) return null;
    if (!s.show || s.board.length !== hand.seen || s.show.gain.some((x, i) => x !== hand.gain[i]) || `${s.show.open}` !== `${hand.open}`) return null;
    const { deck, deals, log, ...v } = s;
    return { ...v, me, phase: 'show', waiting: [], hand: { dealer: hand.dealer, stacks: [...hand.stacks], acts: hand.acts } };
  }

  // Who has to do something now
  function waiting(s) {
    if (s.phase === 'bet') return s.turn === null ? [] : [s.turn];
    return s.phase === 'show' ? s.ready.flatMap((r, i) => r ? [] : [i]) : [];
  }

  // Whose cards anyone may see: everyone's once there is no more betting to come, and those in a showdown
  const open = s => s.show ? s.show.open : s.open ? seats(s, live) : [];

  const now = s => { const { dealer, stacks, acts } = s.log[s.log.length - 1]; return { dealer, stacks, acts }; }; // this hand as it began, and every bet since

  // What one seat may see: never the cards to come, nor a hand that was not shown
  function view(s, seat) {
    const { deck, hands, log, deals, ...rest } = s, shown = open(s);
    return JSON.parse(JSON.stringify({ ...rest, me: seat, hands: hands.map((h, i) => i === seat || shown.includes(i) ? h : h.map(() => null)), waiting: waiting(s), hand: now(s), ...(s.phase === 'over' && { log: told(s, seat) }) }));
  }
  // The game for looking back at, as one seat may keep it
  const told = (s, seat) => s.log.map(h => s.reveal ? h : { ...h, hands: h.hands.map((c, i) => i === seat || h.open.includes(i) ? c : c.map(() => null)), board: h.board.slice(0, h.seen) });

  // ---- is this shaped like a game? For what comes from another browser, or was kept ----
  const int = (x, most = 99999) => Number.isInteger(x) && x >= 0 && x <= most, card = c => int(c, 51);
  const WHOS = ['curious', 'careful', 'bold', 'strong', 'usual']; // the ways of playing in habits.js
  const ACTS = ['fold', 'check', 'call', 'bet', 'raise'];
  const acted = (l, n) => Array.isArray(l) && l.length < 400 && l.every(a => Array.isArray(a) && a.length === 3 && int(a[0], n - 1) && ACTS.includes(a[1]) && int(a[2], CHIPS * n));
  function dealt(log) {
    const n = Array.isArray(log) && log.length && log[0] && Array.isArray(log[0].stacks) ? log[0].stacks.length : 0, each = (l, ok) => Array.isArray(l) && l.length === n && l.every(ok), seat = x => int(x, n - 1);
    const pair = h => Array.isArray(h) && (h.length === 0 || (h.length === 2 && (h.every(card) || h.every(c => c === null))));
    return n >= 2 && n <= 4 && log.length <= 1000 && log.every(h => h && seat(h.dealer) && seat(h.small) && seat(h.big) && each(h.stacks, x => int(x, CHIPS * n)) && each(h.hands, pair) && Array.isArray(h.board) && h.board.length <= 5 && h.board.every(card)
      && (l => new Set(l).size === l.length)([...h.hands.flat(), ...h.board].filter(c => c !== null)) && acted(h.acts, n)
      && each(h.gain, x => Number.isInteger(x) && Math.abs(x) <= CHIPS * n) && Array.isArray(h.open) && h.open.every(seat) && ON_BOARD.includes(h.seen));
  }
  function check(v) { // the turn is nobody's while a card is being dealt
    try {
      const n = v.stacks.length, seat = x => int(x, n - 1), maybe = x => x === null || seat(x), chips = x => int(x, CHIPS * n), yes = x => typeof x === 'boolean';
      const each = (l, ok) => Array.isArray(l) && l.length === n && l.every(ok), some = l => Array.isArray(l) && l.length <= n && l.every(seat);
      const pair = h => Array.isArray(h) && (h.length === 0 || (h.length === 2 && (h.every(card) || h.every(c => c === null)))), best = b => b === null || (ranks.KINDS.includes(b.kind) && int(b.score, 1 << 24) && Array.isArray(b.cards) && b.cards.length === 5 && b.cards.every(card));
      const all = [...v.hands.flat(), ...v.board].filter(c => c !== null);
      return [2, 3, 4].includes(n) && ['bet', 'show', 'over'].includes(v.phase) && [v.me, v.dealer, v.small, v.big].every(seat) && maybe(v.turn) && maybe(v.winner) && int(v.round, 1000) && LENGTHS.includes(v.length) && (v.whos === undefined || each(v.whos, x => x === null || WHOS.includes(x))) && yes(v.reveal) && yes(v.open)
        && int(v.street, 3) && Array.isArray(v.board) && v.board.length <= 5 && v.board.every(card) && new Set(all).size === all.length && each(v.hands, pair) && v.hands[v.me].every(card)
        && each(v.stacks, chips) && each(v.bets, chips) && each(v.put, chips) && each(v.folded, yes) && each(v.seen, x => x === null || chips(x)) && each(v.ready, yes) && chips(v.to) && chips(v.raise) && some(v.waiting) && Boolean(v.hand) && seat(v.hand.dealer) && each(v.hand.stacks, chips) && acted(v.hand.acts, n)
        && (v.phase === 'bet' ? v.show === null : Boolean(v.show) && some(v.show.open) && each(v.show.best, best) && each(v.show.won, chips) && each(v.show.gain, x => Number.isInteger(x) && Math.abs(x) <= CHIPS * n)
          && (v.show.back === null || (seat(v.show.back.seat) && chips(v.show.back.amount))) && Array.isArray(v.show.pots) && v.show.pots.length <= n && v.show.pots.every(p => chips(p.amount) && some(p.seats) && some(p.winners)))
        && (v.log === undefined || (v.phase === 'over' && dealt(v.log)));
    } catch (err) { return false; }
  }

  // The same cards again, with each player in the next seat along
  const turned = log => log.map(h => ({ hands: h.hands.map((_, i) => h.hands[(i + 1) % h.hands.length]), board: h.board }));

  return { CHIPS, SMALL, BIG, LENGTHS, start, act, choices, waiting, view, steps, ended, check, dealt, pots, pot, toCall, live, able, turned, over: s => s.phase === 'over', winner: s => s.winner,
    // for a table of friends, see party.js: who a finished game counts for, what may come at any moment, and who deals the next one
    tally: s => s.winner === null ? [] : [s.winner], loose: a => a.type === 'ready', deals: s => s.stacks.length > 2 ? (s.dealer + 1) % s.stacks.length : s.winner === null ? null : 1 - s.winner };
})();

if (typeof module !== 'undefined') module.exports = holdem;
