// The parts of a split song as recordings in a project, lined up. Pure.
import { addAudio, index, setClips } from '../model.js';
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
