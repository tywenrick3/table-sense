// Three or four players at one table, every deal played once from each seat: node poker/test/table.mjs strong,curious,careful,bold 300 [seed]
// coached: in front of a name is someone who follows the coach's first advice against the others. Big blinds won per 100 hands, and how far off that may be
import { odds, holdem, think, habit } from './match.mjs';
export const coached = (whos, most = 60) => v => { const best = think.rate(v, whos, { most })[0]; return think.action(best.way, { ...holdem.choices(v, v.me), to: v.to, street: v.street }); };
export function table(names, deals, seed = 1) {
  const random = odds.chance(seed), n = names.length, won = names.map(() => [0, 0]), whos = names.map(x => x.replace('coached:', ''));
  let slow = 0, moves = 0, time = 0, met = 0, stay = names.map(() => [0, 0]);
  for (let d = 0; d < deals; d++) {
    const set = new Set(); while (set.size < n * 2 + 5) set.add(Math.floor(random() * 52));
    const c = [...set], hands = names.map((_, i) => c.slice(i * 2, i * 2 + 2)), board = c.slice(n * 2), got = names.map(() => 0);
    for (let turn = 0; turn < n; turn++) { // who sits where
      const at = names.map((_, i) => (i + turn) % n), s = holdem.start(random, d % n, { players: n, deals: [{ hands, board }] }), sits = at.map(k => whos[k]);
      const play = at.map(k => names[k].startsWith('coached:') ? coached(sits) : habit(names[k]));
      while (s.phase === 'bet') { const seat = s.turn, t = performance.now(), a = play[seat](holdem.view(s, seat), random), took = performance.now() - t; moves++; time += took; slow = Math.max(slow, took); if (!s.street) { stay[at[seat]][1]++; if (a.type !== 'fold') stay[at[seat]][0]++; } if (!holdem.act(s, seat, a, () => {}, random)) throw new Error(`refused ${JSON.stringify(a)}`); }
      if (s.show.open.length) met += s.show.open.length;
      s.show.gain.forEach((g, i) => { got[at[i]] += g; });
    }
    got.forEach((g, i) => { const x = g / n / holdem.BIG * 100; won[i][0] += x; won[i][1] += x * x; });
  }
  return { won: won.map(([a, b]) => { const mean = a / deals; return { mean, off: 2 * Math.sqrt((b / deals - mean * mean) / deals) }; }), stay: stay.map(([a, b]) => a / b), met: met / deals / n, time: time / moves, slow };
}
if (process.argv[1].endsWith('table.mjs') && process.argv[2]) {
  const names = process.argv[2].split(','), r = table(names, Number(process.argv[3] || 200), Number(process.argv[4] || 1));
  console.log(names.map((x, i) => `${x} ${r.won[i].mean.toFixed(0)} ± ${r.won[i].off.toFixed(0)}, stays ${(r.stay[i] * 100).toFixed(0)}%`).join('   '), `  shown hands per deal ${r.met.toFixed(2)}, ${r.time.toFixed(0)} ms a move, slowest ${r.slow.toFixed(0)}`);
}
