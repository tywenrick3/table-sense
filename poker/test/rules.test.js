// The rules of hold 'em: the order of play, raises and all-ins, sharing pots, and what each player may see
const assert = require('assert');
const holdem = require('../js/rules.js'), odds = require('../js/odds.js');
const RANKS = 'A23456789TJQK', SUITS = 'cdhs';
const cards = t => t ? t.split(' ').map(x => SUITS.indexOf(x[1]) * 13 + RANKS.indexOf(x[0])) : [];
let failed = 0;
const test = (name, run) => { try { run(); console.log('ok   ' + name); } catch (err) { failed++; console.log('FAIL ' + name + '\n     ' + err.stack.split('\n').slice(0, 3).join('\n     ')); } };
const same = assert.deepStrictEqual, is = assert.strictEqual;

// A game with known cards. stacks: what each has before the blinds
function game(hands, board, { stacks, dealer = 0, length = 0, reveal = false } = {}) {
  const s = holdem.start(odds.chance(1), dealer, { players: hands.length, length, reveal, deals: [{ hands: hands.map(cards), board: cards(board) }] });
  if (stacks) { // dealt again with those chips
    s.stacks = [...stacks]; const d = s.deals; s.phase = 'show'; s.ready = stacks.map(() => true); s.ready[0] = false; s.round = 0; s.log = []; s.deals = d;
    s.dealer = (dealer + hands.length - 1) % hands.length;
    holdem.act(s, 0, { type: 'ready' }, () => {}, odds.chance(1));
  }
  return s;
}
const go = (s, ...acts) => acts.forEach(([seat, type, to]) => assert(holdem.act(s, seat, { type, to }), `${seat} ${type} ${to || ''} was refused; waiting for ${holdem.waiting(s)}`));
const no = (s, seat, type, to) => is(holdem.act(s, seat, { type, to }), false, `${seat} ${type} ${to || ''} was allowed`);
const BOARD = '2c 7d 9h Js 3c';

test('with two players the dealer has the small blind, goes first before the flop and last after it', () => {
  const s = game(['Ac Ad', 'Kc Kd'], BOARD);
  same([s.small, s.big, s.turn, s.bets], [0, 1, 0, [10, 20]]);
  go(s, [0, 'call']); is(s.street, 0); // the big blind may still raise
  same(holdem.choices(s, 1), { call: 0, check: true, least: 40, most: 1000, pot: 40 });
  go(s, [1, 'check']);
  same([s.street, s.board.length, s.turn], [1, 3, 1]);
  go(s, [1, 'check'], [0, 'check']); is(s.street, 2);
  go(s, [1, 'check'], [0, 'check'], [1, 'check'], [0, 'check']);
  is(s.phase, 'show'); same(s.show.gain, [20, -20]); same(s.show.open, [0, 1]);
  go(s, [0, 'ready'], [1, 'ready']);
  same([s.dealer, s.round, s.turn], [1, 2, 1]);
});
test('with three, the player after the dealer has the small blind and acts first after the flop', () => {
  const s = game(['Ac Ad', 'Kc Kd', '5c 5d'], BOARD);
  same([s.small, s.big, s.turn], [1, 2, 0]);
  go(s, [0, 'call'], [1, 'call'], [2, 'check']); is(s.turn, 1);
});
test('the smallest raise is the size of the last one', () => {
  const s = game(['Ac Ad', 'Kc Kd'], BOARD);
  no(s, 0, 'check'); no(s, 1, 'call'); no(s, 0, 'raise', 39); no(s, 0, 'raise', 1001); no(s, 0, 'raise', 50.5); no(s, 0, 'raise');
  go(s, [0, 'raise', 60]); is(holdem.choices(s, 1).least, 100);
  go(s, [1, 'raise', 200]); is(holdem.choices(s, 0).least, 340);
  go(s, [0, 'call'], [1, 'raise', 20]); no(s, 0, 'raise', 39); go(s, [0, 'raise', 40]);
});
test('a fold ends the hand, chips nobody matched go back, and the cards stay hidden', () => {
  const s = game(['Ac Ad', 'Kc Kd'], BOARD), told = [];
  go(s, [0, 'raise', 100]);
  holdem.act(s, 1, { type: 'fold' }, e => told.push(e));
  same([s.stacks, s.show.back, s.show.pots[0].amount], [[1020, 980], { seat: 0, amount: 80 }, 40]);
  same(holdem.view(s, 1).hands[0], [null, null]); same(holdem.view(s, 0).hands[1], [null, null]);
  assert(!JSON.stringify(told).includes('"cards"'));
});
test('the directors\' example: short all-ins that add up to a full raise open the betting again', () => {
  // blinds are 10 and 20 here, so the amounts are a fifth of the book's. After the flop A bets 20, B is all in for 25, C calls, D is all in for 40, E calls in the book; four seats are enough
  const make = () => { const s = game(['Ac Ad', 'Kc Kd', 'Qc Qd', '5c 5d'], BOARD, { stacks: [1000, 45, 1000, 60], dealer: 3 });
    go(s, [2, 'call'], [3, 'call'], [0, 'call'], [1, 'check']); return s; }; // dealer 3: 0 small, 1 big, 2 first
  let s = make();
  is(s.turn, 0); go(s, [0, 'raise', 20], [1, 'raise', 25], [2, 'call'], [3, 'raise', 40]);
  is(holdem.toCall(s, 0), 20); is(holdem.choices(s, 0).least, 60); // twenty more to him is a full raise
  go(s, [0, 'call']);
  is(holdem.toCall(s, 2), 15); is(holdem.choices(s, 2).least, null); no(s, 2, 'raise', 100); // fifteen more is not
  go(s, [2, 'call']); is(s.street, 2);
});
test('side pots: each amount is won by the best hand that paid it', () => {
  const s = game(['Ac Ad', 'Kc Kd', 'Qc Qd'], BOARD, { stacks: [100, 300, 1000], dealer: 0 });
  go(s, [0, 'raise', 100], [1, 'raise', 300], [2, 'call']);
  is(s.phase, 'show'); is(s.board.length, 5);
  same(s.show.pots.map(p => [p.amount, p.seats, p.winners]), [[300, [0, 1, 2], [0]], [400, [1, 2], [1]]]);
  same(s.stacks, [300, 400, 700]);
});
test('someone who folded pays but cannot win', () => {
  same(holdem.pots([100, 50, 100, 30], i => i === 1 || i === 2), { pots: [{ amount: 180, seats: [1, 2] }, { amount: 100, seats: [2] }], back: null });
  same(holdem.pots([10, 20], i => i === 1), { pots: [{ amount: 20, seats: [1] }], back: { seat: 1, amount: 10 } });
  same(holdem.pots([500, 200, 80], () => true), { pots: [{ amount: 240, seats: [0, 1, 2] }, { amount: 240, seats: [0, 1] }], back: { seat: 0, amount: 300 } });
});
test('a shared pot, and the odd chip to the first winner after the dealer', () => {
  const s = game(['Ac 2d', 'Ad 2h', 'Kc Qd'], '3s 4s 5s 9d 9c', { dealer: 0 });
  go(s, [0, 'raise', 45], [1, 'call'], [2, 'call']);
  go(s, [1, 'check'], [2, 'raise', 20], [0, 'raise', 45], [1, 'call'], [2, 'fold']);
  go(s, [1, 'check'], [0, 'check'], [1, 'check'], [0, 'check']);
  is(s.show.pots[0].amount, 245); same(s.show.won, [122, 123, 0]);
});
test('a short big blind: nothing more to pay than they put in', () => {
  const s = game(['Ac Ad', 'Kc Kd'], BOARD, { stacks: [1000, 5], dealer: 0 });
  is(s.phase, 'over'); same(s.stacks, [1005, 0]); is(s.winner, 0); is(s.board.length, 5);
  const t = game(['Ac Ad', 'Kc Kd'], BOARD, { stacks: [1000, 15], dealer: 0 });
  same([t.turn, holdem.choices(t, 0)], [0, { call: 5, check: false, least: null, most: null, pot: 25 }]);
});
test('once everyone is all in the cards are turned up and the board is dealt out', () => {
  const s = game(['Ac Ad', 'Kc Kd'], BOARD), told = [];
  go(s, [0, 'raise', 1000]); holdem.act(s, 1, { type: 'call' }, e => told.push(e));
  same(told.map(e => e.type), ['act', 'board', 'board', 'board', 'show']); same(told[1].open, [0, 1]); is(s.phase, 'over'); is(s.winner, 0);
});
test('ten hands, then whoever has more; level is nobody', () => {
  const s = holdem.start(odds.chance(3), 0, { length: 10 });
  for (let h = 0; h < 10; h++) { go(s, [s.turn, 'fold']); if (h < 9) go(s, [0, 'ready'], [1, 'ready']); }
  same([s.phase, s.round, s.winner, s.stacks], ['over', 10, null, [1000, 1000]]);
});
test('thousands of hands at random: no chip is made or lost, and nobody sees what they should not', () => {
  const random = odds.chance(77); let hands = 0, sides = 0, shared = 0;
  for (let g = 0; g < 500; g++) {
    const players = 2 + g % 3, s = holdem.start(random, undefined, { players, length: [10, 20, 0][g % 3], reveal: false }), all = players * 1000;
    for (let n = 0; n < 1500 && s.phase !== 'over'; n++) {
      const seat = holdem.waiting(s)[0]; assert(seat !== undefined);
      if (s.phase === 'show') { hands++; if (s.show.pots.length > 1) sides++; if (s.show.pots.some(p => p.winners.length > 1)) shared++; is(s.stacks.reduce((a, b) => a + b), all); is(s.show.gain.reduce((a, b) => a + b), 0); go(s, [seat, 'ready']); continue; }
      is(s.stacks.reduce((a, b) => a + b) + holdem.pot(s), all);
      const c = holdem.choices(s, seat), r = random(), before = JSON.stringify(s);
      for (const [type, to] of [['raise', c.most + 1], ['raise', c.least - 1], [c.check ? 'call' : 'check'], ['ready']]) no(s, seat, type, to);
      is(JSON.stringify(s), before); // refused moves change nothing
      for (let me = 0; me < players; me++) {
        const v = holdem.view(s, me); assert(holdem.check(JSON.parse(JSON.stringify(v))), 'a view was turned away');
        v.hands.forEach((h, i) => { if (i !== me) assert(h.every(x => x === null)); });
        for (const key of ['deck', 'log', 'deals']) assert(!(key in v), key);
      }
      if (r < .12 && !c.check) go(s, [seat, 'fold']);
      else if (r < .35 && c.least) go(s, [seat, 'raise', random() < .3 ? c.most : Math.min(c.most, c.least + Math.floor(random() * 60))]);
      else go(s, [seat, c.check ? 'check' : 'call']);
    }
    is(s.stacks.reduce((a, b) => a + b), s.phase === 'over' ? all : s.stacks.reduce((a, b) => a + b));
    if (s.phase !== 'over') continue;
    for (let me = 0; me < players; me++) {
      const v = holdem.view(s, me); assert(holdem.check(JSON.parse(JSON.stringify(v))), 'a finished view was turned away');
      v.log.forEach((h, k) => { h.hands.forEach((c, i) => { if (i !== me && c.length && !s.log[k].open.includes(i)) same(c, [null, null]); }); is(h.board.length, s.log[k].seen); });
    }
  }
  assert(hands > 3000 && sides > 50 && shared > 50, `${hands} hands, ${sides} with side pots, ${shared} shared`);
});
test('against the computer the whole game may be looked back at, and played again from the other side', () => {
  const s = holdem.start(odds.chance(9), 0, { length: 10, reveal: true });
  while (s.phase !== 'over') { const i = holdem.waiting(s)[0]; go(s, [i, s.phase === 'show' ? 'ready' : holdem.choices(s, i).check ? 'check' : 'call']); }
  const log = holdem.view(s, 0).log; assert(log.every(h => h.hands.flat().length === 4 && h.hands.flat().every(Number.isInteger) && h.board.length === 5));
  const t = holdem.start(odds.chance(5), 1, { length: 10, deals: holdem.turned(log) });
  same(t.hands[0], log[0].hands[1]);
  while (t.phase !== 'over') { const i = holdem.waiting(t)[0]; go(t, [i, t.phase === 'show' ? 'ready' : holdem.choices(t, i).check ? 'check' : 'call']); }
  same(t.stacks, [s.stacks[1], s.stacks[0]]); // everyone did the same, so the chips change places
});
test('a hand can be gone over again bet by bet, without the cards', () => {
  const random = odds.chance(31); let seen = 0;
  for (let g = 0; g < 200; g++) {
    const s = holdem.start(random, undefined, { players: 2 + g % 3, length: 10 }), was = [];
    for (let n = 0; n < 60 && s.phase === 'bet'; n++) {
      const seat = s.turn, c = holdem.choices(s, seat), r = random();
      was.push({ seat, street: s.street, stacks: [...s.stacks], bets: [...s.bets], to: s.to, call: c.call, pot: c.pot, board: [...s.board] });
      const v = holdem.view(s, seat), steps = holdem.steps(v);
      is(steps.length, was.length - 1);
      steps.forEach((x, i) => { for (const k of ['street', 'stacks', 'bets', 'to', 'call', 'pot', 'board']) same(x.before[k], was[i][k]); assert(x.before.hands.flat().every(h => h === null)); seen++; });
      go(s, r < .3 && c.least ? [seat, 'raise', r < .1 ? c.most : c.least] : [seat, c.check ? 'check' : 'call']);
    }
  }
  assert(seen > 2000);
});
test('nonsense is turned away', () => {
  const s = holdem.start(odds.chance(2), 0), v = holdem.view(s, 0);
  for (const bad of [null, 5, {}, { ...v, hands: [[1, 1], [null, null]] }, { ...v, stacks: [1e9, 0] }, { ...v, phase: 'x' }, { ...v, me: 7 }, { ...v, board: ['<b>'] }]) is(holdem.check(bad), false);
  for (const a of [null, 'fold', {}, { type: 'raise', to: 'x' }, { type: 'raise', to: NaN }]) is(holdem.act(s, s.turn, a), false);
  is(holdem.act(s, '0', { type: 'fold' }), false); is(holdem.act(s, 9, { type: 'fold' }), false);
});
console.log(failed ? `${failed} FAILED` : 'ALL TESTS PASSED');
process.exit(failed ? 1 : 0);
