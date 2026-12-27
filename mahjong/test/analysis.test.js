// Looking back at a finished game: what is kept, whether it plays again, and how choices are judged.  node mahjong/test/analysis.test.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; if (failures < 15) console.log('FAIL:', what); } };
let seed = 1;
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647, queue = [];
const G = new Function('setTimeout', 'localStorage', 'random', `Math.random = random; ${['js/tiles.js', 'js/hand.js', 'js/game.js', 'mahjong/js/think.js', 'mahjong/js/yaku.js', 'mahjong/js/riichi.js', 'mahjong/js/players.js', 'js/coach.js', 'mahjong/js/riichi-coach.js', 'mahjong/js/analysis.js', 'js/gamecard.js', 'mahjong/js/names.js', 'mahjong/js/teach.js'].map(read).join('\n')};
  return { MahjongEngine, RiichiEngine, analysis, names, teach, plain, bestDiscard, isWinningHand };`)(f => queue.push(f), null, random);
const { MahjongEngine, RiichiEngine, analysis, names, teach } = G;

// Seat `me` is a person who plays loosely; the rest is the computer. what: { undo, reload } tries those on the way
function play(n, rich, me, what = {}) {
  seed = n * 7919 + 1;
  queue.length = 0;
  const Rules = rich ? RiichiEngine : MahjongEngine, seats = ['Ana', 'Mei', 'Kenji', 'Hana'].map((name, i) => ({ name, human: i === me }));
  let e = new Rules({ seats, rounds: 4, winds: 1 + n % 2, red: n % 3 > 0 });
  const did = [];
  for (let i = 0; !e.gameOver; i++) {
    if (i > 30000) throw Error('stuck');
    assert(e.view().moves === null, 'nobody sees the record before the game is over');
    if (e.roundOver) { e.act(me, 'next'); continue; }
    const p = e.players[me], c = e.claim, o = c && e.phase === 'claim' && !(me in c.answers) && c.offers[me];
    if (what.reload && random() < .02) { e = new Rules({ seats, rounds: 4, saved: JSON.parse(JSON.stringify(e)) }); queue.length = 0; e.resume(); continue; }
    if (o) {
      const a = o.ron && random() < .8 ? 'ron' : o.pon && random() < .4 ? 'pon' : o.kan && random() < .4 ? 'kan' : (o.chi || []).length && random() < .3 ? { type: 'chi', tiles: o.chi[0] } : 'pass';
      did.push(JSON.stringify(a));
      assert(e.act(me, a), 'an answer is allowed');
    } else if (e.phase === 'discard' && e.current === me) {
      const may = rich ? e.options(me) : { tsumo: e.drawnTile && G.isWinningHand(p.hand), riichi: [], kan: [], barred: [] }, free = p.hand.filter(t => !may.barred.includes(t));
      const forced = rich && p.riichi && !may.tsumo && !may.kan.length, best = free.find(t => G.plain(t) === G.bestDiscard(p.hand.map(G.plain))) || free[0];
      const a = may.tsumo && random() < .9 ? 'tsumo' : may.kan.length && random() < .5 ? { type: 'kan', tile: may.kan[0] } : may.riichi.length && random() < .7 ? { type: 'discard', tile: may.riichi[0], riichi: true } : { type: 'discard', tile: random() < .75 ? best : free[Math.floor(random() * free.length)], riichi: false };
      const before = what.undo && random() < .1 && e.save();
      if (!forced) did.push(JSON.stringify(a));
      assert(e.act(me, a), 'a move is allowed');
      if (before && !e.roundOver) { queue.length = 0; if (e.restore(before) && !forced) did.pop(); }
    } else { const f = queue.shift(); if (!f) throw Error(`stuck in ${e.phase}`); f(); }
  }
  return { item: JSON.parse(JSON.stringify({ when: n, me, rules: rich ? 'riichi' : 'simple', rounds: 4, winds: e.winds, red: e.red, names: seats.map(s => s.name), scores: e.scores, moves: e.view().moves })), did };
}

const saw = {};
let longest = 0;
for (const rich of [false, true]) for (let n = 1; n <= (rich ? 24 : 40); n++) {
  const me = n % 4, { item, did } = play(n, rich, me, { undo: n % 3 === 0, reload: n % 5 === 0 }), steps = analysis.replay(item);
  longest = Math.max(longest, JSON.stringify(item).length);
  assert(steps, `game ${n} plays again`);
  if (!steps) continue;
  assert(analysis.replay(item, true), 'and passes the quick check');
  assert(steps.filter(s => s.a).map(s => JSON.stringify(s.a)).join() === did.map(d => { const a = JSON.parse(d); return JSON.stringify(a.type === 'discard' ? { type: 'discard', tile: a.tile, riichi: Boolean(a.riichi) } : a); }).join(), `every choice of yours is there, and nothing taken back (game ${n})`);
  assert(steps.filter(s => s.kind === 'end').length === item.moves.length && steps[steps.length - 1].v.scores.join() === item.scores.join(), 'every round has an end');
  const turns = steps.map(s => {
    if (s.kind !== 'end') {
      assert(s.v.players.every((p, i) => i === me || p.hand.every(t => t === null)), 'the others’ tiles stay hidden');
      assert(s.v.moves === null, 'and so does the record');
    }
    const rated = analysis.rate(s, rich);
    if (!rated) return null;
    const t = analysis.weigh(s, s.a, rated, rich);
    assert(t.mine, `what you did is one of the choices: ${JSON.stringify(s.a)} in ${JSON.stringify(rated.map(x => x.a))}`);
    assert(t.cost >= 0 && Number.isFinite(t.cost) && t.best.value !== undefined, `a cost is a number of points: ${t.cost} ${s.kind} ${JSON.stringify(s.a)} ${JSON.stringify(rated.map(x => [x.a, x.value]))} ${s.v.wallLeft}`);
    assert(!analysis.bad(t) || (t.said && t.said.text && t.said.why), 'a mistake has a reason');
    assert(!analysis.bad(analysis.weigh(s, t.best.a, rated, rich)), 'the best choice is never a mistake');
    if (['ron', 'tsumo'].includes(analysis.type(s.a))) { assert(!analysis.bad(t), 'winning is never a mistake'); saw.won = 1; }
    if (analysis.bad(t)) { saw[t.said.why] = (saw[t.said.why] || 0) + 1; const l = teach.lesson(s, t, rich); if (l) assert(l in teach.LESSONS && (rich || teach.LESSONS[l] < 9 || teach.LESSONS[l] > 15), `${l} is a lesson for these rules`); }
    if (rich && analysis.type(s.a) === 'kan' && s.kind === 'turn') assert(t.decided && !names.one(t), 'a kan of your own is not judged');
    return t;
  });
  const list = turns.map(names.one), sum = analysis.summary(turns);
  assert(sum.worst.length <= 6 && sum.worst.every(i => analysis.bad(turns[i])), 'the worst are mistakes');
  assert(Math.abs(Object.values(sum.lost).reduce((a, b) => a + b, 0) - sum.cost) < 1e-6, 'what was lost adds up');
  const a = names.accuracy(turns, rich);
  assert(a === null || (a >= 0 && a <= 100), 'accuracy is out of 100');
  assert(analysis.headline(sum, item).startsWith('You '), 'and it ends in words');
  if (n < 6) for (const [what, change] of Object.entries({ // a damaged game is left out, and never breaks the page
    scores: x => { x.scores[0] += 100; }, act: x => { x.moves[0].acts.splice(2, 1); }, swap: x => { x.moves[1].acts[0] = 'dm1'; x.moves[1].acts[1] = 'dm1'; x.moves[1].acts[2] = 'dm1'; }, wall: x => { x.moves[0].wall = `${'A'.repeat(136)}`; }, short: x => { x.moves.pop(); },
    script: x => { x.moves[0].acts[0] = '<img src=x>'; }, none: x => { delete x.moves; }, seat: x => { x.me = 9; }, rules: x => { x.rules = 'other'; }, null: x => { x.moves[0] = null; } })) {
    const x = JSON.parse(JSON.stringify(item));
    change(x);
    assert(analysis.replay(x) === null && analysis.replay(x, true) === null, `damaged: ${what}`);
  }
}
assert(['won', 'win', 'step', 'count', 'risk', 'call', 'riichi'].every(k => saw[k]), `every kind of mistake came up: ${JSON.stringify(saw)}`);
assert(longest < 40000, `a long game is small enough to keep and send (${longest})`);
{ // a table from before the record was kept still plays on, and has nothing to look back at until a new game
  seed = 5; queue.length = 0;
  for (const Rules of [MahjongEngine, RiichiEngine]) {
    const old = JSON.parse(JSON.stringify(new Rules({ rounds: 4 })));
    for (const moves of [undefined, 'x', [null]]) {
      const e = new Rules({ rounds: 4, saved: { ...old, moves } });
      assert(Rules.usable({ ...old, moves }) && e.moves === null, 'an older table is still usable');
      assert(e.act(0, { type: 'discard', tile: e.players[0].hand[0] }) && e.moves === null, 'and goes on');
      e.roundNum = 1; e.newRound();
      assert(MahjongEngine.logged(e.moves), 'the next game is kept');
    }
  }
}
{ // names from another browser are cleaned
  const { item } = play(3, false, 0), steps = analysis.replay({ ...item, names: ['a', '<img src=x onerror=1>', null, 'Hana'] });
  assert(steps.every(s => s.v.players.every(p => !/[<>&"']/.test(p.name))), 'names are cleaned');
}
{ const { parts } = teach, T = t => t.split(' ');
  assert(parts(T('m1 m2 m3 p5 p6 s2 s2 dR dR'), 1) === 5, 'five parts, one of them called');
  assert(parts(T('m1 m2 m5 m6 p5 p6 p8 p9 s2 s2 s5 s6 wE wE'), 0) === 7, 'too many parts are counted'); }
console.log(failures ? `${failures} FAILURES` : `ALL TESTS PASSED (${checks} checks, longest game ${longest} letters, ${JSON.stringify(saw)})`);
process.exit(failures ? 1 : 0);
