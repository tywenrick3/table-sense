"""Makes the sounds of the counters in poker, and of a hand knocking on the table, from scratch.
   python3 docs/sounds/counters.py <new folder>   (needs numpy)
Uses the tools, the wooden table and the room of make.py."""
import os, sys
import make as m
r = m.rng.uniform
m.THINGS['counter'] = ([(1180, .9, .013), (2260, .5, .008), (3350, .18, .004)], .7, .35)  # a flat wooden counter: lighter than a backgammon piece
c = lambda hard=1.: m.knock('counter', hard)
def put():  # a few counters set down one on another
    t, parts = 0, []
    for g in (.9, 1, .6): parts.append((t, c(r(.75, 1)), g)); t += r(.05, .075)
    return m.mix(parts)
def pull():  # a pile drawn together across the table
    return m.mix([(0, m.paper(.3, 300, 1400, .5), .1)] + [(.05 + .034 * i + r(0, .012), c(.7), (.35 + .65 * i / 7) * r(.8, 1)) for i in range(8)])
def knock(): return m.mix([(0, m.table(4.5), 1), (.135, m.table(4.5), .8)])  # two knuckles
SOUNDS = dict(put=('counters-put', 4, put, -25), pull=('gather-pull', 3, pull, -25), knock=('check-knock', 3, knock, -29))
if __name__ == '__main__':
    os.makedirs(sys.argv[1])
    for file, n, one, level in SOUNDS.values():
        for i in range(n): m.write(f'{sys.argv[1]}/{file}-{i + 1}.wav', m.prompt(m.finish(m.AIR(one()), level)))
