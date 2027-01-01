// node poker/test/analysis.test.js — looking back at a game: what was seen, what is a mistake, what was luck, and what stays hidden
const assert = require('assert');
const R = 'A23456789TJQK', S = 'cdhs', cards = t => t.split(' ').map(x => S.indexOf(x[1]) * 13 + R.indexOf(x[0]));
const odds = require('../js/odds.js'), H = require('../js/rules.js'), think = require('../js/think.js'), coach = require('../js/coach.js'), A = require('../js/analysis.js'), teach = require('../js/teach.js');
const { LESSONS } = require('../js/lessons.js');
const test = (name, fn) => { fn(); console.log('ok  ', name); }, copy = x => JSON.parse(JSON.stringify(x));

// Play a game as the table does, keeping what each choice looked like at the time
function game(random, who, { me = 0, friend, ...options } = {}) {
  const s = H.start(random, undefined, { reveal: !friend, ...options }), seen = [], hidden = [];
  while (!H.over(s)) {
    if (s.phase === 'show') { hidden.push(null); for (const i of [0, 1]) H.act(s, i, { type: 'ready' }, () => {}, random); continue; }
    const v = H.view(s, s.turn), a = think.move(v, s.turn === me ? 'usual' : who, random, 20);
    if (s.turn === me) seen.push({ v, a });
    assert(H.act(s, s.turn, a, () => {}, random));
  }
  const v = copy(H.view(s, me));
  return { s, seen, item: { when: 5, me, who: friend ? 'usual' : who, winner: v.winner, length: v.length, log: v.log, ...(v.again && { again: v.again }), ...(friend && { friend }) } };
}
const weighed = (item, steps, most = 20) => steps.map(s => s.kind === 'end' ? null : A.weigh(s, think.study(s.see, item.who, { most }), item.who));

test('every choice is seen just as it was at the table, and every hand ends as it did', () => {
  const random = odds.chance(31);
  for (let g = 0; g < 60; g++) {
    const friend = g % 3 === 2 ? 'Sam' : undefined, { s, seen, item } = game(random, ['curious', 'careful', 'bold', 'strong'][g % 4], { me: g % 2, friend, length: g % 5 ? 10 : 0 }), steps = A.replay(item);
    assert(steps, `game ${g} plays back`);
    const mine = steps.filter(x => x.kind === 'choice');
    assert.strictEqual(mine.length, seen.length);
    mine.forEach((x, i) => {
      const { reveal, ...v } = seen[i].v, was = { ...x.see };
      for (const k of ['reveal', 'winner']) { delete was[k]; delete v[k]; }
      assert.deepStrictEqual(copy(was), v); // the same table, and not one thing more
      assert.deepStrictEqual(x.a, seen[i].a);
      assert(x.see.hands[1 - item.me].every(c => c === null), 'their cards are never part of a choice');
    });
    const ends = steps.filter(x => x.kind === 'end');
    assert.strictEqual(ends.length, s.log.length);
    ends.forEach((x, n) => {
      const h = s.log[n];
      assert.deepStrictEqual(x.v.show.gain, h.gain);
      assert.deepStrictEqual(x.v.stacks, h.stacks.map((y, i) => y + h.gain[i]));
      if (friend && !h.open.includes(1 - item.me)) { assert(x.v.hands[1 - item.me].every(c => c === null)); for (const c of [...h.hands[1 - item.me], ...h.board.slice(h.seen)]) assert(!JSON.stringify([x.v.hands, x.v.board, item.log[n].hands, item.log[n].board]).match(new RegExp(`\\b${c}\\b`)), 'nor is a card nobody showed'); }
    });
    for (const spoil of [l => { l[0].gain[0]++; }, l => { l[0].acts.pop(); }, l => { l[0].hands[item.me] = [null, null]; }, l => { l[0].acts.unshift([0, 'raise', 5]); }]) { const bad = copy(item); spoil(bad.log); assert.strictEqual(A.replay(bad), null); }
  }
  for (const bad of [null, {}, { log: [] }, { me: 0, who: 'x', log: [] }, { me: 5, who: 'bold', log: [{}] }]) assert.strictEqual(A.replay(bad), null);
});

test('the page for a friend’s game says nothing about cards nobody showed', () => {
  const random = odds.chance(8);
  for (let g = 0; g < 12; g++) {
    const { item } = game(random, 'bold', { friend: 'Sam' }), steps = A.replay(item), turns = weighed(item, steps), s = A.summary(item, steps, turns);
    s.hands.forEach((h, n) => { const shown = item.log[n].open.length > 0; assert.strictEqual(h.luck !== null, shown); if (!shown) assert(A.notes(h, 'Sam').luck.startsWith('You never saw')); });
    assert(!A.turnable(item));
  }
});

test('only what the coach would call a mistake at the table is one here', () => {
  const random = odds.chance(77);
  let wrong = 0;
  for (let g = 0; g < 24; g++) {
    const { item } = game(random, ['curious', 'careful', 'bold', 'strong'][g % 4]), steps = A.replay(item);
    steps.forEach((s, i) => {
      if (s.kind === 'end') return;
      const x = think.study(s.see, item.who, { most: 20 }), t = A.weigh(s, x, item.who), said = coach.judge(s.see, s.a, x, item.who);
      assert(t); assert.strictEqual(t.bad, Boolean(said) && said.symbol !== '✓');
      if (!t.bad) { assert.strictEqual(t.lost, 0); return; }
      wrong++;
      assert(t.lost > 0 && ['mistake', 'blunder'].includes(t.name));
      const lesson = teach.lesson(t, s.street);
      assert(lesson in teach.LESSONS, lesson);
      // trying again with the better choice is never another mistake
      const a = t.best.to ? { type: 'raise', to: t.best.to } : { type: t.best.way === 'fold' ? 'fold' : s.see.call || x.call ? 'call' : 'check' };
      assert.strictEqual(A.weigh({ ...s, a }, x, item.who).name, 'best');
    });
  }
  assert(wrong > 20, `${wrong} mistakes`);
});

test('the lessons it points to are the ones meant', () => {
  for (const [title, n] of Object.entries(teach.LESSONS)) assert.strictEqual(LESSONS[n - 1].title, title);
});

// one hand, played out as told: k is a call, c a check, a number a raise to it
function hand(mine, theirs, board, acts, who = 'careful') {
  const s = H.start(odds.chance(1), 0, { length: 10, reveal: true, deals: [{ hands: [cards(mine), cards(theirs)], board: cards(board) }] });
  for (const a of acts) assert(H.act(s, s.turn, a === 'k' ? { type: 'call' } : a === 'c' ? { type: 'check' } : a === 'f' ? { type: 'fold' } : { type: 'raise', to: a }), a);
  const log = [s.log[0]], item = { when: 1, me: 0, who, winner: null, length: 10, log }, steps = A.replay(item);
  return A.hand(item, steps, weighed(item, steps, 80), 0);
}
test('luck is the cards, and not what was done with them', () => {
  const lost = hand('Ah As', 'Kh Ks', '7c 2d 9s Jd Kc', [60, 1000, 'k']); // two aces, everything in, and a king on the river
  assert(lost.luck.chips < -1500 && lost.luck.parts.filter(p => p.what === 'card').sort((a, b) => a.chips - b.chips)[0].street === 3);
  assert.deepStrictEqual(lost.wrong, []);
  assert.strictEqual(A.notes(lost, 'Careful').both, 'You chose well and still lost this hand.');
  assert(A.notes(lost, 'Careful').luck.includes('The river took your chance of winning from 95 to 0 in 100.'), A.notes(lost, 'Careful').luck);
  const won = hand('5h 2s', 'Kh Ks', 'Kc 4d 9s 3d Ac', ['k', 'c', 980, 'k']); // a hopeless call for everything, and it came good
  assert(won.luck.chips > 800 && won.wrong.length === 1);
  assert.strictEqual(A.notes(won, 'Careful').both, 'You won this hand, even with a mistake in it.');
  const quiet = hand('Ah 7s', 'Kc 7d', 'Qh 9c 4d 4s 2c', ['f']);
  assert(Math.abs(quiet.luck.chips) < 20 && A.notes(quiet, 'Careful').luck.startsWith('The cards made little'));
});

test('over many hands luck comes to about nothing', () => {
  const random = odds.chance(19);
  let n = 0, all = 0, square = 0;
  for (let g = 0; g < 48; g++) {
    const { item } = game(random, ['curious', 'careful', 'bold'][g % 3]), steps = A.replay(item);
    for (const h of A.summary(item, steps, weighed(item, steps)).hands) { n++; all += h.luck.chips; square += h.luck.chips ** 2; }
  }
  const mean = all / n, off = Math.sqrt(square) / n;
  assert(Math.abs(mean) < 3 * off, `${mean.toFixed(1)} a hand, give or take ${off.toFixed(1)}`);
});

test('the same cards from the other side', () => {
  const random = odds.chance(4);
  for (let g = 0; g < 20; g++) {
    const { item } = game(random, 'bold', { length: g % 2 ? 10 : 20 });
    assert(A.turnable(item));
    const o = A.turned(item), { item: second } = game(random, 'bold', o), n = Math.min(item.log.length, second.log.length);
    assert(A.isAgain(second.again) && second.again.when === item.when && !A.turnable(second) && A.replay(second));
    for (let k = 0; k < n; k++) {
      const [x, y] = [item.log[k], second.log[k]];
      assert.deepStrictEqual(y.hands, [x.hands[1], x.hands[0]]); assert.deepStrictEqual(y.board, x.board); assert.strictEqual(y.dealer, 1 - x.dealer);
    }
    const s = A.sides(second.again.gains, second.log, 0);
    assert.strictEqual(s.list.length, n);
    assert.strictEqual(s.first + s.then, item.log.slice(0, n).reduce((a, h, k) => a + h.gain[0] + second.log[k].gain[0], 0));
  }
  // the same player in both seats, playing the same way, ends exactly level
  const still = (s, me) => { while (!H.over(s)) { if (s.phase === 'show') for (const i of [0, 1]) H.act(s, i, { type: 'ready' }); else { const c = H.choices(s, s.turn); H.act(s, s.turn, { type: c.check ? 'check' : 'call' }); } } return { when: 1, me, who: 'bold', winner: s.winner, length: 10, log: copy(H.view(s, me).log) }; };
  const first = still(H.start(odds.chance(3), 0, { reveal: true }), 0), o = A.turned(first), second = still(H.start(odds.chance(9), undefined, { ...o, reveal: true }), 0);
  assert.strictEqual(A.together(A.sides(o.again.gains, second.log, 0)), 'Over both sides of these cards you are exactly level.');
  assert(!('deals' in H.view(H.start(odds.chance(9), undefined, { ...o, reveal: true }), 0)), 'the cards to come are not in what you are told');
  for (const bad of [null, {}, { when: 1 }, { when: 1, gains: ['x'] }, { when: 'a', gains: [] }]) assert(!A.isAgain(bad));
});

test('the headline follows the chips, and never praises choices that gave chips away', () => {
  const say = (winner, cards, play, lost = 0) => A.headline({ cards, play, lost }, { me: 0, winner }, 'Bold');
  assert.strictEqual(say(0, 559, 11, 200), 'You won, mostly because of the cards.');
  assert.strictEqual(say(0, 100, 300), 'You won with good choices and good cards.');
  assert.strictEqual(say(0, -100, 300), 'You won, although the cards were against you.');
  assert.strictEqual(say(1, -400, 50), 'You lost because of the cards.');
  assert.strictEqual(say(1, 300, -900), 'The cards helped you, but Bold made more of theirs.');
  assert.strictEqual(say(null, 300, -300), 'You finished level.');
});
console.log('ALL TESTS PASSED');
