// node poker/test/coach.test.js — what the coach shows and says
const assert = require('assert'), O = require('../js/odds.js'), R = require('../js/rules.js'), T = require('../js/think.js'), C = require('../js/coach.js'), H = require('../js/habits.js');
const K = 'A23456789TJQK', card = t => 'cdhs'.indexOf(t[1]) * 13 + K.indexOf(t[0]), cards = t => t ? t.split(' ').map(card) : [];
const test = (name, fn) => { fn(); console.log('ok  ', name); };
const at = (mine, theirs, board, acts) => { const s = R.start(O.chance(1), 0, { deals: [{ hands: [cards(mine), cards(theirs)], board: cards(board) }] }); for (const a of acts) assert(R.act(s, s.turn, typeof a === 'number' ? { type: 'raise', to: a } : { type: a })); return R.view(s, 0); };
const B = 'Ks 2d 9h 4c 7s', flop = (mine, board = B, bet = 40) => at(mine, 'Qc Jd', board, ['call', 'check', bet]);

test('hands go in the group a person would put them in', () => {
  const g = (pair, board, stand = .9) => T.GROUPS[T.group(cards(pair), cards(board), stand)], F = 'Ks 9h 4d';
  for (const [pair, want] of [['Kd 3c', 'strong'], ['Ac Ad', 'strong'], ['9c 9d', 'strong'], ['Kd 9c', 'strong'], ['9c 3d', 'fair'], ['Qc Qd', 'fair'], ['4c As', 'fair'], ['Qd Jc', 'nothing'], ['Ac 2c', 'nothing']]) assert.strictEqual(g(pair, F), want, pair);
  assert.strictEqual(g('As 3s', 'Ks 9s 4d'), 'hoping'); assert.strictEqual(g('Tc 8c', '9h 7d 2s'), 'hoping'); assert.strictEqual(g('As 3s', 'Ks 9s 4d 2h 2c'), 'nothing'); // the cards are all out
  assert.strictEqual(g('Ac 3d', 'Ks Kh 4d'), 'nothing'); // the pair belongs to everyone
  assert.strictEqual(g('Kd 3c', 'Kh 9h 4h 2h', .5), 'fair'); // top pair, but anyone with a heart beats it
  assert.deepStrictEqual(['5c 5d', 'Ac Td', 'Ac 9d', '9c 2d'].map(p => T.group(cards(p), [], 0)), [0, 1, 2, 3]);
});
test('the cards that help are counted as a person would count them', () => {
  const help = (mine, board) => Object.fromEntries(T.study(flop(mine, board), 'careful', { most: 60 }).helps.map(h => [h.kind, h.cards.length]));
  assert.strictEqual(help('As 7s', 'Ks 2s Qd 4c 7h').flush, 9); assert.strictEqual(help('Tc 8d', '9h 7s 2c Kd Kh').straight, 8);
  const v = flop('As 7s', 'Ks 2s Qd 4c 7h'), x = T.study(v, 'careful'); assert(/^\w+ of the 47 cards you can’t see would put you ahead: nine for a flush/.test(C.helped(v, x)), C.helped(v, x));
});
test('the price is right', () => {
  const v = flop('As 7s'), x = T.study(v, 'bold'); assert.strictEqual(x.call, 40); assert.strictEqual(x.pot, 80); assert.strictEqual(C.reading(v, x).need, 34); // 40 of 120
});
test('the plain cases come out plainly', () => {
  const says = (v, who) => C.advice(v, T.study(v, who), who), bad = says(flop('3c 5d', 'Ks Qd 9h 4c 7s', 80), 'careful');
  assert.strictEqual(bad.title, 'Fold'); const good = says(flop('Kc Kd', B), 'curious'); assert(/Raise|Bet/.test(good.title + good.text), JSON.stringify(good));
  const v = flop('Kc Kd', B), x = T.study(v, 'curious'); assert(/\?/.test(C.judge(v, { type: 'fold' }, x, 'curious').symbol));
});
test('over many hands: everything adds up, nothing odd is said, and no secret is given away', () => {
  const random = O.chance(5); let n = 0;
  for (let g = 0; g < 48; g++) {
    const who = H.NAMES[g % 4], s = R.start(random, g % 2);
    while (s.phase === 'bet') {
      const v = R.view(s, s.turn);
      if (s.turn === 0) {
        const other = { ...JSON.parse(JSON.stringify(s)), hands: [s.hands[0], []], deck: [...s.board] }, x = T.study(v, who, { most: 40 }), r = C.reading(v, x), c = R.choices(v, 0); n++;
        assert(!('deck' in v) && v.hands[1].every(k => k === null) && other);
        assert(Math.abs(x.groups.reduce((a, b) => a + b) - 1) < 1e-6);
        if (v.street < 3) assert.strictEqual(r.rows.reduce((a, l) => a + l[2], 0), 100); else assert(x.groups[2] === 0);
        const acts = [...(c.check ? [] : [{ type: 'fold' }]), { type: c.check ? 'check' : 'call' }, ...x.list.filter(m => m.to).map(m => ({ type: 'raise', to: m.to }))], judged = acts.map(a => C.judge(v, a, x, who));
        assert(judged.some(j => j && j.symbol === '✓'), 'something is always right');
        const { best, near } = C.weigh(x, who), a = C.advice(v, x, who); if (!near) assert.strictEqual(a.title, C.label(x, best));
        if (near) { const i = acts.findIndex(y => C.kind(near) === (y.type === 'fold' ? 'fold' : y.to ? 'bet' : 'stay') && (!y.to || y.to === near.to)); assert(!judged[i] || judged[i].symbol !== '??', 'what it calls fine it does not call costly'); }
        assert(best.way !== 'all' || x.c.most - x.c.to <= 2 * (x.pot + x.call), 'never everything for a small pot');
        const words = JSON.stringify([a, r, judged, C.question(v, who), C.shown(r, x, who, 40), C.shown(r, x, who, null)]); assert(!/undefined|NaN|\[object|null times|\d\.\d/.test(words.replace(/left:|width:/g, '')), words);
      }
      R.act(s, s.turn, T.move(v, s.turn ? who : 'usual', random, 40), () => {}, random);
    }
  }
  assert(n > 60);
});
test('your guesses are summed up once there are eight', () => {
  assert.strictEqual(C.guessing(Array(7).fill([50, 40])), ''); assert.strictEqual(C.guessing(Array(8).fill([50, 40])), 'Your last 8 guesses were 10 away on average, mostly too high.');
  assert.strictEqual(C.guessing(Array.from({ length: 8 }, (_, i) => i % 2 ? [50, 40] : [30, 40])), 'Your last 8 guesses were 10 away on average.');
});
console.log('ALL TESTS PASSED');
