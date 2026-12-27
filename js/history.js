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

// A story counts as read when its middle has been on the screen for a moment, and the page when all of
// them have. Which games you have read is kept here, and follows your account (ts-history)
function reading() {
  const game = location.pathname.split('/').at(-2), left = new Map([...document.querySelectorAll('.hs-story')].map(el => [el, 3])); // half seconds
  if (ducks.of(game) < 0 || ducks.read().includes(game)) return;
  const key = `ts-reading-${game}`; // the ones read so far, if you leave and come back
  try { const had = JSON.parse(sessionStorage.getItem(key)) || []; [...left.keys()].forEach((el, i) => { if (had.includes(i)) left.delete(el); }); } catch (err) { /* off */ }
  const all = [...document.querySelectorAll('.hs-story')], timer = setInterval(() => {
    if (document.hidden) return;
    for (const [el, n] of left) {
      const r = el.getBoundingClientRect(), middle = (r.top + r.bottom) / 2;
      if (middle < 0 || middle > innerHeight) continue;
      if (n > 1) { left.set(el, n - 1); continue; }
      left.delete(el);
      try { sessionStorage.setItem(key, JSON.stringify(all.flatMap((a, i) => (left.has(a) ? [] : [i])))); } catch (err) { /* off */ }
    }
    if (left.size) return;
    clearInterval(timer);
    const had = ducks.found();
    try { localStorage.setItem('ts-history', JSON.stringify([...ducks.read(), game])); } catch (err) { return; }
    if (!had && ducks.found()) secret();
  }, 500);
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
