// ducks.js — the drawings of the reactions (react.js). A duck is made of parts with a class
// each, so that every one can move in its own way (css/controls.css, under .rx-big).
//   ducks.tile(i)  in a small window of sky and water, for the buttons
//   ducks.big(i)   on its own, cut off at the water, to come up beside a player
// Every game has one more, which you earn by doing all of its lessons:
//   ducks.of(game)       its number
//   ducks.learned(game)  { done, of } lessons in this browser. It is yours when they are the same
// And the scholar duck is a secret, for reading the history of every game (history.js). Nothing on the site says so:
//   ducks.SECRET, ducks.found()  its number, and whether it is yours
const ducks = (() => {
  const p = (d, c) => `<path d="${d}" fill="${c}"/>`, dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, at = (t, s) => `<g transform="${t}">${s}</g>`, part = (name, s) => `<g class="dk-${name}">${s}</g>`;
  const INK = '#22304a', PAPER = '#fbf5e6', BEAK = '#dfa63f', RUST = '#a8482b', RIPPLE = '#d3e6e4', WATER = '#7fb0b8', SKY = '#cfe3e0', DUSK = '#f3cfae', NOTE = 'currentColor'; // a note is drawn beside the duck: on the lake it has the color of the words there
  const eye = dot(3, -2, 3.3, PAPER) + dot(4, -2, 1.9, INK) + dot(4.7, -2.8, .6, PAPER), round = (c = '#2f6b57', dark = '#235344', sheen = '#4a8a6e') => dot(0, 0, 10, c) + p('M-3 -9.5A10 10 0 1 0 3 9.5Q-9 6 -3 -9.5Z', dark) + line('M1.5 -8Q4.5 -7.5 6.3 -5.5', sheen, 1.3);
  const NOSE = '#a8752c', above = p('M8 -4L20 -7Q20 -3 9 1Z', BEAK) + line('M12 -3.6L13.6 -4', NOSE, .9), below = p('M8 1L17 6Q15 10 7 5Z', '#b9803a'), open = above + below, shut = p('M8 -3L20 1Q20 5 15 5L8 4Z', BEAK) + line('M9.5 2Q14 3.4 18.8 2.6', NOSE, .9) + line('M12 -.4L13.5 .1', NOSE, .9);
  const body = (breast = RUST) => p('M6 30Q12 36 19 34Q28 28 40 31Q50 35 49 44Q47 54 37 54H22Q9 51 6 30Z', '#efe4cb') + p('M39 31Q50 35 49 44Q47 54 38 54Q34 42 39 31Z', breast) + line('M41.5 40.5Q43 42 44.5 40.5M45 44Q46.3 45.3 47.5 44M40 45Q41.5 46.5 43 45', '#c9694a', 1)
    + p('M6 30Q12 36 19 34L16 42Q8 40 6 30Z', INK) + line('M13 33.5Q8.5 32 9.5 28Q11.5 26 12.8 28.2', INK, 1.7) + line('M9.5 35Q12 37.5 16.5 37.5', '#4b5c7a', 1);
  const wing = p('M18 41Q28 33 38 40Q33 50 24 48Q19 46 18 41Z', '#8d7a62') + line('M23 40.5Q29 38.5 34 40.5M22.5 44Q28 42.5 32.5 44', '#a99679', 1.1) + p('M22 47Q29 47 35 44Q31 51 24 48Z', '#4d7f99'), neck = (d, c = '#2f6b57') => line(d, c, 10);
  const raised = p('M34 45Q20 43 16 30Q12 20 15 8Q19 10 20 14Q23 9 26 13Q28 12 29 17Q38 30 34 45Z', '#8d7a62') + p('M34 45Q26 38 25 24L29 17Q38 30 34 45Z', '#6f5f4b') + p('M22.5 36.5Q27 41.5 34 45Q28 45.2 23.3 41.5Z', '#4d7f99') + line('M22 36Q26 41 33 44.5', PAPER, 1) + line('M18.5 16Q17.5 25 21 32M22.3 18Q21.3 26 24.5 33', '#a99679', 1.1);
  const band = line('M37.5 34.5L46.5 33.5', PAPER, 3.2), calmly = (breast, c, dark, sheen) => body(breast) + wing + neck('M42 38L43 26', c) + band + at('translate(43 19)', shut + round(c, dark, sheen) + eye);
  const petals = [0, 72, 144, 216, 288].map(a => at(`translate(32 12) rotate(${a})`, '<ellipse cy="-4.5" rx="3.2" ry="4.2" fill="#d2562f"/>')).join('');
  const drop = (x, y) => p(`M${x} ${y}q-3 4 0 7q3 -3 0 -7Z`, '#4d8fa3');

  // What the ducks of the games hold and wear, each around its own middle
  const box = (w, h, r, c) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const tile = at('translate(-2 1.5)', box(16, 21, 2.4, '#235344')) + at('translate(-1.2 .8)', box(16, 21, 2.4, '#d9d0ba')) + box(16, 21, 2.4, PAPER) + dot(0, 0, 6.2, '#2f6b57') + dot(0, 0, 5, PAPER) + [0, 60, 120, 180, 240, 300].map(a => `<circle cy="-3.5" r="1.05" transform="rotate(${a})" fill="#2f6b57"/>`).join('') + dot(0, 0, 2, '#b8452a') + dot(0, 0, .7, PAPER);
  const cup = p('M-7 -9H7L5.5 9Q0 11 -5.5 9Z', '#8a4a2c') + p('M2.5 -9H7L5.5 9Q4 10 2.5 10Z', '#6d3820') + p('M-7 -9H7L6.7 -5.4Q0 -3 -6.7 -5.4Z', '#a4603a') + '<ellipse cy="-9" rx="7" ry="2.6" fill="#3c2217"/><ellipse cy="-9" rx="7" ry="2.6" fill="none" stroke="#c9874f" stroke-width="1.1"/>' + line('M-6 3.5Q0 5.5 6 3.5M-5.7 6Q0 8 5.7 6', '#d9a05a', 1);
  const die = pips => at('translate(-.9 .9)', box(9, 9, 1.8, '#cfc3a6')) + box(9, 9, 1.8, PAPER) + pips;
  const moon = box(17, 24, 2, INK) + box(14.6, 21.6, 1, '#c8502f') + dot(1.5, -3.5, 4.8, PAPER) + dot(.6, -4.2, 1, '#eadfc6') + dot(3, -2.2, .7, '#eadfc6') + p('M-7.3 5Q0 -1 7.3 4V9.8Q7.3 10.8 6.3 10.8H-6.3Q-7.3 10.8 -7.3 9.8Z', INK) + line('M-6 5Q-5 1 -2.3 -1.2M-4 4Q-3 1.5 -.6 .4M-2 3.5Q-1.2 2 .6 1.7', '#e9c27a', .7);
  const petal = p('M0 4Q-4.2 .5 -2.6 -3.2Q-1.5 -4.5 0 -3Q1.5 -4.5 2.6 -3.2Q4.2 .5 0 4Z', '#eeaaa6') + line('M0 2.2V-.5', '#d9827f', .8);
  const blossom = [0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a})"><ellipse cy="-3" rx="2.2" ry="2.7" fill="#f2bcb7"/></g>`).join('') + dot(0, 0, 1.5, '#d2562f');
  const stone = (x, y, side, top, shine) => `<ellipse cx="${x}" cy="${y + .9}" rx="7.2" ry="3" fill="${side}"/><ellipse cx="${x}" cy="${y - .3}" rx="6.6" ry="2.2" fill="${top}"/>` + line(`M${x - 3.6} ${y - .9}Q${x - 1.6} ${y - 1.6} ${x + .4} ${y - 1.6}`, shine, .9);
  const crown = p('M-8 1L-9.5 -8L-4.5 -4L0 -10L4.5 -4L9.5 -8L8 1Z', '#dfa63f') + p('M0 -10L4.5 -4L9.5 -8L8 1H0Z', '#cf9434') + p('M-8.3 0H8.3V4Q0 6.3 -8.3 4Z', '#b9803a') + dot(-9.5, -8.5, 1.6, PAPER) + dot(9.5, -8.5, 1.6, PAPER) + line('M0 -15V-9.5M-2.4 -12.7H2.4', '#b9803a', 2) + p('M0 .4L2 2.5L0 4.6L-2 2.5Z', '#b8452a') + dot(-5, 2.1, 1.1, '#4d7f99') + dot(5, 2.1, 1.1, '#4d7f99');
  // a red cloak with a fur collar, over the body and below the neck
  const cloak = p('M15 32Q26 25 40 30Q45 36 44 56H12Q8 42 15 32Z', '#a83a26') + p('M27 28.5Q35 27 40 30Q45 36 44 56H31Q34 40 27 28.5Z', '#8c2f1f') + line('M18 37Q15 44 16 52', '#c9593f', 1.3), fur = line('M35.5 32.5Q42 36.5 49 33', PAPER, 6.5) + line('M37 32.8V34.6M41.3 34V35.9M45.7 33.3V35.1', INK, 1.3);
  const cap = part('bell', p('M-1 2Q-3 -9 -13 -8Q-17 -3 -16 3Q-11 -2 -9 3Z', RUST) + p('M-1 2Q-3 -6 -11 -6.5Q-5 -4 -5 3Z', '#c9593f') + dot(-16, 4.5, 2.3, '#dfa63f') + line('M-17 5H-15', '#8a5a12', .8)) + part('bell two', p('M1 2Q4 -10 13 -7Q17 -2 15 4Q11 -1 9 3Z', '#4d7f99') + p('M1 2Q4 -8 11 -6Q6 -3 5 3Z', '#6d9cb4') + dot(14.5, 5.5, 2.3, '#dfa63f') + line('M13.5 6H15.5', '#8a5a12', .8)) + part('bell three', p('M-6 2Q-4 -10 2 -14Q8 -9 6 2Z', '#dfa63f') + p('M2 -14Q8 -9 6 2H1Q4 -6 2 -14Z', '#cf9434') + dot(2, -14.5, 2.3, RUST)) + p('M-10 1Q0 -3 10 1V4.5Q0 1 -10 4.5Z', PAPER) + [-7, -2.4, 2.4, 7].map(x => dot(x, 1.8, .8, RUST)).join('');
  const ruff = [[34, 34, '#dfa63f'], [38.5, 36.5, RUST], [43.5, 36.5, '#dfa63f'], [48, 34, RUST]].map(([x, y, c]) => p(`M${x - 3.6} ${y - 2.5}L${x} ${y + 6}L${x + 3.6} ${y - 2.5}Z`, c) + dot(x, y + 6.3, 1.2, '#dfa63f')).join('') + line('M33 32Q41 36 49.5 32', PAPER, 3);
  const card = (a, mark) => `<g transform="rotate(${a} 0 13)">${box(12, 17, 1.5, INK)}${box(10.6, 15.6, 1, PAPER)}${mark}</g>`, spade = at('translate(0 -1) scale(.8)', p('M0 -5Q5 -1 4.5 2Q3 4.5 .7 2.7L1.7 5.5H-1.7L-.7 2.7Q-3 4.5 -4.5 2Q-5 -1 0 -5Z', INK)), heart = at('translate(0 -1) scale(.8)', p('M0 5Q-5.5 1 -4.7 -2Q-3 -5 0 -2.3Q3 -5 4.7 -2Q5.5 1 0 5Z', '#b8452a'));
  // for poker: two cards held close, seen from behind, and green spectacles like those of the man in the history
  const back = box(8.6, 13.4, .6, '#4d7f99') + p('M0 -4.6L3 0L0 4.6L-3 0Z', PAPER) + p('M0 -2.2L1.4 0L0 2.2L-1.4 0Z', '#a8482b');
  const spectacles = part('specs', line('M-1.6 -2.6L-9 -4', '#dfa63f', 1.3) + [[-.2, 3.4], [8.2, 2.6]].map(([x, r], i) => `<ellipse cx="${x + 2.4 - i * .6}" cy="-2" rx="${r}" ry="4" fill="#8fcf9a" fill-opacity=".92" stroke="#dfa63f" stroke-width="1.2"/>`).join('') + line('M1.2 -3.8L2.8 -4.4', PAPER, 1));
  const fan = card(-24, heart) + card(-2, spade) + card(20, heart);

  // a picture scroll that hangs from its rod, and what age does to a duck
  const scroll = part('paper', box(16, 22, 0, PAPER) + p('M-8 -11H8V-8.6H-8Z', '#4d7f99') + p('M-8 11H8V8.6H-8Z', '#4d7f99') + dot(3.4, -4, 2.3, '#d2562f') + p('M-8 5L-3.5 -2.5L-.8 1.5L1.5 -1L8 5V8.6H-8Z', '#6f8fa0') + p('M-3.5 -2.5L-5.3 .5L-4 0L-3 .9L-1.7 .2Z', PAPER) + line('M-5.5 6.8H-1M1.5 6.8H5', RIPPLE, .9)) + at('translate(0 -11.5)', line('M-9.5 0H9.5', '#8a4a2c', 2.4) + dot(-10, 0, 1.6, '#dfa63f') + dot(10, 0, 1.6, '#dfa63f')) + part('rod', at('translate(0 11.5)', line('M-9.5 0H9.5', '#8a4a2c', 2.4) + dot(-10, 0, 1.6, '#dfa63f') + dot(10, 0, 1.6, '#dfa63f')));
  const beard = part('beard', p('M4 7Q9 4.5 13 5.5Q14.5 12 10.5 21Q9.5 17.5 8 18.5Q4 14 4 7Z', PAPER) + line('M7.5 9Q8 13 9 15.5M10.8 8.5Q11.2 11.5 10.6 14.5', '#d8c8a4', .9)), brow = line('M-1.5 -7.5Q2.5 -10 7.5 -7.2', PAPER, 2.2), glasses = part('glasses', `<circle cx="3.5" cy="-1.8" r="4.7" fill="none" stroke="#dfa63f" stroke-width="1.3"/>` + line('M-1.2 -2L-7.5 -3.5M8.2 -2L10 -2.8', '#dfa63f', 1.2));

  // ---- what the secret ones hold and wear ----
  const oval = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
  const smile = line('M.5 -1.5Q3.5 -5.5 6.8 -1.8', PAPER, 1.9), bill = at('rotate(4)', above) + part('jaw', below); // a closed, happy eye, and a bill that can move
  // an oiled paper umbrella for two
  const parasol = line('M36 5V45', '#7a4326', 1.8) + p('M8 18Q13 4.5 36 3.5Q59 4.5 64 18Q59 15.2 54.5 18Q50 14.8 45.5 18Q41 14.6 36 18Q31 14.6 26.5 18Q22 14.8 17.5 18Q13 15.2 8 18Z', '#c0482e') + p('M36 3.5Q59 4.5 64 18Q59 15.2 54.5 18Q50 14.8 45.5 18Q43 9 36 3.5Z', '#a23a24')
    + p('M12.2 11.2Q20 5.6 36 5.2Q52 5.6 59.8 11.2L60.9 12.9Q52 7.6 36 7.2Q20 7.6 11.1 12.9Z', '#f3d9b0') + line('M36 4Q21 7 17.5 17.5M36 4Q28 9 26.5 17.5M36 4V17.5M36 4Q44 9 45.5 17.5M36 4Q51 7 54.5 17.5', '#7f2c1b', .7) + box2(36, 2.8, 3.4, 2.4, 1, INK);
  function box2(x, y, w, h, r, c) { return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`; }
  // a leather suitcase with stickers from everywhere
  const suitcase = line('M-3.5 -8V-10.5H3.5V-8', '#5d3018', 1.8) + at('translate(-.9 .9)', box(23, 16, 2.4, '#6d3820')) + box(23, 16, 2.4, '#a8623a') + box2(0, -5.6, 23, 1.2, 0, '#c07a4c') + box2(-7.5, 0, 1.9, 16, 0, '#7d4527') + box2(7.5, 0, 1.9, 16, 0, '#7d4527') + [[-10, -6.5], [10, -6.5], [-10, 6.5], [10, 6.5]].map(([x, y]) => box2(x, y, 3, 3, 1.1, '#dfa63f')).join('')
    + part('sticker', at('translate(-2.8 -1) rotate(-10)', box(7, 5.4, .8, PAPER) + dot(0, 0, 1.8, '#c0482e'))) + part('sticker two', at('translate(3 3.3) rotate(8)', dot(0, 0, 3.2, '#cfe3e0') + p('M-2.6 1.6L-.7 -1.6L.5 0L1.2 -.9L2.7 1.6Z', '#3f6f70'))) + part('sticker three', at('translate(3.4 -3.6) rotate(14)', p('M0 -2.9L.8 -.9L2.9 -.8L1.2 .5L1.8 2.5L0 1.3L-1.8 2.5L-1.2 .5L-2.9 -.8L-.8 -.9Z', '#e8bd5a')));
  const straw = oval(0, 1.5, 13.5, 2.9, '#c99a4a') + oval(0, .9, 13.5, 2.7, '#e6c077') + p('M-7.2 .8Q-7.6 -8.5 0 -8.8Q7.6 -8.5 7.2 .8Q0 3 -7.2 .8Z', '#edcd8a') + p('M2 -8.7Q7.6 -8 7.2 .8Q5.5 1.5 3.5 1.7Q4.5 -4 2 -8.7Z', '#d9b061') + p('M-7.35 -2.3Q0 .2 7.35 -2.3L7.2 .8Q0 3 -7.2 .8Z', '#a8482b') + line('M-4.5 -6Q-2.5 -7.2 0 -7.3', '#f8e3b4', 1), scarf = p('M35.5 32.5Q42 36.5 49.5 32L50 35Q43 39.5 36 36Z', '#dfa63f') + p('M38 35.5L33 42L38.5 41L41 36.5Z', '#cf9434') + p('M39.5 36L38.5 43L42.5 40.5L42.5 37Z', '#dfa63f');
  // a headband with its ends flying, and water going everywhere
  const headband = part('tails', p('M-8.5 -5Q-14 -8 -19 -5.5Q-15.5 -4.6 -13.5 -2.6Q-11 -3.5 -8.5 -3Z', '#a23a24') + p('M-8.5 -4Q-13 -3 -16 1.5Q-12.5 .4 -10.5 1.5Q-10 -1 -8 -2.3Z', '#c0482e')) + p('M-9.5 -3.5Q0 -9.5 8.7 -5.2L9.7 -2.3Q0 -6.4 -9.9 -.4Z', PAPER) + dot(3.4, -5.7, 1.5, '#c0482e') + dot(-8.9, -2.8, 1.5, PAPER), firm = line('M.2 -4.2L6.4 -3.4', '#1b4437', 1.5), tuft = line('M-1 -9.5Q-3 -13 -6 -13.5M1.5 -9.8Q1.5 -13.5 -.5 -15.5M3.5 -9Q5 -12 4.5 -14', '#235344', 1.6);
  const drip = (x, y, a, k = 1) => at(`translate(${x} ${y}) rotate(${a}) scale(${k})`, p('M0 -3.5Q-2.4 .4 -1.9 1.7Q0 3.8 1.9 1.7Q2.4 .4 0 -3.5Z', '#5f9db0') + dot(-.6, 1.2, .6, RIPPLE));
  // tea on a lacquer tray
  const tea = part('steam', line('M-7.5 -11Q-9.2 -12.9 -7.5 -14.5T-7.5 -18M-4 -11.3Q-2.3 -12.9 -4 -14.3T-4 -17', PAPER, 1.3)) + oval(0, 1.8, 14, 2.8, '#5f1f14') + oval(0, .8, 14, 2.7, '#a23a24') + oval(0, .5, 11.5, 1.8, '#c0563c')
    + p('M-10 -8.5H-1.8Q-1.8 -1 -4 -.2H-7.8Q-10 -1 -10 -8.5Z', PAPER) + p('M-9.9 -5.8H-1.9Q-2.1 -3.8 -2.5 -2.7H-9.3Q-9.7 -3.8 -9.9 -5.8Z', '#4d7f99') + oval(-5.9, -8.5, 4.1, 1.1, '#d8c8a4') + oval(-5.9, -8.3, 3.3, .7, '#7d8f3e')
    + line('M10.4 -5.5Q13.3 -5.5 12.4 -2.8Q11.8 -1.6 9.9 -1.7', '#3f5d58', 1.3) + p('M.4 -5.8L-1.3 -7.3L-.6 -8L2.6 -5Z', '#3f5d58') + p('M1.3 -5Q2 -8.2 6 -8.2Q10.2 -8.2 10.8 -4.5Q10.8 -.8 8 0H4Q1 -.8 1.3 -5Z', '#527a73') + p('M7 -8.1Q10.5 -7.6 10.8 -4.5Q10.8 -.8 8 0H6.5Q9.5 -3 7 -8.1Z', '#3f5d58') + p('M3.4 -7.7Q6 -9.6 8.7 -7.7Z', '#3f5d58') + dot(6, -9.4, 1, '#dfa63f') + line('M3 -4.8Q3.3 -6.2 4.6 -6.7', '#8fb3ab', .9);
  const bow = p('M43 36.5L37 33.3V40.3ZM43 36.5L49 33V40Z', INK) + p('M43 36.5L49 33L48.5 36.3Z', '#4b5c7a') + dot(43, 36.5, 1.7, '#4b5c7a');
  // a nightcap, and a paper lantern to see by
  const nightcap = p('M-10.2 -2Q-8 -13.5 2 -13.5Q-6 -17.5 -13.5 -12.5Q-18.5 -8.5 -18.5 -1.5Q-15.8 -3 -13.9 -1.6Q-13.5 -6.5 -10.2 -8Z', '#3c5678') + p('M-10.2 -1.5Q-9.5 -14 2 -13.8Q9 -12.5 9.2 -3.5Q0 -7.5 -10.2 -1.5Z', '#54769c') + p('M2 -13.8Q9 -12.5 9.2 -3.5Q7.5 -4.3 5.3 -4.7Q6 -10 2 -13.8Z', '#3c5678') + [[-5, -8.5], [0, -10.5], [2.5, -7.2], [-15, -8.5]].map(([x, y]) => dot(x, y, .9, '#f0dca0')).join('') + p('M-11 -2.5Q0 -9.2 9.8 -4.7L10 -1.7Q0 -6 -10.8 .5Z', PAPER) + part('pom', dot(-16.4, .3, 2.7, PAPER) + dot(-15.7, 1, 1.2, '#d8c8a4')), sleepy = dot(3, -1.5, 3.3, PAPER) + dot(4, -.7, 1.8, INK) + p('M-.6 -1.3A3.6 3.6 0 0 1 6.6 -1.3Z', '#2a5f4d') + line('M-.5 -1.2H6.5', '#1b4437', .9);
  const lantern = line('M0 -11V-7.5', INK, 1.2) + part('glow', dot(0, 1, 11.5, '#f7dc8f').replace('/>', ' fill-opacity=".3"/>') + dot(0, 1, 9.3, '#f7dc8f').replace('/>', ' fill-opacity=".4"/>')) + p('M-3.5 -7H3.5Q8 -4 8 1Q8 6 3.5 9H-3.5Q-8 6 -8 1Q-8 -4 -3.5 -7Z', '#f4cf73') + p('M1 -7H3.5Q8 -4 8 1Q8 6 3.5 9H1Q5 1 1 -7Z', '#e0ab4a') + line('M-6.5 -3.5Q0 -2 6.5 -3.5M-7.7 -.3Q0 1.2 7.7 -.3M-7.5 3Q0 4.5 7.5 3M-5.8 6.2Q0 7.5 5.8 6.2', '#c98a35', .8) + box2(0, -7.5, 8, 2, .8, INK) + box2(0, 9.5, 8, 2, .8, INK) + line('M0 10.5V14', '#c0482e', 1.3);
  // dressed as a crane, on one leg: a red crown, and a long beak tied on with string
  const costume = p('M-6.5 -7.7Q-3.5 -11.9 1 -11.5Q5.5 -11 7 -7.2Q0 -10 -6.5 -7.7Z', '#c8402c') + line('M-2.5 -10Q0 -10.8 2.5 -10.3', '#e4806a', 1) + line('M8 -2.5Q0 2.2 -9.6 1.5', PAPER, 1) + p('M8 -5.5L33 1L8.5 4.5Q6.5 -.5 8 -5.5Z', '#5b6b73') + p('M8.6 .3L33 1L8.5 4.5Q7.7 2.5 8.6 .3Z', '#434f58') + line('M12.5 -2.3L15 -1.7', '#2f3a42', .9);
  const rock = p('M17 50Q18 44.5 25 43.8Q33 42.3 40 44.2Q46 45 47 50Z', '#8b9098') + p('M31 43.2Q36 42.9 40 44.2Q46 45 47 50H36Q38 46 31 43.2Z', '#6c727d') + line('M22 46.3Q25 45 28.5 45', '#b4b8bd', 1), leg = line('M29.5 31V43.5', '#c98a35', 2.2) + p('M29 42L24.5 44.8H34.8Z', BEAK) + line('M29 43.5V44.5', '#b9803a', .8), tucked = line('M24 32L20.5 37.5L26 38.2', '#c98a35', 2) + p('M25 36.3L30.5 38L26 40.8Z', BEAK);

  // Each: its word, the name of its sound (sound.js), the sky, how high the water is, the duck,
  // and what is on the water. The numbers are what is sent, so new ones go at the end
  const ALL = [
    ['Hello', 'hello', SKY, 47, part('body', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-6)', open + round() + eye)) + part('wing', raised)) + part('lines', line('M8 22Q5 15 8 9', NOTE, 2.2))],
    ['Ouch', 'ouch', DUSK, 49, part('body', at('translate(-3 3)', body() + wing + part('head', neck('M42 38L36 22') + line('M37 36L46 32', PAPER, 3.2) + at('translate(35 20) rotate(-34)', open + round() + at('rotate(34 3 -2)', line('M0 -5L6 -2L0 1', PAPER, 2.4))))))
      + part('lines', line('M55 28L61 25M54 35H62M52 21L56 15', RUST, 2.8)) + part('feather', at('translate(13 14) rotate(-30)', p('M-7 0Q0 -6 8 0Q0 5 -7 0Z', PAPER) + line('M-9 0H5', INK, 1.2))) + part('feather two', at('translate(9 27) rotate(25)', p('M-5 0Q0 -4 6 0Q0 4 -5 0Z', '#8d7a62')))],
    ['Oops', 'oops', SKY, 48, part('body', part('foot', line('M20 38L10 29', BEAK, 3.2) + p('M12 32L2 28L7 25L6 19L13 25Z', BEAK)) + part('foot two', line('M46 36L55 26', BEAK, 3.2) + p('M53 29L62 26L58 22L60 16L52 21Z', BEAK))
      + p('M17 50Q15 28 27 16L31 6L35 15L41 9L41 19Q50 32 47 50V60H17Z', '#efe4cb') + p('M41 19Q50 32 47 50V60H36V50Q42 34 35 15L41 9Z', '#d8c8a4') + p('M27 16L31 6L35 15L41 9L41 19Q34 25 27 16Z', INK)) + part('drops', p('M9 45Q6 41 10 37Q13 42 9 45ZM55 44Q52 40 55 36Q59 41 55 44Z', '#4d8fa3')),
      line('M12 50Q32 43 52 50M7 56Q32 65 57 56', PAPER, 2.2)],
    ['Thinking', 'think', '#a9c4cf', 46, part('head', at('translate(24 35) scale(1.35) rotate(-14)', shut + round() + dot(3, -2, 3.3, PAPER) + dot(4.5, -3.6, 1.8, INK))) + part('dot', dot(42, 18, 2.6, NOTE)) + part('dot two', dot(49, 12.5, 3.3, NOTE)) + part('dot three', dot(57, 6.5, 4, NOTE)),
      line('M7 47Q24 51 43 47', PAPER, 2.2) + line('M42 53H58M24 56H34', RIPPLE, 1.8)],
    ['Good game', 'game', DUSK, 50, part('left', at('translate(-2 20) scale(.6)', calmly())) + part('right', at('translate(66 20) scale(-.6 .6)', calmly('#b99468', '#9a7650', '#775a3c', '#b8946c'))) + part('flower', petals + dot(32, 12, 2.2, BEAK))],
    ['Wow', 'wow', DUSK, 49, part('body', body() + wing + part('head', neck('M42 38L42 24') + band + at('translate(42 17)', p('M7 -3L17 -10Q20 -5 9 2Z', BEAK) + p('M8 1L16 9Q11 13 5 7Z', '#b9803a') + round() + dot(3, -2, 4.6, PAPER) + dot(4, -2, 1.7, INK)))) + part('lines', line('M29 9L24 5M27 17H20M36 5L34 1', RUST, 2.6))],
    ['Haha', 'haha', SKY, 48, part('body', body() + wing + part('head', neck('M42 38L38 25') + line('M37 35.5L45.5 32.5', PAPER, 3.2) + at('translate(37 20) rotate(-20)', p('M7 -3L15 1L8 5Z', RUST) + above + part('jaw', below) + round() + line('M0 -1Q3 -6.5 6.5 -1.5', PAPER, 2.4)))) + part('tear', drop(24, 17)) + part('lines', line('M57 25Q61 29 59 34M51 34Q54 36 53 40', NOTE, 2.2))],
    // One for each game, in the order of GAMES. You have it when you have done all the lessons of that game
    ['Nice tile', 'mahjong', SKY, 49, part('body', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-10)', open + round() + eye)) + part('wing', raised + at('translate(16 13.5) rotate(-14)', tile)))],
    ['Lucky roll', 'backgammon', DUSK, 49, part('body', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-4)', open + round() + eye)) + part('wing', raised + at('translate(19 18) rotate(-24)', cup))) + part('die', at('translate(7 12) rotate(-16)', die(dot(0, 0, 1.5, INK)))) + part('die two', at('translate(21 5.5) rotate(20)', die(dot(-2, -2, 1.2, INK) + dot(2, -2, 1.2, INK) + dot(0, 0, 1.2, INK) + dot(-2, 2, 1.2, INK) + dot(2, 2, 1.2, INK))))],
    ['Fifteen two', 'cribbage', SKY, 50, part('body', at('translate(-5 0)', body() + wing + part('head', neck('M42 38L43 27') + band + at('translate(43 20) rotate(12)', shut + round() + eye + at('rotate(-10 18 2)', line('M18 -5.5V10.5', '#b8452a', 2.6) + dot(18, -6, 2.5, '#b8452a') + dot(17.3, -6.8, .8, '#e0846a')) + p('M14.5 .2L20 1Q20 5 15 5L14.2 4.5Z', BEAK))))) + part('board', p('M3 42.5H61Q63 42.5 63 44.5V60H1V44.5Q1 42.5 3 42.5Z', '#c08b4e') + p('M3 42.5H61Q63 42.5 63 44.2H1Q1 42.5 3 42.5Z', '#e2bb85') + [5, 9, 13, 17, 21, 27, 31, 35, 39, 43, 49, 53, 57].map(x => dot(x, 46, .95, '#6b4426') + dot(x, 48.7, .95, '#6b4426')).join('') + line('M24 44.8V50M46 44.8V50', '#8a5a32', .8)) + part('peg', line('M17 46V37', '#2f6b57', 2.6) + dot(17, 36.5, 2.5, '#2f6b57') + dot(16.2, 35.7, .8, '#6fa384'))],
    ['Koi-koi', 'hanafuda', '#a9c4cf', 49, part('body', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-6)', open + round() + eye)) + part('wing', raised + at('translate(16 14) rotate(-10)', moon)) + part('flower', at('translate(36.5 11.5)', blossom))) + part('petal', at('translate(49 5) rotate(35)', petal)) + part('petal two', at('translate(56 8) rotate(70)', petal)) + part('petal three', at('translate(57 30) rotate(150)', petal))],
    ['Good shape', 'go', SKY, 49, part('body', at('translate(-2 9.5) scale(.88)', body() + neck('M42 38L43 26') + band + at('translate(43 19)', shut + round() + dot(3, -2, 3.5, PAPER) + dot(3.3, -3.7, 1.9, INK) + dot(4, -4.4, .6, PAPER)) + part('wing', at('translate(6.5 10.5) scale(.8)', raised)))) + part('stone', stone(36.5, 16, '#26334b', '#4b5c7a', '#8b9bb8')) + part('stone two', stone(35.2, 11, '#cfc3a6', PAPER, '#ffffff')) + part('stone three', stone(36.8, 6, '#26334b', '#4b5c7a', '#8b9bb8'))],
    ['Your Majesty', 'chess', DUSK, 49, part('body', at('translate(3 8.5) scale(.88)', body() + cloak + part('head', neck('M42 38L43 26') + fur + at('translate(43 19) rotate(-10)', shut + round() + line('M0 -2.5Q3 0 6 -2.5', PAPER, 2)) + part('crown', at('translate(41.5 11) rotate(-14)', crown)))))],
    ['I’m the fool', 'durak', SKY, 49, part('body', at('translate(4 9.5) scale(.86)', body() + part('wing', at('translate(3 6) scale(.9)', raised) + at('translate(12.5 15) rotate(-12)', fan)) + part('head', neck('M42 38L43 26') + ruff + at('translate(43 19)', open + round() + eye) + part('cap', at('translate(42 11.5) rotate(-6)', cap)))))],
    ['Poker face', 'poker', SKY, 49, part('body', at('translate(3 7) scale(.9)', body() + part('head', neck('M42 38L43 26') + band + bow + at('translate(43 19)', shut + round() + eye + spectacles)) + part('wing', raised + part('cards', at('translate(13 15)', card(-20, back) + card(6, back))))))],
    // The scholar, who is a secret
    ['That’s history', 'history', DUSK, 49, part('body', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-4)', shut + round() + at('translate(-3.5 -1)', beard) + eye + brow + glasses)) + part('wing', raised + at('translate(15 15) rotate(-8)', scroll)))],
    ['Us again', 'pair', '#a9c4cf', 50, part('rain', line('M8 3L7 6.5M3 13L2 16.5M55 2L54 5.5M62 9L61 12.5M2.5 26L1.5 29.5M62 27L61 30.5M59 39L58 42.5M1.5 41L.5 44.5', '#5f8fa3', 1.4)) + part('right', at('translate(24 19) scale(.59)', calmly('#b99468', '#9a7650', '#775a3c', '#b8946c'))) + part('parasol', at('translate(-4 0)', parasol)) + part('left', at('translate(-3 19) scale(.59)', calmly()))],
    ['I’ve been around', 'traveller', SKY, 49, part('body', at('translate(3 7) scale(.9)', body() + part('head', neck('M42 38L43 26') + scarf + at('translate(43 19) rotate(-6)', open + round() + eye) + part('hat', at('translate(42 10.7) rotate(-8)', straw))) + part('wing', raised + at('translate(13 13) rotate(-10)', suitcase))))],
    ['Not over yet', 'comeback', SKY, 49, part('body', at('translate(2 5) scale(.92)', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-10)', tuft + open + round() + eye + firm + headband)) + part('wing', at('translate(1 2)', raised)))) + part('drip', drip(6, 14, -50)) + part('drip two', drip(18, 5, -25, .8)) + part('drip three', drip(58, 9, 40)) + part('drip four', drip(60, 33, 70, .75)) + part('drip five', drip(3, 27, -75, .7))],
    ['Tea?', 'tea', DUSK, 49, part('body', at('translate(3 7) scale(.88)', body() + part('head', neck('M42 38L43 26') + band + bow + at('translate(43 19) rotate(4)', shut + round() + smile)) + part('wing', raised))) + part('tray', at('translate(17 21) scale(.95)', tea))],
    ['Past my bedtime', 'night', '#5d7390', 49, part('body', at('translate(6 7.5) scale(.88)', body() + part('wing', at('translate(-1 3)', raised)) + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(2)', bill + round() + sleepy + part('cap', nightcap))))) + line('M27 29L9.5 16.5', '#a9713f', 1.7) + part('lantern', at('translate(10.5 27.5) scale(.9)', lantern))],
    ['Perfect balance', 'crane', '#a9c4cf', 49, rock + part('body', leg + part('foot', tucked) + part('far', at('translate(57 0) scale(-.62 .62) rotate(-46 34 45)', raised)) + at('translate(8 -1.5) scale(.68)', body() + part('head', neck('M42 38L43 26') + band + at('translate(43 19) rotate(-4)', round() + costume + eye))) + part('wing', at('translate(5 -1.5) scale(.68) rotate(-44 34 45)', raised)))],
  ];
  const ripples = high => line(`M6 ${high + 6}H20M42 ${high + 9}H58M24 ${high + 12}H34`, RIPPLE, 1.8);
  // How many lessons each game has: the same as in sync.js, and checked by test/ducks.test.js
  const LESSONS = { mahjong: 20, backgammon: 12, cribbage: 12, hanafuda: 10, go: 16, chess: 16, durak: 17, poker: 14 }, GAMES = Object.keys(LESSONS), FIRST = 7, SECRET = FIRST + GAMES.length;
  // What is heard with it: a sound of the ducks, and then a few of the game's own
  const HEARD = { mahjong: ['wow', 'discard', .5], backgammon: ['haha', 'rattle', .3, .45, .62, .8, .95], cribbage: ['hello', 'peg', .55, .95, 1.35], hanafuda: ['wow', 'cardturn', .45], go: ['think', 'place', .45, .8, 1.15], chess: ['game', 'place', .7], durak: ['haha', 'cardtake', .6], poker: ['think', 'cardturn', .7], history: ['game', 'cardturn', .4], pair: ['game'], traveller: ['hello'], comeback: ['wow'], tea: ['game'], night: ['think'], crane: ['oops'] };
  function learned(game) {
    let done = [];
    try { done = JSON.parse(localStorage.getItem(`ts-learn-${game}`)).done; } catch (err) { /* none yet, or storage is off */ }
    const of = LESSONS[game];
    return { done: Array.isArray(done) ? new Set(done.filter(i => Number.isInteger(i) && i >= 0 && i < of)).size : 0, of };
  }
  // The games whose history has been read in this browser
  function read() {
    try { const l = JSON.parse(localStorage.getItem('ts-history')); return Array.isArray(l) ? GAMES.filter(g => l.includes(g)) : []; } catch (err) { return []; }
  }
  // Once it is yours it stays yours, also when a game is added later. It is kept with the other ducks you
  // found (secrets.js). Before poker came it was not, and seven histories were all there were
  function found() {
    try {
      const l = JSON.parse(localStorage.getItem('ts-ducks'));
      if (Array.isArray(l) && l.includes('history')) return true;
    } catch (err) { /* damaged, or storage is off */ }
    const have = read();
    if (have.length === GAMES.length) return true;
    try { return localStorage.getItem('ts-scholar') === 'met' && GAMES.slice(0, 7).every(g => have.includes(g)); } catch (err) { return false; }
  }
  return {
    SECRET, read, found,
    of: game => (GAMES.includes(game) ? FIRST + GAMES.indexOf(game) : -1), learned, LESSONS,
    // played by sfx when it comes up
    heard(i) { const [duck, what, ...at] = HEARD[ALL[i][1]] || [ALL[i][1]]; return [['duck', { option: duck }], ...at.map(after => [what, { after, strength: .6 }])]; },
    count: ALL.length, word: i => ALL[i][0], sound: i => ALL[i][1], high: i => ALL[i][3],
    // The duck has a window of its own that ends at the water
    tile(i) {
      const [, , sky, high, duck, on = ripples(high)] = ALL[i];
      return `<svg class="duck" color="${INK}" viewBox="0 0 64 64" aria-hidden="true"><path d="M0 0H64V64H0Z" fill="${sky}"/><path d="M0 ${high}H64V64H0Z" fill="${WATER}"/><svg width="64" height="${high}">${duck}</svg>${on}</svg>`;
    },
    big: i => `<svg class="dk" viewBox="0 0 64 ${ALL[i][3]}" aria-hidden="true">${ALL[i][4]}</svg>`,
    rings: `<svg class="dk-rings" viewBox="0 0 64 14" aria-hidden="true"><ellipse cx="32" cy="5" rx="25" ry="4"/><ellipse class="two" cx="32" cy="5" rx="25" ry="4"/></svg>`,
  };
})();
