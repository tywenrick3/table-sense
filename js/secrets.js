// secrets.js — the ducks nobody is told about. Each is found by doing something, and a card says
// so once. Nothing else on the site mentions one before you have it (test/ducks.test.js checks).
//
//   history    you have read the history of every game (history.js, ducks.found)
//   pair       five games finished with the same person. It can only be sent to them
//   traveller  a game finished of everything here
//   comeback   a review says you won after you were nearly beaten: the swan (gamecard.js)
//   tea        lost, and then began another game with the same person within ten minutes (lasting.js)
//   night      a game finished between midnight and five in the morning
//   crane      a review says you played like a crane, the best of the birds
//
// The card also keeps the last two found in ts-ducks-last (flock.js).
// ts-ducks is the list of those you have, which follows your account (sync.js, tablesense_accounts.py: they have
// the same list). ts-ducks-new is those whose card has not been shown. ts-together is how many games
// you have finished with each person, by the id the server gives their browser: it stays in this one.
const secrets = (() => {
  const ALL = {
    history: ['Scholar', 'You read every history', 'the scholar duck', 'You have read the history of every game here. Send this duck when you play any of them with a friend.'],
    pair: ['Pair', 'Five games with one friend', 'the pair duck', 'You have finished five games with the same person. Send this duck when the two of you play.'],
    traveller: ['Traveller', 'You finished every game here', 'the traveller duck', 'You have finished a game of everything here. Send this duck when you play with a friend.'],
    comeback: ['Comeback', 'You won after nearly losing', 'the comeback duck', 'You won a game that you had almost lost. Send this duck when you play with a friend.'],
    tea: ['Good loser', 'You lost and played again', 'the good loser duck', 'You lost, and then played another game with the same person. Send this duck when you play with a friend.'],
    night: ['Night', 'You finished a game after midnight', 'the night duck', 'You finished a game after midnight. Send this duck when you play with a friend.'],
    crane: ['Crane', 'You played like a crane', 'the crane duck', 'A review said you played like a crane, the best of the birds. Send this duck when you play with a friend.'],
  };
  const NAMES = Object.keys(ALL), KEPT = NAMES.slice(1), FINISHED = ['mahjong', 'bg', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'], ENOUGH = 5, MOST = 60;
  const parse = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } };
  const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (err) { return false; } };
  const names = key => { const l = parse(key); return Array.isArray(l) ? KEPT.filter(n => l.includes(n)) : []; };
  const has = name => (name === 'history' ? ducks.found() : names('ts-ducks').includes(name));
  const number = name => { for (let i = ducks.SECRET; i < ducks.count; i++) if (ducks.sound(i) === name) return i; return -1; };

  function earn(name) {
    if (!KEPT.includes(name) || has(name)) return;
    if (write('ts-ducks', [...names('ts-ducks'), name])) write('ts-ducks-new', [...names('ts-ducks-new'), name]);
  }
  // What the games kept here already show
  function look() {
    const games = FINISHED.map(g => { const l = parse(`ts-${g}-finished`); return Array.isArray(l) ? l.filter(x => x && Number.isSafeInteger(x.when)) : []; });
    if (games.every(l => l.length)) earn('traveller');
    if (games.some(l => l.some(g => new Date(g.when).getHours() < 5))) earn('night');
    const birds = Object.values(parse('ts-birds') || {});
    if (birds.includes('crane')) earn('crane');
    if (birds.includes('swan')) earn('comeback');
  }
  // A review has said which bird you were
  function bird(b) { if (b === 'crane' || b === 'swan') { earn(b === 'crane' ? 'crane' : 'comeback'); soon(600); } }
  // A game has just been finished on this page
  function finished() { look(); soon(3500); }

  // ---- the two of you ----
  const met = () => { const o = parse('ts-together'); return o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).filter(([, s]) => s && Number.isSafeInteger(s.n) && Number.isSafeInteger(s.at)) : []; };
  const old = new Map(); // cid -> how many games your account has with that friend
  const pals = cid => Boolean(cid) && Math.max(old.get(cid) || 0, (met().find(([c]) => c === cid) || [0, { n: 0 }])[1].n) >= ENOUGH;
  function together(cid) {
    const rest = met(), s = (rest.find(([c]) => c === cid) || [0, { n: 0 }])[1];
    write('ts-together', Object.fromEntries([...rest.filter(([c]) => c !== cid), [cid, { n: s.n + 1, at: Date.now() }]].sort((a, b) => b[1].at - a[1].at).slice(0, MOST)));
    if (pals(cid)) earn('pair');
    soon(3500);
  }
  // A friend with an account: games from other devices count too. f is what the server says of them (net.who)
  function ask(cid, f, then) {
    if (old.has(cid) || !f || f.how !== 'friend' || typeof people === 'undefined' || !people.me) return;
    old.set(cid, 0);
    people.ask('friends').then(({ friends }) => {
      const them = friends.find(x => x.username === f.username);
      old.set(cid, ((them && them.together) || []).reduce((n, g) => n + g.won + g.lost + g.neither, 0));
      if (pals(cid)) { earn('pair'); then(); }
    }).catch(() => { /* what this browser knows will do */ });
  }

  // ---- the card, one at a time. At a table it only comes when a game is over, and goes when you press anything else ----
  let up = null, timer = 0;
  const table = typeof location !== 'undefined' && !/\/(you|learn|review|history)(\.html)?\/?$/.test(location.pathname);
  function soon(wait) { clearTimeout(timer); timer = setTimeout(next, wait); }
  function next() {
    if (document.querySelector('dialog[open]')) { soon(1000); return; }
    const [name] = names('ts-ducks-new');
    if (up || !name || !write('ts-ducks-new', names('ts-ducks-new').filter(n => n !== name))) return;
    show(name);
  }
  function show(name) {
    const i = number(name), [, , title, text] = ALL[name], last = parse('ts-ducks-last');
    write('ts-ducks-last', [name, ...(Array.isArray(last) ? last : []).filter(n => n !== name)].slice(0, 2));
    up = document.createElement('aside');
    up.className = `dk-found lk-paper${table ? ' at-table' : ''}`;
    up.setAttribute('role', 'status');
    document.body.append(up);
    up.innerHTML = `<button type="button" class="dk-swim" aria-label="Show the duck again"><span class="rx-big still rx-${name}"><span class="rx-cut">${ducks.big(i)}</span>${ducks.rings}</span></button>
      <div><h2>You found ${title}</h2><p>${text}</p><div class="dk-buttons">${flock.more() ? '<button type="button" class="lk-btn" data-choose>Choose your ducks</button>' : ''}<button type="button" class="lk-btn" data-close>Close</button></div></div>`;
    up.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) { close(); return; }
      if (e.target.closest('[data-choose]')) { close(); flock.pick(mine(), () => { if (typeof reactions !== 'undefined') reactions.show(); }); return; }
      const b = e.target.closest('.dk-swim');
      if (b) b.innerHTML = b.innerHTML; // it comes up again
    });
  }
  const mine = () => { const g = Object.keys(ducks.LESSONS).find(g => location.pathname.split('/').includes(g)); return ducks.of(g || Object.keys(ducks.LESSONS).find(g => { const { done, of } = ducks.learned(g); return done === of; }) || 'mahjong'); }; // the one shown for "the game's own"
  function close() { if (!up) return; up.remove(); up = null; soon(500); }
  if (typeof document !== 'undefined') {
    if (table) document.addEventListener('click', e => { if (up && !up.contains(e.target)) { up.remove(); up = null; } });
    else { look(); soon(900); }
  }
  return { NAMES, KEPT, has, number, tile: name => ALL[name].slice(0, 2), earn, look, bird, finished, together, pals, ask, show, mine };
})();
if (typeof module !== 'undefined') module.exports = secrets;
