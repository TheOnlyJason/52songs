import { wav } from './dsp.js';

const CLICK = 0.05, RATE = 44100, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const isSampler = la => /^studio_sampler/.test(la.p || '');
/** name of the buffer of a zone: zones that share a stretch share it */
const bufOf = (name, z) => `${name}@${z.start}`;
const taken = new WeakMap();
/** are there several recordings of one and the same hit? */
export const hasTakes = s => { if (!s?.zones) return false; if (!taken.has(s)) taken.set(s, new Set(s.zones.map(z => `${z.key} ${z.lo} ${z.hi} ${z.v}`)).size < s.zones.length); return taken.get(s); };
/** turn: how many hits of it came before. Neighbours never share a take, and every round has another order */
export function zoneOf(s, n, v = 1, key, turn = 0) {
  let best = null, far = Infinity; for (const z of s.zones) { if (key !== undefined && z.key !== key) continue; const d = (n < z.lo ? z.lo - n : n > z.hi ? n - z.hi : 0) + (z.v ? (v < z.v[0] ? z.v[0] - v : v >= z.v[1] ? v - z.v[1] + 1e-6 : 0) * 0.01 : 0); if (d < far) { far = d; best = z; } }
  if (!best || !hasTakes(s)) return best; const same = s.zones.filter(z => z.key === best.key && z.lo === best.lo && z.hi === best.hi && `${z.v}` === `${best.v}`), k = same.length; return same[k > 2 ? (turn + Math.floor(turn / k)) % k : turn % k];
}
/** the buffers that can take the place of this one when a hit falls a little stronger or later in the turn: a loop that plays alone has another feel and other turns than the song */
export function besides(name, s, buf) { const at = s.zones.find(z => bufOf(name, z) === buf); return at && hasTakes(s) ? s.zones.filter(z => z.key === at.key && z.lo === at.lo && z.hi === at.hi).map(z => bufOf(name, z)) : [buf]; }
/** written: the level without the feel. It chooses the recording where there is one for each strength: those are too far apart for a note to change over by chance */
export function zoned(name, s, la, pitch, v, turn, written = v) {
  const { key, hit = 1 } = la.a, strong = v * hit, z = zoneOf(s, pitch, hasTakes(s) ? strong : written * hit, key, turn); if (!z) return null; const a = { root: z.root, soft: Math.round(clamp((1 - strong) * 0.9, 0, 1) * 1e3) / 1e3 };
  if (z.loop) { a.loop_from = z.loop[0] - z.start; a.loop_to = z.loop[1] - z.start; } for (const k of ['tone', 'fade', 'low', 'wait']) if (z[k] !== undefined) a[k] = z[k]; return { buf: bufOf(name, z), a, gain: z.gain ?? 1, most: z.loop ? Infinity : (z.end - z.start) / 2 ** ((pitch - z.root) / 12) };
}
/** a file as {name of the buffer: () => WAV}, each made when it is asked for. An MP3 decoder may put silence in front: the click at the start of the file tells how much */
export async function cutUp(name, s, bytes) {
  const b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes), chans = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), x = chans[0]; let at = 0; for (let i = 0; i < RATE * 0.12; i++) if (Math.abs(x[i]) > Math.abs(x[at])) at = i;
  const late = Math.abs(x[at]) > 0.1 ? at - Math.round(CLICK * RATE) : 0, out = {}; for (const z of s.zones) { const k = bufOf(name, z); if (out[k]) continue; const a = Math.round(z.start * RATE) + late, e = Math.round(z.end * RATE) + late; out[k] = () => wav(chans.map(c => c.subarray(a, e)), RATE, 16).buffer; } return out;
}
