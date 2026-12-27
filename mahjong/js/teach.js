// teach.js — the lesson that covers a mistake, for the review. It is null unless one lesson clearly fits.

const teach = (() => {
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'Take a turn': 3, 'Win the round': 5, 'Score the hand': 7, 'You need a pattern': 10, 'Riichi, and the bet': 11, 'Dora and red fives': 12, 'Furiten': 13, 'Playing safe': 14, 'Which shape is stronger': 16, 'Too many pieces': 17, 'Call it, or leave it?': 18, 'Choose what to wait for': 19, 'Reading their discards': 20 };
  const BY = { win: 'Win the round', call: 'Call it, or leave it?', riichi: 'Riichi, and the bet', dora: 'Dora and red fives', furiten: 'Furiten', wait: 'Choose what to wait for' };

  // How many parts the hand has: sets, pairs, and pairs of neighbours. More than five is too many
  function parts(hand, called) {
    const c = countTiles(hand.map(plain)), of = (suit, n) => c[suit + n] || 0;
    let n = called;
    for (const t of Object.keys(c)) if (isHonor(t) && c[t] > 1) n++;
    for (const s of 'mps') {
      const left = [0, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => of(s, k)), 0, 0];
      for (let k = 1; k < 10; k++) while (left[k] > 0) { // the longest part that starts here, a run before a pair
        if (left[k + 1] && left[k + 2] && k < 8) { left[k]--; left[k + 1]--; left[k + 2]--; n++; }
        else if (left[k] > 1) { left[k] -= Math.min(3, left[k]); n++; }
        else if (left[k + 1] && k < 9) { left[k]--; left[k + 1]--; n++; }
        else if (left[k + 2] && k < 8) { left[k]--; left[k + 2]--; n++; }
        else left[k] = 0;
      }
    }
    return n;
  }

  // step is the choice (analysis.js) and t what weigh() said of it
  function lesson(step, t, rich) {
    if (!t || !t.said) return null;
    const { why } = t.said, { see } = step;
    if (BY[why]) return BY[why];
    if (why === 'risk') return rich && see.others.some(o => o.riichi) ? 'Playing safe' : 'Reading their discards';
    if (why === 'set' || why === 'aim') return rich ? 'You need a pattern' : 'Score the hand';
    if (why !== 'step' && why !== 'count') return null;
    if (parts(see.hand, (rich ? see.melds : see.table.melds).length) > 5) return 'Too many pieces';
    return why === 'count' ? 'Which shape is stronger' : 'Take a turn';
  }

  return { LESSONS, lesson, parts };
})();
