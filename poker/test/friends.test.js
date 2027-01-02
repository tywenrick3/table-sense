// A table of friends over a line that drops out: everyone sees the same game and only their own cards, the computer plays
// for whoever is missing, and every game comes to an end. Run from the project folder: node poker/test/friends.test.js
const { Party } = require('../../js/party.js'), holdem = require('../js/rules.js'), odds = require('../js/odds.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok && failures++ < 12) console.log('FAIL:', msg); };
const random = odds.chance(Number(process.argv[2]) || 5), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), NAMES = { h: 'Ana', a: 'Bo', b: 'Cy', c: 'Di' };
function relay() {
  const room = { host: null, on: new Map(), queue: [] };
  const roster = () => { for (const p of room.on.values()) { p.net.peers = [...room.on.keys()]; p.net.host = room.host; } for (const p of [...room.on.values()]) p.h.onRoster(); };
  room.join = (id, make) => { const net = { id, peers: [], host: null, isHost: () => net.host === id, sent: async () => {}, send: (to, data) => { if (room.on.has(id) && room.on.get(id).net === net) room.queue.push({ from: id, to, data: JSON.parse(JSON.stringify(data)) }); } }, table = make(net), h = table.handlers(); if (!room.host) room.host = id; room.on.set(id, { net, h, table }); h.onOpen(); roster(); };
  room.drop = id => { const p = room.on.get(id); room.on.delete(id); room.queue = room.queue.filter(m => m.to !== id); p.h.onDown(); if (room.on.size) roster(); };
  room.run = () => { let n = 0; while (room.queue.length && n++ < 2000) { const m = room.queue.shift(); for (const [id, p] of [...room.on]) if (id !== m.from && (!m.to || m.to === id)) { spy(id, m.data); p.h.onMessage(m.from, m.data); } } assert(n < 2000, 'the messages settle down'); };
  return room;
}
let truth = null, seatOf = () => -1, told = 0;
// Nothing sent to anyone holds a card they should not see yet
function spy(id, data) {
  if (data.do !== 'table') return;
  for (const { v } of data.frames) { told++; assert(!('deck' in v) && !('deals' in v) && v.hands.every((h, i) => i === data.seat || h.every(c => c === null) || (v.show ? v.show.open.includes(i) : v.open)), `${id} is told a hidden card`); if (v.log) assert(v.log.every(x => x.hands.every((h, i) => i === data.seat || x.open.includes(i) || h.every(c => c === null)) && x.board.length === x.seen), 'nor afterwards'); }
}
const pick = l => l[Math.floor(random() * l.length)];
function choose(v) {
  if (v.phase === 'show') return { type: 'ready' };
  const c = holdem.choices(v, v.me), r = random();
  return r < .2 && c.least !== null ? { type: 'raise', to: r < .05 ? c.most : c.least } : c.check ? { type: 'check' } : r < .5 ? { type: 'fold' } : { type: 'call' };
}
let games = 0, moves = 0, drops = 0, out = 0;
const until = Date.now() + 9000;
for (let k = 0; Date.now() < until; k++) {
  const players = 2 + k % 3, length = [10, 10, 0][k % 7 % 3], guests = players === 2 ? 1 : 1 + Math.floor(random() * (players - 1)), ids = ['h', 'a', 'b', 'c'].slice(0, guests + 1), room = relay(), kept = {}, last = {};
  const sit = id => room.join(id, net => new Party({ id: 'poker', rules: holdem, net, name: NAMES[id], grace: 0, random, options: () => ({ players, length, reveal: false }), bots: ['Curious', 'Careful', 'Bold'], saved: kept[id] ? JSON.parse(kept[id]) : null, keep: t => { kept[id] = JSON.stringify(t); }, show: f => { last[id] = f[f.length - 1].v; } })), at = id => room.on.get(id) && room.on.get(id).table;
  for (const id of ids) { sit(id); room.run(); }
  seatOf = id => id === 'h' ? 0 : at('h').t.seats.findIndex(p => p.cid === id);
  if (players > 2) { assert(!at('h').playing, 'more than two wait for the host'); at('h').start(); room.run(); }
  for (let round = 0; round < 2; round++) {
    let turns = 0;
    while (!holdem.over(at('h').t.s) && turns++ < 20000) {
      const host = at('h'), seat = pick(holdem.waiting(host.t.s)), id = ids.find(i => seatOf(i) === seat);
      if (host.minds(seat)) host.answer(choose(holdem.view(host.t.s, seat)), seat); else if (at(id) && at(id).playing) at(id).act(choose(at(id).view));
      if (random() < .01) { const who = pick(ids.filter(at)); drops++; if (random() < .5) room.run(); room.drop(who); room.run(); if (who === 'h' || players === 2) sit(who); }
      if (random() < .08) for (const i of ids) if (!at(i)) sit(i);
      room.run(); moves++;
      const { s } = at('h').t;
      if (s.stacks.some((x, i) => !x && !s.hands[i].length)) out++;
      assert(s.stacks.reduce((a, b) => a + b, 0) + (s.show ? 0 : s.put.reduce((a, b) => a + b, 0)) === players * holdem.CHIPS, 'no chip is lost');
      for (const i of ids) if (at(i) && at(i).playing) assert(same(at(i).view, holdem.view(s, seatOf(i))) && same(last[i], at(i).view) && same(at(i).everyone, at('h').everyone), `${i} sees the table as it is`);
    }
    const { t } = at('h');
    assert(holdem.over(t.s), 'the game ends');
    for (const i of ids) if (!at(i)) sit(i);
    room.run();
    const n = t.g, tally = at('h').t.tally.reduce((a, b) => a + b, 0);
    assert(tally <= round + 1 && (t.s.winner === null || at('h').t.tally[t.s.winner] > 0), 'the winner is counted once');
    for (const i of ids) { at(i).act({ type: 'again' }); } room.run();
    assert(!holdem.over(at('h').t.s) && at('h').t.g === n + 1, 'another game starts once everyone wants it');
    games++;
  }
}
assert(games > 8 && drops > 20 && out > 20 && told > 1000, `enough was tried: ${games} games, ${drops} dropouts, ${out} moves with someone out`);
console.log(`${games} games, ${moves} moves, ${drops} dropouts`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
