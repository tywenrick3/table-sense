// flock.js — which ducks you have at the table. There is room for seven, one row on a phone, so
// once there are more you can pick them: at the table (react.js), on the page about you (you.js)
// and when you find another (secrets.js).
//
// ts-ducks-on is the list you picked, a setting that follows your account. Until you pick, you have
// the usual ones, the game's own, and the last two you found. A duck earned in a game's lessons goes
// to every table, under the name of that game. "own" is the duck of whichever game you play.
const flock = (() => {
  const MOST = 7, BASE = { hello: 0, haha: 6, wow: 5, ouch: 1, oops: 2, think: 3 }, KEY = 'ts-ducks-on';
  const parse = key => { try { const l = JSON.parse(localStorage.getItem(key)); return Array.isArray(l) ? l : []; } catch (err) { return []; } };
  const found = () => secrets.NAMES.filter(secrets.has), earned = () => Object.keys(ducks.LESSONS).filter(g => { const { done, of } = ducks.learned(g); return done === of; });
  const all = () => [...Object.keys(BASE), 'own', ...earned(), ...found()];
  const number = (name, own) => (name in BASE ? BASE[name] : name === 'own' ? own : name in ducks.LESSONS ? ducks.of(name) : secrets.number(name));
  // the one that changes with the game: four of them in one window
  const every = `<svg class="duck" viewBox="0 0 64 64" aria-hidden="true">${['mahjong', 'backgammon', 'go', 'chess'].map((g, i) => ducks.tile(ducks.of(g)).replace('<svg class="duck" ', `<svg x="${i % 2 * 32.5}" y="${i > 1 ? 32.5 : 0}" width="31.5" height="31.5" `)).join('')}</svg>`;
  // together: whether the duck for the two of you can be sent here. game: the one you play, whose duck is not shown twice
  function at(together = true, game) {
    const on = parse(KEY), may = n => (n !== 'pair' || together) && !(n === game && on.includes('own')), picked = all().filter(n => on.includes(n)).slice(0, MOST);
    if (picked.length) return picked.filter(may);
    const last = parse('ts-ducks-last'), place = n => (last.includes(n) ? last.indexOf(n) : 9), two = found().filter(may).sort((a, b) => place(a) - place(b)).slice(0, 2);
    return [...Object.keys(BASE).slice(0, 6 - two.length), 'own', ...found().filter(n => two.includes(n))];
  }
  // then: called when it has changed
  function pick(then) {
    const d = document.createElement('dialog'), here = at(), groups = [['Everyday', Object.keys(BASE)], ['From lessons', ['own', ...earned()]], ['Found', found()]];
    d.className = 'lk-ask lk-paper dk-pick';
    d.setAttribute('aria-label', 'Your ducks at the table');
    d.innerHTML = `<h2>Your ducks at the table</h2><p>Pick up to ${MOST} to have beside you when you play with a friend.</p>
      <form method="dialog">${groups.filter(([, l]) => l.length).map(([title, l]) => `<fieldset><legend>${title}</legend><div class="dk-all">${l.map(n => `<label><input type="checkbox" name="${n}"${here.includes(n) ? ' checked' : ''}>${n === 'own' ? every : ducks.tile(number(n))}<span>${n === 'own' ? 'This game’s duck' : ducks.word(number(n))}</span></label>`).join('')}</div></fieldset>`).join('')}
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
  return { MOST, at, number, pick, usual: n => n in BASE, more: () => all().length > MOST };
})();
if (typeof module !== 'undefined') module.exports = flock;
