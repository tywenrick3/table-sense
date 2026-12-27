// The finished games a browser keeps for the reviews.  node test/finished.test.js
const S = {}, load = () => { delete require.cache[require.resolve('../js/finished.js')]; return require('../js/finished.js'); };
let failures = 0, now = 1e12, full = false;
const assert = (ok, what) => { if (!ok) { failures++; console.log('FAIL:', what); } }, list = what => JSON.parse(S[`ts-${what}-finished`] || '[]');
Date.now = () => now;
global.localStorage = { getItem: k => k in S ? S[k] : null, setItem: (k, v) => { if (full) throw Error('full'); S[k] = v; }, removeItem: k => { delete S[k]; } };

let f = load();
for (let i = 0; i < 25; i++) { now += 1000; assert(f.keep('go', { i }) === now, 'your own games are all kept'); }
assert(list('go').length === 20 && list('go')[0].i === 5 && list('go')[19].when === now, 'the last 20 stay, each with its time');

// a page that says over and over that the game has ended
for (let i = 0; i < 500; i++) { now += 100; f.keep('go', { bad: i }, true); }
assert(list('go').filter(g => 'bad' in g).length === 1, 'does not push out your games');
assert(f.keep('go', { i: 'mine' }) === now, 'a game of your own is still kept meanwhile');
now += 60000;
assert(f.keep('go', { i: 'later' }, true) === now, 'and so is the next real game with a friend');

S['ts-bg-finished'] = 'damaged';
assert(f.keep('bg', { i: 1 }) === now && list('bg').length === 1, 'a damaged list is replaced');
f = load(); S['ts-bg-finished'] = 'damaged';
assert(f.keep('bg', { i: 1 }, true) === now && list('bg').length === 1, 'with a friend too');
S['ts-chess-finished'] = '{"a":1}';
assert(f.keep('chess', { i: 1 }) === now && list('chess').length === 1, 'so is one of the wrong kind');
full = true;
assert(f.keep('go', {}) === null, 'a full browser keeps nothing, and nothing breaks');
S['ts-go-finished'] = 'damaged';
assert(f.keep('go', {}) === null, 'even when the list was damaged');
console.log(failures ? `${failures} FAILURES` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
