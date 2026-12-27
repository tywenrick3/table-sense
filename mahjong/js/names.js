// names.js — what a review calls each choice in mahjong, how accurate a game was, and the bird
// that game was like. It works from the choices in analysis.js. No DOM here.
//
//   Best       the choice the coach would make, or one that does just as well
//   Good, Slip, Mistake, Blunder   by the points given away, see weigh() in analysis.js
//   The names stop at Best: nobody sees enough of the tiles for one to be brilliant.
//   A turn with nothing to choose, or where it made no difference, has no name.

const names = (() => {
  const BY_GRADE = { best: 'good', fine: 'slip', mistake: 'mistake', blunder: 'blunder' };
  const one = t => !t || t.decided ? null : t.grade === 'best' && (t.cost < 5 || analysis.same(t.a, t.best.a)) ? 'best' : BY_GRADE[t.grade];

  // The choice you got most right: the best one that beat the next by most. The tile that wins is not a choice to be proud of
  function proudest(list, turns, rich) {
    return turns.map((t, i) => i).filter(i => list[i] === 'best' && turns[i].gap >= analysis.clear(rich) && !['ron', 'tsumo'].includes(analysis.type(turns[i].a))).sort((a, b) => turns[b].gap - turns[a].gap)[0];
  }
  // How many of each, without the two names this game does not use
  function tally(list) {
    const { brilliant, great, ...rest } = gamecard.tally(list);
    return rest;
  }
  // How close your choices were to the best, 0 to 100. Those that could change nothing do not count
  function accuracy(turns, rich) {
    const l = turns.filter(t => t && !t.decided).map(t => 100 * Math.exp(-t.cost / (analysis.clear(rich) * 1.5)));
    return l.length < gamecard.ENOUGH ? null : Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  }
  // list is the names of your own choices, and low the lowest you stood
  const bird = (list, low, won, rounds) => gamecard.bird(list, { won, low, beaten: .3, quick: 10 * rounds, long: 20 * rounds, many: rounds }); // a round has about 16 choices
  return { one, proudest, tally, accuracy, bird };
})();
