// lessons.js — poker from zero: the hands, one deal at a time, and then the sums behind a good choice.
// Besides rows of cards (see ../../js/learn-cards.js) a step may carry, drawn above them:
//   ranks: true                      the list of hands, best first
//   seats: [{ name, chips, bet, deals }]   who has what in front of them
//   pot: { in, by, bet }             the chips in the middle, and the bet you face
//   dots: [n, what]                  n of 100 dots filled
//   scale: { win, need }             your chance against what a call needs
//   sums: [[…], …]                   a small table, its first row the headings
//   chart: 'careful'                 the pairs of cards that player raises with as the dealer

const LESSONS = (() => {
  const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t ? t.split(' ').map(card) : [];
  const is = (...want) => picked => want.map(card).every(c => picked.includes(c));
  const all = t => is(...t.split(' '));
  const middle = (t, more) => ({ label: 'The middle', cards: cards(t), ...more }), yours = (t, more) => ({ label: 'Your cards', cards: cards(t), ...more }), theirs = (t, label = 'Their cards') => ({ label, cards: t ? cards(t) : [null, null] });
  const tap = { tap: true };
  const five = (board, mine, want, more) => ({ task: true, pick: 5, rows: [middle(board, tap), yours(mine, tap)], goal: all(want), ...more });

  return [
    { title: 'Which hands win', steps: [
      { title: 'The best five cards', text: 'In poker the best hand of five cards wins. Here are the kinds of hand, with the best at the top. The harder a hand is to get, the more it beats. You can open this list at any time while you play.', ranks: true },
      { title: 'Pairs and threes', text: 'Two cards of the same rank are a pair. Which of these hands wins?',
        rows: [{ label: 'First hand', cards: cards('KC KH 4S 4D 9C') }, { label: 'Second hand', cards: cards('7D 7S 7C JH 2D') }], options: ['Two pair, kings and fours', 'Three sevens'], answer: 1, why: 'Three of a kind beats two pair. The kind of hand is compared first, and how high the cards are only matters when both hands are the same kind.' },
      { title: 'Five in order', text: 'Five ranks in a row are a straight, and the suits do not matter. An ace can go at either end. Tap the card that finishes this one.',
        task: true, pick: 1, rows: [{ label: 'You have', cards: cards('5H 6C 8S 9D') }, { label: 'Choose one', cards: cards('TC 7C 4H KD'), ...tap }], goal: is('7C'), ok: 'Five, six, seven, eight, nine.', no: 'There is a gap between the six and the eight.' },
      { title: 'Five of one suit', text: 'Five cards of one suit are a flush, in any order. Tap the five cards of this one.',
        task: true, pick: 5, rows: [{ label: 'Seven cards', cards: cards('AH 9C JH 8H 5H KS 3H'), ...tap }], goal: all('AH JH 8H 5H 3H'), ok: 'Five hearts, with the ace as the highest.', no: 'All five have to be the same suit.' },
      { title: 'Three and two', text: 'Three of one rank and two of another are a full house. Which of these hands wins?',
        rows: [{ label: 'First hand', cards: cards('AS QS 9S 6S 3S') }, { label: 'Second hand', cards: cards('5C 5D 5H 2S 2C') }], options: ['The flush, with an ace', 'The full house, fives and twos'], answer: 1, why: 'A full house beats any flush. Only four of a kind and a straight flush beat a full house.' },
    ] },
    { title: 'Best five of seven', steps: [
      { title: 'Cards you share', text: 'This game is Texas hold ’em. You each get two cards that only you can see. Five more are turned up in the middle, and everyone uses them. Your hand is the best five of those seven cards.', rows: [middle('QS 7D 7C 4H 2S'), yours('QH 9C'), theirs()] },
      { title: 'Two of your own', text: 'Tap the five cards that make your best hand.',
        ...five('9H 4S 4D KC QS', '9C 9D', '9C 9D 9H 4S 4D'), ok: 'Three nines and two fours are a full house.', no: 'You have three nines. Is there a pair to go with them?' },
      { title: 'Only one of them', text: 'You do not have to use both of your cards. Tap your best five here.',
        ...five('6C 7D 8H TS KD', '9S 2C', '6C 7D 8H 9S TS'), ok: 'Your nine fills the gap, and the two is left out.', no: 'Look for five cards in order.' },
      { title: 'And the rest of the five', text: 'You have a pair of jacks. Your hand still has five cards, so the three highest of the others count too. Tap all five.',
        ...five('JC 8D 5S 3H KD', 'JH AC', 'JC JH AC KD 8D'), ok: 'A pair of jacks, with an ace, a king and an eight beside it.', no: 'Take both jacks, and then the three highest cards left.' },
    ] },
    { title: 'When you both have a pair', steps: [
      { title: 'The higher pair', text: 'Nobody has more than a pair. Who wins?',
        rows: [middle('QC 8D 5S 3H 2C'), yours('QH 6H'), theirs('8S AC')], options: ['You do', 'They do'], answer: 0, why: 'You have queens and they have eights. The pairs are compared first, so their ace does not help.' },
      { title: 'The side card', text: 'Now you both have a pair of aces. Who wins?',
        rows: [middle('AH 9C 6D 4S 2C'), yours('AC KD'), theirs('AS JH')], options: ['You do', 'They do', 'You share the pot'], answer: 0, why: 'The next highest card decides it. Yours is a king and theirs is a jack. That card is often called a kicker.' },
      { title: 'When it makes no difference', text: 'You both have aces again, and your side card is higher. Who wins?',
        rows: [middle('AH KC QD 9S 4C'), yours('AS 7D'), theirs('AD 3H')], options: ['You do', 'They do', 'You share the pot'], answer: 2, why: 'Only five cards count, and for both of you those are two aces, the king, the queen and the nine. Neither the seven nor the three gets in.' },
      { title: 'The middle can be best', text: 'There is a straight in the middle. Who wins?',
        rows: [middle('TC JD QH KS AC'), yours('QC QD'), theirs('9H 2D')], options: ['You do', 'They do', 'You share the pot'], answer: 2, why: 'You both play the five cards in the middle. Three queens lose to a straight, so your own cards add nothing. No suit is worth more than another.' },
    ] },
    { title: 'One hand, all cards showing', steps: [
      { title: 'Two cards each', text: 'Here is a whole hand with the cards face up, so you can follow it. Nothing is in the middle yet. Who is ahead?',
        rows: [yours('KH QH'), theirs('8C 8D')], options: ['You are', 'They are'], answer: 1, why: 'They already have a pair. It is still nearly even, because five cards are to come and any king or queen could put you ahead.' },
      { title: 'The flop', text: 'The first three cards come together, and are called the flop. Who is ahead now?',
        rows: [middle('QS 7H 2H'), yours('KH QH'), theirs('8C 8D')], options: ['You are', 'They are'], answer: 0, why: 'Your pair of queens beats their eights. You have four hearts as well, so one more would be a flush.' },
      { title: 'The turn', text: 'One more card is called the turn. Who is ahead now?',
        rows: [middle('QS 7H 2H 8S'), yours('KH QH'), theirs('8C 8D')], options: ['You are', 'They are'], answer: 1, why: 'The eight gives them three of a kind. One more card is still to come.' },
      { title: 'The river', text: 'The last card is called the river, and it is a heart. Tap your best five cards.',
        rows: [middle('QS 7H 2H 8S 4H', tap), yours('KH QH', tap), theirs('8C 8D')], task: true, pick: 5, goal: all('KH QH 7H 4H 2H'), ok: 'Your flush beats their three eights, and you win the pot.', no: 'Count the hearts.' },
      { title: 'And the bets', text: 'In a real game you cannot see their cards. There is a round of betting after the first two cards, and another after the flop, the turn and the river. You can win at the end with the best hand, or earlier if everyone else gives up.', rows: [middle('QS 7H 2H 8S 4H'), yours('KH QH'), theirs()] },
    ] },
    { title: 'What you can do', steps: [
      { title: 'Two bets to begin with', text: 'Before the cards are dealt, two players put in chips, so there is always something to play for. These are the small blind, 10, and the big blind, 20. How much more do you need to put in to stay?',
        seats: [{ name: 'You', chips: 990, bet: 10, deals: true }, { name: 'Careful', chips: 980, bet: 20 }], rows: [yours('KS TS')], options: ['Nothing', '10', '20'], answer: 1, why: 'You have put in 10 and they have put in 20. Paying what is missing is a call.' },
      { title: 'Check or bet', text: 'The flop is out and nobody has bet. You can bet, or you can check, which passes the turn on. What does it cost you to check?',
        pot: { in: 40 }, rows: [middle('TC 6D 2H'), yours('KS TS')], options: ['Nothing', 'Half the pot', 'Your cards'], answer: 0, why: 'If everyone checks, the next card is turned up for free. So there is no reason to fold when nobody has bet.' },
      { title: 'Somebody bets', text: 'Careful bets 40. Now you can fold and lose what you have put in, call, or raise. How much is a call?',
        pot: { in: 80, by: 'Careful', bet: 40 }, rows: [middle('TC 6D 2H'), yours('KS TS')], options: ['40', '80', '120'], answer: 0, why: 'You match their bet, and no more. The pot then has 120 in it.' },
      { title: 'Raising', text: 'A raise makes it dearer for them to stay in. It has to add at least as much as the last bet did. They have bet 40. What is the least you can raise to?',
        pot: { in: 80, by: 'Careful', bet: 40 }, rows: [middle('TC 6D 2H'), yours('KS TS')], options: ['50', '80', '160'], answer: 1, why: '40 to match their bet and 40 more on top. The most is all the chips you have.' },
      { title: 'All in', text: 'You can only bet what is in front of you. You have 300 left, and they bet 500. Can you stay in?',
        seats: [{ name: 'You', chips: 300 }, { name: 'Bold', chips: 200, bet: 500 }], rows: [middle('TC 6D 2H'), yours('TS TH')], options: ['No, it costs 500', 'Yes, with the 300'], answer: 1, why: 'You put in all 300, which is called going all in. The 200 you cannot match goes back to them.' },
    ] },
    { title: 'Who goes first', steps: [
      { title: 'The dealer', text: 'The round mark shows who deals, and it moves on after every hand. With two players the dealer puts in the small blind and goes first, but only until the flop. After that the dealer goes last. You are the dealer and the flop is out. Who goes first?',
        seats: [{ name: 'You', chips: 980, deals: true }, { name: 'Careful', chips: 980 }], pot: { in: 40 }, rows: [middle('JC 8D 3S'), yours('AD 9D')], options: ['You do', 'Careful does'], answer: 1, why: 'The dealer goes last on the flop, the turn and the river.' },
      { title: 'Going last helps', text: 'You hold the same cards in two different hands. In which one do you know more when you choose?',
        pot: { in: 40 }, rows: [middle('JC 8D 3S'), yours('AD 9D')], options: ['When you go first', 'When you go last'], answer: 1, why: 'You see what they do before you decide. If they check, they may not have much. If they bet a lot, you can still get out cheaply.' },
      { title: 'So play more as the dealer', text: 'You have two middling cards. In one seat you would play them, and in the other you would fold them to a raise. Where would you play them?',
        rows: [yours('QC 8C')], options: ['As the dealer', 'When you are not'], answer: 0, why: 'You go last three times out of four, and that is worth more than it sounds.' },
    ] },
    { title: 'Which two cards to play', steps: [
      { title: 'Good ones to start with', text: 'High cards and pairs win most often. Which of these would you most like to be dealt?',
        rows: [{ label: 'First', cards: cards('7C 2D') }, { label: 'Second', cards: cards('KD QC') }, { label: 'Third', cards: cards('9C 5D') }], options: ['The first', 'The second', 'The third'], answer: 1, why: 'King and queen beat two unknown cards about 61 times in 100. Nine and five win about 43, and seven and two about 35.' },
      { title: 'How good is a pair?', text: 'A pair of nines against an ace and a king. If all five cards are dealt, the nines win about 55 times in 100. They are ahead now, but any ace or king can change that. A pair of aces beats two unknown cards about 85 times in 100.',
        dots: [55, 'the nines win'], rows: [{ label: 'The pair', cards: cards('9C 9D') }, { label: 'Two high cards', cards: cards('AH KS') }] },
      { title: 'The same high card', text: 'You both hold an ace. Who wins more often?',
        rows: [yours('AH KS'), theirs('AD 7C')], options: ['You do, a little', 'You do, by a lot'], answer: 1, why: 'You win about 7 times in 10. If an ace comes you both pair it, and your king is the better side card. This is why an ace with a low card is weaker than it looks.' },
      { title: 'Two of one suit', text: 'How much better is an ace and an eight when they are the same suit?',
        rows: [{ label: 'One suit', cards: cards('AS 8S') }, { label: 'Two suits', cards: cards('AS 8D') }], options: ['About 3 more wins in 100', 'About 20 more wins in 100'], answer: 0, why: 'It is a small help. Most of the time you do not get a flush, so do not play poor cards only because their suits match.' },
      { title: 'Two players is different', text: 'You may have heard that good players fold most of their hands. That is at a table of nine, where somebody usually has something good. Against one player you can play many more, and as the dealer most hands are worth 10 chips to see the flop. What about this one?',
        rows: [yours('7D 2S')], options: ['Fold it to a raise', 'Call any raise with it'], answer: 0, why: 'It makes no good straight, no flush and a low pair. Folding now costs you very little.' },
    ] },
    { title: 'Your first full hand', steps: [
      { title: 'Before the flop', text: 'You are playing against Careful, who mostly bets with good hands. You are the dealer. What would you do?',
        seats: [{ name: 'You', chips: 990, bet: 10, deals: true }, { name: 'Careful', chips: 980, bet: 20 }], rows: [yours('AD JD')], options: ['Fold', 'Raise to 60'], answer: 1, why: 'Two high cards of one suit are among the better hands. Calling would be fine too, but Careful folds a lot when raised.' },
      { title: 'On the flop', text: 'Careful called your raise, and now they check. What would you do?',
        pot: { in: 120 }, rows: [middle('JC 8D 3S'), yours('AD JD')], options: ['Bet 60', 'Fold'], answer: 0, why: 'You have the highest pair there could be with these cards, and the best side card. Hands with a lower pair may pay to stay in.' },
      { title: 'On the turn', text: 'They called your 60 and check again. If they had three of a kind, they would probably have raised. Which hand fits better?',
        pot: { in: 240 }, rows: [middle('JC 8D 3S 5C'), yours('AD JD')], options: ['A lower pair, such as eights', 'Nothing at all'], answer: 0, why: 'Careful does not pay with nothing. You are probably ahead, so you bet 120, and they call once more.' },
      { title: 'On the river', text: 'A king comes, and they check again. Careful would probably have bet a king. What would you do?',
        pot: { in: 480 }, rows: [middle('JC 8D 3S 5C KH'), yours('AD JD')], options: ['Bet half the pot, 240', 'Bet everything you have'], answer: 0, why: 'You are probably still ahead, and a lower pair may pay half the pot. If you bet everything, the hands you beat would fold, and mostly better ones would call.' },
      { title: 'The cards are shown', text: 'Careful calls, and has a pair of eights. Tap your best five cards.',
        rows: [middle('JC 8D 3S 5C KH', tap), yours('AD JD', tap), theirs('9H 8H')], task: true, pick: 5, goal: all('JC JD AD KH 8D'), ok: 'A pair of jacks beats a pair of eights, and you win the 960 in the pot.', no: 'Take your pair, and then the three highest cards left.' },
      { title: 'Your coach', text: 'When you play, choose for yourself first. If you are stuck, ask the coach. It asks you a question, then shows what they could have, and it only says what to do if you ask once more.', rows: [yours('AD JD'), theirs()] },
    ] },

    { title: 'Cards that help you', later: true, steps: [
      { title: 'Count them', text: 'You have four hearts, and one more would make a flush. There are 13 hearts in the pack. How many could still come?',
        rows: [middle('KH 8H 3C'), yours('AH 9H')], options: ['4', '9', '13'], answer: 1, why: 'You can see four of the thirteen, so nine are left. Some of those may be in their hand, but you cannot know that, so count them all.' },
      { title: 'Both ends of a straight', text: 'Two different ranks would finish your straight. Tap one card of each.',
        task: true, pick: 2, rows: [middle('7H 6C KD'), yours('9S 8D'), { label: 'Choose two', cards: cards('TC QS 5D AC 2H'), ...tap }], goal: is('TC', '5D'), ok: 'There are four tens and four fives, so eight cards help you.', no: 'You have six, seven, eight and nine. What could go at each end?' },
      { title: 'From cards to a chance', text: 'For a quick estimate, count 2 in 100 for every card that helps, for each card still to come. Nine cards would give you a flush, and only the river is left. About how often will it come?',
        rows: [middle('KH 8H 3C 5D'), yours('AH 9H')], options: ['9 times in 100', '18 times in 100', '36 times in 100'], answer: 1, why: 'Nine of the 46 cards you cannot see are hearts, which is really just under 20 in 100. The quick way is close enough to play with.' },
      { title: 'With two cards to come', text: 'On the flop there are two cards still to come, so nine cards give you about 36 in 100. The true number is 35. You only see both if you can stay in, and there may be another bet to pay on the turn.',
        dots: [35, 'a heart comes'], rows: [middle('KH 8H 3C'), yours('AH 9H')] },
      { title: 'Cards that help them too', text: 'A ten or a five makes your straight. One of these two is the better one for you. Tap it.',
        task: true, pick: 1, rows: [middle('7H 6H KD'), yours('9S 8D'), { label: 'Choose one', cards: cards('TH TC'), ...tap }], goal: is('TC'), ok: 'It makes your straight and nothing more. With three hearts in the middle, somebody else could have a flush.', no: 'That puts three hearts in the middle. What could the other player have then?' },
    ] },
    { title: 'How often must you win?', later: true, steps: [
      { title: 'What a call buys', text: 'There is 150 in the pot, and a call costs 50. Think of making this call four times. If you lose three and win one, how do you come out?',
        pot: { in: 150, by: 'They', bet: 50 }, options: ['Behind', 'Level', 'Ahead'], answer: 1, why: 'Three times you lose 50, which is 150. Once you win the 150 in the pot. So this call needs to win 1 time in 4, or 25 in 100.' },
      { title: 'The sum', text: 'Divide what the call costs by what the pot would be after it. Here that is 50 divided by 200. What if the bet is as big as the pot was? There is 200 in the pot now, and a call costs 100.',
        pot: { in: 200, by: 'They', bet: 100 }, options: ['1 time in 2', '1 time in 3', '1 time in 4'], answer: 1, why: '100 divided by 300. Even against a bet as big as the pot, you can lose twice as often as you win.' },
      { title: 'Put the two together', text: 'The river is still to come, and nine cards give you a flush. That is about 20 in 100. The call needs 25. What would you do?',
        pot: { in: 150, by: 'They', bet: 50 }, scale: { win: 20, need: 25 }, rows: [middle('KS 8H 3H 5D'), yours('AH 9H')], options: ['Call', 'Fold'], answer: 1, why: 'It is close, but you would pay a little too much each time. If you think they will pay you well when the heart comes, a call can still be right.' },
      { title: 'A smaller bet', text: 'The same cards, but they bet only 20 and there is 120 in the pot. What would you do?',
        pot: { in: 120, by: 'They', bet: 20 }, scale: { win: 20, need: 15 }, rows: [middle('KS 8H 3H 5D'), yours('AH 9H')], options: ['Call', 'Fold'], answer: 0, why: '20 divided by 140 is about 15 in 100, and you win about 20. You will still lose most of these, and the call is still a good one.' },
    ] },
    { title: 'Why you bet', later: true, steps: [
      { title: 'So that worse hands pay', text: 'You have a pair of kings and the best side card. You would like to be called by a hand that you beat. Which of these is one?',
        pot: { in: 100 }, rows: [middle('KC 9D 4S'), yours('KH AC')], options: ['King and ten', 'A pair of fours in their hand'], answer: 0, why: 'King and ten has the same pair with a lower side card, and it will often call. A pair of fours has become three of a kind.' },
      { title: 'So that nobody draws for free', text: 'They hold two hearts, and a heart on the river would beat you. That happens about 20 times in 100. Which bet makes it too dear for them to call?',
        pot: { in: 100 }, rows: [middle('KC 9H 4H 2S'), yours('KS AC'), theirs('QH 8H')], options: ['10', '20', '60'], answer: 2, why: 'To call 60 they must win 60 out of 220, which is 27 in 100. A bet of 20 would only need 14, and they would be glad to pay it. Half the pot or a little more is a good habit.' },
      { title: 'When a bet does nothing', text: 'All the cards are out, and they have checked. Think about who would call a bet here. What would you do?',
        pot: { in: 100 }, rows: [middle('AS KD 6C 4H 2S'), yours('9C 9H')], options: ['Bet 50', 'Check'], answer: 1, why: 'Hands with an ace or a king would call and beat you, and worse hands would mostly fold. A middling hand usually wins most by checking.' },
    ] },
    { title: 'Bluffing', later: true, steps: [
      { title: 'A tiny game', text: 'Try poker with three cards: an ace, a king and a queen. You each put in one counter and get one card. You may bet one more counter or check. If you bet, they can call or fold. If you check, the cards are shown and the higher one wins.', rows: [{ label: 'The whole pack', cards: cards('AS KD QC') }] },
      { title: 'With the king', text: 'You have the king. What happens if you bet?',
        rows: [{ label: 'Your card', cards: cards('KD') }, { label: 'Their card', cards: [null] }], options: ['They call with the queen', 'They fold the queen, and call with the ace'], answer: 1, why: 'The queen can never beat you, so it folds. The ace always calls. A bet with the king wins nothing extra and can lose more, so you check.' },
      { title: 'With the ace', text: 'You bet, and hope that the king calls. But if you only ever bet with the ace, what should they do with the king?',
        rows: [{ label: 'Your card', cards: cards('AS') }, { label: 'Their card', cards: [null] }], options: ['Always fold it', 'Always call with it'], answer: 0, why: 'Then your ace is never paid. This is what bluffs are for: if you sometimes bet with the queen, folding the king gets expensive.' },
      { title: 'How often?', text: 'With the queen you lose if you check. Here is how many counters you gain in 90 deals, for each way of playing it, if they call with the king and if they fold it. Which way gains whatever they do?',
        sums: [['With the queen you', 'They call', 'They fold'], ['never bluff', '+15', '0'], ['bluff 1 time in 3', '+5', '+5'], ['always bluff', '−15', '+15']], options: ['Never bluff', 'Bluff 1 time in 3', 'Always bluff'], answer: 1, why: 'They cannot do anything about it. If you know that they always call, never bluff. If they always fold, bluff every time.' },
      { title: 'What a bluff has to do', text: 'Back in the real game, there is 100 in the pot and you have nothing. You bet 50. You lose 50 when they call and win 100 when they fold. How often must they fold for you to come out level?',
        pot: { in: 100 }, rows: [middle('AC QD 7S 7H 2D'), yours('JS TS')], options: ['1 time in 2', '1 time in 3', '2 times in 3'], answer: 1, why: 'One win of 100 pays for two losses of 50. A bet as big as the pot would have to work half the time.' },
      { title: 'Who to bluff', text: 'Your bluff only works on someone who folds. Which of these players would you try it on?',
        options: ['Curious, who calls a lot', 'Careful, who folds when pushed'], answer: 1, why: 'Against Curious, keep your bets for good hands. They will be paid.', rows: [yours('JS TS'), theirs()] },
    ] },
    { title: 'What could they have?', later: true, steps: [
      { title: 'Counting a pair', text: 'You cannot know their two cards, but you can count what is possible. In how many ways can somebody hold two of these kings?',
        rows: [{ label: 'The four kings', cards: cards('KC KD KH KS') }], options: ['2', '4', '6'], answer: 2, why: 'Each of the four kings can go with three others. That makes twelve, but it counts every pair twice, so there are six. An ace and a king can come in 16 ways, so that hand is much more common than a pair of kings.' },
      { title: 'Cards you can see', text: 'You hold an ace. In how many ways can they now have a pair of aces?',
        rows: [yours('AS QD'), { label: 'The other aces', cards: cards('AC AD AH') }], options: ['6, as before', '3'], answer: 1, why: 'Only three aces are left, and they make three pairs. Your own ace makes it half as likely.' },
      { title: 'What they would raise with', text: 'Darker squares are cards this player raises with more often as the dealer. Pairs run from corner to corner. Above them are two cards of one suit, and below them two suits. Who is it, Careful or Bold?',
        chart: 'careful', options: ['Careful', 'Bold'], answer: 0, why: 'Only pairs and high cards are dark, and even those fade quickly. Bold’s chart is dark over more than half of it, so a raise from Bold tells you much less.' },
      { title: 'Every bet narrows it', text: 'Careful raised before the flop, bet on the flop and bet again on the turn. Which hand fits best?',
        pot: { in: 360, by: 'Careful', bet: 120 }, rows: [middle('KS 9D 4C 2H'), theirs()], options: ['Ace and king', 'Seven and six', 'Ace and five'], answer: 0, why: 'Careful would not raise with seven and six, and would have checked an ace and a five on this flop. Ask of each hand whether they would have done all of that with it.' },
      { title: 'The same bets from Bold', text: 'Now Bold does exactly the same. What changes?',
        pot: { in: 360, by: 'Bold', bet: 120 }, rows: [middle('KS 9D 4C 2H'), theirs()], options: ['Nothing, a bet is a bet', 'Hands with nothing are possible too'], answer: 1, why: 'Bold often bets with nothing, so a fair hand of your own is worth more here. Ask the coach while you play, and it shows how many of the hands that fit are strong, fair, hoping or nothing.' },
    ] },
    { title: 'Good choice, bad luck', later: true, steps: [
      { title: 'Losing with the best hand', text: 'You had two aces and they had two kings. You both put everything in before the flop, and a third king came. What went wrong?',
        dots: [81, 'the aces win'], rows: [yours('AH AS'), theirs('KD KC')], options: ['You should have folded', 'Nothing'], answer: 1, why: 'Aces win this about 81 times in 100, and this was one of the other 19. You would be glad to play it again.' },
      { title: 'Winning with a bad call', text: 'You win 10 times in 100, and the call needed 30. You called, your card came, and you won. Was it a good call?',
        scale: { win: 10, need: 30 }, options: ['Yes, it worked', 'No'], answer: 1, why: 'Nine times out of ten you lose those chips. The coach judges what you chose, not how the cards fell.' },
      { title: 'How much is luck?', text: 'Strong is our best computer player, and Curious makes plenty of mistakes. We had them play hundreds of games of ten hands. Strong won about 60 games in 100.',
        dots: [60, 'Strong wins'] },
      { title: 'What to look at', text: 'One game says very little about how well you play, so look at single choices instead. Guess your chance before you ask the coach, and see whether your guesses get closer. This is also why poker for money is risky: even good players lose for long stretches.', rows: [yours('AH AS'), theirs('KD KC')] },
    ] },
  ];
})();

// Which pairs of cards Careful and Bold raise with as the dealer, from 0 to 9, in the order of coach.chart(). test/lessons.test.js checks them against habits.js
const RAISED = { careful: '8888888766624888887841100088888460000008778213000000877180000000076100800000008521008000000520000080000040000000800005000000008000400000000000010000000000001000000000000', bold: '9999999999999999999999999999999999998889999999888767999998984533599997997420009999889872001998874891300099861140900009985200109000987200000090099821000000909883100000008' };

if (typeof module !== 'undefined') module.exports = { LESSONS, RAISED };
if (typeof document !== 'undefined') (() => {
  const paper = (inner, more = '') => `<div class="pk-sheet ${more}">${inner}</div>`;
  const draws = {
    ranks: () => paper(`<ol class="pk-list">${talk.ranks()}</ol>`),
    seats: list => `<div class="pk-seats">${list.map(p => `<div>${draw.counters(p.chips)}<p><b>${p.name}</b><span class="pk-sum">${chips(p.chips)}${p.deals ? '<i class="pk-deals" role="img" aria-label="dealer" title="Dealer">D</i>' : ''}</span></p>${p.bet ? `<span class="pk-bets">${draw.counters(p.bet)}<span>bet <b>${chips(p.bet)}</b></span></span>` : ''}</div>`).join('')}</div>`,
    pot: p => `<div class="pk-seats"><div>${draw.counters(p.in)}<p class="pk-says">Pot <b>${chips(p.in)}</b></p></div>${p.bet ? `<div>${draw.counters(p.bet)}<p class="pk-says">${p.by} bet${p.by === 'They' ? '' : 's'} <b>${chips(p.bet)}</b></p></div>` : ''}</div>`,
    dots: ([n, what]) => `<figure class="pk-dots"><svg viewBox="0 0 400 100" role="img" aria-label="${n} of 100 dots are filled">${Array.from({ length: 100 }, (_, i) => `<circle cx="${Math.floor(i / 5) * 20 + 10}" cy="${i % 5 * 20 + 10}" r="6.6" class="${i < n ? 'on' : ''}"/>`).join('')}</svg><figcaption><b>${n} in 100</b> ${what}</figcaption></figure>`,
    scale: ({ win, need }) => paper(`<div class="pk-scale" role="img" aria-label="You win ${win} times in 100. A call needs ${need}."><i style="width:${win}%"></i><b style="left:${need}%"></b></div><p class="pk-key" aria-hidden="true"><span><i class="k1"></i>You win ${win}</span><span><i class="k2"></i>A call needs ${need}</span></p>`),
    sums: ([heads, ...rows]) => paper(`<table class="pk-sums"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([a, ...l]) => `<tr><th scope="row">${a}</th>${l.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`),
    chart: who => paper(coach.chart([...RAISED[who]].map(x => x / 9)), 'small'),
  };
  cardStage.start({
    key: 'ts-learn-poker', scene: 'steam', lessons: LESSONS, card: draw.card, name: draw.name,
    above: s => { const l = Object.keys(draws).filter(k => s[k]); return l.length ? `<div class="pk-above">${l.map(k => draws[k](s[k])).join('')}</div>` : ''; },
    ready: { title: 'You are ready to play', text: 'Start with Curious, who calls too much and rarely tries to trick you. Bet your good hands and do not bluff. The coach is there whenever you want it.', links: [['Play a game', './']] },
    further: { heading: 'When you have played a few games', count: 'Extra lesson', ready: { title: 'That is every lesson', text: 'Try Careful and Bold next, and see if you can tell them apart by how they bet. Strong is the hardest to read.', links: [['Play a game', './']] } },
  });
})();
