// drill.js — which of your mistakes to practice today. No DOM here, and nothing about any one game.
//
// A card is a moment that can be tried again: { a, w, m, s, t, d }
//   a, w, m   what the game keeps with it (a: what you played, w: when that game ended,
//             0 for a ready-made one, m: the match score)
//   s         how many times in a row you have found a good move, spread over days
//   t, d      the days you last tried it and when it comes back, counted from 1970
// They are kept under their own names, { name: card }, as ts-bg-practice. sync.js brings those of
// two devices together.

const drill = (() => {
  const GAPS = [3, 7, 21, 60], MOST = 150, ROUND = 8, ENOUGH = 5; // days until it comes back; cards kept; cards in a round; ready-made ones make up this many
  const today = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 864e5);
  const whole = n => Number.isSafeInteger(n) && n >= 0;
  const good = c => Boolean(c) && typeof c === 'object' && typeof c.a === 'string' && [c.w, c.s, c.t, c.d].every(whole);
  const tidy = all => Object.fromEntries(Object.entries(all && typeof all === 'object' && !Array.isArray(all) ? all : {}).filter(([, c]) => good(c)));

  // The newest are kept when there are too many
  const trim = all => Object.fromEntries(Object.entries(all).sort(([a, x], [b, y]) => y.w - x.w || (a < b ? -1 : 1)).slice(0, MOST));
  // New moments join; one that is there already stays as it is
  const add = (all, found) => trim({ ...Object.fromEntries(Object.entries(found).map(([k, c]) => [k, { ...c, s: 0, t: 0, d: 0 }])), ...tidy(all) });
  // how: 'found' on your own, 'hint' with one, 'missed' if you went wrong first or were shown it.
  // One that was not due yet only moves if you missed it
  function mark(card, how, day) {
    if (how === 'missed') return { ...card, s: 0, t: day, d: day + 1 };
    if (card.d > day) return card;
    const s = how === 'hint' ? card.s : Math.min(card.s + 1, GAPS.length);
    return { ...card, s, t: day, d: day + GAPS[Math.max(0, s - 1)] };
  }

  const due = (all, day) => Object.keys(all).filter(k => all[k].d <= day);
  // The names for one round: your own that are due, those you missed before first and then the newest.
  // Ready-made ones, in the order they are given, make up the number while you have few
  function round(all, ready, day) {
    const own = due(all, day).filter(k => all[k].w).sort((a, b) => (all[b].t > 0) - (all[a].t > 0) || (all[a].t ? all[a].d - all[b].d : all[b].w - all[a].w)).slice(0, ROUND);
    const more = ready.filter(k => !(all[k] && all[k].d > day) && !own.includes(k)).sort((a, b) => Boolean(all[b]) - Boolean(all[a]));
    return [...own, ...more.slice(0, Math.max(0, ENOUGH - own.length))];
  }
  // The day the next one comes back, if there is any
  const next = (all, day) => { const l = Object.values(all).map(c => c.d).filter(d => d > day); return l.length ? Math.min(...l) : null; };
  const when = (d, day) => d <= day ? 'today' : d === day + 1 ? 'tomorrow' : `in ${d - day} days`;

  return { GAPS, MOST, today, tidy, add, mark, due, round, next, when };
})();

if (typeof module !== 'undefined') module.exports = drill;
