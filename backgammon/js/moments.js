// moments.js — what practice keeps of a backgammon turn: the board before it, the roll and
// what was played, short enough to keep many of them. The cards themselves are in js/drill.js.

const moments = (() => {
  const node = typeof module !== 'undefined', A = node ? require('./analysis.js').analysis : analysis, G = node ? require('./game.js') : { BackgammonGame };
  // One letter for each point: 0 is fifteen of theirs, f is empty, u is fifteen of yours
  const write = pos => pos.map(n => (n + 15).toString(36)).join('');
  const read = text => [...text].map(c => parseInt(c, 36) - 15);
  const key = (before, dice) => write(before) + [...dice].sort((a, b) => b - a).join('');
  const open = id => ({ before: read(id.slice(0, 26)), dice: [...id.slice(26)].map(Number) });

  // Your costly turns from every game that has been reviewed (review.js keeps the engine's
  // answers): { key: { a: what you played, w: when that game ended, m: the match score } }
  function gather(games, reviews) {
    const out = {};
    for (const item of games) {
      const game = item && item.game && G.BackgammonGame.fromJSON(item.game), had = game && (reviews || {})[item.when];
      if (!Array.isArray(had) || had.length !== game.record.length || !had.every(w => w && 'gap' in w)) continue;
      const at = game.match ? i => game.matchAt(i) : null;
      for (const i of A.summary(A.turns(game.record, had, at), item.me || 0).worst) {
        const { before, after, dice } = game.record[i], m = at && at(i);
        out[key(before, dice)] = { a: write(after), w: item.when, ...(m && { m: [...m.away, m.crawford ? 1 : 0, m.stake] }) };
      }
    }
    return out;
  }
  const match = m => m ? { away: [m[0], m[1]], crawford: Boolean(m[2]), stake: m[3] } : null;

  // A move in the numbers printed on the board: one part for each checker
  // that moved, and one more where it hit something on the way
  function parts(steps, before) {
    const runs = [], seen = new Map();
    for (const { from, to } of steps) {
      const on = runs.find(r => r.to === from && before[from] !== (to !== 'off' && from > to ? -1 : 1));
      if (on) on.to = to; else runs.push({ from, to });
    }
    for (const { from, to } of runs) { const name = `${from % 25 ? from : 'bar'} ${to === 0 || to === 'off' ? 'off' : `to ${to}`}`; seen.set(name, (seen.get(name) || 0) + 1); }
    return [...seen].map(([name, n]) => name + (n > 1 ? ` ×${n}` : ''));
  }
  const move = (steps, before) => parts(steps, before).join(', ');

  return { parts, move, write, read, key, open, gather, match };
})();

if (typeof module !== 'undefined') module.exports = moments;
