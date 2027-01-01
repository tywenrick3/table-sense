// The ranking of hands and the chances, against counts that are known and deals worked out one by one
const assert = require('assert');
const odds = require('../js/odds.js');
const RANKS = 'A23456789TJQK', SUITS = 'cdhs';
const card = t => SUITS.indexOf(t[1]) * 13 + RANKS.indexOf(t[0]), cards = t => t.split(' ').map(card);
let failed = 0;
const test = (name, run) => { try { run(); console.log('ok   ' + name); } catch (err) { failed++; console.log('FAIL ' + name + '\n     ' + err.message); } };

test('every five-card hand is counted right, and there are 7,462 different ones', () => {
  const bit = Array.from({ length: 52 }, (_, c) => 1 << odds.high(c)), suit = c => Math.floor(c / 13), many = Array(9).fill(0), seen = new Set(), s = [0, 0, 0, 0];
  const deal = (from, left) => {
    if (!left) { const w = odds.worth(s[0], s[1], s[2], s[3]); many[w >> 20]++; seen.add(w); return; }
    for (let c = from; c <= 52 - left; c++) { s[suit(c)] |= bit[c]; deal(c + 1, left - 1); s[suit(c)] &= ~bit[c]; }
  };
  deal(0, 5);
  assert.deepStrictEqual(many, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
  assert.strictEqual(seen.size, 7462);
});
test('hands that are easy to get wrong', () => {
  const beats = (a, b) => assert(odds.rate(cards(a)) > odds.rate(cards(b)), `${a} should beat ${b}`), same = (a, b) => assert.strictEqual(odds.rate(cards(a)), odds.rate(cards(b)), `${a} should share with ${b}`);
  beats('6c 2d 3h 4s 5c', 'Ac 2d 3h 4s 5c'); // the ace as a one makes the lowest straight
  beats('Ac Kd Qh Js Tc', 'Kc Qd Jh Ts 9c');
  beats('Ac Kd Qh Js Tc', 'Ac 2d 3h 4s 5c');
  assert.strictEqual(odds.kind(odds.rate(cards('Kc Ad 2h 3s 4c'))), 'high'); // no straight goes round the corner
  beats('Ac Ad Kh 3s 2c', 'As Ah Qh Js Tc'); // the side card
  same('Ac Ad Kh Ks Qc 2d 3h', 'Ac Ad Kh Ks Qc Jd Jh'); // a third pair is no help
  beats('Ac Ad Kh Ks Qc 2d 2h', 'Ac Ad Kh Ks Jc 2d 2h');
  beats('7c 7d 7h Ks Kc 7s 2d', '7c 7d 7h Ks Kc Kd 2d'); // four beat a full house
  beats('Kc Kd Kh 7s 7c 7d 2h', '7c 7d 7h Kc Kd 2h 3s'); // two threes: the higher one is the three
  beats('2c 5c 9c Jc Kc Kd Kh', 'Ac Kd Qh Js Tc 2d 3h');
  beats('2c 3c 4c 5c 6c Ac Kc', 'Ac 2c 3c 4c 5c Kc Qc');
  beats('Ac 2c 3c 4c 5c Kd Kh', '7c 7d 7h 7s Kc Ad 2h');
  same('2c 3d Ts Js Qs Ks As', '4c 5d Ts Js Qs Ks As'); // playing the board
});
test('the five cards that count are the right ones, in order', () => {
  const five = t => { const b = odds.best(cards(t)); return b.kind + ' ' + b.cards.map(c => RANKS[c % 13]).join(''); };
  assert.strictEqual(five('Kh 9s Kc 9h 4d 7s 2c'), 'twopair KK997');
  assert.strictEqual(five('Ac 2d 3h 4s 5c Kd Kh'), 'straight 5432A');
  assert.strictEqual(five('7c 7d 7h Kc Kd 2h 3s'), 'full 777KK');
  assert.strictEqual(five('2c 5c 9c Jc Kc Kd Kh'), 'flush KJ952');
  const random = odds.chance(5);
  for (let n = 0; n < 2000; n++) { const s = new Set(); while (s.size < 7) s.add(Math.floor(random() * 52)); const b = odds.best([...s]); assert.strictEqual(b.cards.length, 5); assert.strictEqual(odds.rate(b.cards), b.score); assert(b.cards.every(c => s.has(c))); }
});
test('the quick way of comparing every pair at once agrees with doing it one by one', () => {
  const random = odds.chance(11);
  for (const size of [3, 4, 5]) {
    const board = []; while (board.length < size) { const c = Math.floor(random() * 52); if (!board.includes(c)) board.push(c); }
    const runs = odds.table(board, 30), w = Float64Array.from({ length: odds.COUNT }, () => random() < .3 ? random() : 0), quick = odds.against(w, runs);
    const ends = odds.finishes(board, 30);
    for (let n = 0; n < 12; n++) {
      const i = Math.floor(random() * odds.COUNT), [a, b] = odds.PAIRS[i];
      if (board.includes(a) || board.includes(b)) { assert.strictEqual(quick[i], -1); continue; }
      let win = 0, all = 0;
      for (const end of ends) {
        if (end.includes(a) || end.includes(b)) continue;
        const mine = odds.rate([a, b, ...end]);
        odds.PAIRS.forEach(([c, d], j) => { if (!w[j] || [a, b, ...end].includes(c) || [a, b, ...end].includes(d)) return; const x = odds.rate([c, d, ...end]); all += w[j]; win += mine > x ? w[j] : mine === x ? w[j] / 2 : 0; });
      }
      assert(Math.abs(quick[i] - win / all) < 1e-9, `${quick[i]} and ${win / all}`);
    }
  }
});
test('well-known chances', () => {
  const chance = (a, b, board = '') => { const r = odds.facing(cards(a), cards(b), board ? cards(board) : [], 40000); return (r.win + r.share / 2) / (r.win + r.share + r.lose); };
  const near = (x, want, by) => assert(Math.abs(x - want) < by, `${x.toFixed(3)}, not ${want}`);
  near(chance('Ac Ad', 'Kc Kd'), .82, .012);
  near(chance('Ac Kc', 'Qd Qh'), .46, .012);
  const draw = chance('Ah Kh', '2c 2d', '5h 9h Js'), outs = 1 - 30 / 45 * 29 / 44; // nine hearts and six aces or kings, and now and then two pair on the board
  assert(draw > outs && draw < outs + .02, `${draw}, against ${outs}`);
  const flush = odds.facing(cards('Ah 2h'), cards('Kc Kd'), cards('7h 8h Ks 3c')); 
  assert.strictEqual(flush.win + flush.lose + flush.share, 44);
  assert.strictEqual(flush.win, 7); // nine hearts, but the three gives them a full house and the king four of a kind
});
test('standing runs from worst to best and the sample is fair', () => {
  const runs = odds.table([], 400), all = odds.against(new Float64Array(odds.COUNT).fill(1), runs), at = odds.standing(all), of = t => at[odds.number(...cards(t))];
  assert(of('Ac Ad') > .99 && of('7c 2d') < .12 && of('Ac Kc') > .9 && of('3c 2d') < .05);
  const seen = Array(52).fill(0); odds.finishes([], 400).flat().forEach(c => seen[c]++);
  assert(Math.min(...seen) > 30 && Math.max(...seen) < 46, `${Math.min(...seen)} to ${Math.max(...seen)}`);
});
console.log(failed ? `${failed} FAILED` : 'ALL TESTS PASSED');
process.exit(failed ? 1 : 0);
