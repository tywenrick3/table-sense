// finished.js — keeps the last 20 finished games of each kind in this browser, for the review pages.

const finished = (() => {
  const MOST = 20, SOON = 60000;
  let last = -Infinity; // when a game with friends was last kept

  // what: 'chess', 'bg'… item: the game. friends: was it with other people? Their browser says when such a game is over, so one
  // that ends within a minute of the last is not kept: a page that has been tampered with could push out all your games.
  // Returns the time it is kept under, or null
  function keep(what, item, friends = false) {
    const when = Date.now(), key = `ts-${what}-finished`;
    if (friends) { if (when - last < SOON) return null; last = when; }
    try {
      const had = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify([...(Array.isArray(had) ? had.filter(Boolean) : []), { when, ...item }].slice(-MOST)));
    } catch (err) {
      if (err instanceof SyntaxError) { localStorage.removeItem(key); return keep(what, item); } // damaged: start again
      return null; // full or off
    }
    if (typeof secrets !== 'undefined') secrets.finished();
    return when;
  }
  return { keep };
})();

if (typeof module !== 'undefined') module.exports = finished;
