import * as M from '../model.js';
import { chordsOf } from '../brain/harmony.js';
import { parseKey } from '../theory.js';
import { DRUMS, get, library, played, put, voiceAt } from './library.js';
import { bring, ownPart, wear, wearKit } from './bag.js';
import { kindAt, now } from './now.js';
import { calledAfter, calledAsFirst } from './names.js';
import { seat, spotOf, standing } from '../mixer/places.js';

const HITS = { kick: [0, 2], snare: [1, 3], clap: [1, 3], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 'open hat': [0.5, 1.5, 2.5, 3.5], rim: [0.75, 1.5, 3], tom: [2.5, 3, 3.5], perc: [0.5, 1.75, 2.5, 3.25], cymbal: [0], shaker: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], cowbell: [0, 1, 2, 3] };
const LOW = { 808: 28, sub: 28, bass: 28, piano: 55, keys: 55, organ: 53, pad: 53, strings: 55, choir: 53, guitar: 48, pluck: 60, bell: 72, lead: 67, brass: 55, wind: 67 };
function kitBeat(piece, bar, len) { const out = []; piece.track.rows.forEach((_, i) => { const kind = kindAt(piece.track, i), x = piece.track.voices.findIndex(v => (v.row ?? 0) === i); if (['kick', 'snare', 'hat'].includes(kind) && !out.some(n => n.kind === kind && n.x !== x)) for (let b = 0; b < len; b += bar) for (const h of HITS[kind]) if (b + h * bar / 4 < len - 1e-3) out.push({ t: M.round(b + h * bar / 4), n: 60, l: bar / 16, x, kind }); }); return out.map(({ kind, ...n }) => n); }
export function phrase(p, sound, from, len) {
  if (sound.piece) { const l = ownPart(p, sound.piece, len) || (sound.kind === 'kit' ? kitBeat(sound.piece, p.bar, len) : phrase(p, { kind: sound.kind }, from, len).map(n => ({ ...n, x: sound.piece.main }))); return l; }
  const { kind } = sound, out = [], bar = p.bar, add = (t, n, l, v) => { if (t < len - 1e-3) out.push({ t: M.round(t), n, l: M.round(Math.min(l, len - t)), ...(v ? { v } : {}) }); };
  if (DRUMS.has(kind)) { for (let b = 0; b < len; b += bar) for (const h of HITS[kind]) add(b + h * bar / 4, 60, bar / 16); return out; } if (sound.beats) { const l = voiceAt(sound, p.bpm).len; for (let t = 0; t < len - 1e-3; t += l) add(t, 60, l); return out; } if (['fx', 'loop', 'texture'].includes(kind)) { add(0, 60, len); return out; }
  const all = p.clips.length ? chordsOf(p) : [], key = parseKey(p.key), root = key?.tonic ?? 0, low = LOW[kind] ?? 60, up = (pc, a) => a + (((pc - a) % 12) + 12) % 12; const home = [root, (root + (/minor|dorian|phrygian/.test(p.key) ? 3 : 4)) % 12, (root + 7) % 12], sung = all.filter(c => c.root !== null && c.root !== undefined && [...c.pcs].length); let l = all.map(c => sung.includes(c) ? c : { ...(sung.findLast(x => x.at < c.at) || { root, bass: root, pcs: home }), at: c.at, len: c.len }).filter(c => c.at + c.len > from + 1e-3 && c.at < from + len - 1e-3).map(c => ({ ...c, at: Math.max(c.at - from, 0), end: Math.min(c.at + c.len - from, len) })); if (!l.length) l = [{ at: 0, end: len, root, pcs: home }];
  for (const c of l) {
    const d = c.end - c.at, tones = [...new Set([...c.pcs].map(x => up(x, low)))].sort((a, b) => a - b); if (['808', 'sub', 'bass'].includes(kind)) { const n = up(c.bass ?? c.root, low); add(c.at, n, Math.min(d, bar * 0.375)); if (d > bar * 0.6) { add(c.at + bar * 0.375, n, bar * 0.125); add(c.at + bar * 0.5, n, Math.min(d - bar * 0.5, bar * 0.4)); } }
    else if (['pluck', 'bell'].includes(kind)) { const s = bar / 8; for (let k = 0; k * s < d - 1e-3; k++) add(c.at + k * s, [...tones, tones[0] + 12][[0, 1, 2, 3, 2, 1][k % 6] % (tones.length + 1)], s); } else if (['lead', 'wind', 'brass'].includes(kind)) { const s = bar / 4, k0 = [2, 1, 0, 1]; for (let k = 0; k * s < d - 1e-3; k++) if (k % 4 !== 3) add(c.at + k * s, tones[k0[k % 4] % tones.length], k % 4 === 2 ? s * 2 : s); }
    else for (const n of tones.slice(0, 4)) add(c.at, n, d);
  }
  return out;
}

export function levelFor(p, sound, track, row) { const g = track && row !== 'new' && now(p, track, row); return !g || g.guess || !g.f || g.f.silent ? 0 : Math.round(Math.min(Math.max(g.f.db - sound.f.db, -40), 20) * 10) / 10; }
const LOWS = ['808', 'sub', 'bass'], SUSTAINED = ['pad', 'strings', 'choir', 'organ', 'keys', 'piano', 'guitar', 'brass'], ASIDE = ['pluck', 'bell', 'guitar', 'lead', 'wind'];
const middle = l => { const s = [...l].sort((a, b) => a - b), h = s.length >> 1; return s.length ? s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2 : 0; };
export function fitLevel(p, sound, track) {
  const drum = DRUMS.has(sound.kind), usual = new Map(), of = kind => { if (!usual.has(kind)) usual.set(kind, middle(library().filter(s => s.kind === kind && !s.own).map(s => s.f.db))); return usual.get(kind); }, off = [];
  for (const t of p.tracks) if (t.kind !== 'audio' && t.role !== 'backing' && (t.kind === 'drums') === drum && (!drum || !track || t.id === track)) for (const row of drum ? t.rows.keys() : [undefined]) { const g = now(p, t.id, row); if (g?.f && !g.guess && !g.f.silent && g.notes.length) off.push(g.f.db + (drum && track ? 0 : 20 * Math.log10(Math.max(t.vol ?? 1, 1e-3))) - of(g.kind)); }
  const headroom = drum ? 4 : 20 * Math.log10(0.8 / Math.max(sound.f.peak || 0.1, 0.05));
  return Math.round(Math.min(off.length < 2 ? 0 : Math.max(middle(off), -12), headroom, 4) * 10) / 10;
}
const sideOf = p => p.tracks.reduce((sum, t) => sum + (ASIDE.includes(kindAt(t)) && t.kind === 'notes' ? (t.pan || 0) + middle(t.voices.map(v => v.layers[0]?.a.pan || 0)) : 0), 0);
/** only for a new instrument: one that is there already may have settings of the person's own */
const PART = { pad: 'pad', strings: 'pad', choir: 'pad', organ: 'pad', keys: 'keys', piano: 'keys', guitar: 'keys', brass: 'keys', pluck: 'backing', bell: 'backing', lead: 'backing', wind: 'backing', fx: 'fx' };
export function roomy(p, id, sound) {
  // in a song with a desk the new one takes its place there, on the side that is free
  const desk = PART[sound.kind] && p.tracks.some(t => t.id !== id && t.send); if (desk) p = seat(p, id, spotOf(PART[sound.kind], { taken: standing({ tracks: p.tracks.filter(t => t.id !== id) }) }));
  if (!desk && ASIDE.includes(sound.kind) && p.tracks.length > 1) p = M.setTrack(p, id, { pan: sideOf(p) > 0 ? -0.25 : 0.25 });
  if (LOWS.includes(sound.kind)) { for (const t of p.tracks) if (t.kind === 'drums') { const row = t.rows.findIndex((_, i) => kindAt(t, i) === 'kick' && played(p, t, i).length); if (row >= 0) return M.setTrack(p, id, { duck: { by: t.id, row, db: 4, ms: 120 } }); } return p; }
  return DRUMS.has(sound.kind) || ['loop', 'fx', 'texture'].includes(sound.kind) || !p.tracks.some(t => t.id !== id && ['bass', 'drums'].includes(t.role)) ? p : M.setTrack(p, id, { strip: { hp: 90, ...(SUSTAINED.includes(sound.kind) && p.tracks.some(t => t.role === 'vocal') ? { b: [2500, -3, 0.8] } : {}) } });
}
export function placed(p, sound, place, name) {
  if (sound.piece) { const t = place && M.index(p).tracks.get(place.track), { piece } = sound; if (!t) return bring(p, piece, name || sound.name); if (sound.kind === 'kit' && t.kind === 'drums') return [wearKit(p, t.id, piece), t.id]; if (piece.track.kind === 'notes' && t.kind === 'notes') return [calledAfter(wear(p, t.id, piece), t.id, get(t.sound), { ...sound, name: piece.track.name }), t.id]; }
  const [q, id] = put(p, place?.track ?? null, sound, { name, row: place?.row, level: place && place.row !== 'new' ? levelFor(p, sound, place.track, place.row) : fitLevel(p, sound, place?.track) }); return [place ? q : roomy(q, id, sound), id]; }
export function stretch(p, place, near) {
  const end = M.lengthOf(p), bars = Math.max(2 ** Math.ceil(Math.log2(3.6 / (p.bar * 60 / p.bpm))), 1), len = Math.min(bars * p.bar, end), down = t => Math.floor(t / p.bar + 1e-3) * p.bar; let at = down(Math.min(near, end - p.bar)); if (place && place.row !== 'new') { const t = M.index(p).tracks.get(place.track), l = played(p, t, t.kind === 'drums' ? place.row : undefined).map(m => m.t).sort((a, b) => a - b); if (l.length) at = down(l.find(x => x >= at - 1e-3) ?? l[0]); } at = Math.max(Math.min(at, end - len), 0); return [at, at + len];
}
/** a part goes through the whole loop or section it was heard in: from the playhead it would begin in the middle of a phrase */
export function wholePart(p, sound, at, loop) {
  const end = M.lengthOf(p), s = p.sections.find(s => at >= s.t - 1e-3 && at < s.t + s.len - 1e-3), [from, to] = loop || (s ? [s.t, Math.min(s.t + s.len, end)] : [0, end]);
  return { from, to, name: loop ? 'the loop' : s && s.len < end - 1e-3 ? s.name : 'the whole song', notes: phrase(p, sound, from, to - from) };
}
/** the sound the song came with; null when it still has it, or when the original has no such instrument */
export function firstSound(p, original, id) {
  const t = M.index(p).tracks.get(id), was = original?.tracks.find(x => x.id === id); if (!t || !was || t.kind === 'audio' || t.voices.length !== was.voices.length || JSON.stringify(t.voices) === JSON.stringify(was.voices)) return null;
  const { scale, samples } = needsOf(original, was); return M.setTrack({ ...calledAsFirst(p, original, id), scale: { ...p.scale, ...scale }, samples: { ...p.samples, ...samples } }, id, { voices: was.voices, sound: was.sound, sounds: was.sounds, long: was.long, ...(t.rack ? { rack: t.rack.filter(x => x.fx !== 'studio_shape') } : {}) });
}
function needsOf(p, t) { const scale = {}, samples = {}; for (const v of t.voices) for (const la of v.layers) { for (const k of [la.y, la.p]) if (k && p.scale[k]) scale[k] = p.scale[k]; const s = la.y[0] === '*' && la.y.slice(1); if (s && p.samples[s]) samples[s] = p.samples[s]; } return { scale, samples }; }
export function trial(p, sound, place, near, alone = false) {
  const region = stretch(p, place, near), fresh = !place || place.row === 'new'; let [q, track] = placed(p, sound, place); const t = M.index(q).tracks.get(track), row = t.kind === 'drums' && sound.kind !== 'kit' ? place?.row === 'new' ? t.rows.length - 1 : place?.row ?? 0 : undefined, x = row !== undefined ? t.voices.findIndex(v => v.row === row) : 0; let notes = null;
  if (fresh) { const len = region[1] - region[0]; notes = phrase(p, sound, region[0], len).map((n, i) => ({ ...n, i, ...(x > 0 && n.x === undefined ? { x } : {}) })); const [r, pat] = M.addPattern(q, track, len, sound.name); [q] = M.addClip(M.setNotes(r, pat, notes), pat, region[0], sound.piece?.bus ? { bus: sound.piece.bus } : {}); }
  q = { ...q, tracks: q.tracks.map(k => k.id === track ? { ...k, mute: false, ...(alone ? { solo: false } : {}), ...(alone && row !== undefined ? { voices: k.voices.map(v => v.row === row ? v : { ...v, layers: v.layers.map(la => ({ ...la, amp: 0 })) }) } : {}) } : alone ? { ...k, mute: true } : k) }; if (!alone && q.tracks.some(k => k.solo)) q = M.setTrack(q, track, { solo: true });
  return { project: q, track, row, region, notes };
}
