// Not scheduler.yield: Chrome goes on with such work before any timer, so the player's own clock would wait for all pieces, and notes be left out. Not setTimeout: a hidden tab stretches it to a second
const breathe = () => new Promise(ok => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); ok(); }; port2.postMessage(0); });
/** runs a generator to its end in pieces of about `ms`, so that the page answers and the song plays on; null when `stale()` */
export async function inPieces(work, { ms = 8, stale = () => false } = {}) {
  for (;;) { const from = performance.now(); let r; do { r = work.next(); if (r.done) return r.value; } while (performance.now() - from < ms); await breathe(); if (stale()) return null; }
}
