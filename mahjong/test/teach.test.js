// The lesson a review points to after a mistake.  node mahjong/test/teach.test.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failures = 0;
const assert = (ok, what) => { if (!ok) { failures++; console.log('FAIL:', what); } };
const titles = [...read('mahjong/js/lessons.js').matchAll(/^    \{ title: '((?:[^'\\]|\\.)*)'/gm)].map(m => m[1]);
const { teach } = new Function(`${['js/tiles.js', 'js/hand.js', 'js/game.js', 'mahjong/js/yaku.js', 'mahjong/js/riichi.js', 'mahjong/js/teach.js'].map(read).join('\n')}; return { teach };`)();
assert(titles.length === 20, `all the lessons were read (${titles.length})`);
for (const [title, n] of Object.entries(teach.LESSONS)) assert(titles[n - 1] === title, `lesson ${n} is ${title}, not ${titles[n - 1]}`);

const hand = 'm1 m2 m3 p5 p6 p7 s2 s3 s4 dR dR dR p9 p9'.split(' '), crowded = 'm1 m2 m5 m6 p5 p6 p8 p9 s2 s2 s5 s6 wE wE'.split(' ');
const on = (rich, why, tiles = hand, others = []) => teach.lesson({ see: { hand: tiles, melds: [], others, table: { melds: [] } } }, { said: { text: '', why } }, rich);
for (const [rich, why, want, tiles, others] of [
  [false, 'win', 'Win the round'], [true, 'riichi', 'Riichi, and the bet'], [true, 'dora', 'Dora and red fives'], [true, 'furiten', 'Furiten'], [true, 'call', 'Call it, or leave it?'], [false, 'wait', 'Choose what to wait for'],
  [true, 'risk', 'Playing safe', hand, [{ riichi: 1 }]], [true, 'risk', 'Reading their discards', hand, [{ riichi: 0 }]], [false, 'risk', 'Reading their discards', hand, [{}]],
  [true, 'set', 'You need a pattern'], [false, 'aim', 'Score the hand'], [false, 'count', 'Which shape is stronger'], [false, 'step', 'Take a turn'], [true, 'step', 'Too many pieces', crowded], [true, 'other', null],
]) assert(on(rich, why, tiles, others) === want, `${rich ? 'full riichi' : 'simple'}, ${why}: ${on(rich, why, tiles, others)}, not ${want}`);
assert(teach.lesson({ see: {} }, null, true) === null && teach.lesson({ see: {} }, { said: null }, true) === null, 'no mistake, no lesson');

// every reason the coaches give has a lesson
for (const [f, rich] of [['js/coach.js', false], ['mahjong/js/riichi-coach.js', true]]) for (const [, why] of read(f).matchAll(/costly\([^\n]*, '(\w+)'\)(?=;| :)/g)) assert(on(rich, why), `${f}: ${why} has a lesson`);
console.log(failures ? `${failures} FAILURES` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
