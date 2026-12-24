import { index } from '../model.js';
import { STOPS } from '../engine.js';
import { renderParts, renderSong } from '../render.js';
import { loudnessOf, truePeak } from '../doctor/loud.js';
import { thin } from './line-up.js';

const RATE = 44100, LATE = 882, TAIL = 1.6;   // LATE: the engine's last limiter looks 20 ms ahead, so the whole mix comes that much later than its beats
export const AIM = { lufs: -14, peak: -1.2 };

/** what rings on after the last beat is laid under the first, so that nothing is missing when the clip starts again */
export function closed(channels, n) { return channels.map(x => { const y = x.slice(0, n); for (let i = n; i < x.length; i++) y[(i - n) % n] += x[i]; return y; }); }

/** gain and a limiter that looks ahead, both going round: the end of the clip is followed by its beginning. Changes nothing it is given */
export function levelled(sound, db, top) {
  const n = sound[0].length, up = 10 ** (db / 20), most = 10 ** (top / 20), A = 220, need = new Float32Array(n), least = new Float32Array(n); let any = false;
  for (let i = 0; i < n; i++) { let m = 0; for (const x of sound) m = Math.max(m, Math.abs(x[i])); m *= up; need[i] = m > most ? most / m : 1; any ||= m > most; } if (!any) return sound.map(x => x.map(v => v * up));
  const queue = new Int32Array(n * 2 + A * 2 + 2); let a = 0, b = 0; for (let i = 0; i < n + A * 2; i++) { const v = need[i % n]; while (b > a && need[queue[b - 1] % n] >= v) b--; queue[b++] = i; while (queue[a] <= i - A * 2 - 1) a++; if (i >= A * 2) least[(i - A) % n] = need[queue[a] % n]; }
  const back = Math.exp(-1 / (0.09 * RATE)), gain = new Float32Array(n); let g = 1; for (let i = -n; i < n; i++) { const v = least[(i + n) % n]; g = v < g ? v : v + (g - v) * back; if (i >= 0) gain[i] = g; }
  const out = sound.map(() => new Float32Array(n)); let sum = 0; for (let i = -A; i < A; i++) sum += gain[(i + n) % n]; for (let i = 0; i < n; i++) { const k = Math.min(sum / (A * 2), least[i]); sound.forEach((x, c) => { out[c][i] = x[i] * up * k; }); sum += gain[(i + A) % n] - gain[(i - A + n) % n]; } return out;
}
/** as loud as the apps play things: quieter would be lost between other videos, louder is turned down there */
export function mastered(sound, { lufs = AIM.lufs, peak = AIM.peak } = {}) {
  let db = lufs - loudnessOf(sound, RATE), top = peak, out = sound; if (!Number.isFinite(db) || db > 40) return { sound, lufs: -Infinity, peak: -Infinity };
  for (let k = 0; k < 6; k++) { out = levelled(sound, db, top); const off = lufs - loudnessOf(out, RATE), over = truePeak(out) - peak; if (Math.abs(off) < 0.15 && over < 0.05) break; db += off; if (over > 0) top -= over; } return { sound: out, lufs: loudnessOf(out, RATE), peak: truePeak(out) };
}
/** the clip's own sound, exactly as long as its beats: {rate, sound: [left, right], lufs, peak} */
export async function soundOf(p, len, { loud = true, close = true, tracks, onProgress, onSlow, signal } = {}) {
  const n = Math.round(len * 60 / p.bpm * RATE); let raw;
  if (STOPS) { const r = await renderParts(p, { from: 0, to: len, tracks: [], tail: TAIL, onProgress, signal }); raw = r.mix.map(x => x.subarray(LATE)); }
  else { const r = await renderSong(p, { onProgress, onSlow, signal }), full = Math.max(r.left.length - LATE, n); raw = [r.left, r.right].map(x => { const y = new Float32Array(full); y.set(x.subarray(LATE)); return y; }); }
  const sound = close ? closed(raw.map(x => x.subarray(0, Math.max(x.length, n))), n) : raw.map(x => x.slice(0, n)); if (!close) for (const x of sound) for (let i = 0; i < 441; i++) x[n - 1 - i] *= i / 441; return { rate: RATE, ...(loud ? mastered(sound) : { sound, lufs: loudnessOf(sound, RATE), peak: truePeak(sound) }) };
}
/** the whole song, as good as it takes to recognize it: one channel at 16 kHz */
export async function roughly(p, len) { const { mix } = await renderParts(p, { from: 0, to: len, tracks: [], tail: 0 }); return thin(mix, RATE); }
export const empty = p => !p.clips.some(c => !c.mute && index(p).pats.get(c.p).notes.length);
