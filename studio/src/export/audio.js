import { renderParts, renderSong } from '../render.js';
import { index, lengthOf } from '../model.js';
import { wav } from '../dsp.js';
import { banded, groupOf } from '../mixer/groups.js';
import { LEVEL, SHARED } from '../session.js';
import { curve } from '../mixer/lines.js';
import { measure } from './loudness.js';

const QUIET = 0.0005, AHEAD = 882;   // the engine's last limiter looks 20 ms ahead: the whole song comes that much later than its instruments

/** rounding to 16 bits sounds rough in quiet endings; noise of one step makes an even hiss of it, far below the music. Changes the samples it is given */
function dither(channels) { let s = 0x2545f491; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; for (const x of channels) for (let i = 0; i < x.length; i++) if (x[i]) x[i] += (r() - r()) / 32767; return channels; }
const file = (channels, rate, bits) => wav(bits === 16 ? dither(channels) : channels, rate, bits);

export async function songWav(p, { bits = 24, ...how }) { const { left, right, rate } = await renderSong(p, how), about = measure([left, right], rate); return { files: [{ name: 'song.wav', data: file([left, right], rate, bits) }], about }; }

/**
 * The whole song and every instrument, all of the same length and from the same start. An instrument is as loud as in the song; so are its fades and the level of the whole mix, but the effects of the whole mix are only in the whole song.
 * `together`: how many instruments are computed at once. The browser keeps the whole length of all of them in memory, so a phone takes fewer and longer.
 */
export async function stems(p, { bits = 24, together = 4, keep = x => x, onProgress = () => {}, signal } = {}) {
  const solo = p.tracks.some(t => t.solo), pats = index(p).pats, plays = new Set(p.clips.filter(c => !c.mute).map(c => pats.get(c.p).track)), own = p.tracks.filter(t => plays.has(t.id) && !t.mute && (t.solo || !solo)), list = own.some(t => t.send > 0 && t.vol !== 0) ? [...own, { id: SHARED, name: 'Shared reverb' }] : own, files = [], runs = Math.max(Math.ceil(list.length / together), 1), names = new Set(['Whole song']), fall = curve(p, 'mix'), all = LEVEL * (p.mix?.vol ?? 1); let about, end, over = 0;
  const unique = n => { const plain = n.replace(/[^\p{L}\p{N} ()'-]+/gu, ' ').trim() || 'Instrument'; let s = plain; for (let i = 2; names.has(s); i++) s = `${plain} ${i}`; names.add(s); return s; }, two = n => String(n).padStart(2, '0');
  if (lengthOf(p) * 60 / p.bpm * 44100 * bits / 4 * (list.length + 1) > 4.2e9) throw new Error(`together they are larger than a zip file can be. ${bits > 16 ? 'Take 16 bit, or mute' : 'Mute'} some instruments and make the files in two goes`);
  const part = t => { const g = groupOf(p, t.group); return banded(g) ? g.vol ?? 1 : 1; };
  for (let r = 0; r < runs; r++) {
    const own = list.slice(r * together, (r + 1) * together), got = await renderParts(p, { from: 0, tracks: own.map(t => t.id), tail: 6, signal, onProgress: x => onProgress((r + x) / runs) });
    if (!r) { const [a, b] = got.mix = got.mix.map(x => x.subarray(AHEAD)); let n = a.length; while (n > got.rate && Math.abs(a[n - 1]) < QUIET && Math.abs(b[n - 1]) < QUIET) n--; end = Math.min(n + got.rate / 5, a.length); const whole = got.mix.map(x => x.subarray(0, end)); about = measure(whole, got.rate); files.push({ name: '00 Whole song.wav', data: keep(file(whole, got.rate, bits)) }); }
    got.mix = null; own.forEach((t, k) => {
      const sound = got.tracks[t.id].map(x => x.subarray(0, end)); let top = 0; for (const x of sound) for (let i = 0, g = 0; i < x.length; i++) { if (!(i & 63)) g = all * part(t) * (fall ? fall.at(i / got.rate * p.bpm / 60) : 1); x[i] *= g; const h = Math.abs(x[i]); if (h > top) top = h; } if (top > 1) { over++; for (const x of sound) for (let i = 0; i < x.length; i++) x[i] /= top; }
      files.push({ name: `${two(r * together + k + 1)} ${unique(t.name)}.wav`, data: keep(file(sound, got.rate, bits)) }); delete got.tracks[t.id];
    });
  }
  return { files, about, over };
}
