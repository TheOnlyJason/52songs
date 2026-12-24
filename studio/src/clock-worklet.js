// While a file is made, the time is what has been computed so far, however long that took: the engine compares its sound clock
// with the computer's, and would otherwise change the song's speed whenever the two differ (a slow computer, a busy page).
const EPOCH = 1.7e12;   // the same number as in render.js
Date.now = () => EPOCH + currentTime * 1000;

// The browser keeps the memory of a finished file, a hundred megabytes and more, as long as the page is open. So the engine has to let go of it: `studio-end` tells it to when the file is done
const engines = new Set(), register = registerProcessor;
globalThis.registerProcessor = (name, Kind) => register(name, class extends Kind {
  constructor(...a) { super(...a); engines.add(this); }
  process(...a) { return this.over ? false : super.process(...a); }
});
register('studio-end', class extends AudioWorkletProcessor {
  constructor() { super(); this.port.onmessage = () => { for (const e of engines) { for (const k of Object.keys(e)) try { e[k] = null; } catch { /* only to be read */ } e.over = true; } engines.clear(); this.over = true; }; }
  process() { return !this.over; }
});
