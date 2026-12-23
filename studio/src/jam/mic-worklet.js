registerProcessor('jam-mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; this.part = new Float32Array(512); }
  process([[x]]) {
    if (!x) return true;
    this.part.set(x, this.n); this.n += x.length;
    if (this.n >= 512) { this.port.postMessage({ x: this.part, end: currentFrame + x.length }, [this.part.buffer]); this.part = new Float32Array(512); this.n = 0; }
    return true;
  }
});
