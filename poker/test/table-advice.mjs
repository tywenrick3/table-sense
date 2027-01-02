// Is the coach right at a bigger table? When it finds a mistake, the hand is stopped there and finished many times both ways.
// The others are dealt new hands each time, from those that fit their bets. node poker/test/table-advice.mjs 4 30 [seed] [times]
import { createRequire } from 'module';
import { odds, holdem, think, habits } from './match.mjs';
const coach = createRequire(import.meta.url)('../js/coach.js');
const act = (x, m) => m.way === 'fold' ? { type: 'fold' } : m.way === 'stay' ? { type: x.c.check ? 'check' : 'call' } : { type: 'raise', to: m.to };
function finish(s, first, whos, random, likely) {
  const t = JSON.parse(JSON.stringify({ ...s, log: s.log.slice(-1) })), used = new Set([...t.hands[0], ...t.board]);
  for (const [seat, w] of likely) for (;;) { let r = random(), i = 0; while (i < odds.COUNT - 1 && (r -= w[i]) >= 0) i++; const p = odds.PAIRS[i]; if (!p.some(c => used.has(c))) { t.hands[seat] = [...p]; p.forEach(c => used.add(c)); break; } }
  const left = []; for (let c = 0; c < 52; c++) if (!used.has(c)) left.push(c);
  for (let i = t.board.length; i < 5; i++) t.deck[i] = left.splice(Math.floor(random() * left.length), 1)[0];
  holdem.act(t, 0, first, () => {}, random);
  while (t.phase === 'bet') holdem.act(t, t.turn, think.move(holdem.view(t, t.turn), t.turn ? whos[t.turn] : 'strong', random, 16), () => {}, random);
  return t.stacks[0];
}
export function mistakes(players, want, seed = 1, times = 100) {
  const random = odds.chance(seed), out = []; let n = 0, good = 0, close = 0;
  for (let g = 0; out.length < want && g < 3000; g++) {
    const names = [...habits.NAMES].sort(() => random() - .5), whos = [null, ...names.slice(0, players - 1)], s = holdem.start(random, g % players, { players });
    while (s.phase === 'bet') {
      const v = holdem.view(s, s.turn);
      if (s.turn === 0) {
        const x = think.study(v, whos, { most: 60 }), c = holdem.choices(v, 0), r = random(), bets = x.list.filter(m => coach.kind(m) === 'bet' && m.way !== 'all'); n++;
        const a = r < .3 && bets.length ? act(x, bets[Math.floor(random() * bets.length)]) : r < .5 && !c.check ? { type: 'fold' } : { type: c.check ? 'check' : 'call' }, said = coach.judge(v, a, x, whos), { best, near } = coach.weigh(x, whos);
        if (near) close++;
        if (said && said.symbol === '✓') good++; else if (said && random() < .5) {
          const likely = x.foes.map(f => [f.seat, think.read(v, f.seat, whos, v.hands[0], 60)]), d = Array.from({ length: times }, () => { const k = Math.floor(random() * 1e9); return finish(s, act(x, best), whos, odds.chance(k), likely) - finish(s, a, whos, odds.chance(k), likely); }), mean = d.reduce((p, q) => p + q) / times;
          out.push({ what: `${a.type} for ${coach.kind(best)}`, street: v.street, foes: x.foes.length, chance: x.chance[0], real: mean, off: 2 * Math.sqrt(d.reduce((p, q) => p + (q - mean) ** 2, 0)) / times, pot: x.pot + x.call });
        }
        holdem.act(s, 0, a, () => {}, random);
      } else holdem.act(s, s.turn, think.move(v, whos[s.turn], random, 60), () => {}, random);
    }
  }
  return { n, good, close, out };
}
if (process.argv[1].endsWith('table-advice.mjs')) { const [p, w, s, t] = process.argv.slice(2).map(Number), r = mistakes(p, w, s || 1, t || 100), unfair = r.out.filter(m => m.real + m.off < 0), by = {};
  for (const m of r.out) { const b = by[`${m.what}, street ${m.street}, ${m.foes} others`] = by[`${m.what}, street ${m.street}, ${m.foes} others`] || [0, 0]; b[0]++; b[1] += m.real / m.pot; }
  console.log(`${r.n} choices, ${r.good} praised, ${r.close} close. ${r.out.length} mistakes tried: ${unfair.length} clearly unfair, ${r.out.filter(m => m.real - m.off > 0).length} clearly right, worth ${(r.out.reduce((n, m) => n + m.real / m.pot, 0) / r.out.length).toFixed(2)} of the pot`); for (const [k, [n, x]] of Object.entries(by).sort()) console.log(`  ${k}: ${n}, ${(x / n).toFixed(2)}`); for (const m of unfair) console.log('  UNFAIR', JSON.stringify(m)); }
