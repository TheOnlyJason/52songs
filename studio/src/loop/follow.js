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
export const lives = (p, flip) => p.clips.some(c => flip.clips.includes(c.id));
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
export function playing(p) {
  const tracks = new Map(p.tracks.map(t => [t.id, t])), lanes = new Map(p.patterns.map(q => [q.id, q])), out = new Set(), used = new Set(p.clips.map(c => lanes.get(c.p)).filter(Boolean)); for (const q of used) { const t = tracks.get(q.track); if (!t) continue; if (t.kind === 'audio') out.add(sampleOf(tracks, q)); else for (const v of t.voices) for (const l of v.layers) if (l.y[0] === '*') out.add(l.y.slice(1)); } return out;
}
const beneath = s => s.of?.flip?.clips || s.beneath;
const held = (p, on) => new Set(Object.entries(p.samples).filter(([n, s]) => beneath(s) && on.has(n)).flatMap(([, s]) => beneath(s)));
/**
 * Called after every edit. A recording that was made from notes can be deleted in many ways, with its block, its row, its section: then nobody would be left to wake the notes, and the music would be gone.
 * While its pads play, or when it is put back, the notes sleep, or everything would be heard twice.
 * And a sleeping block that is cut in two has a second half that its recording does not know yet.
 */
export function minded(prev, next) {
  if (prev.clips === next.clips && prev.tracks === next.tracks || !Object.values(prev.samples).some(beneath) && !Object.values(next.samples).some(beneath)) return next; const before = held(prev, playing(prev)), on = playing(next), after = held(next, on), live = Object.entries(next.samples).filter(([n, s]) => s.of?.flip && on.has(n));
  let { clips, samples } = next; if (clips.some(c => c.mute ? before.has(c.id) && !after.has(c.id) : after.has(c.id) && !before.has(c.id))) clips = clips.map(c => { if (c.mute && before.has(c.id) && !after.has(c.id)) { const { mute: _, ...rest } = c; return rest; } return !c.mute && after.has(c.id) && !before.has(c.id) ? { ...c, mute: true } : c; });
  const was = new Map(prev.clips.map(c => [c.id, c])), now = new Map(clips.map(c => [c.id, c])), fresh = clips.filter(c => !was.has(c.id)), long = new Map(next.patterns.map(q => [q.id, q.len]));
  // a loop goes round, so `off` alone does not tell how much was cut away
  const half = (a, c) => { if (!a || a.p !== c.p) return false; const b = now.get(a.id), L = long.get(c.p) || 1, d = (c.off || 0) - (a.off || 0), cut = a.len - c.len, whole = Math.abs((cut - d) / L - Math.round((cut - d) / L)) * L < 2e-3; return (!b || b.len < a.len - 1e-4) && (whole ? cut : mod(d, L)) > 1e-4 && (whole || mod(d, L) + c.len < a.len + 1e-3); };
  for (const [n, s] of live) {
    let { flip } = s.of; const more = fresh.filter(c => c.mute && !flip.clips.includes(c.id) && flip.clips.some(id => half(was.get(id), c))).map(c => c.id); if (more.length) flip = { ...flip, clips: [...flip.clips, ...more] };
    const put = shifted(prev, next, n, { was, now, old: s.of.flip, flip }); if (put) flip = { ...flip, put }; if (flip !== s.of.flip) samples = { ...samples, [n]: { ...s, of: { ...s.of, flip } } };
  } return clips === next.clips && samples === next.samples ? next : { ...next, clips, samples };
}
const spanOf = (ids, clips) => { let from = Infinity, to = -Infinity; for (const id of ids) { const c = clips.get(id); if (c) { from = Math.min(from, c.t); to = Math.max(to, c.t + c.len); } } return from < to ? { from, to } : null; };
/** Bars were put in or taken out: the recording will be made anew from what is there now, and a piece that lay over its notes has to go on lying over them. {block: beat of the new sound}, or null when nothing changed */
function shifted(prev, next, name, { was, now, old, flip }) {
  const a = spanOf(old.clips, was), b = spanOf(flip.clips, now); if (!a || !b) return null; const moved = Math.abs(b.to - b.from - a.to + a.from) > 1e-3 || Math.abs(a.from - b.from) > 1e-3; if (!moved && !old.put) return null;
  const pieces = p => { const tracks = new Map(p.tracks.filter(t => t.kind === 'audio').map(t => [t.id, t])), own = new Set(p.patterns.filter(q => tracks.has(q.track) && sampleOf(tracks, q) === name).map(q => q.id)); return p.clips.filter(c => own.has(c.p)); }, before = pieces(prev), beat = c => old.put?.[c.id] ?? (c.off || 0), put = {};
  for (const c of pieces(next)) { const from = was.get(c.id) || before.find(k => k.p === c.p && (k.off || 0) <= (c.off || 0) + 1e-3 && (k.off || 0) + k.len >= (c.off || 0) + c.len - 1e-3); if (!from) continue; const over = Math.abs(from.t - a.from - beat(from)) < 0.02, to = moved && over ? c.t - b.from : beat(from) + (c.off || 0) - (from.off || 0); if (Math.abs(to - (c.off || 0)) > 1e-3) put[c.id] = Math.round(to * 1e5) / 1e5; }
  return JSON.stringify(put) === JSON.stringify(old.put || {}) ? null : put;
}
