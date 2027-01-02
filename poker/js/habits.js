// habits.js — how each computer player bets, written down once. They play by this table, and the coach reads
// their bets by the same one, so what the coach says they might have is how they really play.
// at is where a hand stands among all those someone could hold on this board, from 0 for the worst to 1 for the best.

const habits = (() => {
  const P = {
    // calls too often, and seldom bets without a good hand
    curious: { open: .16, limp: .97, bet: .24, often: .7, bluff: .03, loose: 1.55, raise: .1, trick: .01, sizes: [[.8, .18, .02], [.8, .18, .02]] },
    // bets only with something, and gives up when pushed
    careful: { open: .24, limp: .68, bet: .26, often: .9, bluff: .02, loose: .7, raise: .17, trick: .005, sizes: [[.5, .45, .05], [.9, .1, 0]] },
    // bets a lot, often with nothing
    bold: { open: .62, limp: .8, bet: .46, often: .95, bluff: .5, loose: 1.1, raise: .3, trick: .17, sizes: [[.15, .7, .15], [.15, .7, .15]] },
    // an ordinary player: bets good hands and some bad ones, and calls about as often as it should. Strong takes you for this one
    usual: { open: .5, limp: .84, bet: .36, often: .86, bluff: .2, loose: 1, raise: .22, trick: .05, sizes: [[.45, .5, .05], [.45, .5, .05]] },
  };
  const NAMES = ['curious', 'careful', 'bold', 'strong']; // strong has no table: it weighs up every choice, see think.js
  const SHARES = [.5, 1]; // a bet of half the pot, or the whole pot. The third choice is everything
  const step = (x, soft = .035) => 1 / (1 + Math.exp(-x / soft)), top = (at, share) => step(at - (1 - share));

  // The bets a computer player chooses between, as amounts to raise to: half the pot, the pot, everything.
  // c is holdem.choices() or a step's before, with least, most, to, call and pot
  function sizes(c) {
    if (c.least === null) return [];
    const fit = x => Math.max(c.least, Math.min(c.most, x)), to = SHARES.map(k => fit(c.to + Math.round(k * (c.pot + c.call) / 10) * 10));
    return [...to.map(x => x > c.most * .75 ? c.most : x), c.most]; // nobody leaves a few chips behind
  }

  // With two or three others in the hand it takes a better one to bet or to stay, and a bluff has more people to get past
  const TIGHT = [1, 1, .82, .7], BLUFF = [1, 1, .55, .3];

  // How likely each choice is with a hand standing at `at`: { fold, stay, half, pot, all }. foes: how many others are still in
  function choose(who, at, { call, pot, street, raises, can, far, foes = 1 }) {
    const p = P[who], t = TIGHT[foes], h = foes < 2 ? p : { ...p, open: p.open * t, limp: p.limp * (1 + t) / 2, bet: p.bet * t, bluff: p.bluff * BLUFF[foes], trick: p.trick * BLUFF[foes], raise: p.raise * t, loose: p.loose * t }, less = Math.pow(.45, Math.max(0, raises - (street ? 1 : 0))); // the more raises, the better the hand it takes
    let fold = 0, raise, good;
    if (!call) { good = top(at, h.bet) * h.often; raise = good + (1 - good) * h.bluff * (1 - top(at, .6)); }
    else if (!street && !raises) { // the dealer, before anyone has raised
      good = top(at, h.open) * h.often; raise = good; fold = (1 - raise) * (1 - top(at, h.limp));
    } else {
      const price = call / (pot + call), stay = Math.min(.97, (1 - 2 * price) / (1 - price) * h.loose); // against half the pot two hands in three should stay, and against the whole pot one in two
      good = top(at, Math.min(stay, h.raise * less)) * h.often;
      raise = good + (1 - good) * h.trick * less * (1 - top(at, .6));
      fold = (1 - raise) * (1 - top(at, stay));
    }
    if (!can) { fold = fold / Math.max(1e-9, 1 - raise) || 0; raise = good = 0; } // those hands call instead
    const share = raise ? good / raise : 0, [a, b] = h.sizes, size = a.map((x, i) => raise * (x * share + b[i] * (1 - share)));
    if (far) { const less = size[2] * .97; size[1] += less; size[2] -= less; } // everything is far more than the pot: hardly anyone bets that
    return { fold, stay: 1 - raise - fold, half: size[0], pot: size[1], all: size[2] };
  }

  return { NAMES, sizes, choose };
})();

if (typeof module !== 'undefined') module.exports = habits;
