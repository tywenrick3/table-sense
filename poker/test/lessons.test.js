// The lessons say true things: hands are ranked, chances are counted and bets are put to the rules.
// Run from the project folder:  node poker/test/lessons.test.js   (add --charts to write out the two charts again)
const O = require('../js/odds.js'), R = require('../js/rules.js'), H = require('../js/habits.js'), T = require('../js/think.js'), C = require('../js/coach.js'), { LESSONS, RAISED } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t ? t.split(' ').map(card) : [];
const steps = LESSONS.flatMap(l => l.steps), at = title => { const s = steps.find(s => s.title === title); if (!s) throw new Error(title); return s; };
const pickings = (l, n) => n ? l.flatMap((c, i) => pickings(l.slice(i + 1), n - 1).map(r => [c, ...r])) : [[]];
const row = (s, name) => (s.rows || []).find(r => r.label === name)?.cards || [], middle = s => row(s, 'The middle'), mine = s => row(s, 'Your cards'), them = s => row(s, 'Their cards');
const answer = title => { const s = at(title); return s.options[s.answer]; }, near = (a, b, by = .012) => Math.abs(a - b) <= by;
const same = (a, b) => [...a].sort().join() === [...b].sort().join();
const DRAWN = ['ranks', 'seats', 'pot', 'dots', 'scale', 'sums', 'chart'];

assert(LESSONS.length === 14 && LESSONS.findIndex(l => l.later) === 8 && LESSONS.slice(8).every(l => l.later), 'eight lessons, then six later ones');
assert(new Set(steps.map(s => s.title)).size === steps.length, 'every step has its own title');
for (const s of steps) {
  assert(s.title && s.text && (s.rows || DRAWN.some(k => s[k])), `${s.title}: words, and something to look at`);
  const seen = (s.rows || []).flatMap(r => r.cards).filter(c => c !== null);
  assert(seen.every(c => Number.isInteger(c) && c >= 0 && c < 52) && (new Set(seen).size === seen.length || s.title === 'Two of one suit'), `${s.title}: real cards, each only once`);
  assert([0, 3, 4, 5].includes(middle(s).length), `${s.title}: as many cards in the middle as there can be`);
  if (s.options) assert(s.options[s.answer] && s.why && !s.task, `${s.title}: has an answer`);
  if (s.task) { const good = pickings(s.rows.filter(r => r.tap).flatMap(r => r.cards), s.pick).filter(s.goal); assert(good.length === 1 && s.ok && s.no, `${s.title}: one answer, found ${good.length}`); }
  if (s.task && s.pick === 5 && middle(s).length) { const all = [...middle(s), ...mine(s)], good = pickings(all, 5), top = O.rate(all); assert(good.filter(h => O.rate(h) === top).length === 1 && good.find(s.goal) && O.rate(good.find(s.goal)) === top, `${s.title}: the best five, and no other five as good`); }
  if (s.pot && s.pot.bet) assert(s.pot.bet < s.pot.in, `${s.title}: their bet is in the pot`);
}

// which hands win
const kinds = s => s.rows.map(r => r.cards.length === 5 && O.rate(r.cards));
for (const t of ['Pairs and threes', 'Three and two']) { const [a, b] = kinds(at(t)); assert(b > a && at(t).answer === 1, t); }
{ const s = at('Five in order'); assert(same(row(s, 'Choose one').filter(c => O.kind(O.rate([...row(s, 'You have'), c])) === 'straight'), cards('7C')), 'the seven finishes it'); }
assert(O.kind(O.rate(cards('AH JH 8H 5H 3H'))) === 'flush', 'a flush');
const wins = s => Math.sign(O.rate([...mine(s), ...middle(s)]) - O.rate([...them(s), ...middle(s)]));
for (const t of ['The higher pair', 'The side card', 'When it makes no difference', 'The middle can be best']) assert([0, 2, 1][[1, 0, -1].indexOf(wins(at(t)))] === at(t).answer, `${t}: who wins`);
for (const t of ['The flop', 'The turn']) assert((wins(at(t)) > 0 ? 0 : 1) === at(t).answer, `${t}: who is ahead`);
assert(wins(at('The river')) > 0 && wins(at('The cards are shown')) > 0, 'you win both hands');

// chances
const facing = (a, b, board = []) => { const r = O.facing(a, b, board, 40000), n = r.win + r.share + r.lose; return { win: r.win / n, lose: r.lose / n }; };
{ const r = facing(mine(at('Two cards each')), them(at('Two cards each'))); assert(r.lose > r.win && r.win > .45, 'nearly even'); }
{ const s = at('How good is a pair?'); assert(near(facing(...s.rows.map(r => r.cards)).win, s.dots[0] / 100), 'nines against ace and king'); }
assert(near(facing(mine(at('The same high card')), them(at('The same high card'))).win, .7, .03), 'seven in ten');
{ const s = at('Losing with the best hand'); assert(near(facing(mine(s), them(s)).win, s.dots[0] / 100), 'aces against kings'); }
const any = hand => { const random = O.chance(5); let w = 0; const n = 60000; for (let i = 0; i < n; i++) { const l = []; while (l.length < 7) { const c = Math.floor(random() * 52); if (!hand.includes(c) && !l.includes(c)) l.push(c); } const a = O.rate([...hand, ...l.slice(2)]), b = O.rate(l); w += a > b ? 1 : a === b ? .5 : 0; } return w / n; };
for (const [h, p] of [['7C 2D', .35], ['KD QC', .61], ['9C 5D', .43], ['AC AD', .85]]) assert(near(any(cards(h)), p), `${h} wins ${p}`);
assert(near(any(cards('AS 8S')) - any(cards('AS 8D')), .03), 'one suit is worth about three in a hundred');
const rest = s => Array.from({ length: 52 }, (_, c) => c).filter(c => ![...middle(s), ...mine(s)].includes(c)), makes = (s, kind) => rest(s).filter(c => O.kind(O.rate([...middle(s), ...mine(s), c])) === kind);
assert(makes(at('Count them'), 'flush').length === 9, 'nine hearts left');
assert(makes(at('Both ends of a straight'), 'straight').length === 8, 'eight cards make the straight');
{ const s = at('From cards to a chance'); assert(rest(s).length === 46 && makes(s, 'flush').length === 9 && 9 / 46 < .2, 'nine of 46'); }
{ const s = at('With two cards to come'), l = pickings(rest(s), 2); assert(near(l.filter(p => O.kind(O.rate([...middle(s), ...mine(s), ...p])) === 'flush').length / l.length, .35, .006) && s.dots[0] === 35, 'two cards to come'); }
{ const s = at('Cards that help them too'); for (const t of ['TH', 'TC']) assert(O.kind(O.rate([...middle(s), ...mine(s), card(t)])) === 'straight', `${t} makes it`); }

// prices
const price = s => s.pot.bet / (s.pot.in + s.pot.bet);
assert(price(at('What a call buys')) === .25 && near(price(at('The sum')), 1 / 3, 1e-9), 'one in four, one in three');
for (const t of ['Put the two together', 'A smaller bet']) { const s = at(t); assert(Math.ceil(price(s) * 100) === s.scale.need && makes(s, 'flush').length === 9 && s.scale.win === 20 && (s.scale.win > s.scale.need ? 'Call' : 'Fold') === answer(t), t); }
{ const s = at('So that nobody draws for free'), p = facing(them(s), mine(s), middle(s)).win; assert(near(p, .2, .015), 'a heart, about 20 in 100'); assert(same(s.options.filter(x => Number(x) / (100 + 2 * x) > p), [answer(s.title)]) && Math.round(6000 / 220) === 27 && Math.round(2000 / 140) === 14, 'only 60 is too dear'); }
{ const s = at('So that worse hands pay'), v = h => O.rate([...cards(h), ...middle(s)]), m = O.rate([...mine(s), ...middle(s)]); assert(m > v('KS TD') && m < v('4D 4C'), 'who pays whom'); }

// the tiny game: every deal, counted in counters for 90 deals
{
  const gain = (bluff, call) => 15 * [['A', 'K'], ['A', 'Q'], ['K', 'A'], ['K', 'Q'], ['Q', 'A'], ['Q', 'K']].reduce((n, [me, they]) => {
    const show = 'QKA'.indexOf(me) > 'QKA'.indexOf(they) ? 1 : -1, calls = they === 'A' ? 1 : they === 'K' ? call : 0, bet = calls * 2 * show + (1 - calls);
    const b = me === 'A' ? 1 : me === 'Q' ? bluff : 0; return n + b * bet + (1 - b) * show;
  }, 0);
  const rows = at('How often?').sums.slice(1); [0, 1 / 3, 1].forEach((b, i) => [1, 0].forEach((c, k) => assert(near(gain(b, c), Number(rows[i][k + 1].replace('−', '-')), 1e-9), `bluff ${b}, call ${c}: ${gain(b, c)}`)));
}

// what the rules say about the bets
const act = (s, seat, a) => assert(R.act(s, seat, a), `allowed: ${JSON.stringify(a)}`), start = (a, b, board = 'JC 8D 3S 5C KH') => R.start(() => .5, 0, { deals: [{ hands: [cards(a), cards(b)], board: cards(board) }] });
{ const s = start('KS TS', '2C 2D', 'TC 6D 2H 9S 4D'), c = R.choices(s, 0); assert(c.call === 10 && answer('Two bets to begin with') === '10' && s.stacks.join() === '990,980', 'the small blind has 10 to pay');
  act(s, 0, { type: 'call' }); act(s, 1, { type: 'check' }); assert(s.turn === 1 && R.pot(s) === 40 && R.choices(s, 1).check, 'after the flop the dealer goes last'); act(s, 1, { type: 'raise', to: 40 });
  const d = R.choices(s, 0); assert(d.call === 40 && d.least === 80 && R.pot(s) === 80, 'call 40, or raise to 80'); }
{ // the first full hand, played out. None of the advice in it is something the coach would call a mistake
  const s = start('AD JD', '9H 8H'), judged = a => { const v = R.view(s, 0), said = C.judge(v, a, T.study(v, 'careful'), 'careful'); assert(!said || said.symbol === '✓', `the coach agrees: ${JSON.stringify(a)} ${said && said.text}`); act(s, 0, a); };
  const pot = t => assert(R.pot(s) === at(t).pot.in && same(s.board, middle(at(t))), `${t}: the pot and the cards`);
  judged({ type: 'raise', to: 60 }); act(s, 1, { type: 'call' });
  pot('On the flop'); act(s, 1, { type: 'check' }); judged({ type: 'raise', to: 60 }); act(s, 1, { type: 'call' });
  pot('On the turn'); act(s, 1, { type: 'check' }); judged({ type: 'raise', to: 120 }); act(s, 1, { type: 'call' });
  pot('On the river'); act(s, 1, { type: 'check' }); judged({ type: 'raise', to: 240 }); act(s, 1, { type: 'call' });
  assert(s.show && s.show.won[0] === 960, 'you win 960');
}

// what they could have
{
  const look = T.board ? T.board([]) : { at: O.standing(O.against(new Float64Array(O.COUNT).fill(1), O.table([], 150))) };
  const chart = who => { const sum = new Float64Array(169), n = new Float64Array(169); O.PAIRS.forEach(([a, b], i) => { const x = 12 - Math.max(O.high(a), O.high(b)), y = 12 - Math.min(O.high(a), O.high(b)), one = Math.floor(a / 13) === Math.floor(b / 13), k = one ? x * 13 + y : y * 13 + x; const c = H.choose(who, look.at[i], { call: 10, pot: 30, street: 0, raises: 0, can: true, far: true }); sum[k] += c.half + c.pot + c.all; n[k]++; }); return [...sum].map((x, k) => Math.round(x / n[k] * 9)).join(''); };
  if (process.argv.includes('--charts')) console.log(`const RAISED = { careful: '${chart('careful')}', bold: '${chart('bold')}' };`);
  for (const who of ['careful', 'bold']) assert(RAISED[who] === chart(who), `the chart of ${who} is what they do`);
  const dark = who => [...RAISED[who]].reduce((n, x, k) => n + (x >= 5 ? k % 14 === 0 ? 6 : Math.floor(k / 13) < k % 13 ? 4 : 12 : 0), 0) / O.COUNT; assert(dark('careful') < .3 && dark('bold') > .5, `dark ${dark('careful')} ${dark('bold')}`);
  assert(pickings([0, 1, 2, 3], 2).length === 6 && pickings([0, 1, 2], 2).length === 3, 'ways to hold a pair');
  // raised, bet and bet again
  const story = who => { const s = R.start(() => .5, 1, { deals: [{ hands: [cards('3C 3D'), cards('7H 6S')], board: cards('KS 9D 4C 2H 8S') }] }); act(s, 1, { type: 'raise', to: 60 }); act(s, 0, { type: 'call' }); act(s, 0, { type: 'check' }); act(s, 1, { type: 'raise', to: 60 }); act(s, 0, { type: 'call' }); act(s, 0, { type: 'check' }); act(s, 1, { type: 'raise', to: 120 });
    assert(R.pot(s) === 360, 'the pot'); const w = T.read(R.view(s, 0), 1, who, []), p = h => w[O.number(...cards(h))]; const none = O.PAIRS.reduce((n, l, i) => n + (T.group(l, s.board, 0) === 3 ? w[i] : 0), 0); return { best: p('AH KD'), low: p('7H 6S'), ace: p('AH 5C'), none }; };
  const c = story('careful'), b = story('bold'); console.log('careful', c, 'bold', b);
  assert(c.best > 20 * c.low && c.best > 20 * c.ace, 'ace and king fits Careful best'); assert(c.none < .02 && b.none > .1, 'Bold could have nothing');
}
console.log(failures ? `${failures} FAILED` : `ok: ${steps.length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
