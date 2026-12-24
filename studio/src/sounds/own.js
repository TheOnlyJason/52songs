import { blobs } from '../blobs.js';
import { wav } from '../dsp.js';
import { features } from './measure.js';
import { resampled } from '../loop/stretch.js';
import { pcm } from './folder/pcm.js';
import { keep, library } from './library.js';
import { asPitched, beatsOf, guess, hits, soundOf } from './mine.js';

const RATE = 44100, LONGEST = 60, known = new Map();   // id of the sound -> what is kept about it
export function levelOf(kind, f) { const l = library().filter(s => s.kind === kind && !s.own).map(s => s.f.db).sort((a, b) => a - b), want = l.length ? l[l.length >> 1] : -17; return Math.min(10 ** ((want - f.db) / 20), 2.4 / Math.max(f.peak, 1e-3)); }
const build = about => { const s = soundOf({ ...about, level: levelOf(about.kind, about.f) }); s.f = { ...about.f, db: Math.round((about.f.db + 20 * Math.log10(s.voice.layers[0].amp)) * 10) / 10 }; known.set(s.id, about); keep(s); return s; };
export const aboutOwn = id => known.get(id) || null;

export async function wakeOwn() { let l = []; try { l = await blobs.list(); } catch { /* storage is closed: only what is added now */ } for (const b of l) if (b?.sound && b.f && b.kind) try { build(b); } catch (e) { console.warn(e); } return known.size; }
/** AIFF and some WAV files that browsers do not know */
function numbers(bytes) { const s = pcm(bytes, LONGEST); if (!s) return null; const l = s.channels?.map(x => s.rate === RATE ? x : resampled(x, s.rate / RATE, Math.round(x.length * RATE / s.rate))); return { duration: s.seconds, numberOfChannels: l?.length || 1, getChannelData: i => l[i] }; }
/** a file as the studio keeps it: {about, channels, rate}, or bytes when it is one of its own. told: {name, about}, what is known already, such as the folder it lies in */
export async function cooked(file, { lacking = new Set(), name = file.name, about: known_ } = {}) {
  name = name.normalize('NFC');   // a Mac writes ü as u and two dots
  if (file.size > 60e6) throw new Error('it is larger than 60 MB'); const bytes = await file.arrayBuffer(), ours = lacking.size > 0 && lacking.has(await blobs.named(bytes)), ctx = new OfflineAudioContext(2, 1, RATE); let a; try { a = await ctx.decodeAudioData(bytes.slice(0)); } catch { a = numbers(bytes); if (!a) throw new Error('this browser cannot read it as sound'); }
  if (a.duration > LONGEST) throw new Error('it is longer than a minute: that is a recording, not a sound'); let l = a.getChannelData(0), r = a.numberOfChannels > 1 ? a.getChannelData(1) : l, at = 0, cut = 0; const looped = /loop|bpm/i.test(name) || known_?.kind === 'loop'; let top = 0; for (let i = 0; i < l.length; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); if (top < 1e-4) throw new Error('it is silent');
  if (!looped && !ours) { while (at < l.length && Math.abs(l[at]) < top * 0.004 && Math.abs(r[at]) < top * 0.004) at++; at = Math.max(at - 44, 0); if (at > RATE * 0.004) { cut = at / RATE; l = l.slice(at); r = r === a.getChannelData(0) ? l : r.slice(at); } }   // silence before the sound would make it late
  let same = r === l; if (!same) { same = true; for (let i = 0; i < l.length; i++) if (Math.abs(l[i] - r[i]) > 1e-4) { same = false; break; } } const f = known_?.f || features(l, same ? l : r, RATE), seconds = l.length / RATE; if (!f) throw new Error('it is too short to be heard');
  const starts = known_?.starts?.map(x => Math.round(Math.max(x - cut, 0) * 1e4) / 1e4) || hits(l, r, RATE).map(x => Math.round(x * 1e4) / 1e4), beats = known_ ? known_.beats : beatsOf(name, seconds, starts), kind = known_?.kind || guess(name, f, seconds, starts, beats); return { about: { sound: 1, name: (file.name || name).normalize('NFC').slice(0, 120), kind, seconds, rate: RATE, channels: same ? 1 : 2, f, beats, starts }, channels: same ? [l] : [l, r], rate: RATE, ...(ours ? { bytes } : {}) };
}
/** lacking: sounds the open song is made with. Written anew, a file of the studio's own export would get another name, and the song would go on without it */
export async function addFiles(files, on = () => {}, lacking = new Set(), told = {}) {
  const added = [], failed = []; let loose = false; for (const file of files) {
    on(file.name); try {
      const { about, channels, rate, bytes } = await cooked(file, { lacking, ...told }), src = await blobs.put(bytes || wav(channels, rate, 16).buffer), was = await blobs.about(src), mine = { ...about, ...(was?.used ? { used: 1 } : {}), ...(was?.edited ? { edited: 1, kind: was.kind, beats: was.beats, name: was.name } : {}) }; await blobs.note(src, mine); const s = build({ ...mine, src }); if (!added.some(x => x.id === s.id)) added.push(s); loose ||= blobs.loose(src);
    } catch (e) { failed.push({ name: file.name, why: e.message }); }
  } return { added, failed, loose };
}
export async function changeOwn(id, patch) { const about = { ...known.get(id), ...patch, edited: 1 }, { src, ...rest } = about, bytes = await blobs.get(src); if (bytes) await blobs.put(bytes, rest); return build(about); }
export function usedIn(files) { if (!known.size) return; const l = new Set(files); for (const [id, a] of known) if (!a.used && l.has(a.src)) usedOwn(id); }
export function usedOwn(id) { const a = known.get(id); if (a && !a.used) { a.used = 1; blobs.note(a.src, { used: 1 }); } }
/** a sound that was ever in a song stays on the device: other songs, older versions and Undo may still play it */
export async function dropOwn(id) { const a = known.get(id); if (!a) return; known.delete(id); keep(id); await (a.used ? blobs.note(a.src, { sound: 0 }) : blobs.drop(a.src)); }
export { asPitched };
