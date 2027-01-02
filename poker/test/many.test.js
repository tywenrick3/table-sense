// Three and four at the table: node poker/test/many.test.js — the rules, the players, the coach and the review
const assert = require('assert'), odds = require('../js/odds.js'), holdem = require('../js/rules.js'), habits = require('../js/habits.js'), think = require('../js/think.js'), coach = require('../js/coach.js'), analysis = require('../js/analysis.js'), talk = require('../js/talk.js');
const test = (name, fn) => { fn(); console.log('ok  ', name); };
const R = 'A23456789TJQK', S = 'cdhs', card = t => S.indexOf(t[1]) * 13 + R.indexOf(t[0]), cards = t => t.split(' ').map(card);
// A whole game against the computer, as play.js keeps it. Seat 0 plays a bit of everything
function game(random, n, length, each = () => {}) {
  const whos = [null, ...habits.NAMES.slice(0, n - 1)], s = holdem.start(random, undefined, { players: n, length, reveal: true, whos });
  while (s.phase !== 'over') {
    const seat = holdem.waiting(s)[0], v = holdem.view(s, seat), r = random(); let a = { type: 'ready' };
    if (s.phase === 'bet') {
      const c = holdem.choices(v, seat);
      a = seat ? think.move(v, whos[seat], random, 24) : r < .15 && c.least !== null ? { type: 'raise', to: c.least } : c.check ? { type: 'check' } : r < .5 ? { type: 'fold' } : { type: 'call' };
      if (!seat) each(s, v, a, whos);
    }
    assert(holdem.act(s, seat, a, () => {}, random));
    assert(holdem.check(holdem.view(s, 0)));
  }
  const v = holdem.view(s, 0);
  return { s, item: { when: 1, me: 0, who: whos, winner: s.winner, length, log: v.log.filter(h => h.hands[0].length) } };
}

test('shares against several add up, and agree with known hands', () => {
  const board = cards('Kh 9s 4d'), runs = odds.table(board, 2000), hands = ['Kd Kc', 'Ah Qh', '9c 8c'].map(cards);
  const one = h => { const w = new Float64Array(odds.COUNT); w[odds.number(...h)] = 1; return w; };
  const said = hands.map((h, i) => odds.among([h, ...hands.filter((_, k) => k !== i)], board));
  assert(Math.abs(said.reduce((a, b) => a + b) - 1) < 1e-9);
  // shared() does not know that the others cannot hold the same cards as each other, so it may be a little off
  hands.forEach((h, i) => { const got = odds.shared(hands.filter((_, k) => k !== i).map(x => odds.lines(one(x), runs)), runs, odds.number(...h))[odds.number(...h)]; assert(Math.abs(got - said[i]) < .05, `${got} and ${said[i]}`); });
  const even = new Float64Array(odds.COUNT).fill(1), flop = odds.lines(even, runs), i = odds.number(...hands[1]), a = odds.against(even, runs)[i], b = odds.shared([flop], runs, i)[i];
  assert(Math.abs(a - b) < .002, 'one opponent gives the same as before'); assert(odds.shared([flop, flop, flop], runs, i)[i] < b);
  const river = cards('Ah Kh Qh Jh Th'), all = [odds.ranked(river)], l = odds.lines(even, all), x = odds.number(0, 1); // the board is the best hand there is: everyone shares
  for (const [n, want] of [[1, 1 / 2], [2, 1 / 3], [3, 1 / 4]]) assert(Math.abs(odds.shared(Array(n).fill(l), all, x)[x] - want) < 1e-6);
});
test('people bet and stay with fewer hands when more are in', () => {
  const mean = (who, m, pick) => { let n = 0; for (let i = 0; i < 200; i++) n += pick(habits.choose(who, (i + .5) / 200, m)); return n / 200; };
  for (const who of ['curious', 'careful', 'bold', 'usual']) { const at = foes => mean(who, { call: 50, pot: 150, street: 1, raises: 1, can: true, foes }, c => c.fold); assert(at(1) < at(2) && at(2) < at(3)); const bet = foes => mean(who, { call: 0, pot: 100, street: 1, raises: 0, can: true, foes }, c => 1 - c.stay - c.fold); assert(bet(1) > bet(2) && bet(2) > bet(3)); }
});
test('what a choice is worth counts only the chips it can win', () => {
  // I have 100 left against a bet of 500 by one and a call by another: I can win 100 from each, and what is already there
  const s = holdem.start(odds.chance(3), 0, { players: 3, deals: [{ hands: [cards('Ah Ad'), cards('7c 2d'), cards('8c 3d')], board: cards('As Ac 9h 5d 2s') }] });
  s.stacks = [100, 990, 980]; holdem.act(s, 0, { type: 'call' }); holdem.act(s, 1, { type: 'call' }); holdem.act(s, 2, { type: 'check' });
  holdem.act(s, 1, { type: 'raise', to: 500 }); holdem.act(s, 2, { type: 'call' });
  const x = think.study(holdem.view(s, 0), [null, 'curious', 'bold'], { most: 60 }), stay = x.list.find(m => m.way === 'stay');
  assert.strictEqual(x.call, 80); assert.strictEqual(x.pot, 60 + 160); assert(Math.abs(stay.value[0] - 220) < 6, `${stay.value[0]}`); // four aces as good as always win
});
test('against the computer the game ends with your chips, and it can still be looked back at', () => {
  const s = holdem.start(odds.chance(1), 0, { players: 3, length: 10, reveal: true, deals: [{ hands: [cards('7c 2d'), cards('Ah Ad'), cards('9c 3d')], board: cards('As Ac 9h 5d Ks') }] });
  holdem.act(s, 0, { type: 'raise', to: 1000 }); holdem.act(s, 1, { type: 'call' }); holdem.act(s, 2, { type: 'fold' });
  assert.strictEqual(s.phase, 'over'); assert.strictEqual(s.winner, 1);
  const t = holdem.start(odds.chance(1), 0, { players: 3, length: 10, deals: [{ hands: [cards('7c 2d'), cards('Ah Ad'), cards('9c 3d')], board: cards('As Ac 9h 5d Ks') }] });
  holdem.act(t, 0, { type: 'raise', to: 1000 }); holdem.act(t, 1, { type: 'call' }); holdem.act(t, 2, { type: 'fold' });
  assert.deepStrictEqual([t.phase, holdem.waiting(t)], ['show', [1, 2]]); // friends play on
});
test('the end of a hand is told for several', () => {
  const s = holdem.start(odds.chance(1), 0, { players: 3, deals: [{ hands: [cards('Kc Kd'), cards('Ah Ad'), cards('9c 9d')], board: cards('As Ts 9h 5d 2s') }] }), names = ['', 'Bold', 'Careful'], told = me => talk.endedMany(holdem.view(s, me), i => names[i] || 'Ana');
  s.stacks = [1000, 290, 980];
  holdem.act(s, 0, { type: 'raise', to: 1000 }); holdem.act(s, 1, { type: 'call' }); holdem.act(s, 2, { type: 'call' });
  assert.strictEqual(told(0), 'Bold wins the first pot, 900, with three aces. Careful wins the second pot, 1,400, with three nines. You have a pair of kings. You are out of chips.');
  const u = holdem.start(odds.chance(1), 0, { players: 3 }); holdem.act(u, 0, { type: 'fold' }); holdem.act(u, 1, { type: 'fold' });
  assert.strictEqual(talk.endedMany(holdem.view(u, 0), i => names[i]), 'Everyone else has folded, and Careful takes the 30 in the pot.');
  assert.strictEqual(talk.endedMany(holdem.view(u, 2), i => names[i] || 'Ana'), 'Everyone else folds, and you take the 30 in the pot.');
});
test('the headline does not call second place a loss', () => {
  const who = ['usual', 'bold', 'careful'], line = (net, cards, play, winner = 1) => analysis.headline({ net, cards, play, lost: 0 }, { winner, me: 0, who }, 'the others');
  assert.strictEqual(line(10, -12, 22), 'You finished 10 chips ahead.'); assert.strictEqual(line(-300, -500, 200), 'You finished 300 chips behind because of the cards.');
  assert.strictEqual(line(-300, 0, -300), 'You finished 300 chips behind, and it was not the cards.'); assert(/^You won/.test(line(500, 0, 500, 0)));
});
test('the coach speaks sense at a bigger table, from nothing that is hidden, and the review agrees', () => {
  const random = odds.chance(8); let n = 0, wrong = 0, lucky = 0, hands = 0, unknown = 0, longest = 0;
  for (let g = 0; g < 10; g++) {
    const seats = 3 + g % 2, seen = [], { s, item } = game(random, seats, g % 5 === 4 ? 0 : 10, (t, v, a, whos) => {
      if (g > 5) return;
      const x = think.study(v, whos, { most: 40 }), other = JSON.parse(JSON.stringify(v)), said = [coach.question(v, whos), ...coach.reading(v, x).text, ...coach.advice(v, x, whos).text, ...[].concat((coach.judge(v, a, x, whos) || { text: '' }).text), ...[].concat(coach.intro(v, whos, true, '').text), coach.shown(coach.reading(v, x), x, '', 40)].filter(Boolean).join(' ');
      assert(!/undefined|NaN|null|\[object/.test(said.replace(/>\s+/g, '>')), said); assert(x.foes.every(f => Math.abs(f.groups.reduce((p, q) => p + q) - 1) < 1e-6));
      for (const m of x.list) { assert(m.value.every(Number.isFinite)); if (m.chance) assert(m.chance.every(c => c >= 0 && c <= 1.0001), `${m.way} ${m.chance}`); if (m.way !== 'stay' && m.way !== 'fold') assert(m.folds.every(f => f >= 0 && f <= 1)); }
      assert.deepStrictEqual(JSON.parse(JSON.stringify(think.study(other, whos, { most: 40 }))), JSON.parse(JSON.stringify(x)));
      n++; seen.push(1);
    });
    longest = Math.max(longest, JSON.stringify(item).length / item.log.length);
    const steps = analysis.replay(item); assert(steps, 'it can be gone over again');
    const turns = steps.map(t => t.kind === 'choice' ? analysis.weigh(t, think.study(t.see, item.who, { most: 40 }), item.who) : null), sum = analysis.summary(item, steps, turns);
    assert(analysis.heights(item, steps).every(h => h >= 0 && h <= 1)); assert(Math.abs(sum.net - (s.stacks[0] - 1000)) < 1e-9); assert(analysis.headline(sum, item, 'the others'));
    for (const h of sum.hands) { hands++; if (h.luck) { lucky += h.luck.chips; assert(Number.isFinite(h.luck.chips)); assert(h.luck.parts.every(p => p.from >= 0 && p.to <= 1)); } else unknown++; assert(!/undefined|NaN/.test(Object.values(analysis.notes(h, 'the others')).join())); }
    wrong += sum.wrong.length;
    for (const bad of [{ ...item, who: 'bold' }, { ...item, who: item.who.slice(1) }, { ...item, me: 5 }, { ...item, names: [1, 2] }]) assert.strictEqual(analysis.replay(bad), null);
  }
  assert(n > 60 && wrong > 3, `${n} choices, ${wrong} mistakes`); assert.strictEqual(unknown, 0, 'against the computer every card is known'); assert(Math.abs(lucky / hands) < 60, `luck ${lucky / hands} a hand`);
  assert(longest < 1200, `${longest} letters a hand`);
});
console.log('ALL TESTS PASSED');
