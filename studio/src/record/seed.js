import * as M from '../model.js';
import { addPart, lay, stylesFor } from '../ghost/compose.js';
import { signed } from '../maker.js';
import { rowsFor } from './hum.js';
import { memo } from './mine.js';

const TUNE = 'real-grand', KIT = [['Kick', 'kick-punch'], ['Snare', 'snare-tight'], ['Closed hat', 'hat-closed']], FULL = { from: 0, way: 0 };

/** a sketch as a song: what was heard as notes, and what was sung beside it, muted. sound: what store() returned, with amp; beat: undefined or which one */
export function compose(read, sounds, { week, title, sound, beat }) {
  const drums = read.kind === 'drums', long = read.bars * read.bar; let id, p = { ...M.emptySong({ week, title, bpm: read.bpm, key: read.key || 'C major', bar: read.bar, bars: read.bars }), sketch: true };
  if (drums) {
    [p, id] = kit(p, sounds.put); const rows = rowsFor(KIT.map(k => k[0])); p = lay(p, id, read.hits.map(h => ({ t: h.t, n: 60, l: 0.25, v: M.round(h.v), x: rows[h.drum] })), 0, long, 'My beat')[0];
  } else { [p, id] = sounds.put(p, null, TUNE, { name: 'My tune' }); p = M.setTrack(p, id, { role: 'lead' }); p = lay(p, id, read.notes.map(n => ({ ...n, v: M.round(n.v) })), 0, long, 'My tune')[0]; p = { ...p, patterns: p.patterns.map(q => q.track === id ? signed(q, 'me') : q) }; }
  if (beat !== undefined && !drums) p = addPart(p, 'drums', { ...FULL, to: long, way: beat })?.project || p;
  if (sound) {
    const beats = s => M.round(s * read.bpm / 60), off = Math.max(beats(read.lead), 0), t = Math.max(-beats(read.lead), 0), len = Math.min(beats(sound.dur) - off, long - t);
    if (len > 0.25) { let own; [p, own] = M.addAudio(p, { src: sound.src, dur: sound.dur, channels: sound.channels, name: 'As I sang it', t, role: 'fx', amp: sound.amp, more: { off, len } }); p = M.setTrack(p, own, { mute: true, aside: true }); if (!drums) p = { ...p, brain: { ...p.brain, hum: memo(sound, read, { t, off, len }) } }; }
  }
  return p;
}
export function kit(p, put) { let id; for (const [row, [name, s]] of KIT.entries()) [p, id] = put(p, id ?? null, s, row ? { name, row: 'new' } : { name }); return [M.setTrack(p, id, { name: 'My beat', rows: KIT.map(k => k[0]) }), id]; }
export const beatsFor = p => Math.max(stylesFor(p, 'drums').length, 1);
/** only the sound, when no notes were found in it */
export function alone(sound, about) { const bars = Math.max(Math.ceil(sound.dur * 100 / 60 / 4), 2); return M.addAudio({ ...M.emptySong({ ...about, bpm: 100, key: 'C major', bars }), sketch: true }, { src: sound.src, dur: sound.dur, channels: sound.channels, name: 'As I sang it', t: 0, role: 'vocal', amp: sound.amp })[0]; }
/** the instruments a tune or a beat needs before it can be arranged */
export function filled(p) { const has = roles => p.tracks.some(t => roles.includes(t.role) && !t.mute); let q = p; for (const [part, roles] of [['drums', ['drums']], ['chords', ['chords', 'pad', 'keys']], ['bass', ['bass']]]) if (!has(roles) && !(part === 'drums' && p.tracks.some(t => t.kind === 'drums'))) q = addPart(q, part, { ...FULL, to: q.length })?.project || q; const { sketch: _, ...rest } = q; return rest; }
