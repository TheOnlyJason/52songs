// While a file is made, the time is what has been computed so far, however long that took: the engine compares its sound clock
// with the computer's, and would otherwise change the song's speed whenever the two differ (a slow computer, a busy page).
const EPOCH = 1.7e12;   // the same number as in render.js
Date.now = () => EPOCH + currentTime * 1000;

// The browser keeps the memory of a finished file, a hundred megabytes and more, as long as the page is open. So the engine has to let go of it: `studio-end` tells it to when the file is done (render.js, `clear`)
const engines = new Set(), register = registerProcessor;
globalThis.registerProcessor = (name, Kind) => register(name, class extends Kind {
  constructor(...a) { super(...a); engines.add(this); }
  process(...a) { return this.over ? false : super.process(...a); }
  retire() { if (!this.over) super.retire(); }
});
const release = e => { try { e.retire(); } catch { /* it had not begun */ } for (const k of Object.keys(e)) try { e[k] = null; } catch { /* only to be read */ } e.over = true; };
register('studio-end', class extends AudioWorkletProcessor {
  constructor() { super(); this.port.onmessage = ({ data: use }) => { engines.forEach(release); engines.clear(); this.over = true; if (use) for (let i = 0; i < 8; i++) new Uint8Array(4e7); this.port.postMessage(1); }; }
  process() { return !this.over; }
});
