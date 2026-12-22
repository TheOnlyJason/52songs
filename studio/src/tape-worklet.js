// Keeps what the engine plays: for browsers that can only export a song by playing it through once. Its own output stays silent.
const N = 128 * 128;
registerProcessor('tape', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; }
  process([[l, r = l]]) {
    if (!this.told) { this.told = true; this.port.postMessage({ first: currentFrame }); }
    if (!this.n) this.part = [new Float32Array(N), new Float32Array(N)];
    if (l) { this.part[0].set(l, this.n); this.part[1].set(r, this.n); }
    this.n += 128; if (this.n === N) { this.port.postMessage({ part: this.part }, this.part.map(x => x.buffer)); this.n = 0; }
    return true;
  }
});
