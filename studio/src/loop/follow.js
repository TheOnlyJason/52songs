import { parseKey } from '../theory.js';

const mod = (a, n) => ((a % n) + n) % n;
export const ownTempo = loop => loop.beats * 60 / loop.seconds;

// A minor and C major have the same notes, so nothing moves between them
export function shift(from, to) {
  const a = parseKey(from), b = parseKey(to), like = up => { let same = 0; for (const p of a.pcs) if (b.pcs.has(mod(p + up, 12))) same++; return same + (mod(a.tonic + up, 12) === b.tonic ? 0.5 : 0) - Math.abs(up) * 0.01; };
  let best = 0; for (let up = -6; up <= 6; up++) if (like(up) > like(best) + 1e-9) best = up; return best;
}
export const target = (loop, { bpm, key }) => ({ at: bpm, up: (loop.drums || !loop.key ? 0 : shift(loop.key, key)) + (loop.lift || 0) });
export const lasts = (loop, at) => loop.beats * 60 / at;
const lives = (p, flip) => p.clips.some(c => flip.clips.includes(c.id));
export const follows = (p, sample) => Boolean(sample?.of?.loop?.follow || sample?.of?.flip && lives(p, sample.of.flip));

export function following(p) {
  let samples = null; for (const [name, s] of Object.entries(p.samples)) {
    if (!follows(p, s)) continue; if (s.of.flip) { if (Math.abs(p.bpm - s.of.at) > 1e-6) { samples ||= { ...p.samples }; samples[name] = { ...s, dur: s.of.flip.beats * 60 / p.bpm, of: { ...s.of, at: p.bpm, due: 1 } }; } continue; } const { at, up } = target(s.of.loop, p); if (Math.abs(at - s.of.at) < 1e-6 && up === (s.of.up || 0)) continue;
    samples ||= { ...p.samples }; samples[name] = { ...s, dur: lasts(s.of.loop, at), of: { ...s.of, at, up, due: 1 } };
  } return samples ? { ...p, samples } : p;
}

const NAMES = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] };
export const moved = (key, up) => { const mode = /major|mixolydian|lydian/.test(key) ? 'major' : 'minor'; return `${NAMES[mode][mod(parseKey(key).tonic + up, 12)]} ${key.replace(/^\S+\s*/, '')}`; };
export const unsure = ({ loop }) => Boolean(loop.follow && loop.key && !loop.drums && loop.others?.length && (loop.sure ?? 1) < 0.4);
const bpmText = x => String(Math.round(x * 10) / 10);
export function words({ loop, at, up = 0 }) {
  const times = loop.heard ? loop.beats / loop.heard : 1, own = ownTempo(loop) / times, to = at / times, tempo = `${Math.abs(own - to) < 0.05 ? bpmText(to) : `${bpmText(own)} to ${bpmText(to)}`} BPM${times === 1 ? '' : times > 1 ? ', half time' : ', double time'}`; const doubt = unsure({ loop }) ? ' (key not sure)' : ''; return loop.key && !loop.drums ? `${tempo}, ${up ? `${loop.key} to ${moved(loop.key, up)}` : loop.key}${doubt}` : tempo;
}
export const counted = (loop, beats) => beats === loop.beats ? loop : { ...loop, beats, ...(loop.chords ? { chords: loop.chords.map(([b, ...c]) => [b * beats / loop.beats, ...c]) } : {}) };
export function nearest(loop, bpm) { let { beats } = loop; const off = b => Math.abs(Math.log2(bpm / (b * 60 / loop.seconds))); for (const b of [beats / 2, beats * 2]) if (off(b) < off(beats) - 0.05 && Number.isInteger(b)) beats = b; return counted(loop, beats); }

// In the form in which brain/harmony.js counts written notes: from, to, pitch, strength, 0
export function chordNotes(p, t, lane, x, end) {
  const out = []; for (const c of lane) {
    const q = x.pats.get(c.p), of = !c.mute && q.notes.length && p.samples[t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1)]?.of, l = of?.loop; if (!l?.chords?.length) continue; const k = q.len / l.beats, off = c.off || 0, up = of.up || 0;
    for (let r = Math.floor(off / q.len + 1e-4); r * q.len - off < c.len - 1e-4; r++) l.chords.forEach(([b, root, kind], i) => {
      const a = Math.max(c.t + r * q.len - off + b * k, c.t), z = Math.min(c.t + r * q.len - off + (l.chords[i + 1]?.[0] ?? l.beats) * k, c.t + c.len, end); if (z - a < 0.05) return; const low = 48 + mod(root + up, 12); for (const step of [0, 12, kind === 'm' ? 15 : 16, 19]) out.push(a, z, low + step, 1, 0);
    });
  } return out;
}
export const fitted = (p, track, pattern) => follows(p, p.samples[track.voices[pattern.notes[0]?.x || 0]?.layers[0]?.y.slice(1)]);
const loopsOf = (p, t) => t.kind !== 'audio' ? [] : t.voices.map(v => p.samples[v.layers[0]?.y.slice(1)]?.of).map(of => of?.loop || of?.flip).filter(Boolean);
export const harmonic = (p, t) => loopsOf(p, t).some(l => l.chords?.length || l.clips && ['chords', 'pad', 'keys', 'arp', 'bass'].includes(t.role));
// The notes beneath a flipped recording are muted, but they are what one hears, so the Brain goes on by them. Half as fast they lie elsewhere
export const asleep = p => { const out = new Set(); for (const s of Object.values(p.samples)) if (s.of?.flip && s.of.flip.way !== 'half') for (const id of s.of.flip.clips) out.add(id); return out; };
export const looping = (p, t) => loopsOf(p, t).length > 0;

const sampleOf = (tracks, q) => tracks.get(q.track)?.voices[q.notes[0]?.x || 0]?.layers[0]?.y.slice(1);
function playing(p) { const tracks = new Map(p.tracks.filter(t => t.kind === 'audio').map(t => [t.id, t])), pats = new Map(p.patterns.filter(q => tracks.has(q.track)).map(q => [q.id, sampleOf(tracks, q)])); return new Set(p.clips.map(c => pats.get(c.p)).filter(Boolean)); }
/**
 * Called after every edit. A recording that was made from notes can be deleted in many ways, with its block, its row, its section: then nobody would be left to wake the notes, and the music would be gone.
 * And a sleeping block that is cut in two has a second half that its recording does not know yet.
 */
export function minded(prev, next) {
  const flips = Object.entries(prev.samples).filter(([, s]) => s.of?.flip); if (!flips.length || prev.clips === next.clips && prev.tracks === next.tracks) return next; const before = playing(prev), after = playing(next), live = Object.entries(next.samples).filter(([n, s]) => s.of?.flip && after.has(n)), kept = new Set(live.flatMap(([, s]) => s.of.flip.clips)), wake = new Set(flips.filter(([n]) => before.has(n)).flatMap(([, s]) => s.of.flip.clips).filter(id => !kept.has(id)));
  let { clips, samples } = next; if (wake.size && clips.some(c => wake.has(c.id) && c.mute)) clips = clips.map(c => { if (!wake.has(c.id) || !c.mute) return c; const { mute: _, ...rest } = c; return rest; }); const gone = flips.map(([n]) => n).filter(n => before.has(n) && !after.has(n) && samples[n]?.of?.flip); if (gone.length) { samples = { ...samples }; for (const n of gone) { const { of: _, ...rest } = samples[n]; samples[n] = rest; } }
  const was = new Map(prev.clips.map(c => [c.id, c])), now = new Map(clips.map(c => [c.id, c])), fresh = clips.filter(c => c.mute && !was.has(c.id)); if (fresh.length) for (const [n, s] of live) {
    const { flip } = s.of, more = [], rel = { ...flip.rel }; for (const c of fresh) { const id = flip.clips.find(i => { const a = was.get(i), b = now.get(i); return a && a.p === c.p && (!b || b.len < a.len - 1e-4) && (c.off || 0) > (a.off || 0) + 1e-4 && (c.off || 0) + c.len < (a.off || 0) + a.len + 1e-3; }); if (id === undefined) continue; more.push(c.id); rel[c.id] = (flip.rel?.[id] ?? 0) + (c.off || 0) - (was.get(id).off || 0); }
    if (more.length) samples = { ...samples, [n]: { ...s, of: { ...s.of, flip: { ...flip, clips: [...flip.clips, ...more], rel } } } };
  } return clips === next.clips && samples === next.samples ? next : { ...next, clips, samples };
}
