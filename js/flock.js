// flock.js — which ducks you have at the table. There is room for seven, one row on a phone, so
// once there are more you can pick them: at the table (react.js), on the page about you (you.js)
// and when you find another (secrets.js).
//
// ts-ducks-on is the list you picked, a setting that follows your account. Until you pick, you have
// the usual ones, the game's own, and the last two you found. "own" is the duck of whichever game you play.
const flock = (() => {
  const MOST = 7, BASE = { hello: 0, haha: 6, wow: 5, ouch: 1, oops: 2, think: 3 }, KEY = 'ts-ducks-on';
  const parse = key => { try { const l = JSON.parse(localStorage.getItem(key)); return Array.isArray(l) ? l : []; } catch (err) { return []; } };
  const found = () => secrets.NAMES.filter(secrets.has), all = () => [...Object.keys(BASE), 'own', ...found()];
  const number = (name, own) => (name in BASE ? BASE[name] : name === 'own' ? own : secrets.number(name));
  // together: whether the duck for the two of you can be sent here
  function at(together = true) {
    const on = parse(KEY), may = n => n !== 'pair' || together, picked = all().filter(n => on.includes(n)).slice(0, MOST);
    if (picked.length) return picked.filter(may);
    const last = parse('ts-ducks-last'), place = n => (last.includes(n) ? last.indexOf(n) : 9), two = found().filter(may).sort((a, b) => place(a) - place(b)).slice(0, 2);
    return [...Object.keys(BASE).slice(0, 6 - two.length), 'own', ...found().filter(n => two.includes(n))];
  }
  // own: the number of this game's duck. then: called when it has changed
  function pick(own, then) {
    const d = document.createElement('dialog'), here = at();
    d.className = 'lk-ask lk-paper dk-pick';
    d.setAttribute('aria-label', 'Your ducks at the table');
    d.innerHTML = `<h2>Your ducks at the table</h2><p>Pick up to ${MOST} to have beside you when you play with a friend.</p>
      <form method="dialog"><div class="dk-all">${all().map(n => `<label><input type="checkbox" name="${n}"${here.includes(n) ? ' checked' : ''}>${ducks.tile(number(n, own))}<span>${n === 'own' ? 'The game’s own duck' : ducks.word(number(n, own))}</span></label>`).join('')}</div>
      <div class="dk-end"><p class="dk-room" role="status"></p><div class="dk-buttons"><button class="lk-btn primary" value="yes">Done</button><button class="lk-btn" value="">Cancel</button></div></div></form>`;
    const boxes = [...d.querySelectorAll('input')], tell = () => {
      const n = boxes.filter(b => b.checked).length;
      for (const b of boxes) b.disabled = !b.checked && n >= MOST;
      d.querySelector('.dk-room').textContent = n >= MOST ? `${n} of ${MOST} picked. Take one out to add another.` : n ? `${n} of ${MOST} picked.` : 'Pick at least one.';
      d.querySelector('[value="yes"]').disabled = !n;
    };
    tell();
    d.addEventListener('change', tell);
    d.addEventListener('close', () => {
      d.remove();
      if (d.returnValue !== 'yes') return;
      try { localStorage.setItem(KEY, JSON.stringify(boxes.filter(b => b.checked).map(b => b.name))); } catch (err) { /* storage is off */ }
      if (then) then();
    });
    document.body.append(d);
    d.showModal();
  }
  return { MOST, at, number, pick, more: () => all().length > MOST };
})();
if (typeof module !== 'undefined') module.exports = flock;
