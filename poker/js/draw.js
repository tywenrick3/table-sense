// draw.js — the counters, as SVG. The cards are in ../js/cards.js

const draw = (() => {
  const cards = typeof module !== 'undefined' ? require('../../js/cards.js') : faces;
  // Worth 100, 50 and 10. They differ by pattern as well as colour: dark with two bands, yellow with one, and plain.
  // The colours stay the same in every light, like those of the cards
  const KINDS = [[100, '#22304a', '#f5eedf'], [50, '#e0ab4a', '#22304a'], [10, '#f5eedf', '#22304a']];
  const THICK = 5, HIGH = 10; // how thick one is, and how many make a pile
  const one = (k, x, y) => {
    const [worth, fill, ink] = KINDS[k], rim = `M${x - 15} ${y}v${THICK}a15 4.6 0 0 0 30 0v${-THICK}`;
    const bands = worth === 100 ? [-8, 4] : worth === 50 ? [-2.5] : [];
    return `<path d="${rim}Z" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>${bands.map(b => `<path d="M${x + b} ${y + 4.3}v${THICK}h5v${-THICK}Z" fill="${ink}"/>`).join('')}<ellipse cx="${x}" cy="${y}" rx="15" ry="4.6" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>${worth === 10 ? '' : `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="2.3" fill="none" stroke="${ink}" stroke-width="1.3"/>`}`;
  };
  // An amount as piles of counters, the most valuable at the bottom. The same amount always looks the same
  function counters(amount) {
    const list = [];
    let left = amount;
    KINDS.forEach(([worth], k) => { for (; left >= worth; left -= worth) list.push(k); });
    if (amount > 0 && !list.length) list.push(2);
    const piles = [];
    for (let i = 0; i < list.length; i += HIGH) piles.push(list.slice(i, i + HIGH));
    if (!piles.length) return '';
    const tall = Math.max(...piles.map(p => p.length)) * THICK + 11, wide = piles.length * 34;
    const drawn = piles.map((p, n) => p.map((k, i) => one(k, n * 34 + 17 + [0, .8, -.6, .5, -.9][(i * 3 + n) % 5], tall - 11 - i * THICK)).join('')).join('');
    return `<svg class="pk-counters" viewBox="0 0 ${wide} ${tall}" style="--piles:${piles.length};aspect-ratio:${wide}/${tall}" aria-hidden="true">${drawn}</svg>`;
  }
  return { ...cards, counters };
})();

if (typeof module !== 'undefined') module.exports = draw;
