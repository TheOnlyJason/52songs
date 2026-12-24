const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
export const CREAM = [246, 243, 234], INK = [14, 14, 18];
const FIFTHS = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, Gb: 6, 'C#': 7, Db: 7, 'G#': 8, Ab: 8, 'D#': 9, Eb: 9, 'A#': 10, Bb: 10, F: 11 }, WHEEL = [14, 42, 142, 168, 338, 190, 262, 24, 212, 286, 352, 74];
const rgb = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; }, light = c => { const [r, g, b] = c.map(v => (v / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** one colour for a song, from its key: bright enough that dark letters stand on it */
export function colorOf(key = 'C major', bpm = 120) { const [tonic, mode = ''] = String(key).split(' '), h = (WHEEL[FIFTHS[tonic] ?? 0] + (Math.round(bpm) % 7 - 3) * 5 + 360) % 360; let l = 0.56; while (light(rgb(h, 0.92, l)) < (/min|phryg|dor/i.test(mode) ? 0.3 : 0.36) && l < 0.86) l += 0.01; return rgb(h, 0.92, l); }
export function hues(main) { const night = mix([9, 9, 13], main, 0.09); return [{ main, back: night, type: CREAM, soft: k => mix(night, main, k) }, { main, back: main, type: INK, soft: k => mix(main, INK, k * 0.55) }]; }
