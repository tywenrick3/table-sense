// think.js — reads what the others could have from how they bet, and plays for the computer.
// Uses only what the player to move could know: their cards, the board and the bets. No screen, no network.

const think = (() => {
  const need = (name, file) => typeof globalThis[name] !== 'undefined' ? globalThis[name] : require(file);
  const O = typeof odds !== 'undefined' ? odds : need('odds', './odds.js'), R = typeof holdem !== 'undefined' ? holdem : need('holdem', './rules.js'), H = typeof habits !== 'undefined' ? habits : need('habits', './habits.js');
  const EVEN = new Float64Array(O.COUNT).fill(1);
  const WAYS = ['fold', 'stay', 'half', 'pot', 'all'];

  // A board looked at once: how it can finish, and where every hand stands on it. The last few are kept
  const boards = new Map();
  function board(cards, most = 150) {
    const key = `${[...cards].sort((a, b) => a - b)}/${most}`;
    if (!boards.has(key)) {
      const runs = O.table(cards, most), even = O.against(EVEN, runs);
      boards.set(key, { runs, even, at: O.standing(even) });
      if (boards.size > 12) boards.delete(boards.keys().next().value);
    }
    return boards.get(key);
  }

  // What habits.js needs to know about a moment in the game
  const moment = (c, raises) => ({ call: c.call, pot: c.pot, street: c.street, raises, can: c.least !== null, far: c.most !== null && c.most - c.to > 3 * (c.pot + c.call) });
  const wayOf = (kind, to, c) => kind === 'fold' ? 'fold' : kind === 'check' || kind === 'call' ? 'stay' : to >= c.most ? 'all' : (() => { const [half, pot] = H.sizes(c); return Math.abs(to - half) <= Math.abs(to - pot) ? 'half' : 'pot'; })();
  const allowed = b => { const s = { ...b, phase: 'bet' }, c = R.choices(s, s.turn); return { ...c, to: b.to, street: b.street }; };

  // ---- what a player does with every hand they could hold: a list of chances for each way ----
  // c: the choices, as allowed() gives them. theirs: how likely each hand is for the other player, as strong sees it
  function plan(who, c, place, theirs, most) {
    const look = board(place.board, most), { at } = look, out = Object.fromEntries(WAYS.map(w => [w, new Float64Array(O.COUNT)])), m = moment(c, place.raises);
    if (who !== 'strong') {
      for (let i = 0; i < O.COUNT; i++) if (at[i] >= 0) { const h = H.choose(who, at[i], m); for (const w of WAYS) out[w][i] = h[w]; }
      return out;
    }
    const worth = values(c, place, theirs, 'usual', null, most).filter(x => x.way !== 'all' || !m.far), even = .035 * (c.pot + c.call); // choices worth about the same are made about as often
    for (let i = 0; i < O.COUNT; i++) {
      if (at[i] < 0) continue;
      const top = Math.max(...worth.map(x => x.value[i])), share = worth.map(x => Math.exp((x.value[i] - top) / even)), all = share.reduce((a, b) => a + b);
      worth.forEach((x, k) => { out[x.way][i] = share[k] / all; });
    }
    return out;
  }

  // What each choice is worth with every hand, in chips more than folding. It looks one bet ahead: who would
  // fold, who would stay, and how often each hand wins against those who stay. mine: how likely each of my own hands looks to them
  function values(c, place, theirs, who, mine, most) {
    const { runs, at } = board(place.board, most), { stacks, bets, me, them } = place, left = Math.min(stacks[me], stacks[them]) > 0;
    // with cards still to come a hand is worth a little less than its chance of winning, and less again out of turn
    const keeps = !left || place.street === 3 ? 1 : place.dealer === me ? .97 : .91, now = O.against(theirs, runs), stay = c.call >= stacks[me] ? 1 : keeps, out = [];
    let usually = null;
    if (!c.check) out.push({ way: 'fold', value: new Float64Array(O.COUNT) });
    out.push({ way: 'stay', value: now.map(x => x * stay * (c.pot + c.call) - c.call), chance: now });
    if (c.least !== null) H.sizes(c).forEach((to, k, list) => {
      if (list.indexOf(to) !== k) return; // the same bet again
      const pay = to - bets[me], ask = Math.min(to - bets[them], stacks[them]), pot = c.pot + pay, all = to >= c.most, rest = new Float64Array(O.COUNT);
      const next = { call: ask, check: false, pot, to, street: place.street, least: !all && stacks[them] > ask ? Math.min(to + Math.max(R.BIG, to - c.to), bets[them] + stacks[them], bets[me] + stacks[me]) : null };
      next.most = next.least === null ? null : Math.min(bets[them] + stacks[them], bets[me] + stacks[me]);
      const after = { ...place, me: them, them: me, raises: place.raises + 1, stacks: stacks.map((x, i) => i === me ? x - pay : x), bets: bets.map((x, i) => i === me ? to : x) };
      // strong takes a bet to mean a better hand, as it does when the bet is really made
      const seen = who === 'strong' && mine ? narrow(mine.slice(), (usually = usually || plan('usual', c, place, null, most))[wayOf('raise', to, c)]) : mine;
      const { fold } = plan(who, next, after, seen, most);
      let go = 0, sum = 0;
      for (let i = 0; i < O.COUNT; i++) if (theirs[i]) { go += theirs[i] * fold[i]; rest[i] = theirs[i] * (1 - fold[i]); sum += theirs[i]; }
      const folds = go / (sum || 1), then = O.against(rest, runs);
      out.push({ way: WAYS[k + 2], to, folds, chance: then, value: then.map(x => folds * c.pot + (1 - folds) * (Math.max(0, x) * (all ? 1 : keeps) * (pot + ask) - pay)) });
    });
    return out;
  }

  // Change how likely each hand is, after one more bet
  function narrow(w, chances) { let sum = 0; for (let i = 0; i < O.COUNT; i++) { w[i] *= chances[i] + 1e-4; sum += w[i]; } for (let i = 0; i < O.COUNT; i++) w[i] /= sum || 1; return w; }
  function without(w, cards) { const gone = new Set(cards), out = new Float64Array(O.COUNT); let sum = 0; for (let i = 0; i < O.COUNT; i++) if (!gone.has(O.PAIRS[i][0]) && !gone.has(O.PAIRS[i][1])) { out[i] = w[i]; sum += w[i]; } return out.map(x => x / (sum || 1)); }

  // Every bet of this hand gone over again. Gives two things for each of the two players still in: what the coach
  // makes of them (real: by the way they truly play) and what anyone would (usual)
  function follow(v, whos, most = 150) {
    const n = v.stacks.length, real = Array.from({ length: n }, () => EVEN.slice()), usual = Array.from({ length: n }, () => EVEN.slice());
    let street = -1, raises = 0;
    for (const { seat, kind, to, before } of R.steps(v)) {
      if (before.street !== street) { street = before.street; raises = 0; }
      if (kind !== 'fold') {
        const c = allowed(before), way = wayOf(kind, to, c), them = other(before, seat), place = { ...before, me: seat, them, raises };
        narrow(real[seat], plan(whos[seat] || 'usual', c, place, without(usual[them], before.board), most)[way]);
        narrow(usual[seat], plan('usual', c, place, null, most)[way]);
      }
      if (kind === 'bet' || kind === 'raise') raises++;
    }
    return { real, usual, raises: v.street === street ? raises : 0 };
  }
  const other = (v, seat) => { const l = v.stacks.map((_, i) => i).filter(i => i !== seat && R.live(v, i)); return l.find(i => v.stacks[i] > 0) ?? l[0]; };

  // How likely each pair of cards is for one seat, for someone holding `mine`. The weights add up to 1
  const read = (v, seat, who, mine = [], most = 150) => without(follow(v, Object.assign([], { [seat]: who }), most).real[seat], [...mine, ...v.board]);

  // What a way of playing means here
  function action(way, c) {
    if (way === 'fold') return { type: c.check ? 'check' : 'fold' };
    if (way === 'stay') return { type: c.check ? 'check' : 'call' };
    return { type: 'raise', to: H.sizes(c)[WAYS.indexOf(way) - 2] };
  }

  const at = (v, seat, raises) => ({ board: v.board, street: v.street, stacks: v.stacks, bets: v.bets, dealer: v.dealer, me: seat, them: other(v, seat), raises });

  // A computer player's move
  function move(v, who, random = Math.random, most = 150) {
    const c = { ...R.choices(v, v.me), to: v.to, street: v.street }, { usual, raises } = follow(v, [], most), place = at(v, v.me, raises);
    const chances = plan(who, c, place, without(usual[place.them], v.board), most), i = O.number(...v.hands[v.me]);
    let r = random();
    for (const way of WAYS) if ((r -= chances[way][i]) < 0) return action(way, c);
    return action('stay', c);
  }

  // What each choice is worth against one player, best first. tilt: take them to hold better (above 0) or worse hands than their bets say
  function rate(v, who, { most = 150, tilt = 0 } = {}) {
    const c = { ...R.choices(v, v.me), to: v.to, street: v.street }, them = other(v, v.me), { real, usual, raises } = follow(v, Object.assign([], { [them]: who }), most), place = at(v, v.me, raises);
    const w = without(real[them], [...v.hands[v.me], ...v.board]), stand = board(v.board, most).at, i = O.number(...v.hands[v.me]);
    if (tilt) for (let k = 0; k < O.COUNT; k++) w[k] *= Math.exp(tilt * (stand[k] - .5));
    return values(c, place, w, who, without(usual[v.me], v.board), most).map(x => ({ way: x.way, to: x.to, folds: x.folds, value: x.value[i], chance: x.chance && x.chance[i] })).sort((a, b) => b.value - a.value);
  }

  // ---- for the coach ----
  // Four plain groups. Before the flop by the two cards, and after it by what they make with the board
  const GROUPS = ['strong', 'fair', 'hoping', 'nothing'];
  function group(pair, cards, stand) {
    const [a, b] = pair.map(O.high);
    if (!cards.length) return a === b ? 0 : Math.min(a, b) >= 8 ? 1 : Math.max(a, b) >= 8 ? 2 : 3; // a pair, two cards from ten up, one of them, neither
    const ranks = cards.map(O.high), top = Math.max(...ranks), { kind, cards: five } = O.best([...pair, ...cards]), level = O.KINDS.indexOf(kind);
    const own = five.some(c => pair.includes(c)), hits = [a, b].filter(x => ranks.includes(x)), over = a === b && a > top;
    const made = own && level > 2 && !(cards.length > 3 && kind === O.best(cards).kind) ? 2 : a === b ? (over ? 2 : 1) : hits.length > 1 || hits.includes(top) ? 2 : hits.length ? 1 : 0;
    if (made) return made > 1 && stand >= .7 ? 0 : 1;
    return cards.length < 5 && draws([...pair, ...cards], cards) ? 2 : 3;
  }
  // Four to a flush, or to a straight open at both ends, with a card of their own in it
  function draws(all, cards) {
    const suit = c => Math.floor(c / 13), four = [0, 1, 2, 3].some(s => all.filter(c => suit(c) === s).length === 4 && cards.filter(c => suit(c) === s).length < 4);
    if (four) return true;
    const bits = l => l.reduce((m, c) => m | 1 << O.high(c), 0), mine = bits(all), theirs = bits(cards);
    for (let low = 0; low <= 8; low++) { const run = 15 << low; if ((mine & run) === run && (theirs & run) !== run) return true; }
    return false;
  }
  // The cards that would put you ahead of most of what they could have, by what they make: [{ kind, cards }]
  function helpers(v, w) {
    if (!v.board.length || v.board.length > 4) return null;
    const mine = v.hands[v.me], i = O.number(...mine), ahead = cards => O.against(w, [O.ranked(cards)])[i], now = ahead(v.board), seen = [...mine, ...v.board], was = O.best(seen), out = [];
    if (now >= .5) return [];
    for (let c = 0; c < 52; c++) {
      if (seen.includes(c)) continue;
      const next = O.best([...seen, c]);
      if (O.KINDS.indexOf(next.kind) <= O.KINDS.indexOf(was.kind) || ahead([...v.board, c]) < .55) continue;
      const same = out.find(x => x.kind === next.kind);
      if (same) same.cards.push(c); else out.push({ kind: next.kind, cards: [c] });
    }
    return out.sort((a, b) => b.cards.length - a.cards.length);
  }

  // Everything the coach needs about one choice, worked out three times: with their hands as their bets say, a bit
  // better (high) and a bit worse (low). value, chance and folds are lists in that order: [as read, better, worse]
  const TILTS = [0, 1.2, -1.2];
  function study(v, who, { most = 150 } = {}) {
    const c = { ...R.choices(v, v.me), to: v.to, street: v.street }, them = other(v, v.me), { real, usual, raises } = follow(v, Object.assign([], { [them]: who }), most), place = at(v, v.me, raises);
    const read = without(real[them], [...v.hands[v.me], ...v.board]), me = without(usual[v.me], v.board), stand = board(v.board, most).at, i = O.number(...v.hands[v.me]);
    const ways = TILTS.map(t => values(c, place, read.map((x, k) => x * Math.exp(t * (stand[k] - .5))), who, me, most));
    const list = ways[0].map((x, k) => ({ way: x.way, to: x.to, folds: ways.map(w => w[k].folds), value: ways.map(w => w[k].value[i]), chance: x.chance && ways.map(w => w[k].chance[i]) }));
    const groups = [0, 0, 0, 0], squares = new Float64Array(169), room = new Float64Array(169), gone = new Set([...v.hands[v.me], ...v.board]);
    O.PAIRS.forEach((p, k) => {
      if (p.some(x => gone.has(x))) return;
      const [x, y] = p.map(O.high).sort((m, n) => n - m), same = Math.floor(p[0] / 13) === Math.floor(p[1] / 13), cell = same ? (12 - x) * 13 + 12 - y : (12 - y) * 13 + 12 - x; // one suit above the diagonal
      groups[group(p, v.board, stand[k])] += read[k]; squares[cell] += read[k]; room[cell]++;
    });
    const thick = Array.from(squares, (x, k) => room[k] ? x / room[k] : 0), top = Math.max(...thick);
    return { c, last: v.street === 3 && v.dealer === v.me, pot: c.pot, call: c.call, list: list.sort((a, b) => b.value[0] - a.value[0]), chance: list.find(x => x.way === 'stay').chance, groups, chart: thick.map(x => Math.round(x / top * 100) / 100), helps: helpers(v, read), stand: stand[i] };
  }

  return { WAYS, GROUPS, board, plan, follow, read, rate, study, group, move, action };
})();

if (typeof module !== 'undefined') module.exports = think;
