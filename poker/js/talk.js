// talk.js — the poker table as you see it, and how hands are called.

const chips = n => n.toLocaleString('en');

const talk = (() => {
  const node = typeof module !== 'undefined';
  const O = node ? require('./odds.js') : odds, D = node ? require('./draw.js') : draw;
  const one = c => D.NAMES[D.rank(c)].toLowerCase(), many = c => `${one(c)}${one(c) === 'six' ? 'es' : 's'}`;
  const a = c => `${/^(ace|eight)/.test(one(c)) ? 'an' : 'a'} ${one(c)}`;

  // What a hand is called: "two pair, kings and nines". best comes from odds.best
  function called({ kind, cards: [x, , y, z] }) {
    switch (kind) {
      case 'high': return `${one(x)} high`;
      case 'pair': return `a pair of ${many(x)}`;
      case 'twopair': return `two pair, ${many(x)} and ${many(y)}`;
      case 'three': return `three ${many(x)}`;
      case 'straight': return `a straight up to ${a(x)}`;
      case 'flush': return `a flush, ${one(x)} high`;
      case 'full': return `a full house, ${many(x)} and ${many(z)}`;
      case 'four': return `four ${many(x)}`;
      case 'straightflush': return D.rank(x) === 0 ? 'a royal flush' : `a straight flush up to ${a(x)}`;
    }
    return '';
  }
  const upper = t => t && t[0].toUpperCase() + t.slice(1);
  // What someone holds now, with the cards in the middle. Nothing for cards you may not see
  function holds(v, seat) {
    const hand = v.hands[seat];
    if (!hand.length || hand[0] === null || v.folded[seat]) return '';
    return v.board.length ? called(O.best([...hand, ...v.board])) : D.rank(hand[0]) === D.rank(hand[1]) ? `a pair of ${many(hand[0])}` : '';
  }

  // How a hand ended. them: what the other player is called
  function ended(v, them) {
    const { me, show } = v, other = 1 - me, won = show.won, back = show.back && show.open.length ? ` ${show.back.seat === me ? 'You get' : `${them} gets`} back the ${chips(show.back.amount)} nobody could match.` : '';
    if (!show.open.length) { const all = chips(v.put.reduce((a, b) => a + b, 0)); return won[me] ? `${them} folds, and you take the ${all} in the pot.` : `You fold, and ${them} takes the ${all} in the pot.`; }
    const mine = called(show.best[me]), theirs = called(show.best[other]);
    if (won[me] && won[other]) return `You both have ${mine}, so you share the pot.${back}`;
    const same = mine === theirs ? ' The highest card that differs decides it.' : '';
    return won[me] ? `You win the ${chips(won[me])} in the pot with ${mine}. ${them} has ${mine === theirs ? 'the same' : theirs}.${same}${back}` : `${them} wins the ${chips(won[other])} in the pot with ${theirs}. You have ${mine === theirs ? 'the same' : mine}.${same}${back}`;
  }
  // The same with three or four at the table. name(seat) is what someone is called
  const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '';
  function endedMany(v, name) {
    const { me, show } = v, who = i => i === me ? 'you' : name(i), up = i => upper(who(i)), s = i => i === me ? '' : 's', has = i => i === me ? 'have' : 'has', hand = i => called(show.best[i]), mine = v.hands[me].length && !v.folded[me];
    const back = show.back && show.open.length ? ` ${up(show.back.seat)} get${s(show.back.seat)} back the ${chips(show.back.amount)} nobody could match.` : '';
    const gone = v.stacks.map((_, i) => i).filter(i => v.hands[i].length && !v.stacks[i]), out = gone.length ? ` ${upper(listed(gone.map(who)))} ${gone.length > 1 || gone[0] === me ? 'are' : 'is'} out of chips.` : '';
    if (!show.open.length) { const i = show.won.findIndex(x => x > 0); return `${i === me ? 'Everyone else folds, and you take' : `Everyone else has folded, and ${who(i)} takes`} the ${chips(v.put.reduce((a, b) => a + b, 0))} in the pot.${out}`; }
    // pots won by the same people are told as one
    const pots = show.pots.reduce((l, p) => { const last = l[l.length - 1]; if (last && `${last.winners}` === `${p.winners}`) last.amount += p.amount; else l.push({ ...p }); return l; }, []);
    const told = pots.map((p, k) => {
      const which = pots.length < 2 ? `the ${chips(p.amount)} in the pot` : `the ${k ? pots.length > 2 && k === 2 ? 'third' : 'second' : 'first'} pot, ${chips(p.amount)},`, [i] = p.winners;
      return p.winners.length > 1 ? `${upper(listed(p.winners.map(who)))} share ${which} with ${hand(i)}.` : `${up(i)} win${s(i)} ${which} with ${hand(i)}.`;
    }).join(' ');
    const won = pots.some(p => p.winners.includes(me)), best = show.open.filter(i => i !== me && !pots.some(p => p.winners.includes(i))).sort((a, b) => show.best[b].score - show.best[a].score)[0], next = mine && !won ? me : won ? best : undefined;
    const first = pots[0].winners[0], same = next !== undefined && hand(next) === hand(first);
    return `${told}${next === undefined ? '' : ` ${up(next)} ${has(next)} ${same ? 'the same, and the highest card that differs decides it' : hand(next)}.`}${back}${out}`;
  }
  // A bet in words: "Careful raises to 80".
  function did(who, mine, kind, to) { return `${who} ${kind}${mine ? '' : 's'}${kind === 'bet' ? ` ${chips(to)}` : kind === 'raise' ? ` to ${chips(to)}` : ''}`; }

  // ---- drawing ----
  function seat(v, i, name) {
    if (!v.hands[i].length) return `<div class="pk-seat out ${i === v.me ? 'me' : ''}" data-duck="${i}"><div class="pk-who"><p><b>${name}</b><span class="pk-sum">Out</span></p></div><div class="pk-two" data-place="seat${i}"></div><div class="pk-bet" data-place="bet${i}"></div><p class="pk-has"></p></div>`; // no chips left
    const mine = i === v.me, turn = v.stacks.length > 2 && v.phase === 'bet' && v.turn === i, show = v.show, lit = lights(v), bet = show ? 0 : v.bets[i], won = show ? show.gain[i] : 0;
    const cards = v.hands[i].map(c => D.card(c, { more: lit && c !== null && !lit.includes(c) ? 'dim' : '' })).join('');
    const now = upper(holds(v, i));
    return `<div class="pk-seat ${mine ? 'me' : ''} ${turn ? 'turn' : ''}" data-duck="${i}">
      <div class="pk-who">${D.counters(v.stacks[i])}<p><b>${name}</b><span class="pk-sum">${chips(v.stacks[i])}${v.dealer === i ? '<i class="pk-deals" role="img" aria-label="dealer" title="Dealer">D</i>' : ''}</span></p></div>
      <div class="pk-two ${v.folded[i] ? 'folded' : ''}" data-place="seat${i}" data-hand="${i}">${cards}</div>
      <div class="pk-bet" data-place="bet${i}">${bet ? `<span class="pk-put">${D.counters(bet)}</span><span><small>bet</small> <b>${chips(bet)}</b></span>` : show ? `<b>${won > 0 ? '+' : won < 0 ? '−' : ''}${chips(Math.abs(won))}</b>` : ''}</div>
      <p class="pk-has">${now}</p></div>`;
  }
  // The five cards that won, once hands have been shown. The rest are dimmed
  const lights = v => v.show && v.show.open.length ? v.show.pots.flatMap(p => p.winners).flatMap(i => v.show.best[i].cards) : null;

  // Which hands win, best first
  const ranks = () => [
    ['Straight flush', 'in order, all one suit', [[8, 3], [7, 3], [6, 3], [5, 3], [4, 3]]],
    ['Four of a kind', '', [[7, 0], [7, 1], [7, 2], [7, 3]]],
    ['Full house', 'three and two', [[9, 2], [9, 3], [9, 0], [5, 1], [5, 3]]],
    ['Flush', 'all one suit', [[0, 2], [10, 2], [7, 2], [4, 2], [2, 2]]],
    ['Straight', 'five in order', [[9, 3], [8, 1], [7, 0], [6, 2], [5, 3]]],
    ['Three of a kind', '', [[11, 3], [11, 2], [11, 0]]],
    ['Two pair', '', [[12, 2], [12, 3], [8, 0], [8, 1]]],
    ['Pair', '', [[0, 3], [0, 1]]],
    ['High card', 'nothing else', [[0, 2]]],
  ].map(([name, about, cards]) => `<li><span><b>${name}</b>${about ? ` <small>${about}</small>` : ''}</span><span class="pk-eg" aria-hidden="true">${cards.map(([r, s]) => `<i style="color:${D.hue(s * 13 + r)}">${D.RANKS[r]}<svg viewBox="-11 -12 22 24"><path d="${D.SUITS[s]}" fill="currentColor"/></svg></i>`).join('')}</span></li>`).join('');

  const talk = {
    called, holds, upper, ranks, ended, endedMany, listed, did,
    draw(v) {
      const lit = lights(v), all = v.put.reduce((x, y) => x + y, 0), bets = v.bets.reduce((x, y) => x + y, 0), them = v.stacks.map((_, i) => (v.me + i) % v.stacks.length).slice(1);
      const board = Array.from({ length: 5 }, (_, i) => i < v.board.length ? D.card(v.board[i], { more: lit && !lit.includes(v.board[i]) ? 'dim' : '' }) : '<span class="pk-slot"></span>').join('');
      const pot = v.show ? '' : `${D.counters(all - bets)}<p>Pot <b>${chips(all)}</b></p>`;
      const many = them.length > 1, others = them.map(i => seat(v, i, this.name(v, i))).join('');
      return `<div class="pk ${many ? 'several' : ''}">${many ? `<div class="pk-others">${others}</div>` : others}
        <div class="pk-board" role="group" aria-label="Cards for everyone">${board}</div>
        <div class="pk-mid"><span class="pk-deck deep" data-place="deck">${D.card(null)}</span><div class="pk-pot" data-place="pot">${pot}</div><p class="pk-round">Hand ${v.round}${v.length ? ` of ${v.length}` : ''}</p></div>
        ${seat(v, v.me, 'You')}</div>`;
    },
  };
  return talk;
})();

if (typeof module !== 'undefined') module.exports = talk;
