// How much of its time the sound thread needs. Nothing here tells time finer than a millisecond, and a block takes 0.3 of one; but the blocks begin at any place within a millisecond, so that the sum over some hundred of them is right.
let busy = 0; const register = registerProcessor;
globalThis.registerProcessor = (name, Kind) => register(name, class extends Kind {
  process(...a) { const t = Date.now(), on = super.process(...a); busy += Date.now() - t; return on; }
});
register('studio-load', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; this.port.onmessage = () => { this.over = true; }; }
  process() { if (++this.n >= sampleRate / 256) { this.port.postMessage(busy / (this.n * 128000 / sampleRate)); this.n = busy = 0; } return !this.over; }
});
