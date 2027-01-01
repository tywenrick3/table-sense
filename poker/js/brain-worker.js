// brain-worker.js — thinks away from the page, so the table never freezes.
// Send { id, ask, about } and receive { id, said } or { id, error }. ask is the name of a function in think.js, and about what it is given.
importScripts(...['odds', 'rules', 'habits', 'think'].map(f => `${f}.js${self.location.search}`));
self.onmessage = ({ data }) => {
  try { self.postMessage({ id: data.id, said: think[data.ask](...data.about) }); }
  catch (err) { self.postMessage({ id: data.id, error: String(err.message || err) }); }
};
