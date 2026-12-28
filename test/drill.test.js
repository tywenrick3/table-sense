// Which positions come up for practice, when they return, and what two devices make of them.  Run:  node test/drill.test.js
const D = require('../js/drill.js');
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL:', m); } };
const day = 1000, own = (w, more) => ({ a: 'x', w, s: 0, t: 0, d: 0, ...more }), ready = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];

// when a position returns
let c = own(5), days = [];
for (let i = 0, d = day; i < 5; i++) { c = D.mark(c, 'found', d); days.push(c.d - d); d = c.d; }
ok(days.join() === '3,7,21,60,60' && c.s === 4, `found on your own, it waits longer each time: ${days}`);
ok(D.mark(c, 'missed', day).d === day + 1 && D.mark(c, 'missed', day).s === 0, 'missed, it is back tomorrow, from the beginning');
ok(D.mark(own(5, { s: 2 }), 'hint', day).s === 2 && D.mark(own(5, { s: 2 }), 'hint', day).d === day + 7 && D.mark(own(5), 'hint', day).d === day + 3, 'a hint keeps it where it is');
ok(D.mark(own(5, { s: 1, t: day - 1, d: day + 4 }), 'found', day).d === day + 4, 'trying it early does not move it on');

// what is in a round
const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`o${i}`, own(i + 1)]));
ok(D.round({}, ready, day).join() === 'r1,r2,r3,r4,r5', 'someone new gets ready-made ones, in order');
ok(D.round({ a: own(1), b: own(9) }, ready, day).join() === 'b,a,r1,r2,r3', 'your own come first, the newest before the rest');
ok(D.round(many, ready, day).length === 8 && !D.round(many, ready, day).some(k => k[0] === 'r'), 'with enough of your own there are no others, and no more than eight');
ok(D.round({ ...many, m: own(1, { t: day - 1, d: day }) }, ready, day)[0] === 'm', 'one you missed yesterday is the first');
ok(D.round({ a: own(1, { t: day, d: day + 1 }), r1: own(0, { a: '', t: day, d: day + 3 }), r2: own(0, { a: '', t: 990, d: 993 }) }, ready, day).join() === 'r2,r3,r4,r5,r6', 'nothing before its day, and ready-made ones come back too');
const all = Object.fromEntries(ready.map(k => [k, own(0, { a: '', t: day, d: day + 2 })]));
ok(!D.round(all, ready, day).length && D.next(all, day) === day + 2 && D.when(day + 2, day) === 'in 2 days' && D.when(day + 1, day) === 'tomorrow', 'sometimes there is nothing, and it says when');

// what is kept
const kept = D.add({ a: own(3, { s: 2, t: 9, d: 30 }) }, { a: { a: 'x', w: 3 }, b: { a: 'y', w: 4, m: [1, 2, 0, 1] } });
ok(kept.a.s === 2 && kept.b.s === 0 && kept.b.m.length === 4, 'a new review adds what is new and leaves the rest');
const lots = D.add({}, Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`k${i}`, { a: '', w: i }])));
ok(Object.keys(lots).length === D.MOST && lots.k199 && !lots.k10, 'the newest are kept');
ok(!Object.keys(D.tidy({ a: 5, b: null, c: { a: 1 }, d: { a: '', w: -1, s: 0, t: 0, d: 0 } })).length && !Object.keys(D.tidy('x')).length && !Object.keys(D.tidy([own(1)])).length, 'damage is left out');
ok(D.today(new Date(2026, 11, 28, 0, 5)) === D.today(new Date(2026, 11, 28, 23, 55)) && D.today(new Date(2026, 11, 29, 0, 5)) === D.today(new Date(2026, 11, 28, 12)) + 1, 'a day begins at midnight where you are');

// the same limits in all three places
const fs = require('fs'), read = f => fs.readFileSync(`${__dirname}/../${f}`, 'utf8');
ok(read('js/sync.js').includes(`.slice(0, ${D.MOST})`) && read('tablesense_accounts.py').includes(`MAX_DRILLS = ${D.MOST} `), 'the browser and the server keep as many');
console.log(bad ? `${bad} FAILED` : 'ALL TESTS PASSED');
process.exit(bad ? 1 : 0);
