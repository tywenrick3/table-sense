// teach.js — the lesson that covers a mistake, for the review. It is null unless one lesson clearly fits.

const teach = (() => {
  const C = typeof module !== 'undefined' ? require('./coach.js') : coach;
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'Which two cards to play': 7, 'Cards that help you': 9, 'How often must you win?': 10, 'Why you bet': 11, 'Bluffing': 12 };

  // t is the choice as analysis.js weighed it, and street 0 to 3
  function lesson({ x, best, mine }, street) {
    const [b, m] = [C.kind(best), C.kind(mine)], chance = x.chance[0];
    if (b !== 'bet' && m !== 'bet') { // call or fold
      if (!street) return 'Which two cards to play';
      return (street < 3 && x.helps && x.helps.length && chance < .5) ? 'Cards that help you' : 'How often must you win?';
    }
    if (b === m) return 'Why you bet';                      // the wrong amount
    if (m === 'bet') return chance < .35 ? 'Bluffing' : 'Why you bet';
    if (m === 'fold') return street ? 'How often must you win?' : 'Which two cards to play';
    return best.chance[0] >= .5 ? 'Why you bet' : 'Bluffing'; // you let a bet go by
  }
  return { LESSONS, lesson };
})();

if (typeof module !== 'undefined') module.exports = teach;
