import { blobs } from '../blobs.js';
import { wav } from '../dsp.js';
import { features } from './measure.js';
import { keep, library } from './library.js';
import { asPitched, beatsOf, guess, hits, soundOf } from './mine.js';

const RATE = 44100, LONGEST = 60, known = new Map();   // id of the sound -> what is kept about it
function levelOf(kind, f) { const l = library().filter(s => s.kind === kind && !s.own).map(s => s.f.db).sort((a, b) => a - b), want = l.length ? l[l.length >> 1] : -17; return Math.min(10 ** ((want - f.db) / 20), 2.4 / Math.max(f.peak, 1e-3)); }
const build = about => { const s = soundOf({ ...about, level: levelOf(about.kind, about.f) }); s.f = { ...about.f, db: Math.round((about.f.db + 20 * Math.log10(s.voice.layers[0].amp)) * 10) / 10 }; known.set(s.id, about); keep(s); return s; };
export const aboutOwn = id => known.get(id) || null;

export async function wakeOwn() { let l = []; try { l = await blobs.list(); } catch { /* storage is closed: only what is added now */ } for (const b of l) if (b?.sound && b.f && b.kind) try { build(b); } catch (e) { console.warn(e); } return known.size; }
/** lacking: sounds the open song is made with. Written anew, a file of the studio's own export would get another name, and the song would go on without it */
export async function addFiles(files, on = () => {}, lacking = new Set()) {
  const added = [], failed = []; let loose = false; for (const file of files) {
    on(file.name); try {
      if (file.size > 60e6) throw new Error('it is larger than 60 MB'); const bytes = await file.arrayBuffer(), ours = lacking.has(await blobs.named(bytes)), ctx = new OfflineAudioContext(2, 1, RATE); let a; try { a = await ctx.decodeAudioData(bytes.slice(0)); } catch { throw new Error('this browser cannot read it as sound'); }
      if (a.duration > LONGEST) throw new Error('it is longer than a minute: that is a recording, not a sound'); let l = a.getChannelData(0), r = a.numberOfChannels > 1 ? a.getChannelData(1) : l, at = 0; const looped = /loop|bpm/i.test(file.name); let top = 0; for (let i = 0; i < l.length; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); if (top < 1e-4) throw new Error('it is silent');
      if (!looped && !ours) { while (at < l.length && Math.abs(l[at]) < top * 0.004 && Math.abs(r[at]) < top * 0.004) at++; at = Math.max(at - 44, 0); if (at > RATE * 0.004) { l = l.slice(at); r = r === a.getChannelData(0) ? l : r.slice(at); } }   // silence before the sound would make it late
      let same = r === l; if (!same) { same = true; for (let i = 0; i < l.length; i++) if (Math.abs(l[i] - r[i]) > 1e-4) { same = false; break; } } const f = features(l, same ? l : r, RATE), seconds = l.length / RATE; if (!f) throw new Error('it is too short to be heard');
      const starts = hits(l, r, RATE).map(x => Math.round(x * 1e4) / 1e4), beats = beatsOf(file.name, seconds, starts), kind = guess(file.name, f, seconds, starts, beats), about = { sound: 1, name: file.name.slice(0, 120), kind, seconds, rate: RATE, channels: same ? 1 : 2, f, beats, starts }, src = await blobs.put(ours ? bytes : wav(same ? [l] : [l, r], RATE, 16).buffer), was = await blobs.about(src), mine = { ...about, ...(was?.used ? { used: 1 } : {}), ...(was?.edited ? { edited: 1, kind: was.kind, beats: was.beats, name: was.name } : {}) }; await blobs.note(src, mine); const s = build({ ...mine, src }); if (!added.some(x => x.id === s.id)) added.push(s); loose ||= blobs.loose(src);
    } catch (e) { failed.push({ name: file.name, why: e.message }); }
  } return { added, failed, loose };
}
export async function changeOwn(id, patch) { const about = { ...known.get(id), ...patch, edited: 1 }, { src, ...rest } = about, bytes = await blobs.get(src); if (bytes) await blobs.put(bytes, rest); return build(about); }
export function usedIn(files) { if (!known.size) return; const l = new Set(files); for (const [id, a] of known) if (!a.used && l.has(a.src)) usedOwn(id); }
export function usedOwn(id) { const a = known.get(id); if (a && !a.used) { a.used = 1; blobs.note(a.src, { used: 1 }); } }
/** a sound that was ever in a song stays on the device: other songs, older versions and Undo may still play it */
export async function dropOwn(id) { const a = known.get(id); if (!a) return; known.delete(id); keep(id); await (a.used ? blobs.note(a.src, { sound: 0 }) : blobs.drop(a.src)); }
export { asPitched };
