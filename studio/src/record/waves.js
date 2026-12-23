// The waveform of a recording: highest and lowest point 150 times a second, and how loud it is. Worked out once and kept with the sound (blobs.js).
import { blobs } from '../blobs.js';

export const STEPS = 150;
/** pure: {n, top: highest level in the file, lo, hi: -127..127 of it, loud: dB of the parts that are not silence, first: second of the first sound} */
export function waveform(channels, rate) {
  const len = channels[0].length, n = Math.max(Math.ceil(len / rate * STEPS), 1), a = new Float32Array(n), b = new Float32Array(n), e = new Float64Array(n), at = i => Math.round(i * rate / STEPS); let top = 0;
  for (let i = 0; i < n; i++) { let l = 0, h = 0, s = 0; const to = Math.min(at(i + 1), len); for (const x of channels) for (let k = at(i); k < to; k++) { const v = x[k]; if (v < l) l = v; if (v > h) h = v; s += v * v; } a[i] = l; b[i] = h; e[i] = s / Math.max(to - at(i), 1) / channels.length; top = Math.max(top, -l, h); }
  const u = 127 / (top || 1), wide = Math.round(STEPS * 0.4), blocks = []; for (let i = 0; i < n; i += wide >> 1) { let s = 0, k = 0; for (let j = i; j < Math.min(i + wide, n); j++, k++) s += e[j]; blocks.push(s / k); }
  const mean = l => l.reduce((x, y) => x + y, 0) / Math.max(l.length, 1), some = blocks.filter(x => x > 1e-7), loud = some.filter(x => x > mean(some) / 10), first = b.findIndex((v, i) => Math.max(v, -a[i]) > Math.max(top * 0.03, 1e-4));   // the quiet stretches between the phrases do not count
  return { n, top, lo: Int8Array.from(a, v => Math.round(v * u)), hi: Int8Array.from(b, v => Math.round(v * u)), loud: 10 * Math.log10(Math.max(mean(loud), 1e-10)), first: Math.max(first, 0) / STEPS };
}
/** the sound itself, from bytes of a file: AudioBuffer at `rate` */
export const decode = (bytes, rate = 44100) => { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; return new C(1, 1, rate).decodeAudioData(bytes.slice(0)); };
export const channelsOf = b => Array.from({ length: b.numberOfChannels }, (_, k) => b.getChannelData(k));

const known = new Map(), subs = new Set();
/** fn(src): the waveform of this sound is there, or it turned out to be missing */
export const onWave = fn => { subs.add(fn); return () => subs.delete(fn); };
const tell = src => { for (const fn of [...subs]) fn(src); };
/** {state: 'loading' | 'ready' | 'missing' | 'broken', ...waveform}; at once, and onWave() when more is known */
export function waveOf(src) { let w = known.get(src); if (!w) { known.set(src, w = { state: 'loading' }); find(src); } return w; }
/** look again: the sound has come, or was found */
export function again(src) { known.delete(src); waveOf(src); }
async function find(src) {
  let w = { state: 'missing' }; try {
    const bytes = await blobs.get(src), about = bytes && await blobs.about(src);
    if (about?.wave?.n) w = { state: 'ready', ...about.wave }; else if (bytes === undefined) w = { state: 'offline' }; else if (bytes) { const made = waveform(channelsOf(await decode(bytes)), 44100); w = { state: 'ready', ...made }; blobs.note(src, { wave: made }).catch(() => {}); }
  } catch { w = { state: 'broken' }; }
  known.set(src, w); tell(src);
}
