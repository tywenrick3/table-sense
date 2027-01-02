// node poker/test/table.test.js — what hands are called, the counters, the bets offered and what is said
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const R = 'A23456789TJQK', S = 'cdhs', card = t => S.indexOf(t[1]) * 13 + R.indexOf(t[0]), cards = t => t.split(' ').map(card);
const odds = require('../js/odds.js'), holdem = require('../js/rules.js'), draw = require('../js/draw.js'), talk = require('../js/talk.js'), coach = require('../js/coach.js'), habits = require('../js/habits.js');
const test = (name, fn) => { fn(); console.log('ok  ', name); };

test('every kind of hand has its name', () => {
  for (const [t, name] of [['Kh 9s 7c 4d 2s', 'king high'], ['Kh Ks 7c 4d 2s', 'a pair of kings'], ['6h 6s 7c 4d 2s', 'a pair of sixes'], ['Kh Ks 9c 9d 2s', 'two pair, kings and nines'], ['6h 6s 6c 9d 2s', 'three sixes'], ['5h 4s 3c 2d As', 'a straight up to a five'],
    ['8h 7s 6c 5d 4s', 'a straight up to an eight'], ['Ah Ks Qc Jd Ts', 'a straight up to an ace'], ['Ah 9h 7h 4h 2h', 'a flush, ace high'], ['Kh Ks Kd 9d 9s', 'a full house, kings and nines'], ['6h 6s 6c 6d 2s', 'four sixes'], ['9h 8h 7h 6h 5h', 'a straight flush up to a nine'], ['Ah Kh Qh Jh Th', 'a royal flush']])
    assert.strictEqual(talk.called(odds.best(cards(t))), name);
});
test('the counters add up to the amount, and an amount always looks the same', () => {
  const worth = svg => 100 * (svg.match(/Z" fill="#22304a" stroke="#f5eedf"/g) || []).length + 50 * (svg.match(/Z" fill="#e0ab4a"/g) || []).length + 10 * (svg.match(/Z" fill="#f5eedf" stroke="#22304a"/g) || []).length;
  for (const n of [10, 20, 50, 60, 180, 760, 990, 1000, 2000]) { assert.strictEqual(worth(draw.counters(n)), n); assert.strictEqual(draw.counters(n), draw.counters(n)); }
  assert.strictEqual(draw.counters(0), ''); assert.strictEqual(worth(draw.counters(5)), 10); assert.strictEqual(worth(draw.counters(1005)), 1000);
});

// play.js as the page has it, without a page
const box = { console, URLSearchParams, location: { search: '' }, holdem, odds, habits, talk, draw, coach, lake: { scene: () => '' }, brain: {}, shell: { start() {}, hold: false, said: 'x', duel: { net: null } }, document: { addEventListener() {}, body: { classList: { toggle() {} } }, getElementById: () => ({ value: 'careful', innerHTML: '', querySelector: () => ({}) }), querySelector: () => ({ value: '2', addEventListener() {} }) }, chips: n => n.toLocaleString('en') };
vm.runInNewContext(`${fs.readFileSync(path.join(__dirname, '../js/play.js'), 'utf8')}\nthis.game = game;`, box);
const { game, shell } = box, plain = x => JSON.parse(JSON.stringify(x)), offered = s => { const v = holdem.view(s, s.turn); return plain(game.bets(v, holdem.choices(v, v.me))); };

test('the bets offered are allowed, each different, and named for what they are', () => {
  const s = holdem.start(odds.chance(1), 0);
  assert.deepStrictEqual(offered(s), [['Half the pot', 40], ['The pot', 60], ['All in', 1000]]);
  const random = odds.chance(9), seen = new Set();
  for (let g = 0; g < 400; g++) {
    const t = holdem.start(random, g % 2, { length: 0 });
    for (let n = 0; n < 200 && t.phase !== 'over'; n++) {
      if (t.phase === 'show') { holdem.act(t, 0, { type: 'ready' }, () => {}, random); holdem.act(t, 1, { type: 'ready' }, () => {}, random); continue; }
      const c = holdem.choices(t, t.turn), list = offered(t), to = list.map(x => x[1]);
      assert.strictEqual(new Set(to).size, to.length); assert.strictEqual(new Set(list.map(x => x[0])).size, list.length); assert.strictEqual(list.length > 0, c.least !== null);
      assert(to.every((x, k) => x >= c.least && x <= c.most && (list[k][0] !== 'The pot' || x === t.to + Math.round((c.pot + c.call) / 10) * 10) && (list[k][0] !== 'Half the pot' || x === t.to + Math.round((c.pot + c.call) / 20) * 10))); list.forEach(x => seen.add(x[0]));
      const r = random(), a = to.length && r < .45 ? { type: 'raise', to: to[Math.floor(random() * to.length)] } : c.check ? { type: 'check' } : r < .6 ? { type: 'fold' } : { type: 'call' };
      assert(holdem.act(t, t.turn, a, () => {}, random));
    }
  }
  assert.deepStrictEqual([...seen].sort(), ['All in', 'All they have', 'Half the pot', 'The pot']);
});
test('the end of a hand is told rightly from either side', () => {
  const play = (hands, board, acts, me) => { const s = holdem.start(odds.chance(1), 0, { deals: [{ hands: hands.map(cards), board: cards(board) }] }); for (const a of acts) assert(holdem.act(s, s.turn, a)); return game.ended(holdem.view(s, me)); };
  const call = { type: 'call' }, check = { type: 'check' }, down = [call, ...Array(7).fill(check)], B = 'Qh 9c 9d 4s 2c';
  assert.strictEqual(play(['Kh Ks', 'Qc Jd'], B, down, 0), 'You win the 40 in the pot with two pair, kings and nines. Careful has two pair, queens and nines.');
  assert.strictEqual(play(['Kh Ks', 'Qc Jd'], B, down, 1), 'Careful wins the 40 in the pot with two pair, kings and nines. You have two pair, queens and nines.');
  assert.strictEqual(play(['Ah 7s', 'Kc 7d'], B, down, 0), 'You win the 40 in the pot with a pair of nines. Careful has the same. The highest card that differs decides it.');
  assert.strictEqual(play(['Ah Ks', 'Ac Kd'], B, down, 0), 'You both have a pair of nines, so you share the pot.');
  assert.strictEqual(play(['Ah Ks', 'Ac Kd'], B, [{ type: 'fold' }], 0), 'You fold, and Careful takes the 30 in the pot.');
  assert.strictEqual(play(['Ah Ks', 'Ac Kd'], B, [{ type: 'fold' }], 1), 'Careful folds, and you take the 30 in the pot.');
});
test('their cards are never in what is drawn before they are turned up', () => {
  const random = odds.chance(4);
  for (let g = 0; g < 200; g++) {
    const s = holdem.start(random, g % 2);
    while (s.phase === 'bet') {
      const html = game.draw.call({ ...game, draw: talk.draw }, holdem.view(s, 0), {}) || '';
      if (!s.open) for (const c of s.hands[1]) assert(!html.includes(`data-card="${c}"`));
      const k = holdem.choices(s, s.turn); holdem.act(s, s.turn, random() < .3 && k.least ? { type: 'raise', to: k.least } : k.check ? { type: 'check' } : { type: 'call' });
    }
  }
});
test('once nobody can bet, both hands are in the view before the board is finished', () => {
  const s = holdem.start(odds.chance(3), 0), seen = [];
  holdem.act(s, 0, { type: 'raise', to: 1000 });
  holdem.act(s, 1, { type: 'call' }, e => { const v = holdem.view(s, 0); assert(holdem.check(JSON.parse(JSON.stringify(v)))); seen.push([e.type, v.hands[1][0] !== null]); });
  assert.deepStrictEqual(seen, [['act', false], ['board', true], ['board', true], ['board', true], ['show', true]]);
});
console.log('ALL TESTS PASSED');
