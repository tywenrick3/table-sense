// brain.js — asks the worker for a move, so that the table never freezes while the computer
// thinks. Without a worker it thinks here.

const brain = {
  worker: null,
  waiting: new Map(),
  next: 0,
  broken: typeof Worker === 'undefined',

  start() {
    this.worker = new Worker('js/brain-worker.js');
    this.worker.onmessage = ({ data }) => {
      const w = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (w) w.done(data.error ? think[w.ask](...w.about) : data.said);
    };
    this.worker.onerror = () => { // it could not load
      this.broken = true;
      this.waiting.forEach(w => w.done(think[w.ask](...w.about)));
      this.waiting.clear();
    };
  },
  ask(ask, ...about) {
    return new Promise(done => {
      if (this.broken) { done(think[ask](...about)); return; }
      if (!this.worker) this.start();
      this.waiting.set(++this.next, { ask, about, done });
      this.worker.postMessage({ id: this.next, ask, about });
    });
  },
  // who: one of the names in habits.js
  move(view, who) { return this.ask('move', view, who); },
  // What the coach needs about this choice. The last answer is kept, as it is asked for more than once
  last: null,
  study(view, who) {
    const key = JSON.stringify([view.round, view.hands, view.board, view.hand.acts, who]);
    if (!this.last || this.last.key !== key) this.last = { key, said: this.ask('study', view, who) };
    return this.last.said;
  },
};
