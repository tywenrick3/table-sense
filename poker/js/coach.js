// coach.js — what the coach says beside the poker table.

const coach = (() => {
  // the computer players, by the names in habits.js
  const ABOUT = {
    curious: 'Curious wants to see what you have, and calls a lot.',
    careful: 'Careful mostly bets with a good hand, and folds when pushed.',
    bold: 'Bold bets a lot, often with nothing much.',
    strong: 'Strong weighs up every choice and mixes its play.',
  };
  const STREET = [
    ['Your first two cards', 'High cards, pairs and two cards close together make the best hands later. Folding costs you only what you have put in.'],
    ['The flop', 'Five of your seven cards will count. Look at what you have now, and what one more card could make.'],
    ['The turn', 'One card is still to come.'],
    ['The river', 'All the cards are out. Your hand will not change now.'],
  ];
  const MORE = 'With more players, somebody is more likely to hold something good. You need a better hand to stay in than you do against one.';
  // who: how the others play, one name or a list by seat. truth: what they turned out to have, for someone who had asked what they could have
  function intro(v, who, alone, truth) {
    const many = v.stacks.length > 2, bettor = many ? raiser(v) : null, about = !alone ? '' : !many ? ABOUT[who] || '' : bettor !== null ? ABOUT[who[bettor]] || '' : '';
    if (v.phase === 'bet') {
      if (v.open) return { title: 'All in', text: 'Nobody can bet any more, so the rest of the cards are dealt.' };
      if (!v.hands[v.me].length) return { title: 'You are out', text: 'Your chips are gone. The others play on.' };
      if (v.folded[v.me]) return { title: 'You folded', text: 'The others play this hand out. Watch who bets, and what they turn out to have.' };
      if (many && alone && v.round === 1 && !v.street && bettor === null) return { title: 'Who you are playing', text: [...who.filter((x, i) => i !== v.me && ABOUT[x]).map(x => ABOUT[x]), MORE] };
      const [title, text] = STREET[v.street];
      return { title, text: [text, about].filter(Boolean) };
    }
    return { title: v.phase === 'over' ? 'Good game' : 'This hand is over', text: truth || v.show.open.length ? [truth, 'The five cards that count are bright, and the others are dimmed.'].filter(Boolean) : 'When everyone else folds you win without showing your cards.' };
  }

  // The last of the others to bet or raise on this street who is still in, or null
  function raiser(v) {
    if (!v.to || (!v.street && v.to === 20)) return null; // the blinds are not a raise
    const last = [...v.hand.acts].reverse().find(([, kind]) => kind === 'bet' || kind === 'raise');
    return last && last[0] !== v.me && !v.folded[last[0]] ? last[0] : null;
  }
  // What the others are called at a table with friends, by seat. Otherwise it is how they play
  let seated = null;
  const sit = names => { seated = names || null; };
  const called = ({ seat, who }) => (seated && seated[seat]) || NAMES[who];
  const several = x => Boolean(x.foes) && x.foes.length > 1, fellow = (x, who) => x.foes ? called(x.foes[0]) : NAMES[who], foes = x => x.foes ? x.foes.length : 1;
  const good = x => [.6, .43, .34][foes(x) - 1]; // a really good chance of winning, against so many

  // ---- weighing up a choice. x is what think.study() gives ----
  const upper = t => t[0].toUpperCase() + t.slice(1), pc = p => Math.round(p * 100), num = n => n.toLocaleString('en');
  const big = x => x.pot + x.call, least = Math.min, NAMES = { curious: 'Curious', careful: 'Careful', bold: 'Bold', strong: 'Strong' };
  const kind = m => m.way === 'fold' ? 'fold' : m.way === 'stay' ? 'stay' : 'bet';
  // Everything for a small pot is never advised: it would only work because the computer gives up too easily
  const fair = (x, m) => m.way !== 'all' || x.c.most - x.c.to <= 2 * big(x);
  // How much better a is than b in the reading where it looks worst
  const surely = (a, b) => least(...a.value.map((v, k) => v - b.value[k]));
  // The choice to suggest, and another that does about as well, if there is one
  // Strong bets when you check, so holding back a good hand often gains as much as betting it. The sums look only one
  // bet ahead and cannot see that, so unless you are the last to act, not betting is never wrong against Strong
  const waits = (x, who) => (x.foes ? x.foes.some(f => f.who === 'strong') : who === 'strong') && !x.last && x.chance[0] >= good(x);
  function weigh(x, who) {
    const list = x.list.filter(m => fair(x, m)), best = list[0], rest = list.slice(1).filter(m => kind(m) !== kind(best));
    const early = x.c.street === 0 && kind(best) === 'bet' && x.chance[0] < good(x); // so much can still happen before the flop that only a really good hand has to raise
    const near = rest.find(m => ((early || (waits(x, who) && kind(best) === 'bet')) && kind(m) === 'stay') || best.value[0] - m.value[0] < Math.max(5, .07 * big(x)) || surely(best, m) < 0);
    return { best, near: near || null };
  }
  // price: how often in 100 a call has to win
  const price = x => x.call ? x.call / big(x) : 0;
  function label(x, m) {
    if (m.way === 'fold') return 'Fold';
    if (m.way === 'stay') return x.call ? `Call ${num(x.call)}` : 'Check';
    const same = x.list.find(o => kind(o) === 'bet' && o.to === m.to);
    return `${x.c.to ? 'Raise to' : 'Bet'} ${num(same.to)}${m.to === x.c.most ? ', all in' : ''}`;
  }
  const lower = t => t[0].toLowerCase() + t.slice(1);
  const times = p => { const n = pc(p); return n < 1 ? 'almost never' : n > 99 ? 'almost always' : `about ${n} times in 100`; };

  // Why a choice is a good one
  function why(v, x, m, who) {
    const many = several(x), name = many ? '' : fellow(x, who), chance = x.chance[0], need = price(x);
    if (m.way === 'fold') return `You would win ${times(chance)}, and calling needs ${Math.ceil(need * 100)} in 100 to pay for itself.`;
    if (m.way === 'stay' && x.call) return chance >= need ? `You win ${times(chance)}. Calling pays for itself from ${Math.ceil(need * 100)} in 100.` : `You win ${times(chance)}, a little less often than a call needs.`;
    const bets = x.list.filter(o => kind(o) === 'bet' && fair(x, o)), bet = m.way === 'stay' ? bets[0] : m;
    if (m.way === 'stay') {
      if (!bet) return 'Checking costs nothing.';
      if (chance < .7 / (foes(x) + 1)) return bet.folds[0] < .35 ? `You win only ${times(chance)}, and ${many ? 'somebody would probably call' : `${name} would rarely fold to`} a bet. Checking costs nothing.` : `You win only ${times(chance)}. Checking costs nothing.`;
      return bet.chance[0] < (many ? .4 : .5) ? `You win ${times(chance)}, but the hands that would call a bet mostly beat you. Checking keeps the pot small.` : 'Checking costs nothing, and a bet would not gain much here.';
    }
    const folds = bet.folds[0], after = bet.chance[0], pay = bet.to - v.bets[v.me], works = pay / (pay + x.pot);
    if (many) {
      if (after >= .5) return `When somebody stays in you still win ${times(after)}, so a bigger pot is good for you.`;
      if (folds >= works) return `Everyone would fold ${times(folds)}. If you never won when called, this bet would need to work ${Math.ceil(works * 100)} times in 100.`;
      return `Everyone would fold ${times(folds)}, and when somebody calls you still win ${times(after)}. Together that is worth more than ${x.call ? 'calling' : 'checking'}.`;
    }
    if (after >= .55) return `When ${name} stays in you still win ${times(after)}, so a bigger pot is good for you.${folds < .15 ? ` ${name} would seldom fold.` : ''}`;
    if (folds >= works) return `${name} would fold ${times(folds)}. If you never won when called, this bet would need to work ${Math.ceil(works * 100)} times in 100.`;
    return `${name} would fold ${times(folds)}, and when called you still win ${times(after)}. Together that is worth more than ${x.call ? 'calling' : 'checking'}.`;
  }

  // ---- the three steps of a hint ----
  // First: what did their bets say? It asks for a guess, and gives nothing away
  function question(v, who) {
    if (v.stacks.length > 2) return asked(v, who);
    const name = NAMES[who], acts = v.hand.acts.filter(a => a[0] !== v.me), last = acts[acts.length - 1], to = last && last[2];
    const now = last && (v.seen[1 - v.me] !== null || v.to > 0);
    if (!now) return v.street ? `You go first this time. Think about what ${name} has done in this hand so far. Which hands would they still have?` : 'Nobody has raised yet. Are your two cards better than most?';
    if (last[1] === 'check') return `${name} checked. Would they have bet a good hand?`;
    if (last[1] === 'call') return `${name} only called. Would they have raised with their best hands?`;
    return `${name} ${last[1] === 'bet' ? 'bet' : 'raised to'} ${num(to)}. Which hands would they do that with, and how many of those do you beat?`;
  }
  // The same with several others: who bet last, and who has stayed in since
  function asked(v, who) {
    const name = i => called({ seat: i, who: who[i] }), there = v.stacks.map((_, i) => i).filter(i => i !== v.me && v.hands[i].length && !v.folded[i]), by = raiser(v);
    if (there.length === 1 && by === null) return `Only ${name(there[0])} is left. Think about what they have done in this hand so far. Which hands would they still have?`;
    if (by !== null) {
      const since = v.hand.acts.slice(v.hand.acts.map(a => a[0] === by && (a[1] === 'bet' || a[1] === 'raise')).lastIndexOf(true) + 1).filter(a => a[1] === 'call').map(a => a[0]), [, kind, to] = v.hand.acts.filter(a => a[0] === by).pop();
      return `${name(by)} ${kind === 'bet' ? 'bet' : 'raised to'} ${num(to)}${since.length ? `, and ${list(since.map(name))} called` : ''}. Which hands would ${since.length ? 'each of them' : 'they'} do that with, and how many of those do you beat?`;
    }
    if (!v.street) return `Nobody has raised yet, and ${count(there.length)} others are still in. Are your two cards good enough to beat all of them?`;
    return there.some(i => v.seen[i] !== null) ? 'Nobody has bet yet on this card. Would the ones who checked have bet a good hand?' : `You go first, and ${count(there.length)} others are still in. What has each of them done in this hand so far?`;
  }
  const NAMED = [
    [['A pair', 'in their hand'], ['Two high cards', 'ten or better'], ['One high card', 'ten or better'], ['No high card', 'and no pair']],
    [['Strong', 'mostly top pair or better'], ['Fair', 'a smaller pair, or thereabouts'], ['Still hoping', 'four to a flush or straight'], ['Nothing', 'no pair of their own']],
  ];
  const MAKES = { pair: 'a pair', twopair: 'two pair', three: 'three of a kind', straight: 'a straight', flush: 'a flush', full: 'a full house', four: 'four of a kind', straightflush: 'a straight flush' };
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], count = n => WORDS[n] || String(n);
  const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
  // The cards that would put you ahead
  function helped(v, x) {
    if (!x.helps || x.chance[0] >= .5) return '';
    const n = x.helps.reduce((a, h) => a + h.cards.length, 0), left = 50 - v.board.length;
    if (!n) return 'No single card would put you ahead of most of these hands.';
    return `${upper(count(n))} of the ${left} cards you can’t see would put you ahead: ${list(x.helps.map(h => `${count(h.cards.length)} for ${MAKES[h.kind]}`))}.`;
  }
  // Shares as whole numbers out of 100 that still add up to 100
  function hundred(parts) {
    const whole = parts.map(p => Math.floor(p * 100)), by = parts.map((p, i) => [p * 100 - whole[i], i]).sort((a, b) => b[0] - a[0]);
    for (let n = 100 - whole.reduce((a, b) => a + b, 0), k = 0; n > 0; n--) whole[by[k++ % by.length][1]]++;
    return whole;
  }
  // Then: what they could have, your chance, and what it costs
  function reading(v, x) {
    const table = groups => { const shares = hundred(groups); return NAMED[v.street ? 1 : 0].map(([name, about], i) => [name, about, shares[i]]).filter((r, i) => !(v.street === 3 && i === 2)); };
    const by = several(x) ? raiser(v) : null, others = several(x) ? [...x.foes].sort((a, b) => (b.seat === by) - (a.seat === by)).map(f => ({ name: called(f), rows: table(f.groups), chart: f.chart })) : null, rows = table(x.groups); // whoever bet last comes first
    const chance = pc(x.chance[0]), need = Math.ceil(price(x) * 100);
    return { rows, others, chance, need, text: [x.call ? `You win ${times(x.chance[0])}. ${need > 1 ? `A call costs ${num(x.call)} to win ${num(x.pot)}, so it needs to win ${need} in 100.` : ''}`.trim() : `You win ${times(x.chance[0])} against ${others ? 'all of them' : 'these hands'}.`, helped(v, x)].filter(Boolean) };
  }
  // Last: what to do. If nothing stands out, it says so
  function advice(v, x, who) {
    const { best, near } = weigh(x, who);
    if (!near) return { title: label(x, best), text: [why(v, x, best, who)] };
    return { title: 'These are close', text: [`${label(x, best)} or ${lower(label(x, near))}. Either is fine here.`, why(v, x, best, who)] };
  }

  // ---- after a move ----
  // Which of the choices in x someone made: for a bet, the nearest to it
  const chosen = (a, x) => a.type === 'raise' ? x.list.filter(m => kind(m) === 'bet').sort((p, q) => Math.abs(p.to - a.to) - Math.abs(q.to - a.to))[0] : x.list.find(m => kind(m) === (a.type === 'fold' ? 'fold' : 'stay'));
  // What doing it is called, as the start of a sentence: "Calling", "Betting 40"
  const doing = (x, m) => label(x, m).replace('Fold', 'Folding').replace('Call', 'Calling').replace('Check', 'Checking').replace('Bet', 'Betting').replace('Raise', 'Raising');
  // a: { type, to }. Only a choice that loses out in all three readings is called a mistake
  function judge(v, a, x, who) {
    const mine = chosen(a, x);
    if (!mine || x.list.length < 2) return null;
    const { best } = weigh(x, who), lost = surely(best, mine), all = big(x);
    if (mine === best || best.value[0] - mine.value[0] <= Math.max(3, .04 * all)) return { symbol: '✓', title: 'Well played', text: why(v, x, mine, who) };
    if (lost < Math.max(10, .12 * all) || ((x.c.street === 0 || waits(x, who)) && kind(mine) === 'stay' && kind(best) === 'bet')) return null; // not raising before the flop is never called a mistake: trying it out showed no gain
    const costly = lost > Math.max(60, .5 * all), same = kind(mine) === kind(best);
    const text = `${doing(x, best)} was ${same ? 'a better amount' : 'better'}.`;
    return { symbol: costly ? '??' : '?', title: costly ? 'That was costly' : 'There was a better choice', text: [text, why(v, x, best, who)] };
  }

  // ---- what a hint looks like below its words ----
  const slide = at => `<div class="pk-guess"><label for="pk-guess">How often do you win from here?</label><input type="range" id="pk-guess" min="0" max="100" step="5" value="${at ?? 50}" aria-valuetext="${at ?? 50} times in 100"><output for="pk-guess">${at === null ? 'Slide to guess' : `${at} times in 100`}</output></div>`;
  const bar = p => `<span class="pk-bar" aria-hidden="true"><i style="width:${p}%"></i></span>`;
  function shown(r, x, name, guess) {
    const rows = l => `<ul class="pk-could">${l.map(([a, b, n]) => `<li><span><b>${a}</b> <small>${b}</small></span>${bar(n)}<span class="pk-n">${n}</span></li>`).join('')}</ul>`;
    const every = c => `${chart(c)}<p>Darker means more likely. Pairs run from corner to corner, with two cards of one suit above them and two suits below.</p>`;
    const scale = `<div class="pk-scale" role="img" aria-label="You win ${r.chance} times in 100.${r.need > 1 ? ` A call needs ${r.need}.` : ''}${guess === null ? '' : ` Your guess was ${guess}.`}"><i style="width:${r.chance}%"></i>${r.need > 1 ? `<b style="left:${r.need}%"></b>` : ''}${guess === null ? '' : `<u style="left:${guess}%"></u>`}</div>
      <p class="pk-key" aria-hidden="true"><span><i class="k1"></i>You win ${r.chance}</span>${r.need > 1 ? `<span><i class="k2"></i>A call needs ${r.need}</span>` : ''}${guess === null ? '' : `<span><i class="k3"></i>Your guess ${guess}</span>`}</p>`;
    if (r.others) {
      const [first, ...rest] = r.others, of = f => `<p class="pk-of">Of 100 hands that fit ${f.name}’s bets:</p>${rows(f.rows)}`;
      return `${of(first)}${scale}${rest.map(f => `<details class="pk-all" name="foe"><summary>${f.name}</summary>${of(f)}</details>`).join('')}<details class="pk-all"><summary>Every hand ${first.name} could have</summary>${every(first.chart)}</details>`;
    }
    return `<p class="pk-of">Of 100 hands that fit ${several(x) ? '' : x.foes ? called(x.foes[0]) : name}’s bets:</p>${rows(r.rows)}${scale}<details class="pk-all"><summary>Every hand they could have</summary>${every(x.chart)}</details>`;
  }
  const HIGH = 'AKQJT98765432';
  const chart = list => `<div class="pk-chart" role="img" aria-label="A chart of every pair of cards, darker where it is more likely">${list.map((w, i) => { const a = Math.floor(i / 13), b = i % 13; return `<i style="--w:${Math.round(w * 100)}%"${w > .5 ? ' class="d"' : ''}>${HIGH[Math.min(a, b)]}${HIGH[Math.max(a, b)]}</i>`; }).join('')}</div>`;
  // How your guesses compare, once there are enough of them: [[guess, what it was], …]
  function guessing(list) {
    if (list.length < 8) return '';
    const off = list.reduce((n, [g, c]) => n + Math.abs(g - c), 0) / list.length, lean = list.reduce((n, [g, c]) => n + g - c, 0) / list.length;
    return `Your last ${list.length} guesses were ${Math.round(off)} away on average${Math.abs(lean) > 4 && Math.abs(lean) > off / 2 ? `, mostly too ${lean > 0 ? 'high' : 'low'}` : ''}.`;
  }
  // What they really had, next to what you were shown
  function truth(groups, i, street, who, name = NAMES[who]) {
    const n = hundred(groups)[i], what = street ? ['a strong hand', 'a fair one', 'one still hoping', 'nothing'][i] : ['a pair', 'two high cards', 'one high card', 'no high card'][i];
    return `When you looked ${['before the flop', 'on the flop', 'on the turn', 'on the river'][street]}, ${name} had ${what}. ${n ? `That was ${n} in 100 of the hands you were shown.` : 'That was one of the least likely.'}`;
  }

  return { sit, called, several, raiser, slide, shown, chart, guessing, truth, ABOUT, NAMES, intro, weigh, surely, kind, chosen, doing, label, why, question, reading, advice, judge, price, helped };
})();

if (typeof module !== 'undefined') module.exports = coach;
