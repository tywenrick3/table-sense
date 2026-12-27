// analysis.js — measures a finished game of mahjong, simple or full riichi: every discard, call
// and win of yours that was a choice, against what the coach would have done. No DOM here.
//
// A saved game is { when, me, rules: 'simple' | 'riichi', rounds, winds, red, names, scores, moves }, and
// moves is every round (js/game.js). The rules themselves play it again from that. Each choice
// is judged on what you could see, as the coach does at the table, and only your own are.
//
// Costs are counted in points: what the choice should bring in that round, on average.

const analysis = (() => {
  const full = item => item.rules === 'riichi';
  // The rules, dealing the tiles as they were and waiting to be told every move
  const again = Rules => class extends Rules {
    setUp(opts) { super.setUp(opts); if (opts.past) this.past = opts.past; }
    shuffled() { return MahjongEngine.unpack(this.past[this.roundNum - 1].wall); }
    later() {}
    nudge() {}
  };
  const Simple = again(MahjongEngine), Rich = again(RiichiEngine);
  const ANSWERS = { r: 'ron', p: 'pon', k: 'kan', x: 'pass', c: 'chi' };
  const answers = act => [...act.slice(1).matchAll(/([0-3])(?:([rpkx])|c([mps]\d)([mps]\d))/g)].map(m => ({ seat: Number(m[1]), a: m[2] ? ANSWERS[m[2]] : { type: 'chi', tiles: [m[3], m[4]] } }));

  // One recorded act, made again. False if the rules don't allow it
  function repeat(e, act) {
    const tile = act.slice(1);
    if (e.roundOver) return false;
    if (act[0] !== 'c') return e.phase === 'discard' && e.act(e.current, act === 't' ? 'tsumo' : act[0] === 'k' ? { type: 'kan', tile } : { type: 'discard', tile, riichi: act[0] === 'r' });
    if (e.phase !== 'claim') return false;
    const c = e.claim;
    for (const { seat, a } of answers(act)) {
      const o = c.offers[seat], type = a.type || a;
      if (!o || (type === 'chi' ? !(o.chi || []).some(p => p.join() === a.tiles.join()) : type !== 'pass' && !o[type])) return false;
      if (type === 'chi') c.chi = a.tiles;
      c.answers[seat] = type;
    }
    e.settleClaim();
    return e.claim !== c;
  }

  const copy = x => JSON.parse(JSON.stringify(x));
  // The table as you saw it. The others' tiles are only shown when a round is over
  function seen(e, me) {
    const v = copy(e.view());
    v.moves = null;
    if (!v.roundOver) v.players.forEach((p, i) => { if (i !== me) p.hand = p.hand.map(() => null); });
    return v;
  }
  // What the coach needs in the simple game
  function around(v, me) {
    const set = m => m.tiles[0], you = v.players[me], left = {};
    for (const t of allTileIds()) left[t] = 4;
    for (const t of [...you.hand, ...v.players.flatMap(p => [...p.discards, ...p.melds.flatMap(m => m.tiles)])]) left[t]--;
    return { hand: you.hand, left, wind: you.seatWind, table: { wind: you.seatWind, melds: you.melds.map(set), turns: Math.floor(v.wallLeft / 4), others: v.players.filter((p, i) => i !== me).map(p => ({ name: p.name, melds: p.melds.map(set), discards: p.discards, wind: p.seatWind })) } };
  }
  // The points a finished hand would bring
  function prize(e, me, tile, from) {
    if (!(e instanceof RiichiEngine)) {
      const p = e.players[me], c = new Uint8Array(34), ids = allTileIds();
      [...p.hand, ...(from === null ? [] : [tile])].forEach(t => { c[ids.indexOf(t)]++; });
      const han = think.han(c, p.melds.map(m => ids.indexOf(m.tiles[0])), ids.indexOf(`w${p.seatWind}`));
      return from === null ? (han + 1) * 1200 : han * 1000;
    }
    const w = e.worth(me, tile, from, Boolean(from !== null && e.claim && e.claim.rob));
    return w ? yaku.pay({ base: w.base, winner: me, dealer: e.dealer, from, repeats: e.repeats })[me] : 0;
  }

  // Every choice of yours and the end of every round, in order: { kind, round, name, v, see, a, prize, changes }.
  // kind is turn (a discard, a win on your own draw or a kan), claim (a tile somebody threw) or end. v is the table when you
  // chose, see what the coach is told, a what you did. Null if the game makes no sense. bare: only find out whether it does
  function replay(item, bare = false) {
    try {
      const { me, moves } = item, rich = full(item), out = [];
      if (![0, 1, 2, 3].includes(me) || !MahjongEngine.logged(moves) || !Array.isArray(item.scores) || !['simple', 'riichi'].includes(item.rules)) return null;
      const names = [0, 1, 2, 3].map(i => i === me ? 'You' : String((item.names || [])[i] || 'Player').replace(/[<>&"'`]/g, '').slice(0, 16) || 'Player');
      const e = new (rich ? Rich : Simple)({ seats: names.map(name => ({ name, human: true })), rounds: item.rounds, winds: item.winds, red: item.red, past: moves });
      for (const [n, r] of moves.entries()) {
        if (n) { if (!e.roundOver || e.gameOver) return null; e.dealOn(); }
        const before = [...e.scores], place = { round: n, name: rich ? e.roundName() : `Round ${n + 1}` };
        for (const act of r.acts) {
          const claim = e.phase === 'claim' && act[0] === 'c' && answers(act).find(x => x.seat === me), turn = e.phase === 'discard' && e.current === me && act[0] !== 'c';
          if (!bare && (claim || turn)) {
            const v = seen(e, me), may = rich && turn ? v.options : null, { tile } = turn ? { tile: e.drawnTile } : e.claim, won = turn ? rich ? may.tsumo : Boolean(tile) && isWinningHand(e.players[me].hand) : e.claim.offers[me].ron;
            // after riichi the tile you draw goes by itself, unless it wins or makes a kan
            if (!(turn && rich && v.players[me].riichi && !won && !may.kan.length))
              out.push({ ...place, kind: turn ? 'turn' : 'claim', v, see: rich ? copy(players.sight(e, me)) : around(v, me), prize: won ? prize(e, me, tile, turn ? null : e.claim.from) : 0, offer: claim ? copy(e.claim.offers[me]) : null, tile,
                a: claim ? claim.a : act === 't' ? 'tsumo' : act[0] === 'k' ? { type: 'kan', tile: act.slice(1) } : { type: 'discard', tile: act.slice(1), riichi: act[0] === 'r' } });
          }
          if (!repeat(e, act)) return null;
        }
        if (!e.roundOver) return null;
        if (!bare) out.push({ ...place, kind: 'end', v: seen(e, me), see: null, a: null, changes: e.scores.map((s, i) => s - before[i]) });
      }
      return e.gameOver && e.scores.join() === item.scores.join() ? (bare ? [] : out) : null;
    } catch (err) { return null; } // saved by something else, or damaged
  }

  // ---- what else there was ----
  const clear = rich => rich ? guide.CLEAR : coach.CLEAR; // points that make a difference worth mentioning, as at the table
  const type = a => a.type || a, same = (a, b) => type(a) === type(b) && (a.tile || '') === (b.tile || '') && Boolean(a.riichi) === Boolean(b.riichi) && String(a.tiles || '') === String(b.tiles || '');
  const left = see => t => see.left[t];

  // Everything you could have done, best first: [{ a, value, m }]. m is what the coach knows about a discard or a call.
  // Without a value it is something the coach has no opinion on. Null when there was no choice
  function rate(step, rich) {
    if (step.kind === 'end') return null;
    const { v, see, offer, tile } = step, out = [], add = (a, value, m = null) => out.push({ a, value, m });
    if (step.kind === 'turn') {
      const may = v.options || {}, me = rich && see.riichi;
      const list = !rich ? coach.judge(see.hand, left(see), see.wind, see.table) : me ? [] : guide.judge(see, may.barred);
      for (const m of list) {
        if (!rich) { add({ type: 'discard', tile: m.tile }, m.score, m); continue; }
        const can = may.riichi.includes(m.tile) && m.count > 0 && see.points >= 1000 && see.turns > 1;
        if (may.riichi.includes(m.tile)) add({ type: 'discard', tile: m.tile, riichi: true }, m.score, m);
        // a ready hand is counted as if riichi were declared: without it, one with no other pattern can only win by drawing
        const rest = [...see.hand];
        rest.splice(rest.indexOf(m.tile), 1);
        const quiet = can && guide.patterns(see, rest, see.melds, m.helps) === 'none' ? Math.max(0, m.value - players.hold({ ...see, points: 0 }, rest, see.melds, players.LEANS.even).value) : 0;
        add({ type: 'discard', tile: m.tile, riichi: false }, m.score - quiet, m);
      }
      if (me) add({ type: 'discard', tile, riichi: false }, 0);
      if (rich) for (const t of may.kan) add({ type: 'kan', tile: t }, undefined);
      if (step.prize) add('tsumo', step.prize);
    } else if (rich) {
      if (see.riichi || !(offer.pon || offer.kan || offer.chi.length)) add('pass', 0);
      else {
        const { limit, calls } = guide.offered(see, offer, tile), take = guide.advise(see, offer, tile).startsWith('Take');
        // where the coach would not teach the call, passing is at least as good
        add('pass', take || !calls.length ? limit : Math.max(limit, calls[0].value));
        for (const c of calls) add(c.answer, c.value, c);
      }
      if (offer.ron) add('ron', step.prize);
    } else {
      if (offer.pon) {
        const { call, pass } = think.claim(coach.sums(see.hand, left(see), see.wind, see.table), allTileIds().indexOf(tile)), three = offer.kan;
        add('pass', three ? Math.max(pass, call) : pass); // you have that set already
        add('pon', call);
        if (three) add('kan', undefined);
      } else add('pass', 0);
      if (offer.ron) add('ron', step.prize);
    }
    if (out.length < 2) return null;
    const win = out.find(x => type(x.a) === 'ron' || type(x.a) === 'tsumo'), best = Math.max(...out.filter(x => x.value !== undefined).map(x => x.value));
    if (win) win.value = Math.max(win.value, best + 1); // winning now is never called a mistake
    // Riichi or not is only judged where it makes the pattern. Elsewhere the two count the same, and riichi is what the coach suggests
    const calm = x => (x.a.riichi ? !(x.m.count > 0 && see.points >= 1000 && see.turns > 1) : x.a.riichi === false) ? 1 : 0;
    return out.sort((a, b) => (b.value === undefined ? -1e9 : b.value) - (a.value === undefined ? -1e9 : a.value) || calm(a) - calm(b));
  }

  // One choice against everything else there was: { a, best, mine, cost, grade, said, gap, decided }.
  // said is what the coach says about it at the table, { text, why }. A mistake is only called one if there is a reason to give
  function weigh(step, a, rated, rich) {
    const mine = rated.find(x => same(x.a, a)), best = rated[0], CLEAR = clear(rich);
    if (!mine || mine.value === undefined) return { a, best, mine, cost: 0, grade: null, said: null, gap: 0, decided: true };
    const known = rated.filter(x => x.value !== undefined), cost = best.value - mine.value, kind = type(best.a), lost = kind === 'ron' || kind === 'tsumo';
    let said = null;
    if (cost >= CLEAR) {
      if (lost) said = { text: 'You could have won the round here.', why: 'win' };
      else if (type(a) === 'discard') said = rich ? guide.review(step.see, list(rated), a.tile, a.riichi, step.v.options) : coach.review(list(rated), a.tile, step.see.hand, left(step.see), step.see.table);
      else if (type(a) === 'pass') said = { text: type(best.a) === 'chi' ? 'That tile would have finished a set, and it was worth taking.' : 'That was the third tile of a set, and it was worth taking.', why: 'call' };
      else said = rich ? guide.reviewCall(step.see, step.offer, step.tile, a) || { text: 'That call cost you more than it brought.', why: 'call' } : { text: step.see.table.melds.length ? 'That call didn’t help your hand enough.' : 'That call opened your hand, and it was worth more closed.', why: 'call' };
      if (said && said.kind === 'good') said = null;
    }
    const other = known.find(x => x !== best && (x.a.tile || type(x.a)) !== (best.a.tile || type(best.a)));
    return { a, best, mine, cost, said, before: best.value, after: mine.value, gap: other ? best.value - other.value : 0,
      decided: best.value - known[known.length - 1].value < CLEAR / 4, // whatever you did
      grade: cost < CLEAR * .2 ? 'best' : cost < CLEAR || !said ? 'fine' : cost < CLEAR * 4 ? 'mistake' : 'blunder' };
  }
  // The coach's own list of discards, one for each tile
  const list = rated => rated.filter((x, i) => type(x.a) === 'discard' && x.m && rated.findIndex(y => y.a.tile === x.a.tile && type(y.a) === 'discard') === i).map(x => x.m).sort((a, b) => b.score - a.score);
  const bad = t => Boolean(t) && (t.grade === 'mistake' || t.grade === 'blunder');

  // ---- the whole game ----
  const START = 25000;
  // How you stood, 0 to 1: your points, and what your hand should still bring. In the simple game the scores stay closer
  const height = (points, rich) => 1 / (1 + Math.exp((START - points) / (rich ? 9000 : 3500)));
  const outlook = (step, t, me) => step.v.scores[me] + (t && t.after !== undefined && step.kind !== 'end' ? t.after : 0);
  // 1 for first. People with the same points share the better place
  const place = item => 1 + item.scores.filter(s => s > item.scores[item.me]).length;
  const shared = item => item.scores.filter(s => s === item.scores[item.me]).length > 1;
  const KINDS = { win: 'wins', call: 'calls', risk: 'risks', riichi: 'riichi' };

  function summary(list) {
    const own = list.map((t, i) => ({ t, i })).filter(({ t }) => t), slips = own.filter(({ t }) => bad(t)), lost = { tiles: 0, calls: 0, risks: 0, riichi: 0, wins: 0 };
    for (const { t } of slips) lost[KINDS[t.said.why] || 'tiles'] += t.cost;
    return { slips: slips.length, lost, cost: slips.reduce((n, { t }) => n + t.cost, 0), worst: slips.sort((a, b) => b.t.cost - a.t.cost).slice(0, 6).map(({ i }) => i).sort((a, b) => a - b) }; // the six that cost most, in the order they were made
  }
  // How it went, in one line. cost: what your mistakes gave up, beside what a win usually brings
  function headline({ cost }, item) {
    const n = place(item), dear = cost > (full(item) ? 5000 : 1800), came = `You ${shared(item) ? 'shared' : 'came'} ${['first', 'second', 'third', 'fourth'][n - 1]}${shared(item) ? ' place' : ''}`;
    return n < 3 ? dear ? `${came}, though some of your choices were costly` : `${came}, and you chose well` : dear ? `${came}, and some of your choices were costly` : `${came}, but you chose well`;
  }

  return { full, replay, rate, weigh, bad, same, type, height, outlook, place, shared, summary, headline, START, clear };
})();
