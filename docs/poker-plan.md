# Poker, the eighth game

## Context
You want poker next: fun without money, unique, good at teaching the maths behind it, and drawn with the same care as the rest. This plan comes from research on teaching, computer players, rules, history and safety, a full read of how a new game joins the site, and a small trial I wrote and ran on this Mac.

**Decided with you**
- **Game:** Texas hold 'em. Two players first, then up to four.
- **Ending:** after 10 hands, or play until someone has every chip.
- **Address:** with the other games.
- **Friends:** soon after the first version.

## What makes ours different
A free poker site with lessons and a coach is no longer new. Chess.com has one in beta, called Gambit. Its own users say the computers move too fast for a beginner to follow, and that the review says things like "you checked but should've bet" without the reason. Those gaps are what this site is good at.

1. **What could they have?** This is the main idea. Every bet tells you something. Ask the coach and you see which hands still fit what they have done, as four plain groups: strong, fair, still hoping, nothing. The full 13 by 13 chart is there for anyone who wants it. Afterwards you see what they really had.
2. **The choice and the luck, apart.** Each hand gets two separate notes: whether your choice was good, and whether the cards were kind. A good call can lose, and the site says so.
3. **Guess first.** Slide to your chance of winning, then see the answer. Over time it shows how good your guesses are: "When you say 30%, you win about 40%."
4. **Same cards, other side.** After a game you can play the same deals from their seat and compare, which takes out much of the luck.
5. **An unhurried table.** You see each bet happen and what it means. Nothing moves on until you have had time to see it.

## Why it will be fun
- With two players you are in every hand. At a full table a beginner folds most hands and watches.
- The computer players have habits you can learn to spot:

| Player | Habit |
|---|---|
| Curious | Calls too often, so bluffing them fails and good hands pay well |
| Careful | Only bets with something, so believe them |
| Bold | Bets a lot, often with nothing |
| Strong | Mixes its play, and is hard to read |

- Everyone starts with the same chips in every game. Nothing carries over, so a bad hand never follows you.

## What the trial showed
| Question | Result |
|---|---|
| Is a browser fast enough? | Yes on this Mac: about 50 million hands compared a second. Most moves took a few milliseconds, and the slowest 0.3 seconds. Phones are not tried. |
| Is the hand ranking right? | It matches all the known counts and all 7,462 different hands. |
| Does reading bets help? | Only when the habits are known. Against a player with written habits, the same program won about 140 big blinds per 100 hands with reading and about 20 without (each give or take about 50). Against a player it described wrongly, reading made its estimates worse. |
| Do random mistakes make easier levels? | No. I could not tell those players apart in 2,000 hands. |

So **every computer player follows written habits, and the coach reads from those same habits.** That keeps its readings honest, needs nothing large to download, and makes the players feel different. Strong will be good for most people, but it will not be unbeatable, and we will not say it is.

## The maths, in the order we teach it
| Step | Shown as |
|---|---|
| Cards that help you | the unseen cards laid out, and you tap the ones that help |
| A quick estimate | each helpful card is about 2% for each card to come. 9 cards: 18%, really 19% |
| How often must I win? | a bar. To call 50 into a pot of 150 you must win 1 time in 4. Your chance is laid over it |
| Your chance of winning | the rest of the deal played 100 times, as 100 dots |
| What a choice is worth | the average if you made it many times |
| Bluffing | a bet of half the pot must work 1 time in 3 |
| Counting their hands | a pair comes 6 ways and ace-king 16 ways. Holding an ace changes that |
| Luck over time | many short games by the same good player, some lost |

Counts come before percentages ("9 of the 47 cards you can't see", then "19%"), because research finds people understand counts better.

## Learn: 14 lessons, all by doing
**First eight, enough to play**
1. Which hands win
2. Best five of seven
3. When you both have a pair: the side card, and sharing the pot
4. One hand from start to finish, with all cards face up
5. Check, bet, call, raise, fold
6. Who acts first, and why last is better
7. Which two cards to play
8. Your first full hand

**Playing better**

9. Cards that help you
10. How often must I win?
11. Why you bet
12. Bluffing, with a tiny three-card game that has an exact answer
13. What could they have?
14. Good choice, bad luck

## The coach
- It waits to be asked and hints in steps: a question, then the numbers, then a suggestion with its reason.
- It uses only what you could know: your cards, the board, the bets and how this player tends to play. It never uses their hidden cards.
- Poker often has no single right answer. It works out each choice three ways, with their hand range as read, a bit tighter and a bit looser. It criticises only when your choice loses out in all three, and says "these are close" otherwise.
- It judges the choice, never the result.

**Review** goes hand by hand, with the two notes, what they could have had at each bet, and a link to the lesson that covers a mistake.

## Art
Sketches: `docs/previews/poker-home.png`, `poker-table.png`, `poker-table-dusk.png`, `poker-phone.png`.

- **Place:** a river steamboat with lamplit windows, since early poker spread on Mississippi boats. It gets its own river banks, all four lights and all four seasons. On the start screen the wheel turns and the smoke drifts.
- **Table:** your existing cards and water. Chips are plain counters like buttons, told apart by pattern as well as colour. No green felt, neon or gold.
- **Still to draw:** endings, History scenes, 14 lesson pictures, icon, link picture and a poker duck.
- **Sound:** wooden counters and the existing card sounds, made in the same way as the rest. No fanfare.
- **History:** poque and its relatives, the 20-card game on the boats, a foggy night from an 1844 memoir, hold 'em, the hole-card camera, and the computers that learned to bluff. It says plainly what is legend, such as the dead man's hand and the Robstown claim.

## Keeping it clear of gambling
- No bought chips, balance, daily chips, prizes, or ranking by chips. No rewards for big pots, and no near-miss effects.
- A short note beside the game: chips here are only for keeping score.
- No links to poker rooms. The main site description stays about table games.
- **Two things I can't settle.** Some school and work filters may block the whole site, so I check the site's category before and after publishing. Rules on simulated gambling differ by place (Australia and Washington State are the strictest I found). Free chips with no prizes look low-risk, but this isn't legal advice, and an app store version would need a proper look.

## How it is built
New folder `poker/`, modelled on `durak/` and, for several hands in one game, `cribbage/`.

- **`poker/js/rules.js`**: the deal, betting, all-in, showdown. Pots are built from what each player put in, so three and four players need no rewrite. Two-player order, minimum raises and short all-ins follow the 2026 tournament rules.
- **`odds.js`**: the fast hand ranking and chances, from the trial. **`habits.js`**: how each player acts, shared by players and coach. **`think.js`**, and the worker pattern from `durak/js/brain.js`.
- **`coach.js`, `talk.js`, `draw.js`, `play.js`, `analysis.js`, `review.js`, `lessons.js`**, as in Durak.
- **Reused:** `js/cards.js`, `js/shell.js`, `js/learn-cards.js`, `js/newgame.js`, `js/heron.js`, `js/strip.js`, the review styles, and later `js/party.js` and `js/drill.js`.
- **New on the page:** the betting control (Fold, Call, Raise, then half the pot, the pot, all in), the counters and the pot.
- **Cards they never showed stay hidden.** Durak's end-of-game view shows everything, so poker needs its own rule and a test for it.
- **Joining the site:** about 30 lists name every game (`js/home.js`, `js/sync.js`, `js/seasons.js`, `tablesense_accounts.py`, `tablesense_stats.py`, `deploy.sh`, `sitemap.xml` and the tests that check them).
- **Scholar duck:** it is counted as "every history read", so an eighth game would take it away from people who have it. I make it permanent first. New readers will need all eight.

## Stages
I show you each stage.

1. **Players and odds.** Rules, the four habits, and proof that they play differently. Nothing to see yet. If the habits don't work, I come back to you before building further.
2. **The table.** Both endings, betting, sounds, counters and scenery. *You try it.*
3. **The coach**, with what could they have and guess first.
4. **Learn**, 14 lessons and their pictures.
5. **Review and same cards, other side.**
6. **History, endings, icon and duck**, then the first version goes live when you say yes.
7. **Three and four players, and friends.** With friends, one person's browser deals, as in Durak. Other players are never sent your cards, but someone technical hosting a table could look at them. That's fine among friends, and we say so.

**Later, if you want them:** practice from your own hands, rising blinds, a stronger player, other kinds of poker.

## Checks
- **Rules:** known hand counts, the official examples for raises and all-ins, split pots, and thousands of random games where no chip appears or vanishes.
- **Odds:** compared with every possible deal. Phone speed measured at stage 2, aiming for under one second.
- **Players:** the same deals played from both seats, enough hands to tell the levels apart, and each one's weak spot confirmed (Curious loses to solid betting, Bold loses to patience).
- **Coach:** someone following it must win more than someone who doesn't. A few hundred positions compared with a separate long calculation, counting false criticism.
- **Hidden cards:** a test that nothing sent to a player, kept in a review or hinted at contains a card they shouldn't see.
- **Page:** computer, tablet, small phone and sideways, all four lights, keyboard, and Safari in the simulator. Then the full set of tests, and a check of the live site after publishing.

## Biggest risks
- **The coach giving confident bad advice.** It is the largest piece of work, and the reason for the three-way check and "these are close".
- **Players that become predictable.** Strong mixes its choices, and a stronger one can be added later.
- **Filters blocking the site**, as above.
