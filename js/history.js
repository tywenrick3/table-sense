// history.js — puts the scenery and the game's own pieces into a history page.
// <div class="row" data-show="a b c"> is filled with piece('a'), piece('b')…
// A / among them starts a new line. <div class="hs-pic" data-scene="wheat"> gets a drawn scene (scenes.js).

const story = (place, piece) => {
  lake.picker(document.getElementById('light'));
  document.getElementById('scene').innerHTML = lake.scene(place);
  document.querySelectorAll('[data-show]').forEach(row => { row.innerHTML = row.dataset.show.split(' ').map(t => t === '/' ? '<i class="hs-break"></i>' : piece(t)).join(''); });
  document.querySelectorAll('[data-scene]').forEach(el => { el.innerHTML = scenes.draw(el.dataset.scene); });
  reading();
};

// A page counts as read when every story on it has come past, however quickly, and it has been open for a few
// seconds. Jumping to the end leaves some out. Which games you have read is kept here, and follows your
// account (ts-history). The links to the other games show a tick for those
function reading() {
  const game = location.pathname.split('/').at(-2), all = [...document.querySelectorAll('.hs-story')], key = `ts-reading-${game}`;
  if (ducks.of(game) < 0) return;
  ticks();
  addEventListener('pageshow', ticks);
  addEventListener('storage', ticks); // read in another tab
  if (found() || ducks.read().includes(game)) return;
  let seen = new Set(), seconds = 0;
  try { seen = new Set(JSON.parse(sessionStorage.getItem(key)) || []); } catch (err) { /* off */ } // if you leave and come back
  const look = new IntersectionObserver(l => {
    for (const { target, isIntersecting } of l) if (isIntersecting) seen.add(all.indexOf(target));
    try { sessionStorage.setItem(key, JSON.stringify([...seen])); } catch (err) { /* off */ }
  });
  all.forEach(el => look.observe(el));
  const timer = setInterval(() => {
    if (document.hidden || (seconds += .5) < 6 || !all.every((el, i) => seen.has(i))) return;
    clearInterval(timer);
    look.disconnect();
    try { localStorage.setItem('ts-history', JSON.stringify([...new Set([...ducks.read(), game])])); } catch (err) { return; }
    ticks();
    found();
  }, 500);
}
function ticks() {
  const read = ducks.read();
  for (const a of document.querySelectorAll('.hs-more a')) {
    const done = read.includes(a.pathname.split('/').at(-2));
    a.classList.toggle('read', done);
    if (done) a.title = 'You have read this'; else a.removeAttribute('title');
  }
}
// Shown once, on whichever history page is open when you have them all, also when the last came from another device
function found() {
  if (!ducks.found()) return false;
  try { if (localStorage.getItem('ts-scholar') === 'met') return true; localStorage.setItem('ts-scholar', 'met'); } catch (err) { return true; }
  secret();
  return true;
}

// All of them: the scholar duck comes up, which nothing on the site has mentioned
function secret() {
  const el = document.createElement('aside');
  el.className = 'hs-secret lk-paper';
  el.setAttribute('role', 'status');
  document.body.append(el);
  el.innerHTML = `<button type="button" class="hs-swim" aria-label="Show the duck again"><span class="rx-big still rx-history"><span class="rx-cut">${ducks.big(ducks.SECRET)}</span>${ducks.rings}</span></button>
    <div><h2>You found the scholar duck</h2><p>You have read the history of every game here. Send this duck when you play any of them with a friend.</p><button type="button" class="lk-btn" data-close>Close</button></div>`;
  el.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { el.remove(); return; }
    const b = e.target.closest('.hs-swim');
    if (b) b.innerHTML = b.innerHTML; // it comes up again
  });
}
