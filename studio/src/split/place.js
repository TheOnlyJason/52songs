// The parts of a split song as recordings in a project, lined up. Pure.
import { addAudio, addClip, addPattern, index, setClips, setNotes } from '../model.js';
export const PARTS = {   // what the page calls them, and which kind of instrument each is
  vocals: { name: 'Vocals', role: 'vocal' }, drums: { name: 'Drums', role: 'perc' }, bass: { name: 'Bass', role: 'bass' }, other: { name: 'Rest', role: 'chords' }, backing: { name: 'Without vocals', role: 'chords' },
};
/**
 * parts: [{part, src}]; dur: seconds; scale: how much quieter the files are than the song was (undone by the level of the blocks); at: beat where the recording begins, may be below 0: then its start is left out.
 * under: the block the parts come from: they take its place (start, cut, level), and it falls silent.
 * Returns [project, ids of the new blocks, ids of the new instruments]
 */
export function placed(p, { parts, dur, title, scale = 1, at = 0, under = null }) {
  const clips = [], tracks = [], from = under && index(p).clips.get(under), g = Math.round(1e4 / scale * (from?.g ?? 1)) / 1e4; let q = p;
  for (const { part, src } of parts) {
    const { name, role } = PARTS[part]; let track, clip; [q, track, clip] = addAudio(q, { src, dur, name: `${name}: ${title}`.slice(0, 80), t: from ? from.t : Math.max(at, 0), role });
    q = setClips(q, clip, c => ({ ...c, g, ...(from ? { len: Math.min(from.len, c.len - (from.off || 0)), off: from.off || 0 } : at < 0 ? { off: -at, len: c.len + at } : {}) })); clips.push(clip); tracks.push(track);
  }
  if (from) q = setClips(q, under, c => ({ ...c, mute: true })); return [{ ...q, length: from ? p.length : q.length }, clips, tracks];
}
/** where a recording begins so that its first bar lies on a bar line, from bar `bar` (1 = the first): a beat of the song at `bpm`. Sound before the first bar is kept: then everything moves on by whole bars; silence may go */
export function onGrid({ bar, bpm, per, first = 0, start = 0 }) { let at = (bar - 1) * per - first * bpm / 60; while (at < -1e-9 && -at * 60 / bpm > start + 0.02) at += per; return at; }
/** seconds of the person's recordings that instruments of this song play */
export function recorded(p) { const used = new Set(p.tracks.flatMap(t => t.voices.flatMap(v => v.layers.map(l => l.y)))); return Object.entries(p.samples).reduce((n, [k, x]) => n + (x.src?.startsWith('own:') && used.has(`*${k}`) ? x.dur : 0), 0); }
/**
 * Notes that were heard in a recording, as an instrument of their own. heard: [{at, len: seconds of the recording, n, v}]; at: the beat where the recording begins; from, to: the beats that sound of it; sound(p) -> [p, id of a new instrument].
 * The loop begins on a bar line, so its grid is the song's. Returns [project, id of the block, how many notes], the project as it was when there are none
 */
export function noted(p, { heard, name, at, from = Math.max(at, 0), to = Infinity, sound }) {
  const k = p.bpm / 60, mine = heard.map(h => ({ t: at + h.at * k, l: h.len * k, n: h.n, v: Math.round(h.v * 100) / 100 })).filter(h => h.t > from - 0.05 && h.t < to - 0.02), start = Math.max(Math.floor((mine[0]?.t ?? 0) / p.bar + 0.03) * p.bar, 0), list = mine.map((h, i) => { const t = Math.max(h.t, from, start); return { t: Math.round((t - start) * 1e4) / 1e4, l: Math.round(Math.min(h.l, to - t) * 1e4) / 1e4, n: h.n, ...(h.v === 1 ? {} : { v: h.v }), i }; }); if (!list.length) return [p, null, 0];
  const end = Math.max(...list.map(h => h.t + h.l)), len = Math.ceil(end / p.bar - 1e-3) * p.bar; let [q, track] = sound(p), pat, clip; [q, pat] = addPattern(q, track, len, name); q = setNotes(q, pat, list); [q, clip] = addClip(q, pat, start); return [{ ...q, length: Math.max(q.length, start + len) }, clip, list.length];
}
