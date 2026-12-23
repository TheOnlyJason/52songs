// An artificial singer whose pitch is known: glottal pulses through vowels, with vibrato, slides, breath, consonants and pitches that are a little wrong. For the tests of src/tune/voice.js.
const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 * 2 - 1; };
export const VOWELS = { a: [[800, 80], [1150, 90], [2900, 120], [3900, 130]], e: [[400, 60], [1600, 80], [2700, 120], [3300, 150]], i: [[350, 50], [1700, 100], [2700, 120], [3700, 150]], o: [[450, 70], [800, 80], [2830, 100], [3500, 130]], u: [[325, 50], [700, 60], [2530, 170], [3500, 180]] };
/** notes: [{t, l, n: pitch, off?: cents beside it, vib?: cents, rate?, from?: semitones it slides in from, v?: vowel, c?: 's' | 't' | 'm' before it}]. -> {x, f(t): true pitch in semitones or 0} */
export function sing(notes, { rate = 44100, breath = 0.02, noise = 0, dur = Math.max(...notes.map(n => n.t + n.l)) + 0.3, seed = 7 } = {}) {
  const N = Math.round(dur * rate), x = new Float32Array(N), r = rnd(seed), at = (n, t) => { const u = t - n.t; return n.n + (n.off || 0) / 100 + (n.vib ? n.vib / 100 * Math.min(Math.max(u - 0.15, 0) * 5, 1) * Math.sin(2 * Math.PI * (n.rate || 5.5) * u) : 0) + (n.from ? n.from * Math.exp(-u / 0.035) : 0) + (n.drift || 0) * u; };
  for (const n of notes) {
    const a = Math.round(n.t * rate), b = Math.round((n.t + n.l) * rate), F = VOWELS[n.v || 'a'].map(([f, w]) => { const R = Math.exp(-Math.PI * w / rate), c = 2 * R * Math.cos(2 * Math.PI * f / rate); return { c, d: -R * R, g: 1 - c + R * R, y: 0, z: 0 }; }), O = 4; let ph = 0, lp = 0, old = 0;
    for (let i = a; i < b; i++) {   // the slope of a glottal pulse, computed four times over so that nothing folds back, plus breath
      let g = 0; for (let k = 0; k < O; k++) { ph += 440 * 2 ** ((at(n, (i + k / O) / rate) - 69) / 12) / rate / O; if (ph >= 1) ph -= 1; const p = ph < 0.4 ? 0.5 * (1 - Math.cos(Math.PI * ph / 0.4)) : ph < 0.56 ? Math.cos(Math.PI * (ph - 0.4) / 0.32) : 0; g += p / O; }
      const u = i / rate - n.t, env = Math.min(u / 0.03, 1, (n.l - u) / 0.05), s = g - old + r() * breath * 0.12 * (0.3 + g); old = g; let v = s; for (const q of F) { const w = q.g * v + q.c * q.y + q.d * q.z; q.z = q.y; q.y = w; v = w; } lp = v; x[i] += lp * Math.max(env, 0) * 9 * (n.amp || 1);
    }
    if (n.c === 's' || n.c === 't') { const l = n.c === 's' ? 0.09 : 0.02, z = a - Math.round(l * rate); let p = 0; for (let i = Math.max(z, 0); i < a + 200; i++) { const w = r(), h = w - p; p = w; const u = (i - z) / (a - z + 200); x[i] += h * 0.05 * (n.c === 's' ? Math.sin(Math.PI * Math.min(u, 1)) : Math.exp(-6 * u) * 2); } }
  }
  if (noise) for (let i = 0; i < N; i++) x[i] += r() * noise; let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); for (let i = 0; i < N; i++) x[i] *= 0.5 / top;
  return { x, rate, notes, f: t => { const n = notes.find(k => t >= k.t && t < k.t + k.l); return n ? at(n, t) : 0; } };
}
/** a sung line within an octave or so of `low`, like a take of one's own: wrong by up to 60 cents, vibrato on the long notes */
export const line = (low = 52, count = 12, seed = 3) => { const r = rnd(seed), steps = [0, 2, 4, 5, 7, 9, 7, 12, 11, 7, 4, 2], out = []; let t = 0.2; for (let i = 0; i < count; i++) { const l = [0.35, 0.28, 0.9, 0.45][i % 4], c = [undefined, 's', 't', undefined][i % 4]; if (c === 's') t += 0.1; out.push({ t, l: l - 0.02, n: low + steps[i % 12], off: Math.round(r() * 60), vib: l > 0.6 ? 45 : 0, from: i % 3 === 1 ? -2 : 0, v: 'aeiou'[i % 5], c }); t += l + (i % 4 === 3 ? 0.25 : 0); } return out; };
