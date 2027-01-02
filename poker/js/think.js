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
  const moment = (c, place) => ({ call: c.call, pot: c.pot, street: c.street, raises: place.raises, foes: place.foes.length, can: c.least !== null, far: c.most !== null && c.most - c.to > 3 * (c.pot + c.call) });
  const wayOf = (kind, to, c) => kind === 'fold' ? 'fold' : kind === 'check' || kind === 'call' ? 'stay' : to >= c.most ? 'all' : (() => { const [half, pot] = H.sizes(c); return Math.abs(to - half) <= Math.abs(to - pot) ? 'half' : 'pot'; })();
  const allowed = b => { const s = { ...b, phase: 'bet' }, c = R.choices(s, s.turn); return { ...c, to: b.to, street: b.street }; };
  const foesOf = (v, seat) => v.stacks.map((_, i) => i).filter(i => i !== seat && R.live(v, i));
  // Will this seat act last from now on? Then it sees what everyone else does first
  const isLast = ({ me, foes, dealer, stacks }) => { const n = stacks.length, turn = i => (i - dealer - 1 + n) % n; return foes.every(i => !stacks[i] || turn(i) < turn(me)); };

  // ---- what a player does with every hand they could hold: a list of chances for each way ----
  // c: the choices, as allowed() gives them. know: how likely each hand is for every other seat, as strong sees it.
  // only: one pair of cards, if the others do not matter
  function plan(who, c, place, know, most, only = -1) {
    const look = board(place.board, most), { at } = look, out = Object.fromEntries(WAYS.map(w => [w, new Float64Array(O.COUNT)])), m = moment(c, place), from = only < 0 ? 0 : only, to = only < 0 ? O.COUNT : only + 1;
    if (who !== 'strong') {
      for (let i = from; i < to; i++) if (at[i] >= 0) { const h = H.choose(who, at[i], m); for (const w of WAYS) out[w][i] = h[w]; }
      return out;
    }
    const worth = values(c, place, know, USUAL, null, most, { only }).filter(x => x.way !== 'all' || !m.far), even = .035 * (c.pot + c.call); // choices worth about the same are made about as often
    for (let i = from; i < to; i++) {
      if (at[i] < 0) continue;
      const top = Math.max(...worth.map(x => x.value[i])), share = worth.map(x => Math.exp((x.value[i] - top) / even)), all = share.reduce((a, b) => a + b);
      worth.forEach((x, k) => { out[x.way][i] = share[k] / all; });
    }
    return out;
  }
  const USUAL = ['usual', 'usual', 'usual', 'usual'];

  // How each of the others would answer once I have paid `pay` and the bet stands at `to`: [{ ask, fold }], where ask is
  // what staying would cost them, and fold how often they give up each hand, or null if they have nothing to decide
  function answers(c, place, to, pay, whos, know, most, way) {
    const { stacks, bets, me, foes } = place, bet = way !== 'stay', pot = c.pot + pay, full = i => bets[i] + stacks[i];
    const now = { ...place, raises: place.raises + (bet ? 1 : 0), stacks: stacks.map((x, i) => i === me ? x - pay : x), bets: bets.map((x, i) => i === me ? x + pay : x), put: place.put.map((x, i) => i === me ? x + pay : x) };
    let seen = null;
    return foes.map(k => {
      const ask = Math.max(0, Math.min(to - bets[k], stacks[k]));
      if (!ask) return { ask, fold: null };
      const others = [me, ...foes.filter(i => i !== k)], next = { call: ask, check: false, pot, to, street: place.street, least: to < c.most && stacks[k] > ask ? Math.min(to + Math.max(R.BIG, to - c.to), full(k), Math.max(...others.map(full))) : null };
      next.most = next.least === null ? null : Math.min(full(k), Math.max(...others.map(full)));
      const who = whos[k] === 'strong' && !bet ? 'usual' : whos[k] || 'usual';
      // strong takes a bet to mean a better hand, as it does when the bet is really made
      if (who === 'strong' && !seen) seen = know.map((w, i) => i === me ? narrow(w.slice(), (know.usually = know.usually || plan('usual', c, place, null, most))[wayOf('raise', to, c)]) : w);
      return { ask, fold: plan(who, next, { ...now, me: k, foes: others }, seen, most).fold };
    });
  }

  // What each choice is worth with every hand, in chips more than folding. It looks one bet ahead: who would
  // fold, who would stay, and how often each hand wins against those who stay. theirs: how likely each hand is for every
  // other seat. know: the same for all seats as the whole table sees it, which is what strong goes by.
  // only: one pair of cards, if the others do not matter. kept: answers worked out before, which depend on nothing in theirs
  function values(c, place, theirs, whos, know, most, { only = -1, kept = [] } = {}) {
    const { runs } = board(place.board, most), { stacks, me, foes, put } = place, left = stacks[me] > 0 && foes.some(i => stacks[i] > 0), one = foes.length === 1;
    // with cards still to come a hand is worth a little less than its chance of winning, and less again out of turn
    const keeps = !left || place.street === 3 ? 1 : isLast(place) ? .97 : .91, out = [], none = new Float64Array(O.COUNT);
    if (!c.check) out.push({ way: 'fold', value: none });
    const way = (name, to, pay, k, all) => {
      kept[k] = kept[k] || answers(c, place, to, pay, whos, know, most, name);
      const said = kept[k].map(({ ask, fold }, f) => {
        const w = theirs[foes[f]];
        if (!fold) return { ask, folds: 0, rest: w };
        const rest = new Float64Array(O.COUNT); let go = 0, sum = 0;
        for (let i = 0; i < O.COUNT; i++) if (w[i]) { go += w[i] * fold[i]; rest[i] = w[i] * (1 - fold[i]); sum += w[i]; }
        return { ask, folds: go / (sum || 1), rest };
      });
      // everyone who might stay, in every combination: each gets a bit in a number
      const sets = 1 << foes.length, shares = [], each = one ? null : said.map(s => O.lines(s.rest, runs)), share = set => shares[set] || (shares[set] = one ? O.against(said[0].rest, runs) : O.shared(each.filter((_, f) => set >> f & 1), runs, only));
      const value = new Float64Array(O.COUNT), chance = new Float64Array(O.COUNT), keep = all ? 1 : keeps, folds = said.reduce((n, s) => n * s.folds, 1), from = only < 0 ? 0 : only, end = only < 0 ? O.COUNT : only + 1;
      const add = (list, amount, sure) => { for (let i = from; i < end; i++) list[i] += amount * (sure ? Math.max(0, sure[i]) : 1); };
      for (let set = 0; set < sets; set++) {
        const p = said.reduce((n, s, f) => n * (set >> f & 1 ? 1 - s.folds : s.folds), 1);
        if (p < 1e-6) continue;
        // the pot in layers, one for each amount someone is in for: see pots() in rules.js
        const paid = put.map((x, i) => { const f = foes.indexOf(i); return i === me ? x + pay : f >= 0 && set >> f & 1 ? x + said[f].ask : x; }), mine = paid[me];
        const levels = [...new Set([mine, ...foes.filter((_, f) => set >> f & 1).map(i => Math.min(mine, paid[i]))])].sort((a, b) => a - b);
        let low = 0;
        for (const high of levels) {
          const amount = paid.reduce((n, x) => n + Math.min(x, high) - Math.min(x, low), 0), rivals = foes.reduce((n, i, f) => set >> f & 1 && paid[i] >= high ? n | 1 << f : n, 0);
          if (rivals) add(value, p * amount * keep, share(rivals)); else add(value, p * amount);
          low = high;
        }
        if (set) add(chance, name === 'stay' ? p : p / (1 - folds), share(set)); else if (name === 'stay') add(chance, p);
      }
      add(value, -pay);
      if (one) { const s = share(1); for (let i = from; i < end; i++) if (s[i] < 0) chance[i] = -1; }
      out.push({ way: name, ...(name !== 'stay' && { to, folds }), chance, value });
    };
    way('stay', c.to, c.call, 0, c.call >= stacks[me]);
    if (c.least !== null) H.sizes(c).forEach((to, k, list) => { if (list.indexOf(to) === k) way(WAYS[k + 2], to, to - place.bets[me], k + 1, to >= c.most); }); // not the same bet twice
    return out;
  }

  // Change how likely each hand is, after one more bet
  function narrow(w, chances) { let sum = 0; for (let i = 0; i < O.COUNT; i++) { w[i] *= chances[i] + 1e-4; sum += w[i]; } for (let i = 0; i < O.COUNT; i++) w[i] /= sum || 1; return w; }
  function without(w, cards) { const gone = new Set(cards), out = new Float64Array(O.COUNT); let sum = 0; for (let i = 0; i < O.COUNT; i++) if (!gone.has(O.PAIRS[i][0]) && !gone.has(O.PAIRS[i][1])) { out[i] = w[i]; sum += w[i]; } return out.map(x => x / (sum || 1)); }

  // Every bet of this hand gone over again. Gives two things for every seat: what the coach makes of them (real: by the
  // way they truly play) and what anyone would (usual). Hands already begun are kept, so each bet is only read once
  const begun = new Map();
  function follow(v, whos, most = 150) {
    const { acts, ...hand } = v.hand, key = JSON.stringify([hand, v.round, whos, most]), same = (a, b) => a.length <= b.length && a.every((x, i) => `${x}` === `${b[i]}`);
    let was = begun.get(key);
    if (!was || !same(was.acts, acts) || !was.board.every((c, i) => c === v.board[i])) {
      const n = v.stacks.length;
      was = { acts: [], board: [], real: Array.from({ length: n }, () => EVEN.slice()), usual: Array.from({ length: n }, () => EVEN.slice()), street: -1, raises: 0 };
    }
    const { real, usual } = was;
    for (const { seat, kind, to, before } of was.acts.length < acts.length ? R.steps(v).slice(was.acts.length) : []) {
      if (before.street !== was.street) { was.street = before.street; was.raises = 0; }
      if (kind !== 'fold') {
        const c = allowed(before), way = wayOf(kind, to, c), place = { ...before, me: seat, foes: foesOf(before, seat), raises: was.raises }, who = whos[seat] || 'usual';
        narrow(real[seat], plan(who, c, place, who === 'strong' ? usual.map(w => without(w, before.board)) : null, most)[way]);
        narrow(usual[seat], plan('usual', c, place, null, most)[way]);
      }
      if (kind === 'bet' || kind === 'raise') was.raises++;
    }
    was.acts = acts.map(a => [...a]); was.board = [...v.board];
    begun.delete(key); begun.set(key, was);
    if (begun.size > 4) begun.delete(begun.keys().next().value);
    return { real, usual, raises: v.street === was.street ? was.raises : 0 };
  }
  // one name for everyone, or a list by seat
  const each = (v, who) => Array.isArray(who) ? who : v.stacks.map(() => who);

  // How likely each pair of cards is for one seat, for someone holding `mine`. The weights add up to 1
  const read = (v, seat, who, mine = [], most = 150) => without(follow(v, Array.isArray(who) ? who : Object.assign([], { [seat]: who }), most).real[seat], [...mine, ...v.board]);

  // What a way of playing means here
  function action(way, c) {
    if (way === 'fold') return { type: c.check ? 'check' : 'fold' };
    if (way === 'stay') return { type: c.check ? 'check' : 'call' };
    return { type: 'raise', to: H.sizes(c)[WAYS.indexOf(way) - 2] };
  }

  const at = (v, seat, raises) => ({ board: v.board, street: v.street, stacks: v.stacks, bets: v.bets, put: v.put, dealer: v.dealer, me: seat, foes: foesOf(v, seat), raises });
  const quick = (v, most) => foesOf(v, v.me).length > 1 ? Math.min(most, 90) : most; // against several it has more to work out, so it looks at fewer ways the board can finish

  // A computer player's move
  function move(v, who, random = Math.random, most = 150) {
    const c = { ...R.choices(v, v.me), to: v.to, street: v.street }, few = quick(v, most), { usual, raises } = follow(v, [], few), place = at(v, v.me, raises), i = O.number(...v.hands[v.me]);
    const chances = plan(who, c, place, who === 'strong' ? usual.map(w => without(w, v.board)) : null, few, i);
    let r = random();
    for (const way of WAYS) if ((r -= chances[way][i]) < 0) return action(way, c);
    return action('stay', c);
  }

  // What someone knows at this moment, ready for values(). theirs(tilt): take everyone to hold better (above 0) or worse
  // hands than their bets say
  function known(v, whos, most) {
    const c = { ...R.choices(v, v.me), to: v.to, street: v.street }, { real, usual, raises } = follow(v, whos, most), place = at(v, v.me, raises), mine = [...v.hands[v.me], ...v.board];
    const read = real.map((w, i) => place.foes.includes(i) ? without(w, mine) : null), stand = board(v.board, most).at, know = usual.map(w => without(w, v.board));
    return { c, place, read, stand, know, i: O.number(...v.hands[v.me]), theirs: t => t ? read.map(w => w && w.map((x, k) => x * Math.exp(t * (stand[k] - .5)))) : read };
  }

  // What each choice is worth, best first. who: how the others play, one name for all of them or a list by seat
  function rate(v, who, { most = 150, tilt = 0 } = {}) {
    const whos = each(v, who), { c, place, know, i, theirs } = known(v, whos, quick(v, most));
    return values(c, place, theirs(tilt), whos, know, quick(v, most), { only: i }).map(x => ({ way: x.way, to: x.to, folds: x.folds, value: x.value[i], chance: x.chance && x.chance[i] })).sort((a, b) => b.value - a.value);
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
  function helpers(v, list) {
    if (!v.board.length || v.board.length > 4) return null;
    const mine = v.hands[v.me], i = O.number(...mine), ahead = cards => { const runs = [O.ranked(cards)]; return list.length < 2 ? O.against(list[0], runs)[i] : O.shared(list.map(w => O.lines(w, runs)), runs, i)[i]; }, now = ahead(v.board), seen = [...mine, ...v.board], was = O.best(seen), out = [];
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
    const whos = each(v, who), few = quick(v, most), { c, place, read, stand, know, i, theirs } = known(v, whos, few), { foes } = place, kept = [];
    const ways = TILTS.map(t => values(c, place, theirs(t), whos, know, few, { only: i, kept }));
    const list = ways[0].map((x, k) => ({ way: x.way, to: x.to, folds: ways.map(w => w[k].folds), value: ways.map(w => w[k].value[i]), chance: x.chance && ways.map(w => w[k].chance[i]) }));
    const mine = new Set([...v.hands[v.me], ...v.board]), level = v.put[v.me] + c.call, pot = v.put.reduce((n, x) => n + Math.min(x, level), 0); // what you can win: no more from anyone than you put in
    const could = foes.map(seat => ({ seat, who: whos[seat] || 'usual', ...shape(read[seat], v.board, stand, mine) })), helps = foes.length > 1 && c.call === 0 && !v.board.length ? null : helpers(v, foes.map(f => read[f]));
    return { c, last: v.street === 3 && isLast(place), pot, call: c.call, list: list.sort((a, b) => b.value[0] - a.value[0]), chance: list.find(x => x.way === 'stay').chance, foes: could, groups: could[0].groups, chart: could[0].chart, helps, stand: stand[i] };
  }
  // What one player could have, in the four groups and as the chart of every hand
  function shape(read, cards, stand, gone) {
    const groups = [0, 0, 0, 0], squares = new Float64Array(169), room = new Float64Array(169);
    O.PAIRS.forEach((p, k) => {
      if (p.some(x => gone.has(x))) return;
      const [x, y] = p.map(O.high).sort((m, n) => n - m), same = Math.floor(p[0] / 13) === Math.floor(p[1] / 13), cell = same ? (12 - x) * 13 + 12 - y : (12 - y) * 13 + 12 - x; // one suit above the diagonal
      groups[group(p, cards, stand[k])] += read[k]; squares[cell] += read[k]; room[cell]++;
    });
    const thick = Array.from(squares, (x, k) => room[k] ? x / room[k] : 0), top = Math.max(...thick);
    return { groups, chart: thick.map(x => Math.round(x / top * 100) / 100) };
  }

  return { WAYS, GROUPS, board, plan, follow, read, rate, study, group, move, action };
})();

if (typeof module !== 'undefined') module.exports = think;
