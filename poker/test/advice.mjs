// When the coach finds a mistake, was it one? Each hand is stopped there and finished many times both ways, with what
// each player really held, and the two are compared. node poker/test/advice.mjs curious 400 [seed] [times] [most]
// With most, it stops after that many mistakes, and deals the other player a new hand each time from those that fit their bets.
// That takes longer, and tells whether each single mistake was one
import { createRequire } from 'module';
import { odds, holdem, think, habit } from './match.mjs';
const coach = createRequire(import.meta.url)('../js/coach.js');
// Finish a hand from here, with new cards to come. Gives what seat 0 ends up with
function finish(s, first, who, random, likely) {
  const t = JSON.parse(JSON.stringify({ ...s, log: s.log.slice(-1) }));
  if (likely) { let r = random(), i = 0; while (i < odds.COUNT - 1 && (r -= likely[i]) >= 0) i++; t.hands[1] = [...odds.PAIRS[i]]; }
  const used = new Set([...t.hands.flat(), ...t.board]), left = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) left.push(c);
  for (let i = t.board.length; i < 5; i++) t.deck[i] = left.splice(Math.floor(random() * left.length), 1)[0];
  holdem.act(t, 0, first, () => {}, random);
  while (t.phase === 'bet') holdem.act(t, t.turn, think.move(holdem.view(t, t.turn), t.turn ? who : 'strong', random, 20), () => {}, random);
  return t.stacks[0];
}
const act = (x, m) => m.way === 'fold' ? { type: 'fold' } : m.way === 'stay' ? { type: x.c.check ? 'check' : 'call' } : { type: 'raise', to: m.to };
// Gives each mistake it found: { what, lost: what the coach said at the least, real, off }
export function mistakes(who, hands, seed = 1, times = 24, most = 0) {
  const random = odds.chance(seed), out = []; let n = 0, good = 0, close = 0;
  for (let g = 0; g < hands && !(most && out.length >= most); g++) {
    const s = holdem.start(random, g % 2);
    while (s.phase === 'bet') {
      const v = holdem.view(s, s.turn);
      if (s.turn === 0) {
        const x = think.study(v, who, { most: 60 }), c = holdem.choices(v, 0), r = random(); n++;
        // someone who does not know much: a bit of everything
        const bets = x.list.filter(m => coach.kind(m) === 'bet' && m.way !== 'all'), a = r < .3 && bets.length ? act(x, bets[Math.floor(random() * bets.length)]) : r < .45 && !c.check ? { type: 'fold' } : { type: c.check ? 'check' : 'call' };
        const said = coach.judge(v, a, x, who), { best, near } = coach.weigh(x, who);
        if (near) close++;
        if (said && said.symbol === '✓') good++; else if (said) {
          const other = act(x, best), likely = most ? think.read(v, 1, who, v.hands[0], 60) : null, d = Array.from({ length: times }, () => { const k = Math.floor(random() * 1e9); return finish(s, other, who, odds.chance(k), likely) - finish(s, a, who, odds.chance(k), likely); });
          const mean = d.reduce((p, q) => p + q) / times;
          out.push({ what: `${a.type} for ${coach.kind(best)}`, street: v.street, symbol: said.symbol, chance: x.chance[0], real: mean, off: 2 * Math.sqrt(d.reduce((p, q) => p + (q - mean) ** 2, 0)) / times, pot: x.pot + x.call });
        }
        holdem.act(s, 0, a, () => {}, random);
      } else holdem.act(s, 1, think.move(v, who, random, 60), () => {}, random);
    }
  }
  return { n, good, close, out };
}
if (process.argv[1].endsWith('advice.mjs')) {
  const [who, hands, seed = 1, times = 24, most = 0] = process.argv.slice(2), { n, good, close, out } = mistakes(who, Number(hands), Number(seed), Number(times), Number(most));
  console.log(JSON.stringify({ who, n, good, close, out }));
}
