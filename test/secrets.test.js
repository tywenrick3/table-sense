// The ducks nobody is told about: how each is found, and that nothing gives them away.  node test/secrets.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let S = {}, failures = 0, friends = [];
const assert = (ok, what) => { if (!ok) { failures++; console.log('FAIL:', what); } };
global.localStorage = { getItem: k => (k in S ? S[k] : null), setItem: (k, v) => { S[k] = v; }, removeItem: k => { delete S[k]; } };
const people = { me: null, ask: async () => ({ friends }) }, sfx = require('../js/sound.js');
const load = () => new Function('people', `${read('js/ducks.js')}\n${read('js/secrets.js')}\n${read('js/flock.js')}\nreturn { ducks, secrets, flock };`)(people);
let { ducks, secrets, flock } = load();
const set = (k, v) => { S[k] = JSON.stringify(v); }, fresh = () => { S = {}; ({ ducks, secrets, flock } = load()); }, noon = new Date(2026, 11, 26, 12).getTime(), late = new Date(2026, 11, 26, 0, 30).getTime();
const GAMES = ['mahjong', 'bg', 'cribbage', 'hanafuda', 'go', 'chess', 'durak', 'poker'], css = read('css/ducks.css');
const mine = () => secrets.NAMES.filter(secrets.has).join();

assert(ducks.count === 22 && secrets.NAMES.map(secrets.number).join() === '15,16,17,18,19,20,21', 'seven of them, with the numbers that are sent');
for (const n of secrets.NAMES) {
  assert(css.includes(`.rx-${n} `) && secrets.tile(n).length === 2, `${n} moves and has a name`);
  assert(ducks.heard(secrets.number(n)).every(([what, { option }]) => sfx.ACTIONS[what] && (!option || sfx.ACTIONS[what].options[option])), `${n}: sounds that there are`);
}
assert(mine() === '', 'nobody has one at first');
for (const g of GAMES.slice(1)) set(`ts-${g}-finished`, [{ when: noon }]);
secrets.look(); assert(mine() === '', 'seven games are not all of them');
set('ts-mahjong-finished', [{ when: noon }]); secrets.look(); secrets.look();
assert(mine() === 'traveller' && S['ts-ducks'] === '["traveller"]' && S['ts-ducks-new'] === '["traveller"]', 'all eight, once');
fresh(); set('ts-go-finished', [{ when: new Date(2026, 11, 26, 5).getTime() }, { when: new Date(2026, 11, 25, 23, 59).getTime() }]); secrets.look(); assert(mine() === '', 'five in the morning and before midnight are not night');
set('ts-go-finished', [{ when: late }]); secrets.look(); assert(mine() === 'night', 'after midnight');
fresh(); set('ts-birds', { go: 'swallow', chess: 'owl' }); secrets.look(); assert(mine() === '', 'other birds do not count');
set('ts-birds', { go: 'crane', chess: 'swan' }); secrets.look(); assert(mine() === 'comeback,crane', 'birds from before count');
fresh(); global.secrets = secrets; const gamecard = require('../js/gamecard.js'), play = (bird, accuracy) => gamecard.facts({ game: 'Go', bird, list: ['good'], accuracy, before: [], won: true, moves: 20, them: 'Ana' });
play('swan', null); assert(mine() === '', 'a game too short says nothing');
play('crane', 90); assert(mine() === 'crane', 'a review finds the crane');
play('swan', 90); assert(mine() === 'comeback,crane' && gamecard.best().go === 'crane', 'and the comeback, also when a better bird is kept');
delete global.secrets;
for (const bad of ['{', 'null', '7', '["dragon"]', '{"length":7}']) { fresh(); for (const k of ['ts-ducks', 'ts-ducks-new', 'ts-birds', 'ts-together', 'ts-go-finished']) S[k] = bad; secrets.look(); assert(mine() === '' && !secrets.pals('a'), `damaged: ${bad}`); secrets.together('a'); }
secrets.earn('dragon'); secrets.earn('history'); assert(mine() === '', 'only what there is');

// the scholar duck is kept with the rest, and no card comes from here. It is not lost when another is found
fresh(); set('ts-history', Object.keys(ducks.LESSONS).slice(0, 7)); S['ts-scholar'] = 'met'; secrets.scholar(); secrets.scholar(); secrets.earn('night');
assert(S['ts-ducks'] === '["history","night"]' && S['ts-ducks-new'] === '["night"]', 'whoever had it before poker keeps it'); delete S['ts-scholar']; delete S['ts-history']; assert(mine() === 'history,night', 'for good');
fresh(); set('ts-history', Object.keys(ducks.LESSONS).slice(0, 7)); secrets.scholar(); assert(mine() === '' && !S['ts-ducks'], 'a new reader needs all eight');

// ---- the two of you ----
fresh(); for (let i = 0; i < 4; i++) secrets.together('ana'); secrets.together('ben');
assert(mine() === '' && !secrets.pals('ana'), 'four games are not enough, nor five with two people');
secrets.together('ana'); assert(mine() === 'pair' && secrets.pals('ana') && !secrets.pals('ben') && !secrets.pals(undefined), 'five with the same one, and only for them');
for (let i = 0; i < 70; i++) secrets.together(`p${i}`); assert(Object.keys(JSON.parse(S['ts-together'])).length === 60, 'it does not grow for ever');

// lasting.js: today's score says who lost, and whether you go on
const score = (() => {
  const src = read('js/lasting.js'), world = { location: { pathname: '/chess/' }, net: { id: 'me', peers: ['ana', 'ben'], who: {}, handlers: {}, send() {}, account: () => null, friends: () => '' }, document: { addEventListener() {}, body: {} }, lake: { call() {}, calm: { matches: true } }, pictures: {}, NET_ROOT: '../' };
  return () => new Function(...Object.keys(world), 'secrets', `${src}\nreturn lasting;`)(...Object.values(world), secrets);
})();
const at = (l, cid, over, won = null) => l.update({ cid, name: 'Ana', mine: 'Me', key: 'k', over, won });
let l;
fresh(); l = score(); at(l, 'ana', false); at(l, 'ana', true, true); at(l, 'ana', false); at(l, 'ana', true, null); at(l, 'ana', false); assert(!secrets.has('tea'), 'winning and drawing are not losing');
at(l, 'ana', true, false); at(l, 'ana', true, false); assert(!secrets.has('tea'), 'losing is not enough');
l = score(); at(l, 'ana', true, false); at(l, 'ana', false); assert(secrets.has('tea') && JSON.parse(S['ts-together']).ana.n === 3, 'the next game is, on another page too, and each game counts once');
fresh(); l = score(); at(l, 'ana', false); at(l, 'ana', true, false); at(l, 'ben', false); assert(!secrets.has('tea'), 'not with somebody else');
fresh(); l = score(); at(l, 'ana', false); at(l, 'ana', true, false); const now = Date.now; Date.now = () => now() + 11 * 60e3; at(l, 'ana', false); Date.now = now; assert(!secrets.has('tea'), 'nor much later');

// ---- seven at the table (flock.js) ----
const row = t => flock.at(t).join(), usual = 'hello,haha,wow,ouch,oops,think,own';
fresh(); assert(row() === usual && !flock.more(), 'the usual ones and the game’s own');
secrets.earn('crane'); assert(row() === 'hello,haha,wow,ouch,oops,own,crane' && flock.more(), 'one you found takes a place');
for (const n of secrets.KEPT) secrets.earn(n);
set('ts-ducks-last', ['night', 'pair']); assert(row() === 'hello,haha,wow,ouch,own,pair,night' && row(false).split(',').length === 7 && !row(false).includes('pair'), 'the last two found, and another where the pair cannot go');
set('ts-ducks-on', ['crane', 'tea', 'hello', 'pair', 'dragon']); assert(row() === 'hello,pair,tea,crane' && row(false) === 'hello,tea,crane', 'what you picked, and nothing else');
set('ts-ducks-on', ['hello', 'haha', 'wow', 'ouch', 'oops', 'think', 'own', 'tea']); assert(row() === usual, 'never more than seven');
for (const bad of ['{', '[]', '7', '["dragon"]', '[null]']) { S['ts-ducks-on'] = bad; S['ts-ducks-last'] = bad; assert(row().split(',').length === 7, `damaged: ${bad}`); }
assert(['hello', 'own', 'chess', 'crane'].map(n => flock.number(n, 9)).join() === '0,9,12,21', 'their numbers');
const learn = g => set(`ts-learn-${g}`, { at: 0, done: Array.from({ length: ducks.LESSONS[g] }, (_, i) => i) });
fresh(); set('ts-ducks-on', ['hello', 'chess']); assert(row() === 'hello', 'a duck you have not earned stays away'); learn('chess'); assert(row() === 'hello,chess' && flock.more(), 'and then it goes to every table');
set('ts-ducks-on', ['own', 'chess', 'wow']); assert(flock.at(true, 'chess').join() === 'wow,own' && flock.at(true, 'go').join() === 'wow,own,chess', 'at its own table it is there once');
S['ts-ducks-on'] = 'null'; assert(row() === usual, 'the usual ones do not change until you pick');
assert(read('js/sync.js').includes("'ducks-on']") && read('tablesense_accounts.py').includes("'ducks-on'}"), 'what you picked follows your account');

// ---- the same list everywhere, and no word of them ----
const list = secrets.NAMES.map(n => `'${n}'`).join(', ');
assert(read('js/sync.js').includes(`ducks: [${list}]`) && read('tablesense_accounts.py').includes(`'ducks': (${list})`), 'the same list in all three places');
const pages = ['index.html', 'you/index.html', 'privacy/index.html', ...Object.keys(ducks.LESSONS).flatMap(g => ['index', 'learn', 'history', 'review'].map(p => `${g}/${p}.html`))];
for (const f of pages) {
  const page = read(f);
  assert(!/(secret|scholar|pair|traveller|comeback|loser|night|crane) duck/i.test(page), `${f} does not give them away`);
  if (page.includes('js/ducks.js')) assert(page.indexOf('js/secrets.js') > page.indexOf('js/ducks.js') && page.includes('css/ducks.css'), `${f} can show one`);
}
for (const f of pages.slice(3)) assert(read(f).includes('js/secrets.js'), `${f} has them`);
for (const f of pages.filter(f => read(f).includes('js/secrets.js'))) assert(read(f).indexOf('js/flock.js') > read(f).indexOf('js/secrets.js'), `${f}: and the picker`);

(async () => {
  fresh(); people.me = { id: 1 }; friends = [{ username: 'ana', together: [{ game: 'go', won: 2, lost: 1, neither: 0 }, { game: 'chess', won: 0, lost: 1, neither: 1 }] }, { username: 'ben', together: [] }];
  let drawn = 0; const ask = async (cid, f) => { secrets.ask(cid, f, () => drawn++); await new Promise(r => setTimeout(r)); };
  await ask('x', { how: 'none', username: 'ana' }); await ask('b', { how: 'friend', username: 'ben' }); assert(mine() === '' && !drawn, 'strangers and new friends');
  await ask('a', { how: 'friend', username: 'ana' }); await ask('a', { how: 'friend', username: 'ana' }); assert(mine() === 'pair' && secrets.pals('a') && drawn === 1, 'games your account knows of count');
  console.log(failures ? `${failures} FAILURES` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})();
