import { chordAt } from '../brain/harmony.js';
import { facts } from '../brain/facts.js';
import { squeeze, setSend, setStrip, addEffect, EFFECTS } from '../mixer/effects.js';
import { VOICE, wetness } from '../mixer/places.js';
import * as M from '../model.js';
import { stepInKey } from '../theory.js';
import * as P from '../tune/plan.js';

export const IDS = { left: 'voice-left', right: 'voice-right', high: 'voice-high', low: 'voice-low', echo: 'voice-echo' }, OURS = new Set(Object.values(IDS));
const mod = n => ((n % 12) + 12) % 12, r4 = x => Math.round(x * 1e4) / 1e4, dice = seed => { let a = seed * 48271 % 2147483647 || 1; return () => { a = a * 16807 % 2147483647; return a / 2147483647 * 2 - 1; }; };

/** the parts of the song where the hook is sung, in beats */
export function hooks(p) { const l = p.sections.filter(s => s.hook), F = l.length ? null : facts(p).sections; return (l.length ? l.map(s => [s.t, s.t + s.len]) : F.filter(s => s.kind === 'chorus' || s.kind === 'hook').map(s => [s.from, s.to])).sort((a, b) => a[0] - b[0]); }
/** the recordings of a voice in the song: [{clip, name, track, off, k, of, root}], those that were made here left out */
export function voices(p) {
  const x = M.index(p); return p.clips.filter(c => !c.mute).map(c => { const q = x.pats.get(c.p), t = x.tracks.get(q.track); if (t.kind !== 'audio' || t.role !== 'vocal' || t.mute || OURS.has(t.id) || !q.notes.length) return null; const name = t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1), s = p.samples[name]; return s?.src?.startsWith('own:') && (!s.of || s.of.notes) ? { c, name, track: t.id, of: s.of, root: s.of?.src || s.src, k: s.of?.k || 1, dur: s.of?.dur || s.dur } : null; }).filter(Boolean).sort((a, b) => a.c.t - b.c.t);
}
/** a second singing of the same words: never exactly the first one's time and pitch, or both melt into one hollow voice */
export function second(notes, seed, late = 0) { const r = dice(seed), base = P.lineUp(notes, t => t + late + r() * 0.011, 1); return base.map(n => ({ ...n, to: r4(P.pitch(n) + r() * 0.07 + (seed % 2 ? 0.05 : -0.05)), glide: 0.05 + 0.03 * Math.abs(r()) })); }
/** Another take sings along with the first: note by note at its time and on its pitch. d: seconds the same beat lies later in it. null when it sings something else */
export function along(lead, other, d, seed) {
  const r = dice(seed), to = new Map(); let i = 0; for (const n of other) { let best = -1, least = 0.3; for (let k = i; k < Math.min(i + 5, lead.length); k++) { const far = Math.abs(P.at(lead[k]) + d - n.a) + Math.min(Math.abs(mod(P.pitch(lead[k]) - n.n + 6) - 6), 3) * 0.08; if (far < least) { least = far; best = k; } } if (best >= 0) { to.set(n, lead[best]); i = best + 1; } }
  if (to.size < other.length * 0.7 || to.size < lead.length * 0.6) return null; const by = new Map(other.map(n => [P.at(n), n])), list = P.lineUp(other, t => { const l = to.get(by.get(t)); return l ? P.at(l) + d + r() * 0.012 : t; }, 1); return list.map((n, k) => { const l = to.get(other[k]), up = l ? P.pitch(l) - 12 * Math.round((P.pitch(l) - n.n) / 12) : n.n; return { ...n, to: r4(up + r() * 0.05) }; });
}
/** A voice beside the tune, `way` 1 above or -1 under it: a third to a sixth away, on the chord where a note is long enough to be heard as part of it, else in steps with the tune. beat(n): where the note lies in the song */
export function beside(p, notes, key, way, beat, seed = 5) {
  const r = dice(seed), least = 60 / p.bpm * 0.75; return notes.map(n => { const m = Math.round(P.pitch(n)), third = stepInKey(m, 2 * way, key), c = chordAt(p, beat(n)); let to = third; if (c?.pcs?.size && P.len(n) >= least) { const l = [3, 4, 5, 6, 7, 8, 9].map(d => m + d * way).filter(v => c.pcs.has(mod(v)) && ![...c.pcs].some(q => mod(v - q) === 1)); if (l.length) to = l[0]; } return { ...n, to: r4(to + r() * 0.04) }; });
}
/** the last note of every line: what has a rest behind it that an echo can fill. -> [{a, b}] in seconds of the sound */
export function ends(notes, rest) { return notes.filter((n, i) => P.len(n) > 0.12 && (i === notes.length - 1 || P.at(notes[i + 1]) - P.end(n) > rest)).map(n => ({ a: Math.max(P.at(n) - 0.04, 0), b: P.end(n) + 0.06 })); }

/** the echo in time with the song: about a third of a second */
export const echoTime = p => [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5].reduce((a, b) => Math.abs(b * 60 / p.bpm - 0.34) < Math.abs(a * 60 / p.bpm - 0.34) ? b : a);
/** The share of the common room. In a song whose band stands in one, the voice gets what its style gives a voice, else it would stand outside; what the person has set stays */
const share = (p, id) => { const now = M.index(p).tracks.get(id)?.send, wet = wetness(p); return now ?? (wet === null ? 0.1 : r4(VOICE * wet)); };
/** close and even: the rumble out, a little less wood, more words and air, the loud and soft words nearer together, a breath of the common room */
export const front = (p, id, press = 0.55) => setSend(setStrip(p, id, { hp: 90, a: [320, -2.5, 1.1], b: [3400, 2, 0.8], high: [9500, 3], comp: squeeze(press) }), id, share(p, id));
/** how much the compressor has to do: dB between the loud and the soft sung notes. Somebody who sings evenly already would be pressed flat, and all that is left to lift are the consonants. tr: what the pitch finder heard */
export function press({ loud, f, hop }) {
  const n = Math.round(0.1 / hop), l = []; for (let i = 0; i + n <= f.length; i += n) { let k = 0, e = 0; for (let j = i; j < i + n; j++) { if (f[j]) k++; e += 10 ** (loud[j] / 10); } if (k > n * 0.7) l.push(10 * Math.log10(e / n)); }   // by tenths of a second: the soft edges of every note are no unevenness
  if (l.length < 12) return 0.4; l.sort((a, b) => a - b); return r4(Math.min(Math.max((l[Math.floor(l.length * 0.9)] - l[Math.floor(l.length * 0.1)] - 5) / 18, 0.1), 0.55));
}
const behind = (p, id, send) => setSend(setStrip(p, id, { hp: 190, b: [3000, -2, 0.8], high: [9000, 2], comp: squeeze(0.7) }), id, r4(send * (wetness(p) ?? 1)));
/** without what was made here before; under `blocks` only, when they are given */
export const bareOf = (p, blocks) => [...OURS].reduce((q, id) => {
  const lane = M.index(q).tracks.has(id) ? M.index(q).lanes.get(id) || [] : null; if (!lane) return q; const go = blocks ? lane.filter(c => blocks.some(b => c.t < b.t + b.len - 0.01 && c.t + c.len > b.t + 0.01)) : lane;
  return go.length === lane.length ? M.removeTrack(q, id) : go.length ? M.removeClips(q, go.map(c => c.id)) : q;
}, p);
/** rows that were there before keep their volume, for what other recordings have on them: what is new there takes the difference itself */
export const beforehand = (p, was) => [...OURS].reduce((q, id) => {
  const old = M.index(was).tracks.get(id), now = M.index(q).tracks.get(id); if (!old || !now) return q; const by = (now.vol ?? 1) / (old.vol ?? 1), had = new Set(was.clips.map(c => c.id)); if (Math.abs(by - 1) < 1e-3) return q;
  return M.setClips(M.setTrack(q, id, { vol: old.vol ?? 1 }), M.index(q).lanes.get(id).filter(c => !had.has(c.id)).map(c => c.id), c => ({ ...c, g: r4((c.g ?? 1) * by) }));
}, p);

const entry = (p, id) => M.index(p).tracks.get(id)?.voices.at(-1).layers[0].y.slice(1);
/** a sound on a row of its own: at every span [a, b] of beats, as it lies under `like` (the block of the voice it was made from; `at`: how many beats later the same place is in it). sound: {src, dur, channels}, of: how it was made */
export function put(p, id, name, sound, of, spans, like, at = 0) {
  let pat = null, q = p; for (const [a, b] of spans) { const lo = Math.max(a, like.t), hi = Math.min(b, like.t + like.len), off = M.round((like.off || 0) + lo - like.t + at); if (hi - lo < 0.05 || off < 0) continue; const more = { off, len: M.round(hi - lo), ...((like.g ?? 1) !== 1 ? { g: like.g } : {}) };
    if (pat) { [q] = M.addClip(q, pat, lo, more); continue; } let clip; const has = M.index(q).tracks.has(id), before = new Set(q.tracks.map(t => t.id)); [q, , clip] = M.addAudio(q, { src: sound.src, dur: sound.dur, channels: sound.channels || 1, name, t: lo, ...(has ? { track: id } : { trackName: name, role: 'backing' }), more });
    if (!has) { const made = q.tracks.find(t => !before.has(t.id)).id; q = { ...q, tracks: q.tracks.map(t => t.id === made ? { ...t, id } : t), patterns: q.patterns.map(k => k.track === made ? { ...k, track: id } : k) }; } pat = M.index(q).clips.get(clip).p; const key = entry(q, id); if (of && !q.samples[key].of) { q = { ...q, samples: { ...q.samples, [key]: { ...q.samples[key], of } } }; } } return q;
}
/** where the rows made here stand: beside, behind, and softer than the voice */
export function placed(p, lead) {
  const vol = M.index(p).tracks.get(lead)?.vol ?? 1, set = (q, id, pan, k, send) => M.index(q).tracks.has(id) ? behind(M.setTrack(q, id, { pan, vol: r4(vol * k) }), id, send) : q; let q = set(set(set(set(p, IDS.left, -0.8, 0.34, 0.16), IDS.right, 0.8, 0.34, 0.16), IDS.high, 0.45, 0.32, 0.24), IDS.low, -0.45, 0.34, 0.2); if (!M.index(q).tracks.has(IDS.echo)) return q;
  q = M.setTrack(q, IDS.echo, { vol: r4(vol * 0.42) }); q = setStrip(q, IDS.echo, { hp: 300, lp: 4200 }); return M.index(q).tracks.get(IDS.echo).rack?.length ? q : addEffect(q, IDS.echo, EFFECTS.find(e => e.id === 'delay'), { mix: 1, time: r4(echoTime(p)), feedback: 0.3, tone: 3200, wide: 1 })[0];
}
