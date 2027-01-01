// Is the coach right about what they could have? When it says a hand wins 30% of the time, does it?
// node poker/test/reading.mjs bold 300 [seed]
import { odds, holdem, think, habit } from './match.mjs';
export function reading(who, hands, seed = 1, other = 'usual') {
  const random = odds.chance(seed), bands = Array.from({ length: 5 }, () => [0, 0, 0]); let n = 0, flat = 0, read = 0, slow = 0, time = 0;
  for (let g = 0; g < hands; g++) {
    const s = holdem.start(random, g % 2, { length: 10 });
    while (s.phase === 'bet') {
      const v = holdem.view(s, s.turn);
      if (s.turn === 0 && s.street) {
        const t = performance.now(), w = think.read(v, 1, who, v.hands[0], 60), { runs, even } = think.board(v.board, 60), mine = odds.number(...v.hands[0]), said = odds.against(w, runs)[mine], took = performance.now() - t;
        const r = odds.facing(s.hands[0], s.hands[1], s.board), real = (r.win + r.share / 2) / (r.win + r.share + r.lose), b = bands[Math.min(4, Math.floor(said * 5))];
        n++; flat += (even[mine] - real) ** 2; read += (said - real) ** 2; b[0]++; b[1] += said; b[2] += real; time += took; slow = Math.max(slow, took);
      }
      holdem.act(s, s.turn, habit(s.turn ? who : other)(v, random), () => {}, random);
    }
  }
  return { n, flat: Math.sqrt(flat / n), read: Math.sqrt(read / n), bands: bands.map(([k, a, b]) => ({ n: k, said: a / k, real: b / k })), time: time / n, slow };
}
if (process.argv[1].endsWith('reading.mjs')) {
  const who = process.argv[2], r = reading(who, Number(process.argv[3] || 300), Number(process.argv[4] || 1)), pc = x => (x * 100).toFixed(0);
  console.log(`${who}: ${r.n} moments, typical miss ${pc(r.flat)} from the cards alone, ${pc(r.read)} with their bets read. Said / happened: ${r.bands.map(b => `${pc(b.said)}/${pc(b.real)} (${b.n})`).join('  ')}. ${r.time.toFixed(0)} ms, slowest ${r.slow.toFixed(0)}`);
}
