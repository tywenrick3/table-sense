// analysis.js — goes back over a finished game of poker, hand by hand. Your choices and your
// luck are worked out apart, because a good choice often loses. No DOM here.
//
// A kept game is { when, me, who, winner, length, log, friend, again }, where log is what rules.js
// lets this player keep: cards nobody showed are in it only after a game against the computer.
//
// Every choice of yours is a step, and so is the end of each hand:
//   { hand, kind: 'choice', see, a, since }   see: the table as you saw it, a: what you did, since: what happened since your last choice
//   { hand, kind: 'end', v, since }           v: the table at the end, with every card that may be looked at

const analysis = (() => {
  const node = typeof module !== 'undefined', R = node ? require('./rules.js') : holdem, O = node ? require('./odds.js') : odds, C = node ? require('./coach.js') : coach, K = node ? require('../../js/gamecard.js') : typeof gamecard === 'undefined' ? null : gamecard; // the table has no need of it
  const WHO = ['curious', 'careful', 'bold', 'strong', 'usual']; // usual: a friend, who may play in any way
  const sum = l => l.reduce((a, b) => a + b, 0);

  // The steps of a game, or null if it is damaged
  function replay(item) {
    try {
      const { me, log, who } = item;
      const n = R.dealt(log) ? log[0].stacks.length : 0;
      // who is one way of playing, or with three or four a list by seat
      if (!n || !Number.isInteger(me) || me < 0 || me >= n || !(n === 2 ? WHO.includes(who) : Array.isArray(who) && who.length === n && who.every((w, i) => i === me || WHO.includes(w)))) return null;
      if (item.names !== undefined && !(Array.isArray(item.names) && item.names.length === n && item.names.every(x => typeof x === 'string'))) return null;
      if (!log.every(h => h.stacks.length === n && h.hands[me].length === 2 && h.hands[me].every(c => c !== null))) return null;
      return log.flatMap((h, n) => {
        const acts = R.steps({ board: h.board }, h), end = R.ended(h, me), out = [];
        if (!acts || !end) throw new Error('not a hand that can happen');
        let from = 0;
        acts.forEach(({ seat, kind, to, before }, i) => {
          if (seat !== me) return;
          const { call, pot, ...table } = before, see = { ...table, me, round: n + 1, length: item.length || 0, hands: before.hands.map((x, k) => k === me ? [...h.hands[me]] : x), waiting: [me], hand: { dealer: h.dealer, stacks: [...h.stacks], acts: h.acts.slice(0, i) } };
          out.push({ hand: n, kind: 'choice', see, a: kind === 'bet' || kind === 'raise' ? { type: 'raise', to } : { type: kind }, street: before.street, since: told(acts, from, i) });
          from = i;
        });
        const v = { ...end, round: n + 1, length: item.length || 0, hands: h.hands.map(x => [...x]) };
        return [...out, { hand: n, kind: 'end', v, since: told(acts, from, acts.length), last: n === log.length - 1 }];
      });
    } catch (err) { return null; }
  }
  // What happened between two of your choices, yours first: [{ seat, kind, to, street }]
  const told = (acts, from, to) => acts.slice(from, to).map(({ seat, kind, to: bet, before }) => ({ seat, kind, to: bet, street: before.street }));

  // ---- your choices ----
  // x is what think.study() gives for the table as it was. Only what the coach would call a mistake at the table is one here
  function weigh(s, x, who) {
    const said = C.judge(s.see, s.a, x, who), mine = C.chosen(s.a, x), { best, near } = C.weigh(x, who);
    if (!mine || x.list.length < 2) return null;
    const bad = Boolean(said) && said.symbol !== '✓', all = x.pot + x.call, lost = bad ? Math.max(0, C.surely(best, mine)) : 0;
    const others = x.list.filter(m => C.kind(m) !== C.kind(best)), gap = near || !others.length ? 0 : Math.min(...others.map(m => C.surely(best, m))) / all;
    return { x, best, mine, bad, lost, share: lost / all, gap, name: bad ? said.symbol === '??' ? 'blunder' : 'mistake' : mine === best ? 'best' : 'good', clear: Boolean(said) };
  }
  const bad = t => Boolean(t && t.bad);
  const accuracy = turns => { const l = turns.filter(Boolean); return l.length < K.ENOUGH ? null : Math.round(sum(l.map(t => 100 * Math.exp(-2 * t.share))) / l.length); };
  function tally(names) { const { brilliant, great, slip, ...rest } = K.tally(names); return rest; } // names this game does not use
  // The choice you got most right: the best one, by the most, where something was at stake
  const proudest = turns => turns.map((t, i) => i).filter(i => turns[i] && turns[i].name === 'best' && turns[i].gap >= .15).sort((a, b) => turns[b].gap * all(turns[b]) - turns[a].gap * all(turns[a]))[0];
  const all = t => t.x.pot + t.x.call;

  // ---- your luck ----
  const ON_BOARD = [0, 3, 4, 5];
  const ahead = (mine, theirs, board) => { const { win, share, lose } = O.facing(mine, theirs, board); return (win + share / 2) / (win + share + lose); };
  // In chips, for one hand. It has three parts: the two cards you were dealt, each card that came, and what they turned
  // out to have next to what their bets said. turns are your choices in this hand. Null if you never saw their cards
  function luck(h, me, steps, turns) {
    if (h.stacks.length > 2) return luckMany(h, me, steps, turns);
    const mine = h.hands[me], theirs = h.hands[1 - me], end = steps[steps.length - 1].v;
    if (!theirs.length || theirs[0] === null) return null;
    const acts = R.steps({ board: h.board }, h), matched = 2 * Math.min(...end.put), streets = ON_BOARD.filter(n => n <= h.seen), chance = streets.map(n => ahead(mine, theirs, h.board.slice(0, n))), parts = [];
    parts.push({ what: 'deal', from: .5, to: chance[0], chips: (chance[0] - .5) * 2 * R.BIG });
    for (let k = 1; k < streets.length; k++) {
      const first = acts.find(a => a.before.street === k), pot = first ? 2 * Math.min(...first.before.put) : matched;
      parts.push({ what: 'card', street: k, from: chance[k - 1], to: chance[k], chips: (chance[k] - chance[k - 1]) * pot });
    }
    const last = steps.length - 2, t = turns[last];
    if (h.open.length && t) {
      const from = C.kind(t.mine) === 'bet' ? t.mine.chance[0] : t.x.chance[0], to = chance[streets.indexOf(ON_BOARD[steps[last].street])];
      parts.push({ what: 'theirs', from, to, chips: (to - from) * matched });
    }
    return { chips: sum(parts.map(p => p.chips)), parts, chance: chance[chance.length - 1] };
  }

  // The same with several others. Each card is weighed against those who were still in when it came, and so folding is
  // never luck. Cards that came after you folded do not count. Null if you never saw everyone's cards
  function luckMany(h, me, steps, turns) {
    const acts = R.steps({ board: h.board }, h), end = steps[steps.length - 1].v, n = h.hands.filter(x => x.length).length, parts = [];
    if (!h.hands[me].length) return null;
    const folded = street => h.stacks.map((_, i) => acts.some(a => a.seat === i && a.kind === 'fold' && a.before.street < street));
    const share = (street, cards) => { const out = folded(street), foes = h.hands.filter((x, i) => i !== me && x.length && !out[i]); return out[me] || foes.some(x => x[0] === null) ? null : foes.length ? O.among([h.hands[me], ...foes], h.board.slice(0, cards)) : 1; };
    const matched = put => put.reduce((x, y) => x + Math.min(y, put[me]), 0), streets = ON_BOARD.filter(x => x <= h.seen), start = share(0, 0);
    if (start === null) return null;
    parts.push({ what: 'deal', from: 1 / n, to: start, chips: (start - 1 / n) * n * R.BIG });
    let chance = start;
    for (let k = 1; k < streets.length; k++) {
      if (folded(k)[me]) break;
      const from = share(k, streets[k - 1]), to = share(k, streets[k]), first = acts.find(a => a.before.street === k);
      if (from === null) return null;
      parts.push({ what: 'card', street: k, from, to, chips: (to - from) * matched(first ? first.before.put : end.put) });
      chance = to;
    }
    const last = steps.length - 2, t = turns[last];
    if (h.open.includes(me) && t) {
      const from = C.kind(t.mine) === 'bet' ? t.mine.chance[0] : t.x.chance[0], street = steps[last].street, foes = h.open.filter(i => i !== me).map(i => h.hands[i]), to = O.among([h.hands[me], ...foes], h.board.slice(0, ON_BOARD[street]));
      parts.push({ what: 'theirs', from, to, chips: (to - from) * matched(end.put) });
    }
    return { chips: sum(parts.map(p => p.chips)), parts, chance };
  }

  // ---- a whole hand, and a whole game ----
  function hand(item, steps, turns, n) {
    const at = steps.map((s, i) => i).filter(i => steps[i].hand === n), h = item.log[n], mine = at.slice(0, -1), wrong = mine.filter(i => bad(turns[i]));
    return { n, choices: mine, wrong, end: at[at.length - 1], lost: sum(wrong.map(i => turns[i].lost)), gain: h.gain[item.me], luck: luck(h, item.me, at.map(i => steps[i]), at.map(i => turns[i])) };
  }
  function summary(item, steps, turns) {
    const hands = item.log.map((_, n) => hand(item, steps, turns, n)), net = sum(hands.map(h => h.gain)), known = hands.filter(h => h.luck);
    const cards = sum(known.map(h => h.luck.chips)), wrong = hands.flatMap(h => h.wrong), worst = [...wrong].sort((a, b) => turns[b].lost - turns[a].lost).slice(0, 8).sort((a, b) => a - b);
    return { hands, net, cards, play: net - cards, hidden: hands.length - known.length, wrong, worst, lost: sum(hands.map(h => h.lost)) };
  }
  // How you stood after each step, as a share of all the chips. It only moves when a hand ends
  // With more than two, half way up is still an even share
  const heights = (item, steps) => steps.map(s => { const h = item.log[s.hand], all = sum(h.stacks), x = (h.stacks[item.me] + (s.kind === 'end' ? h.gain[item.me] : 0)) / all, even = 1 / h.stacks.length; return x < even ? x / even / 2 : .5 + (x - even) / (1 - even) / 2; });
  function bird(item, steps, turns) { // about 20 choices in ten hands
    const list = turns.filter(Boolean).map(t => t.name), low = Math.min(...heights(item, steps));
    return K.bird(list, { won: item.winner === item.me, low, beaten: .2, quick: 14, long: 45 });
  }

  // ---- in words ----
  const num = n => Math.round(Math.abs(n)).toLocaleString('en'), pc = p => Math.round(p * 100), about = n => `about ${Math.max(5, Math.round(Math.abs(n) / 5) * 5).toLocaleString('en')} chips`;
  const LEAST = 20; // luck worth less than this is not worth mentioning
  // First a sentence when the result and the choices point different ways, then a note on each
  function notes(h, them) {
    const { choices: { length: n }, wrong: { length: w } } = h, lucky = h.luck ? h.luck.chips : 0;
    const both = !n ? '' : h.gain <= -2 * R.BIG && !w && lucky <= -LEAST ? 'You chose well and still lost this hand.' : h.gain > 0 && w ? `You won this hand, even with ${w === 1 ? 'a mistake' : `${w} mistakes`} in it.` : h.gain < 0 && w && lucky >= LEAST ? 'The cards were kind to you here, and the chips still went the other way.' : '';
    const choices = !n ? `There was nothing for you to decide, because ${them} folded first.` : !w ? n === 1 ? 'You had one choice, and it was fine.' : `You had ${n} choices, and I would not call any of them a mistake.`
      : `${n === 1 ? 'Your one choice was a mistake' : w === n ? `All ${n} of your choices were mistakes` : `${w === 1 ? 'One' : w} of your ${n} choices ${w === 1 ? 'was a mistake' : 'were mistakes'}`}. ${w === 1 ? 'It' : 'Together they'} gave away ${about(h.lost)}.`;
    return { both, choices, luck: fortune(h, them) };
  }
  function fortune({ luck }, them) {
    if (!luck) return `You never saw ${them === 'the computer' ? 'its' : 'their'} cards, so there is no telling.`;
    if (Math.abs(luck.chips) < LEAST) return 'The cards made little difference either way.';
    const good = luck.chips > 0, top = [...luck.parts].sort((a, b) => good ? b.chips - a.chips : a.chips - b.chips)[0], from = pc(top.from), to = pc(top.to);
    const why = top.what === 'deal' ? `You were dealt the ${good ? 'better' : 'worse'} two cards, and would win ${to} times in 100 with them.`
      : top.what === 'card' ? `${['', 'The flop', 'The turn', 'The river'][top.street]} took your chance of winning from ${from} to ${to} in 100.`
      : `Going by their bets you would win ${from} times in 100. Against the cards they really had, ${to > 99 ? 'you were sure to win' : to < 1 ? 'you could not win' : `it was ${to}`}.`;
    return `The cards were worth ${about(luck.chips)} ${good ? 'to you' : `to ${them}`}. ${why}`;
  }
  function headline(s, item, them) {
    const won = item.winner === item.me, level = item.winner === null, kind = s.cards >= 2 * LEAST ? 1 : s.cards <= -2 * LEAST ? -1 : 0;
    // Among several, not coming first is not the same as losing
    if (Array.isArray(item.who) && !won) {
      if (!s.net) return 'You finished with the chips you started with.';
      const out = `You finished ${num(Math.abs(s.net))} chips ${s.net > 0 ? 'ahead' : 'behind'}`;
      return s.net > 0 ? `${out}${kind ? kind > 0 ? ', with help from the cards' : ', although the cards were against you' : ''}.`
        : `${out}${kind < 0 ? s.play >= 0 ? ' because of the cards' : ', and the cards were partly to blame' : kind ? ', although the cards helped you' : ', and it was not the cards'}.`;
    }
    if (level) return 'You finished level.';
    if (!kind) return won ? 'You won, and not because of the cards.' : `You lost, and it was not the cards.`;
    if (won) return kind > 0 ? s.play >= 2 * LEAST && s.lost < s.play ? 'You won with good choices and good cards.' : 'You won, mostly because of the cards.' : 'You won, although the cards were against you.';
    return kind < 0 ? s.play >= 0 ? 'You lost because of the cards.' : 'You lost, and the cards were partly to blame.' : `The cards helped you, but ${them} made more of theirs.`;
  }

  // ---- the same cards from both sides ----
  // again is { when, gains }: the game these cards came from, and what you won or lost in each of its hands.
  // Only hands dealt in both games count: [{ n, first, then }]
  function sides(gains, log, me) {
    const list = log.slice(0, gains.length).map((h, n) => ({ n, first: gains[n], then: h.gain[me] }));
    return { list, first: sum(list.map(x => x.first)), then: sum(list.map(x => x.then)) };
  }
  const isAgain = a => Boolean(a) && Number.isSafeInteger(a.when) && Array.isArray(a.gains) && a.gains.length <= 1000 && a.gains.every(Number.isInteger);
  // Can it be played from the other side? Only if all its cards are known
  const turnable = item => !item.friend && !item.again && item.log[0].stacks.length === 2 && item.log.every(h => h.hands.every(x => x.length === 2 && x[0] !== null) && h.board.length === 5);
  // What rules.start() needs to deal the same cards the other way round
  const turned = item => ({ length: item.length, deals: R.turned(item.log), first: 1 - (item.me ? 1 - item.log[0].dealer : item.log[0].dealer), again: { when: item.when, gains: item.log.map(h => h.gain[item.me]) } });
  const together = s => { const n = s.first + s.then; return `Over both sides of these cards you are ${n ? `${num(n)} chips ${n > 0 ? 'ahead' : 'behind'}` : 'exactly level'}.`; };

  return { replay, weigh, bad, accuracy, tally, proudest, luck, hand, summary, heights, bird, notes, fortune, headline, sides, isAgain, turnable, turned, together, ahead, num };
})();

if (typeof module !== 'undefined') module.exports = analysis;
