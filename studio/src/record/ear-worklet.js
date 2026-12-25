const N = 4096;
registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.on = false; this.n = 0; this.wall = Infinity; this.port.onmessage = ({ data }) => { if (data.on) { this.on = true; this.n = 0; this.wall = Infinity; this.still = 0; this.last = Date.now(); } else if (this.on) { this.on = false; this.give(); this.port.postMessage({ end: true }); } else if (data.gone) this.gone = true; }; }
  give() { if (!this.n) return; const cut = x => this.n < N ? x.slice(0, this.n) : x, mic = this.two ? [cut(this.l), cut(this.r)] : [cut(this.l)], song = cut(this.s); this.port.postMessage({ part: true, frame: this.first, mic, song, wall: this.wall, still: this.still }, [...mic, song].map(x => x.buffer)); this.n = this.still = 0; }
  process([mic, song]) {
    if (this.gone) return false; if (!this.on) return true;
    if (!this.n) { this.first = currentFrame; this.l = new Float32Array(N); this.r = new Float32Array(N); this.s = new Float32Array(N); this.two = false; }
    const now = Date.now(); this.still = Math.max(this.still, now - this.last); this.last = now; this.wall = Math.min(this.wall, now - currentFrame * 1000 / sampleRate); const k = this.n, [l, r] = mic || [], [a, b] = song || [];
    if (l) this.l.set(l, k); if (r) { this.r.set(r, k); this.two = true; } else if (l) this.r.set(l, k);
    if (a) for (let i = 0; i < a.length; i++) this.s[k + i] = b ? (a[i] + b[i]) / 2 : a[i];
    this.n += 128; if (this.n === N) this.give(); return true;
  }
});
