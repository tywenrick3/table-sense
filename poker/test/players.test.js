// The four players: each has the habits it is meant to have, the coach reads them rightly, and each can be beaten in its own way.
// Small samples, so that this stays quick: match.mjs and reading.mjs take as many hands as you like
const assert = require('assert');
(async () => {
  const { odds, holdem, habits, think, habit, match } = await import('./match.mjs'), { reading } = await import('./reading.mjs'), { mistakes } = await import('./advice.mjs');
  let failed = 0;
  const test = (name, run) => { try { run(); console.log('ok   ' + name); } catch (err) { failed++; console.log('FAIL ' + name + '\n     ' + err.message); } };
  const moments = [{ call: 0, pot: 100, street: 1, raises: 0, can: true }, { call: 50, pot: 150, street: 1, raises: 1, can: true }, { call: 10, pot: 30, street: 0, raises: 0, can: true }, { call: 900, pot: 1100, street: 3, raises: 3, can: false }];

  test('every choice has a sensible chance, and they add up to one', () => {
    for (const who of ['curious', 'careful', 'bold', 'usual']) for (const m of moments) for (let at = 0; at <= 1; at += .05) {
      const c = Object.values(habits.choose(who, at, m)); assert(c.every(x => x >= 0 && x <= 1), `${who} ${at} ${c}`); assert(Math.abs(c.reduce((a, b) => a + b) - 1) < 1e-9);
      if (!m.call) assert.strictEqual(c[0], 0); if (!m.can) assert.strictEqual(c[2] + c[3] + c[4], 0);
    }
  });
  test('the habits are what they are said to be', () => {
    const mean = (who, m, pick) => { let n = 0; for (let i = 0; i < 200; i++) n += pick(habits.choose(who, (i + .5) / 200, m)); return n / 200; }, bets = c => c.half + c.pot + c.all, folds = c => c.fold;
    const [free, bet] = moments;
    assert(mean('bold', free, bets) > 1.6 * mean('usual', free, bets) * .9 && mean('bold', free, bets) > 2 * mean('careful', free, bets), 'bold bets most');
    assert(mean('curious', bet, folds) < .2 && mean('careful', bet, folds) > .45, 'curious stays and careful folds');
    const nothing = habits.choose('bold', .1, free), none = habits.choose('careful', .1, free); assert(bets(nothing) > .35 && bets(none) < .05, 'bold bets with nothing');
  });
  test('reads only what anyone at the table could know', () => {
    const random = odds.chance(6);
    for (let g = 0; g < 12; g++) {
      const s = holdem.start(random, g % 2), other = JSON.parse(JSON.stringify(s));
      for (let k = 0; k < 8 && s.phase === 'bet'; k++) {
        const seat = s.turn, v = holdem.view(s, seat), who = habits.NAMES[g % 4];
        assert(v.hands[1 - seat].every(c => c === null) && !('deck' in v));
        const w = think.read(v, 1 - seat, who, v.hands[seat], 40); let sum = 0;
        w.forEach((x, i) => { sum += x; if (x) assert(![...v.hands[seat], ...v.board].some(c => odds.PAIRS[i].includes(c))); });
        assert(Math.abs(sum - 1) < 1e-6);
        assert.deepStrictEqual(think.rate(v, who, { most: 40 }), think.rate(JSON.parse(JSON.stringify(v)), who, { most: 40 })); // asked twice, it says the same
        assert(holdem.act(s, seat, think.move(v, who, random, 40), () => {}, random));
      }
    }
  });
  test('all four can play a whole game, both ways of ending', () => {
    for (const [i, who] of habits.NAMES.entries()) for (const length of [10, 0]) {
      const random = odds.chance(20 + i), s = holdem.start(random, undefined, { length });
      for (let n = 0; n < (length ? 3000 : 400) && s.phase !== 'over'; n++) { const seat = holdem.waiting(s)[0]; assert(holdem.act(s, seat, s.phase === 'show' ? { type: 'ready' } : think.move(holdem.view(s, seat), who, random, 20), () => {}, random)); }
      if (length) assert.strictEqual(s.phase, 'over');
    }
  });
  test('nobody puts everything in for a small pot', () => {
    for (const [i, who] of habits.NAMES.entries()) {
      const random = odds.chance(40 + i); let small = 0, n = 0;
      for (let g = 0; g < 70; g++) { const s = holdem.start(random, g % 2); while (s.phase === 'bet') { const v = holdem.view(s, s.turn), c = holdem.choices(v, v.me), m = think.move(v, who, random, 20); n++; if (c.most !== null && m.to === c.most && c.most - v.to > 3 * (c.pot + c.call)) small++; holdem.act(s, s.turn, m, () => {}, random); } }
      assert(small <= n / 100, `${who}: ${small} of ${n}`);
    }
  });
  test('what the coach says comes true: a hand it gives 30% wins about 30% of the time', () => {
    for (const who of ['curious', 'careful', 'bold']) {
      const r = reading(who, 450, 3);
      assert(r.read < r.flat - .015, `${who}: reading helps too little, ${r.read.toFixed(3)} and ${r.flat.toFixed(3)}`);
      for (const b of r.bands) if (b.n > 60) assert(Math.abs(b.said - b.real) < .09, `${who}: said ${b.said.toFixed(2)}, happened ${b.real.toFixed(2)}`);
    }
  });
  test('what the coach calls a mistake costs chips, tried out with the cards that were really held', () => {
    for (const [who, hands] of [['curious', 45], ['careful', 45]]) { const { out } = mistakes(who, hands, 5, 10), mean = out.reduce((n, m) => n + m.real / m.pot, 0) / out.length; assert(out.length > 15 && mean > .05, `${who}: ${out.length} mistakes, ${mean.toFixed(2)} of the pot each`); }
  });
  test('strong beats the others', () => {
    for (const [who, seed] of [['curious', 1], ['bold', 2]]) { const r = match(habit('strong'), habit(who), 260, seed); assert(r.mean > 0, `${who}: ${r.mean.toFixed(0)} ± ${r.off.toFixed(0)}`); }
  });
  console.log(failed ? `${failed} FAILED` : 'ALL TESTS PASSED');
  process.exit(failed ? 1 : 0);
})();
