import { chordAt } from '../brain/harmony.js';
import { facts } from '../brain/facts.js';
import { squeeze, setSend, setStrip, addEffect, EFFECTS } from '../mixer/effects.js';
import { VOICE, wetness } from '../mixer/places.js';
import * as M from '../model.js';
import { stepInKey } from '../theory.js';
import * as P from '../tune/plan.js';
import { IDS, madeOf } from './one.js';

export { IDS };
const OURS = new Set(Object.values(IDS));
const mod = n => ((n % 12) + 12) % 12, r4 = x => Math.round(x * 1e4) / 1e4, dice = seed => { let a = seed * 48271 % 2147483647 || 1; return () => { a = a * 16807 % 2147483647; return a / 2147483647 * 2 - 1; }; };

export function hooks(p) { const l = p.sections.filter(s => s.hook), F = l.length ? null : facts(p).sections; return (l.length ? l.map(s => [s.t, s.t + s.len]) : F.filter(s => s.kind === 'chorus' || s.kind === 'hook').map(s => [s.from, s.to])).sort((a, b) => a[0] - b[0]); }
export function voices(p) {
  const x = M.index(p); return p.clips.filter(c => !c.mute).map(c => { const q = x.pats.get(c.p), t = x.tracks.get(q.track); if (t.kind !== 'audio' || t.role !== 'vocal' || t.mute || OURS.has(t.id) || !q.notes.length) return null; const name = t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1), s = p.samples[name]; return s?.src?.startsWith('own:') && (!s.of || s.of.notes) ? { c, name, track: t.id, of: s.of, root: s.of?.src || s.src, k: s.of?.k || 1, dur: s.of?.dur || s.dur } : null; }).filter(Boolean).sort((a, b) => a.c.t - b.c.t);
}
/** a second singing of the same words: never exactly the first one's time and pitch, or both melt into one hollow voice */
export function second(notes, seed, late = 0) { const r = dice(seed), base = P.lineUp(notes, t => t + late + r() * 0.011, 1); return base.map(n => ({ ...n, to: r4(P.pitch(n) + r() * 0.07 + (seed % 2 ? 0.05 : -0.05)), glide: 0.05 + 0.03 * Math.abs(r()) })); }
/** d: seconds the same beat lies later in the other take. null when it sings something else */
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
/** The more dB lie between the loud and the soft sung notes, the more the compressor has to do. Somebody who sings evenly already would be pressed flat, and all that is left to lift are the consonants */
export function press({ loud, f, hop }) {
  const n = Math.round(0.1 / hop), l = []; for (let i = 0; i + n <= f.length; i += n) { let k = 0, e = 0; for (let j = i; j < i + n; j++) { if (f[j]) k++; e += 10 ** (loud[j] / 10); } if (k > n * 0.7) l.push(10 * Math.log10(e / n)); }   // by tenths of a second: the soft edges of every note are no unevenness
  if (l.length < 12) return 0.4; l.sort((a, b) => a - b); return r4(Math.min(Math.max((l[Math.floor(l.length * 0.9)] - l[Math.floor(l.length * 0.1)] - 5) / 18, 0.1), 0.55));
}
const behind = (p, id, send) => setSend(setStrip(p, id, { hp: 190, b: [3000, -2, 0.8], high: [9000, 2], comp: squeeze(0.7) }), id, r4(send * (wetness(p) ?? 1)));
/** without what was made here before */
export const bareOf = p => [...OURS].reduce((q, id) => M.index(q).tracks.has(id) ? M.removeTrack(q, id) : q, p);

/** One made sound on its row: in place of the one that was made of the same recording, else beside it. Its blocks are not laid here: they follow from the voice (one.js) */
export function lay(p, id, name, sound, of, fresh) {
  const had = madeOf(p).find(m => m.t.id === id && m.as?.src === of.as.src), loud = of.g || 1; if (had) return P.planned(p, had.name, of, { src: sound.src, dur: sound.dur });
  const there = M.index(p).tracks.get(id), base = there && madeOf(p).find(m => m.t.id === id)?.as.vol, as = base && !fresh.has(id) ? { ...of.as, vol: base } : of.as; let [q, row, clip] = M.addAudio(p, { src: sound.src, dur: sound.dur, channels: sound.channels || 1, name, ...(there ? { track: id } : { trackName: name, role: 'backing' }) }); q = M.removeClips(q, [clip]);
  if (!there) { q = { ...q, tracks: q.tracks.map(t => t.id === row ? { ...t, id } : t), patterns: q.patterns.map(k => k.track === row ? { ...k, track: id } : k) }; fresh.add(id); }
  // the echo is the very sound of the voice, but an entry of its own: it is told other things
  const pat = q.patterns.at(-1), voice = pat.notes[0].x || 0, t = M.index(q).tracks.get(id), key = t.voices[voice].layers[0].y.slice(1); let own = `${key}_${id.slice(6)}`; for (let i = 2; q.samples[own]; i++) own = `${key}_${id.slice(6)}${i}`; const { [key]: entry, ...others } = q.samples;
  return { ...q, samples: { ...(p.samples[key] ? q.samples : others), [own]: { ...entry, of: { ...of, as } } }, tracks: q.tracks.map(k => k.id === id ? { ...k, voices: k.voices.map((v, i) => i === voice ? { ...v, layers: v.layers.map(l => ({ ...l, y: `*${own}`, amp: r4(l.amp * loud) })) } : v) } : k) };
}
/** where the rows made here stand: beside, behind, and softer than the voice */
/** ids: the rows that are new; the others stand where the person has them */
export function placed(p, lead, ids) {
  const vol = M.index(p).tracks.get(lead)?.vol ?? 1, set = (q, id, pan, k, send) => ids.has(id) && M.index(q).tracks.has(id) ? behind(M.setTrack(q, id, { pan, vol: r4(vol * k) }), id, send) : q; let q = set(set(set(set(p, IDS.left, -0.8, 0.34, 0.16), IDS.right, 0.8, 0.34, 0.16), IDS.high, 0.45, 0.32, 0.24), IDS.low, -0.45, 0.34, 0.2); if (!ids.has(IDS.echo) || !M.index(q).tracks.has(IDS.echo)) return q;
  q = M.setTrack(q, IDS.echo, { vol: r4(vol * 0.42) }); q = setStrip(q, IDS.echo, { hp: 300, lp: 4200 }); return M.index(q).tracks.get(IDS.echo).rack?.length ? q : addEffect(q, IDS.echo, EFFECTS.find(e => e.id === 'delay'), { mix: 1, time: r4(echoTime(p)), feedback: 0.3, tone: 3200, wide: 1 })[0];
}
