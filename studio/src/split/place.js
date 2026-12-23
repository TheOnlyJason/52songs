// The parts of a split song as recordings in a project, lined up. Pure.
import { addAudio, setClips } from '../model.js';
export const PARTS = {   // what the page calls them, and which kind of instrument each is
  vocals: { name: 'Vocals', role: 'vocal' }, drums: { name: 'Drums', role: 'perc' }, bass: { name: 'Bass', role: 'bass' }, other: { name: 'Rest', role: 'chords' }, backing: { name: 'Without vocals', role: 'chords' },
};
/**
 * parts: [{part, src}]; dur: seconds; scale: how much quieter the files are than the song was (undone by the level of the blocks); at: beat where the song begins, may be below 0: then its start is left out.
 * Returns [project, ids of the new blocks, ids of the new instruments]
 */
export function placed(p, { parts, dur, title, scale = 1, at = 0 }) {
  const clips = [], tracks = []; let q = p;
  for (const { part, src } of parts) {
    const { name, role } = PARTS[part]; let track, clip; [q, track, clip] = addAudio(q, { src, dur, name: `${name}: ${title}`.slice(0, 80), t: Math.max(at, 0), role }); q = setClips(q, clip, c => ({ ...c, g: Math.round(1e4 / scale) / 1e4, ...(at < 0 ? { off: -at, len: c.len + at } : {}) })); clips.push(clip); tracks.push(track);
  }
  return [q, clips, tracks];
}
