// The ducks of the games: how they are earned; and the best birds, the same everywhere.  node test/ducks.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), S = {};
let failures = 0;
const assert = (ok, what) => { if (!ok) { failures++; console.log('FAIL:', what); } };
global.localStorage = { getItem: k => (k in S ? S[k] : null), setItem: (k, v) => { S[k] = v; } };
const ducks = new Function(`${read('js/ducks.js')}\nreturn ducks;`)(), sfx = require('../js/sound.js'), gamecard = require('../js/gamecard.js');

const games = Object.keys(ducks.LESSONS);
assert(games.length === 8 && ducks.count === 22, 'eight more ducks, and seven secrets');
for (const [i, g] of games.entries()) {
  const lessons = (read(`${g}/js/lessons.js`).match(/^\s*\{ (?:later: true, )?title: '[^']+',(?: later: true,)? steps: \[/gm) || []).length;
  assert(lessons === ducks.LESSONS[g], `${g} has ${lessons} lessons`);
  assert(ducks.of(g) === 7 + i && ducks.sound(ducks.of(g)) === g, `${g} has its own duck, with the number that is sent`);
  assert(ducks.heard(ducks.of(g)).every(([what, { option }]) => what === 'rattle' || (sfx.ACTIONS[what] && (!option || sfx.ACTIONS[what].options[option]))), `${g}: sounds that there are`);
  assert(read('css/ducks.css').includes(`.rx-${g} `), `${g}: it moves`);
  assert(/js\/ducks\.js/.test(read(`${g}/learn.html`)) && /css\/ducks\.css/.test(read(`${g}/learn.html`)) && /css\/ducks\.css/.test(read(`${g}/index.html`)), `${g}: on both pages`);
}
assert(read('js/sync.js').includes(`LESSONS = { ${games.map(g => `${g}: ${ducks.LESSONS[g]}`).join(', ')} }`), 'sync.js counts the same lessons');
assert(ducks.of('tennis') === -1 && ducks.of(undefined) === -1 && ducks.of('toString') === -1, 'no duck for what is not a game');
assert(ducks.heard(0).length === 1 && ducks.heard(0)[0][1].option === 'hello', 'the others sound as they did');

const done = l => { S['ts-learn-go'] = JSON.stringify({ at: 0, done: l }); return ducks.learned('go').done; }, all = Array.from({ length: 16 }, (_, i) => i);
assert(ducks.learned('go').done === 0 && done(all) === 16 && done(all.slice(1)) === 15, 'it takes every lesson');
assert(done([...all.slice(1), 1, 1, 16, 99, -1, 'x', 1.5]) === 15, 'and each counts once');
for (const bad of ['{', 'null', '{"done":5}', '[]']) { S['ts-learn-go'] = bad; assert(ducks.learned('go').done === 0, `damaged: ${bad}`); }

// ---- the secret one ----
assert(ducks.SECRET === 15 && ducks.sound(15) === 'history' && !ducks.found() && read('css/ducks.css').includes('.rx-history '), 'nobody has it at first');
S['ts-history'] = JSON.stringify(games.slice(1)); assert(!ducks.found() && ducks.read().length === 7, 'seven are not enough');
S['ts-history'] = JSON.stringify([...games].reverse()); assert(ducks.found(), 'all eight, in any order');
// it stays with whoever had it before poker came, and with whoever has been given it
S['ts-history'] = JSON.stringify(games.slice(0, 7)); S['ts-scholar'] = 'met'; assert(ducks.found(), 'seven were enough then');
S['ts-history'] = JSON.stringify(games.slice(0, 6)); assert(!ducks.found(), 'but not six'); delete S['ts-scholar'];
S['ts-ducks'] = '["night","history"]'; assert(ducks.found(), 'kept with the others'); delete S['ts-ducks'];
for (const bad of ['{', 'null', '7', '["tennis"]', '{"length":7}']) { S['ts-history'] = bad; assert(!ducks.found() && !ducks.read().length, `damaged: ${bad}`); }
assert(ducks.heard(15).every(([what, { option }]) => sfx.ACTIONS[what] && (!option || sfx.ACTIONS[what].options[option])), 'its sounds exist');
for (const g of games) { const page = read(`${g}/history.html`); assert(page.indexOf('js/ducks.js') > 0 && page.indexOf('js/ducks.js') < page.indexOf('js/history.js') && page.includes('css/ducks.css'), `${g}: its history can bring it`); }
for (const f of ['index.html', 'you/index.html', 'privacy/index.html', ...games.flatMap(g => [`${g}/index.html`, `${g}/learn.html`, `${g}/history.html`])]) assert(!/(secret|scholar) duck/i.test(read(f)), `${f} does not give it away`);

// ---- the birds ----
const list = gamecard.RANK.map(b => `'${b}'`).join(', ');
assert(gamecard.RANK.length === 8 && gamecard.RANK.every(b => gamecard.BIRDS[b] && gamecard.WHY[b] && gamecard.portrait(b).includes('gc-bird')), 'every bird has a place, a picture and a meaning');
assert(read('js/sync.js').includes(`RANK = [${list}]`) && read('tablesense_accounts.py').includes(`BIRDS = (${list})`), 'the same order in all three places');
const play = (bird, accuracy = 80) => { gamecard.facts({ game: 'Chess', bird, list: ['good'], accuracy, before: [], won: true, moves: 20, them: 'Ana' }); return gamecard.best().chess; };
assert(play(null) === undefined && play('crane', null) === undefined, 'a game that was too short says nothing');
assert(play('goose') === 'goose' && play('swan') === 'swan' && play('owl') === 'swan' && play('crane') === 'crane', 'the best one stays');
S['ts-birds'] = '{"chess":"dragon","go":"owl"}';
assert(gamecard.best().chess === undefined && gamecard.best().go === 'owl', 'nothing that is not a bird');
S['ts-birds'] = 'damaged';
assert(play('owl') === 'owl', 'a damaged list is replaced');
console.log(failures ? `${failures} FAILURES` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
