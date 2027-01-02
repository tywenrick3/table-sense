// odds.js — ranks poker hands, and works out how often each pair of cards wins.
// A card is a number from 0 to 51: suit * 13 + rank, where rank 0 is the ace. No screen, no network.

const odds = (() => {
  const high = c => (c % 13 + 12) % 13; // 0 for a two, 12 for an ace
  const SUIT = Uint8Array.from({ length: 52 }, (_, c) => Math.floor(c / 13)), BIT = Uint16Array.from({ length: 52 }, (_, c) => 1 << high(c));

  // For each set of ranks, as 13 bits: how many, the highest, the best five, and the top of a straight
  const MANY = new Uint8Array(8192), TOP = new Uint8Array(8192), FIVE = new Uint16Array(8192), RUN = new Uint8Array(8192);
  const keep = (m, n) => { while (MANY[m] > n) m &= m - 1; return m; };
  for (let m = 1; m < 8192; m++) {
    MANY[m] = MANY[m >> 1] + (m & 1);
    TOP[m] = 31 - Math.clz32(m);
    FIVE[m] = keep(m, 5);
    for (let h = 12; h >= 4; h--) if ((m >> h - 4 & 31) === 31) { RUN[m] = h; break; }
    if (!RUN[m] && (m & 0x100f) === 0x100f) RUN[m] = 3; // the ace also counts as one
  }

  // The best hand in five to seven cards, as a number: higher wins and equal shares. a to d are the ranks held in each suit
  const KINDS = ['high', 'pair', 'twopair', 'three', 'straight', 'flush', 'full', 'four', 'straightflush'];
  function worth(a, b, c, d) {
    const any = a | b | c | d, flush = MANY[a] > 4 ? a : MANY[b] > 4 ? b : MANY[c] > 4 ? c : MANY[d] > 4 ? d : 0;
    if (flush && RUN[flush]) return 8 << 20 | RUN[flush];
    const four = a & b & c & d;
    if (four) return 7 << 20 | TOP[four] << 4 | TOP[any & ~four];
    const two = a & b | a & c | a & d | b & c | b & d | c & d, three = a & b & c | a & b & d | a & c & d | b & c & d;
    if (three) { const t = 1 << TOP[three], rest = two & ~t; if (rest) return 6 << 20 | TOP[three] << 4 | TOP[rest]; }
    if (flush) return 5 << 20 | FIVE[flush];
    if (RUN[any]) return 4 << 20 | RUN[any];
    if (three) return 3 << 20 | TOP[three] << 13 | keep(any & ~three, 2);
    if (!two) return FIVE[any];
    const p = TOP[two], rest = two & ~(1 << p);
    if (!rest) return 1 << 20 | p << 13 | keep(any & ~two, 3);
    const q = TOP[rest];
    return 2 << 20 | p << 8 | q << 4 | TOP[any & ~(1 << p | 1 << q)];
  }
  const suits = cards => { const s = [0, 0, 0, 0]; for (const c of cards) s[SUIT[c]] |= BIT[c]; return s; };
  const rate = cards => worth(...suits(cards));
  const kind = score => KINDS[score >> 20];

  // The five cards that make the best hand, strongest part first: { kind, score, cards }
  function best(cards) {
    const score = rate(cards), name = kind(score);
    if (cards.length <= 5) return { kind: name, score, cards: order(cards, name) };
    for (let i = 0; i < cards.length; i++) {
      const less = cards.filter((_, j) => j !== i);
      if (rate(less) === score) return best(less);
    }
  }
  function order(cards, name) {
    const same = c => cards.filter(x => high(x) === high(c)).length, straight = name === 'straight' || name === 'straightflush';
    const low = straight && cards.some(c => high(c) === 12) && cards.some(c => high(c) === 0); // ace to five
    return [...cards].sort((x, y) => straight ? (low && high(y) === 12 ? -1 : high(y)) - (low && high(x) === 12 ? -1 : high(x)) : same(y) - same(x) || high(y) - high(x));
  }

  // ---- every pair of cards someone could hold: 1,326 of them, each with a number ----
  const PAIRS = [], NUMBER = new Int16Array(52 * 52).fill(-1);
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) { NUMBER[a * 52 + b] = NUMBER[b * 52 + a] = PAIRS.length; PAIRS.push([a, b]); }
  const COUNT = PAIRS.length, ONE = Uint8Array.from(PAIRS, p => p[0]), TWO = Uint8Array.from(PAIRS, p => p[1]);
  const number = (a, b) => NUMBER[a * 52 + b];

  // The same table always gives the same answer, so chance here comes from a seed
  const chance = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const seedOf = cards => cards.reduce((n, c) => Math.imul(n, 53) + c + 1 | 0, 7);

  // How every pair ranks on a full board: their numbers from worst to best, and where each group of equals ends
  function ranked(board) {
    const s = suits(board), held = new Uint8Array(52), keys = new Float64Array(COUNT);
    for (const c of board) held[c] = 1;
    let n = 0;
    const t = new Int32Array(4);
    for (let i = 0; i < COUNT; i++) {
      const a = ONE[i], b = TWO[i];
      if (held[a] || held[b]) continue;
      t[0] = s[0]; t[1] = s[1]; t[2] = s[2]; t[3] = s[3];
      t[SUIT[a]] |= BIT[a]; t[SUIT[b]] |= BIT[b];
      keys[n++] = worth(t[0], t[1], t[2], t[3]) * 2048 + i;
    }
    const sorted = keys.subarray(0, n).sort(), list = new Int16Array(n), ends = [];
    for (let i = 0; i < n; i++) {
      list[i] = sorted[i] % 2048;
      if (i && Math.floor(sorted[i] / 2048) !== Math.floor(sorted[i - 1] / 2048)) ends.push(i);
    }
    ends.push(n);
    return { list, ends };
  }

  // Ways the board can finish. With one card to come, all of them. Before that, a fair sample of about `most`
  function finishes(board, most = 120) {
    const left = [];
    for (let c = 0; c < 52; c++) if (!board.includes(c)) left.push(c);
    const need = 5 - board.length;
    if (!need) return [board];
    if (need === 1) return left.map(c => [...board, c]);
    const random = chance(seedOf(board)), out = [];
    // whole packs are shuffled and dealt out, so that every card turns up about equally often
    while (out.length < most) {
      for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
      for (let i = 0; i + need <= left.length && out.length < most; i += need) out.push([...board, ...left.slice(i, i + need)]);
    }
    return out;
  }
  const table = (board, most) => finishes(board, most).map(ranked);

  // How often each pair wins against a mix of pairs, where weights says how likely each one is. Shared pots count half.
  // Nobody can hold a card you hold, so those pairs are left out of the count
  function against(weights, runs) {
    const win = new Float64Array(COUNT), all = new Float64Array(COUNT), by = new Float64Array(52), whole = new Float64Array(52);
    for (const { list, ends } of runs) {
      by.fill(0); whole.fill(0);
      let sum = 0, total = 0;
      for (let k = 0; k < list.length; k++) { const i = list[k], w = weights[i]; if (w) { total += w; whole[ONE[i]] += w; whole[TWO[i]] += w; } }
      for (let g = 0, from = 0; g < ends.length; from = ends[g++]) {
        const to = ends[g];
        for (let k = from; k < to; k++) { const i = list[k], a = ONE[i], b = TWO[i]; win[i] += (sum - by[a] - by[b]) / 2; all[i] += total - whole[a] - whole[b] + weights[i]; }
        for (let k = from; k < to; k++) { const i = list[k], w = weights[i]; if (w) { sum += w; by[ONE[i]] += w; by[TWO[i]] += w; } }
        for (let k = from; k < to; k++) { const i = list[k], a = ONE[i], b = TWO[i]; win[i] += (sum - by[a] - by[b] + weights[i]) / 2; }
      }
    }
    for (let i = 0; i < COUNT; i++) win[i] = all[i] > 1e-12 ? win[i] / all[i] : -1; // -1: it cannot be held
    return win;
  }

  // Against several players at once. First, for each of them: how often each pair beats, and how often it ties with, what
  // they could have, for every way the board can finish. Then shared() puts any number of them together
  function lines(weights, runs) {
    const win = new Float32Array(runs.length * COUNT).fill(-1), tie = new Float32Array(runs.length * COUNT), by = new Float64Array(52), whole = new Float64Array(52);
    runs.forEach(({ list, ends }, r) => {
      const at = r * COUNT;
      by.fill(0); whole.fill(0);
      let sum = 0, total = 0;
      for (let k = 0; k < list.length; k++) { const i = list[k], w = weights[i]; if (w) { total += w; whole[ONE[i]] += w; whole[TWO[i]] += w; } }
      for (let g = 0, from = 0; g < ends.length; from = ends[g++]) {
        const to = ends[g];
        for (let k = from; k < to; k++) { const i = list[k]; win[at + i] = sum - by[ONE[i]] - by[TWO[i]]; }
        for (let k = from; k < to; k++) { const i = list[k], w = weights[i]; if (w) { sum += w; by[ONE[i]] += w; by[TWO[i]] += w; } }
        for (let k = from; k < to; k++) {
          const i = list[k], a = ONE[i], b = TWO[i], all = total - whole[a] - whole[b] + weights[i], w = win[at + i];
          if (all > 1e-12) { tie[at + i] = Math.max(0, sum - by[a] - by[b] + weights[i] - w) / all; win[at + i] = Math.max(0, w) / all; } else win[at + i] = -1;
        }
      }
    });
    return { win, tie };
  }
  // The share of the pot each pair can expect against all of them together. only: work it out for this one pair
  function shared(all, runs, only = -1) {
    const sum = new Float64Array(COUNT).fill(-1);
    for (let i = only < 0 ? 0 : only; i < (only < 0 ? COUNT : only + 1); i++) {
      let share = 0, times = 0;
      for (let r = 0, at = i; r < runs.length; r++, at += COUNT) {
        let a = 1, b = 0, c = 0, d = 0, held = true; // beats everyone, or ties with one, two or three of them
        for (const { win, tie } of all) { const w = win[at], t = tie[at]; if (w < 0) { held = false; break; } d = d * w + c * t; c = c * w + b * t; b = b * w + a * t; a *= w; }
        if (held) { share += a + b / 2 + c / 3 + d / 4; times++; }
      }
      if (times) sum[i] = share / times;
    }
    return sum;
  }

  // Where each pair stands among all of them, from 0 for the worst to 1 for the best. scores below 0 are left out
  function standing(scores) {
    const keys = new Float64Array(COUNT), out = new Float64Array(COUNT).fill(-1);
    let n = 0;
    for (let i = 0; i < COUNT; i++) if (scores[i] >= 0) keys[n++] = Math.round(scores[i] * 1e6) * 2048 + i;
    const sorted = keys.subarray(0, n).sort();
    for (let from = 0; from < n;) {
      let to = from;
      const v = Math.floor(sorted[from] / 2048);
      while (to < n && Math.floor(sorted[to] / 2048) === v) to++;
      for (let k = from; k < to; k++) out[sorted[k] % 2048] = (from + to) / 2 / n;
      from = to;
    }
    return out;
  }

  // One hand against another: every way the board can finish, or a fair sample of them before the flop
  function facing(mine, theirs, board, most = 4000) {
    const used = [...mine, ...theirs, ...board], left = [], need = 5 - board.length;
    for (let c = 0; c < 52; c++) if (!used.includes(c)) left.push(c);
    const a = suits([...mine, ...board]), b = suits([...theirs, ...board]), out = { win: 0, share: 0, lose: 0 };
    const add = l => {
      const x = [...a], y = [...b];
      for (const c of l) { x[SUIT[c]] |= BIT[c]; y[SUIT[c]] |= BIT[c]; }
      const d = worth(...x) - worth(...y);
      out[d > 0 ? 'win' : d ? 'lose' : 'share']++;
    };
    if (need === 0) add([]);
    else if (need === 1) left.forEach(c => add([c]));
    else if (need === 2) left.forEach((c, i) => left.slice(i + 1).forEach(d => add([c, d])));
    else {
      const random = chance(seedOf(used));
      for (let n = 0; n < most; n++) { for (let i = 0; i < need; i++) { const j = i + Math.floor(random() * (left.length - i)); [left[i], left[j]] = [left[j], left[i]]; } add(left.slice(0, need)); }
    }
    return out;
  }

  // The share of the pot the first hand can expect among several known hands
  function among(hands, board, most = 1500) {
    const used = [...hands.flat(), ...board], left = [], need = 5 - board.length;
    for (let c = 0; c < 52; c++) if (!used.includes(c)) left.push(c);
    const base = hands.map(h => suits([...h, ...board])), random = chance(seedOf(used));
    let share = 0, times = 0;
    const add = l => {
      const scores = base.map(b => { const s = [...b]; for (const c of l) s[SUIT[c]] |= BIT[c]; return worth(...s); }), top = Math.max(...scores);
      if (scores[0] === top) share += 1 / scores.filter(x => x === top).length;
      times++;
    };
    if (!need) add([]);
    else if (need === 1) left.forEach(c => add([c]));
    else if (need === 2) left.forEach((c, i) => left.slice(i + 1).forEach(d => add([c, d])));
    else for (let n = 0; n < most; n++) { for (let i = 0; i < need; i++) { const j = i + Math.floor(random() * (left.length - i)); [left[i], left[j]] = [left[j], left[i]]; } add(left.slice(0, need)); }
    return share / times;
  }

  return { KINDS, PAIRS, COUNT, high, number, worth, rate, kind, best, finishes, ranked, table, against, lines, shared, among, standing, facing, chance, seedOf };
})();

if (typeof module !== 'undefined') module.exports = odds;
