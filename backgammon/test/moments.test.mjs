// What practice keeps of a turn, and the ready-made positions, against the engine.  Run:  node backgammon/test/moments.test.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), R = need('../js/rules.js'), { coach } = need('../js/coach.js'), { quick } = need('../js/quick.js'), { analysis } = need('../js/analysis.js'), { BackgammonGame } = need('../js/game.js'), M = need('../js/moments.js'), starters = need('../js/starters.js');
const dir = new URL('../engine/', import.meta.url), { default: init, Wildbg } = await import(new URL('wildbg_wasm.js', dir));
await init({ module_or_path: fs.readFileSync(new URL('wildbg_wasm_bg.wasm', dir)) });
const engine = new Wildbg();
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL:', m); } };

const S = R.START_POSITION, off = S.map((n, i) => i === 6 ? 15 : i === 0 ? -15 : 0);
ok(M.read(M.write(S)).join() === S.join() && M.read(M.write(off)).join() === off.join() && M.write(off).length === 26, 'a board can be written and read back');
ok(M.key(S, [1, 3]) === M.key(S, [3, 1]) && M.open(M.key(S, [1, 3])).dice.join() === '3,1', 'the same roll either way round');

// a game, reviewed: the costly turns of one player
const game = new BackgammonGame({ match: { to: 5, score: [1, 0] } });
const ask = (p, [a, b]) => engine.analyze(p, a, b, false).moves.map(m => ({ ...m, position: [...m.position] }));
for (let i = 0; i < 400 && game.phase !== 'over'; i++) {
  if (game.phase === 'roll') game.roll();
  else if (game.phase === 'move') { const o = game.options(); if (o.length) game.play(o[i % o.length].from, o[i % o.length].to); else game.finish(); }
  else break;
}
const { record } = game, weighed = record.map(r => analysis.weigh(r, ask(r.before, r.dice))), item = { when: 77, game: game.toJSON(), me: 1 };
const found = M.gather([item], { 77: weighed }), names = Object.keys(found), at = game.match ? i => game.matchAt(i) : null, worst = analysis.summary(analysis.turns(record, weighed, at), 1).worst;
ok(record.length > 10 && worst.length > 2 && names.length === worst.length && worst.every(i => found[M.key(record[i].before, record[i].dice)].a === M.write(record[i].after)), `the costly turns of the one who played: ${names.length} of ${record.length}`);
ok(names.every(k => found[k].w === 77 && (!game.match || M.match(found[k].m).away.length === 2)), 'with the game and the score');
ok(!Object.keys(M.gather([item], {})).length && !Object.keys(M.gather([item], { 77: weighed.slice(1) })).length && !Object.keys(M.gather([null, {}], null)).length, 'nothing from a game that was not reviewed');

// the ready-made ones
ok(starters.length >= 20 && new Set(starters).size === starters.length, 'enough, and no two the same');
const titles = new Set();
for (const id of starters) {
  const { before, dice } = M.open(id), mine = before.reduce((a, n) => a + Math.max(0, n), 0), theirs = -before.reduce((a, n) => a + Math.min(0, n), 0);
  ok(M.key(before, dice) === id && mine <= 15 && theirs <= 15 && mine > 0 && theirs > 0, `${id} is a position`);
  const moves = ask(before, dice), easy = quick.turn(before, dice).reduce((p, s) => R.applyStep(p, s), before), slip = moves.find(m => m.position.join() === easy.join()), { title } = coach.explain(before, moves[0].position);
  titles.add(title);
  ok(analysis.bad({ grade: coach.gradeOf(moves[0].equity - slip.equity) }), `${id}: the natural move is a mistake`);
  ok(title !== 'Make a quiet move' && !/engine/.test(coach.hint(before, moves[0].position).text), `${id}: the coach can say why`);
}
ok(titles.size >= 12, `many different ideas: ${titles.size}`);
console.log(bad ? `${bad} FAILED` : 'ALL TESTS PASSED');
process.exit(bad ? 1 : 0);
