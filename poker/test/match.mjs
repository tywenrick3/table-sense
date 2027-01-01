// Two players against each other, each deal played from both seats: node poker/test/match.mjs bold,careful 2000 [seed]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
export const odds = require('../js/odds.js'), holdem = require('../js/rules.js'), habits = require('../js/habits.js'), think = require('../js/think.js');
// play(v, random) gives an action. Returns big blinds won per 100 hands by the first, and how far off that may be
export function match(a, b, deals, seed = 1) {
  const random = odds.chance(seed); let sum = 0, squares = 0;
  const hand = (players, cards, dealer) => {
    const s = holdem.start(random, dealer, { length: 10, deals: [cards] });
    while (s.phase === 'bet') { const seat = s.turn, act = players[seat](holdem.view(s, seat), random); if (!holdem.act(s, seat, act, () => {}, random)) throw new Error(`refused ${JSON.stringify(act)}`); }
    return s.show.gain;
  };
  for (let n = 0; n < deals; n++) {
    const s = new Set(); while (s.size < 9) s.add(Math.floor(random() * 52));
    const c = [...s], x = { hands: [c.slice(0, 2), c.slice(2, 4)], board: c.slice(4) }, y = { hands: [x.hands[1], x.hands[0]], board: x.board };
    const won = (hand([a, b], x, n % 2)[0] + hand([a, b], y, n % 2)[0]) / 2 / holdem.BIG * 100;
    sum += won; squares += won * won;
  }
  const mean = sum / deals;
  return { mean, off: 2 * Math.sqrt((squares / deals - mean * mean) / deals) };
}
export const habit = who => (v, random) => think.move(v, who, random, 60);
// knows the other player's habits, or takes them for someone else
export const coached = (who, most = 60) => v => { const best = think.rate(v, who, { most })[0]; return think.action(best.way, { ...holdem.choices(v, v.me), to: v.to, street: v.street }); };
const named = t => t.startsWith('coached:') ? coached(t.slice(8)) : habit(t);
if (process.argv[1].endsWith('match.mjs') && process.argv[2]) { const [a, b] = process.argv[2].split(','), t = Date.now(), r = match(named(a), named(b), Number(process.argv[3] || 1000), Number(process.argv[4] || 1)); console.log(`${a} against ${b}: ${r.mean.toFixed(0)} ± ${r.off.toFixed(0)}   ${((Date.now() - t) / 1000).toFixed(0)} s`); }
