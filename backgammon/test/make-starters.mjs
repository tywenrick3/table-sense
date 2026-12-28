// Finds the ready-made positions for practice (js/starters.js): turns from games the engine
// plays against itself, where the move that looks natural (quick.js) gives away a lot.
// Each is looked at one turn deeper, and the best move has to stay clearly ahead.
// Run from the project folder:  node backgammon/test/make-starters.mjs [seconds] [seed]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), R = need('../js/rules.js'), { coach } = need('../js/coach.js'), Q = need('../js/quick.js'), T = need('../js/teach.js'), M = need('../js/moments.js');
const quick = Q.turn ? Q : Q.quick, dir = new URL('../engine/', import.meta.url), { default: init, Wildbg } = await import(new URL('wildbg_wasm.js', dir));
await init({ module_or_path: fs.readFileSync(new URL('wildbg_wasm_bg.wasm', dir)) });
const engine = new Wildbg(), seconds = Number(process.argv[2]) || 40;
let seed = Number(process.argv[3]) || 1;
const random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const die = () => 1 + Math.floor(random() * 6), ask = (p, [a, b]) => engine.analyze(p, a, b, false).moves;
// what a turn is worth after every roll of theirs and their best answer
export const deep = after => { const q = R.flip(after); let s = 0; for (let a = 1; a < 7; a++) for (let b = 1; b <= a; b++) s += (a === b ? 1 : 2) * ask(q, [a, b])[0].equity; return -s / 36; };

const found = {}, until = Date.now() + seconds * 1000;
while (Date.now() < until) {
  let pos = R.START_POSITION, first = true;
  for (let n = 0; n < 90; n++) {
    let dice = [die(), die()];
    while (first && dice[0] === dice[1]) dice = [die(), die()];
    first = false;
    const moves = ask(pos, dice).map(m => ({ ...m, position: [...m.position] }));
    const easy = moves.length > 5 && quick.turn(pos, dice).reduce((p, s) => R.applyStep(p, s), pos), slip = easy && moves.find(m => m.position.join() === easy.join());
    if (slip && moves[0].equity - slip.equity > .09 && moves[0].probabilities.win > .15 && moves[0].probabilities.win < .92) {
      const best = moves[0], next = moves.find(m => best.equity - m.equity >= .05), { title } = coach.explain(pos, best.position), lesson = T.lesson(pos, best.position, slip.position);
      const kind = lesson || 'none', most = deep(best.position);
      if (title !== 'Make a quiet move' && next && most - deep(next.position) > .035 && most - deep(slip.position) > .07) (found[kind] ||= []).push({ id: M.write(pos) + [...dice].sort((a, b) => b - a).join(''), title, cost: best.equity - slip.equity, n: moves.length, turn: n });
    }
    // mostly the best move, now and then another, so that not every game looks the same
    const pick = moves[random() < .75 ? 0 : Math.floor(random() * Math.min(4, moves.length))].position;
    if (R.checkersOff(pick) === 15) break;
    pos = R.flip(pick);
  }
}
for (const [k, l] of Object.entries(found)) { console.log(`\n${k}: ${l.length}`); const seen = {}; for (const x of l) if ((seen[x.title] = (seen[x.title] || 0) + 1) < 4) console.log(`${x.id} ${x.title} | ${x.cost.toFixed(2)} of ${x.n}, turn ${x.turn}`); }
