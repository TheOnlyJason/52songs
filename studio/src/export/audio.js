import { renderParts, renderSong } from '../render.js';
import { index, lengthOf } from '../model.js';
import { wav } from '../dsp.js';
import { LEVEL, SHARED } from '../session.js';
import { curve } from '../mixer/lines.js';
import { rowOut } from '../mixer/apart.js';
import { rowSettings } from '../rack/steps.js';
import { fit, measure } from './loudness.js';

const QUIET = 0.0005, AHEAD = 882;   // the engine's last limiter looks 20 ms ahead: the whole song comes that much later than its instruments

/** rounding to 16 bits sounds rough in quiet endings; noise of one step makes an even hiss of it, far below the music. Changes the samples it is given */
function dither(channels) { let s = 0x2545f491; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; for (const x of channels) for (let i = 0; i < x.length; i++) if (x[i]) x[i] += (r() - r()) / 32767; return channels; }
const file = (channels, rate, bits) => wav(bits === 16 ? dither(channels) : channels, rate, bits);

export async function songWav(p, { bits = 24, ...how }) { const sound = await renderSong(p, how), { rate } = sound, ahead = sound.left.length > 4 * AHEAD ? AHEAD : 0, left = sound.left.subarray(ahead), right = sound.right.subarray(ahead); fit([left, right]); const about = measure([left, right], rate); return { files: [{ name: 'song.wav', data: file([left, right], rate, bits) }], about }; }

// What treats a sum differently from its parts: only where nothing of the kind stands in the way do the drums add up to the kit. What is not known here counts as such
const FAITHFUL = new Set(['studio_reverb', 'studio_delay', 'studio_chorus', 'studio_flanger', 'studio_phaser', 'studio_filter', 'studio_sweep', 'studio_pulse', 'studio_wide', 'reverb', 'gverb', 'echo', 'ping_pong', 'lpf', 'hpf', 'rlpf', 'rhpf', 'bpf', 'level', 'pan', 'eq', 'band_eq', 'mono', 'slicer', 'panslicer', 'tremolo', 'flanger']);
const faithful = t => !t.strip?.comp && !t.strip?.drive && !Object.keys(t.moves || {}).some(k => /^(comp|drive)/.test(k)) && !Object.keys(t.lines || {}).some(k => /^(comp|drive)/.test(k)) && [...t.fx || [], ...t.rack || []].every(u => u.off || FAITHFUL.has(u.fx) || u.fx === 'studio_shape' && !u.a?.dirt);
const heardOf = p => { const pats = index(p).pats, plays = new Set(p.clips.filter(c => !c.mute && pats.get(c.p).notes.length).map(c => pats.get(c.p).track)), solo = p.tracks.some(t => t.solo); return p.tracks.filter(t => plays.has(t.id) && !t.mute && (t.solo || !solo)); };
const rowsOf = (p, t) => { const pats = index(p).pats, on = new Set(p.clips.filter(c => !c.mute && pats.get(c.p).track === t.id).flatMap(c => pats.get(c.p).notes.map(n => t.voices[n.x || 0]?.row ?? 0))); return t.rows.map((_, r) => r).filter(r => on.has(r) && !rowSettings(t, r).mute); };

/** Every file of the export: {list: [{id, name, of: 'song' | 'apart'}], apart: the song with every drum on a channel of its own, exact: do the drums add up to the kit} */
export function parts(p, { drums = false, only = null } = {}) {
  let apart = p, exact = true, list = []; for (const t of heardOf(p)) {
    const own = only?.track === t.id, rows = t.kind === 'drums' && t.rows && (own || (drums || only) && t.role !== 'fx') ? rowsOf(p, t) : []; if (rows.length < 2) { list.push({ id: t.id, row: rows[0], track: t.id, kit: t.name, name: rows.length ? t.rows[rows[0]] : t.name, of: 'song' }); continue; }
    if (!faithful(t)) exact = false; for (const r of rows) { let id; [apart, id] = rowOut(apart, t.id, r); list.push({ id, row: r, track: t.id, kit: t.name, name: t.rows[r], of: 'apart' }); }
  }
  for (const t of list) if (t.of === 'apart' && list.some(o => o.track !== t.track && o.name === t.name)) t.file = `${t.kit} ${t.name}`; if (only) list = list.filter(t => t.track === only.track && (t.row === undefined || t.row === only.row));
  if (!only && heardOf(p).some(t => t.send > 0 && t.vol !== 0)) list.push({ id: SHARED, name: 'Shared reverb', of: 'song' }); return { list, apart, exact };
}
/** only these instruments, and those whose hits move them */
function bare(p, ids) {
  const own = new Set(ids), keep = new Set(ids), pats = index(p).pats; for (const t of [...p.tracks.filter(t => own.has(t.id)), ...(p.groups || []).filter(g => p.tracks.some(t => own.has(t.id) && t.group === g.id))]) for (const m of [t.duck && { of: t.duck.by, also: t.duck.also }, ...Object.values(t.moves || {})]) if (m) for (const id of [m.of, ...m.also || []]) if (id) keep.add(id);
  return { ...p, clips: p.clips.filter(c => keep.has(pats.get(c.p).track)) };
}
/** what a zip with `count` files will take, in bytes */
export const sizeOf = (p, count, bits) => (lengthOf(p) * 60 / p.bpm + 2) * 44100 * bits / 4 * count;
const plainName = (n, or) => n.replace(/[^\p{L}\p{N} ()'#-]+/gu, ' ').trim() || or;
export const tagOf = (p, title) => `${title} - ${Math.round(p.bpm * 100) / 100} BPM - ${plainName(p.key, 'C major')}`;

/**
 * The whole song and every instrument, all of the same length and from the same start. An instrument is as loud as in the song; so are its fades and the level of the whole mix, but the effects of the whole mix are only in the whole song.
 * Drums are computed without the rest of the song, only with what they step back for or follow: the whole song with every drum on a channel of its own takes five times as long.
 * only: {track, row}, one drum alone.
 * `together`: how many instruments are computed at once. The browser keeps the whole length of all of them in memory, so a phone takes fewer and longer.
 */
export async function stems(p, { bits = 24, together = 4, drums = false, only = null, title = 'Song', keep = x => x, onProgress = () => {}, signal } = {}) {
  const { list, apart, exact } = parts(p, { drums, only }), files = [], names = new Set(['whole song']), fall = curve(p, 'mix'), all = LEVEL * (p.mix?.vol ?? 1), tag = tagOf(p, title), length = Math.round((lengthOf(p) * 60 / p.bpm + 2) * 44100); let about, end, over = 0, done = 0;
  if (sizeOf(p, list.length + 1, bits) > 4.2e9) throw new Error(`together they are larger than a zip file can be. ${bits > 16 ? 'Take 16 bit, or mute' : 'Mute'} some instruments and make the files in two goes`);
  // Windows and macOS take "Guitar" and "guitar" for one file
  const unique = n => { const plain = plainName(n, 'Instrument'); let s = plain; for (let i = 2; names.has(s.toLowerCase()); i++) s = `${plain} ${i}`; names.add(s.toLowerCase()); return s; }; for (const t of list) t.file = `${tag} - ${unique(t.file || t.name)}.wav`;
  const goes = [], fill = (l, q) => { for (let i = 0; i < l.length; i += together) { const own = l.slice(i, i + together); goes.push([own, q(own)]); } }; fill(list.filter(t => t.of === 'song'), () => p); if (!goes.length && !only) goes.push([[], p]); fill(list.filter(t => t.of === 'apart'), own => bare(apart, own.map(t => t.id)));
  for (const [own, q] of goes) {
    const got = await renderParts(q, { from: 0, tracks: own.map(t => t.id), tail: 6, signal, onProgress: x => onProgress((done + x) / goes.length) });
    if (!done++ && only) end = length; else if (!end) { const [a, b] = got.mix = got.mix.map(x => x.subarray(AHEAD)); let n = a.length; while (n > got.rate && Math.abs(a[n - 1]) < QUIET && Math.abs(b[n - 1]) < QUIET) n--; end = Math.min(n + got.rate / 5, a.length); const whole = got.mix.map(x => x.subarray(0, end)); fit(whole); about = measure(whole, got.rate); files.push({ name: `${tag} - Whole song.wav`, data: keep(file(whole, got.rate, bits)) }); }
    got.mix = null; for (const t of own) {
      const sound = got.tracks[t.id].map(x => { if (x.length >= end) return x.subarray(0, end); const y = new Float32Array(end); y.set(x); return y; }); let top = 0; for (const x of sound) for (let i = 0, g = 0; i < x.length; i++) { if (!(i & 63)) g = all * (fall ? fall.at(i / got.rate * p.bpm / 60) : 1); x[i] *= g; const h = Math.abs(x[i]); if (h > top) top = h; } if (top > 1) { over++; for (const x of sound) for (let i = 0; i < x.length; i++) x[i] /= top; }
      if (only) about = measure(sound, got.rate); files.push({ name: t.file, data: keep(file(sound, got.rate, bits)) }); delete got.tracks[t.id];
    }
  }
  const place = new Map(list.map((t, i) => [t.file, i])); files.sort((a, b) => (place.get(a.name) ?? -1) - (place.get(b.name) ?? -1)); return { files, about, over, exact };
}
