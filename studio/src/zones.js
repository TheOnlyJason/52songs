// Instruments recorded note by note: samples[name] has `zones`, stretches of one file, each a recorded note for a range of pitches (or a drum, by its `key`), some only for soft or for strong notes.
// Which one a note gets and what the synth studio_sampler has to know about it (compile.js), and the file cut into buffers (engine.js).
import { wav } from './dsp.js';

const CLICK = 0.05, RATE = 44100, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const isSampler = la => /^studio_sampler/.test(la.p || '');
/** name of the buffer of a zone: zones that share a stretch share it */
const bufOf = (name, z) => `${name}@${z.start}`;
/** the zone for a pitch and a strength (1: a usual note): the one whose range holds it, or else the nearest */
export function zoneOf(s, n, v = 1, key) {
  let best = null, far = Infinity; for (const z of s.zones) { if (key !== undefined && z.key !== key) continue; const d = (n < z.lo ? z.lo - n : n > z.hi ? n - z.hi : 0) + (z.v ? (v < z.v[0] ? z.v[0] - v : v >= z.v[1] ? v - z.v[1] + 1e-6 : 0) * 0.01 : 0); if (d < far) { far = d; best = z; } } return best;
}
/** {buf, a: arguments beyond the envelope, most: seconds after which nothing is left (a recording without a loop)} of a layer at a pitch */
export function zoned(name, s, la, pitch, v) {
  const { key, hit = 1 } = la.a, strong = v * hit, z = zoneOf(s, pitch, strong, key); if (!z) return null; const a = { root: z.root, soft: Math.round(clamp((1 - strong) * 0.9, 0, 1) * 1e3) / 1e3 };
  if (z.loop) { a.loop_from = z.loop[0] - z.start; a.loop_to = z.loop[1] - z.start; } for (const k of ['tone', 'fade', 'low', 'wait']) if (z[k] !== undefined) a[k] = z[k]; return { buf: bufOf(name, z), a, gain: z.gain ?? 1, most: z.loop ? Infinity : (z.end - z.start) / 2 ** ((pitch - z.root) / 12) };
}
/** a file as {name of the buffer: WAV}. An MP3 decoder may put silence in front: the click at the start of the file tells how much */
export async function cutUp(name, s, bytes) {
  const b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes), chans = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), x = chans[0]; let at = 0; for (let i = 0; i < RATE * 0.12; i++) if (Math.abs(x[i]) > Math.abs(x[at])) at = i;
  const late = Math.abs(x[at]) > 0.1 ? at - Math.round(CLICK * RATE) : 0, out = {}; for (const z of s.zones) { const k = bufOf(name, z); if (out[k]) continue; const a = Math.round(z.start * RATE) + late, e = Math.round(z.end * RATE) + late; out[k] = wav(chans.map(c => c.subarray(a, e)), RATE, 16).buffer; } return out;
}
