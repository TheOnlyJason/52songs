import * as M from '../model.js';
import { inKey, isCompound, parseKey } from '../theory.js';
import { HARMONIC, lay } from '../ghost/compose.js';
import { emptied, heardAt, inside } from '../ghost/next.js';
import { lateness, octaves, oneMouth, placed, rowsFor } from './hum.js';
import { kit } from './seed.js';
import { sketch } from './free.js';

const TUNES = ['vocal', 'lead'], SUNG = [...TUNES, 'backing'], CLOSER = 0.1, mod = (a, n) => ((a % n) + n) % n;   // how much of the tune has to fit better before it is moved another semitone away
const middle = l => l.map(o => o.n).sort((a, b) => a - b)[l.length >> 1];

/** in semitones: the tune is moved as a whole, and no further than it has to be */
export function step(p, from, notes) {
  const key = parseKey(p.key), chord = heardAt(p, from), all = notes.reduce((s, o) => s + o.l, 0); let best = null; for (let k = -6; k < 6; k++) { let fits = 0; for (const o of notes) { const c = chord(o.t), pc = mod(o.n + k, 12); fits += o.l * ((inKey(o.n + k, key) ? 1 : 0) + (c?.pcs?.has?.(pc) ? 0.5 : 0) * (Math.abs(o.t - Math.round(o.t)) < 0.01 ? 1 : 0.5)); } const v = fits / all - Math.abs(k) * CLOSER / 6; if (!best || v > best.v) best = { k, v }; } return best.k;
}
/** the tempo of the song counts, not the one that was heard; but a tune hummed as fast as the song may have been heard as half or double of it, and in 6/8 as its eighths */
export function read(heard, p) {
  const three = isCompound(p), how = { bar: p.bar, step: three ? 1 / 3 : 0.25 }, one = sketch(heard, how); if (!one) return null; const way = [1, 0.5, 2, ...three ? [1 / 3, 2 / 3, 1.5, 3] : []].map(f => ({ f, off: Math.abs(Math.log2(one.bpm * f / p.bpm)) })).sort((a, b) => a.off - b.off)[0].f; return way === 1 ? one : sketch(heard, { ...how, faster: way });
}
/** hummed while the song played: each note is where it was sung. pre: seconds before the place begins; until: seconds after which nobody listened any more, so that what lies behind may repeat the tune */
function along(heard, p, pre, len) {
  const step = isCompound(p) ? 1 / 3 : 0.25, k = p.bpm / 60, snap = t => Math.max(Math.round(t / step) * step, 0), out = { bar: p.bar, kind: heard.kind }; if (heard.kind === 'drums') { const raw = oneMouth(heard.hits).map(h => ({ ...h, t: (h.at - pre) * k })).filter(h => h.t > -0.35 && h.t < len), late = lateness(raw.map(h => h.t), step, k); out.hits = raw.map(h => ({ t: snap(h.t - late), drum: h.drum, v: 0.55 + 0.45 * h.v })); return out.hits.length > 2 ? out : null; }
  let was = -step; out.notes = placed(heard, { bpm: p.bpm, pre, part: [0, len], step, key: null, middle: 60 }).map(o => { const t = Math.max(snap(o.raw), was + step); was = t; return { t, n: o.n, l: Math.max(snap(o.len), step), v: o.v }; }).filter(o => o.t < len - 1e-3); return out.notes.length > 2 ? out : null;
}
export const chordsOnly = p => ({ ...p, tracks: p.tracks.map(t => ({ ...t, solo: false, mute: Boolean(t.mute) || !(t.kind === 'notes' && HARMONIC.has(t.role)), vol: (t.vol ?? 1) * 0.6 })) });
export const canLean = (p, place) => chordsOnly(p).tracks.some(t => !t.mute && inside(p, t.id, place).length);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`, notes = (...l) => l.filter(Boolean).join('. '), named = l => l.map(t => t.name).join(' and ');

/** what was hummed or beaten, for the bars {t, len} of a song: [{title, note, project}] to compare. Nothing outside of them changes. as: what a call for another place has given as `by`: the tune then lies as high as there, whatever chords and tune are here, and all versions are given */
export function versions(p, heard, place, put, as = null) {
  const r = heard.pre === undefined ? read(heard, p) : along(heard, p, heard.pre, place.len); if (!r) return null; const end = Math.max(...(r.hits || r.notes).map(o => o.t + (o.l ?? 0.25))), sung = heard.pre === undefined ? end : Math.max(end, ((heard.until ?? 0) - heard.pre) * p.bpm / 60 - 0.6), all = Math.max(Math.ceil(sung / r.bar - 0.05), 1) * r.bar, long = Math.min(all, place.len), cut = (r.hits || r.notes).some(o => o.t > place.len - 0.01) ? `Only the first ${plural(Math.round(place.len / p.bar * 10) / 10, 'bar')} of it fit here` : '', much = t => inside(p, t.id, place).length, most = l => l.sort((a, b) => much(b) - much(a))[0];
  const round = l => Array.from({ length: Math.ceil(place.len / long - 1e-6) }, (_, i) => l.filter(o => o.t < long - 1e-3).map(o => ({ ...o, t: o.t + i * long }))).flat().filter(o => o.t < place.len - 1e-3).map(o => ({ ...o, l: Math.min(o.l ?? 0.25, place.len - o.t) })), onto = (q, id, l, name) => lay(q, id, l, place.t, place.len, name)[0];
  if (r.hits) {
    const kits = p.tracks.filter(t => t.kind === 'drums' && !t.mute), real = kits.filter(t => t.role === 'drums'); let base = p, t = most(real.length ? real : kits.filter(t => t.role !== 'fx')); const old = Boolean(t); if (!t) { let id; [base, id] = kit(p, put); t = M.index(base).tracks.get(id); }
    const rows = rowsFor(t.rows), hits = round(r.hits).map(h => ({ t: h.t, n: 60, l: 0.25, v: M.round(h.v), x: Math.max(t.voices.findIndex(v => (v.row ?? 0) === rows[h.drum]), 0) })), out = [{ title: 'My beat', note: notes(old ? `In place of ${t.name}` : 'On new drums', cut), project: onto(emptied(base, t.id, place), t.id, hits, 'My beat') }];
    if (old && much(t)) { const [q, own] = twin(p, t, 'Second beat'); out.push({ title: 'Both', note: notes('Mine on top', cut), project: onto(q, own, hits, 'My beat') }); } return out;
  }
  const open = p.tracks.filter(t => t.kind === 'notes' && !t.mute), others = open.filter(t => SUNG.includes(t.role) && much(t)); let base = p, t = most(open.filter(t => TUNES.includes(t.role))); if (!t) { let id; [base, id] = put(p, null, 'real-grand', { name: 'My tune' }); base = M.setTrack(base, id, { role: 'lead' }); t = M.index(base).tracks.get(id); }
  const gone = others.reduce((q, o) => emptied(q, o.id, place), base), silent = others.filter(o => o.id !== t.id), hush = silent.length ? `${named(silent)} ${silent.length > 1 ? 'are' : 'is'} silent here` : '', was = others.flatMap(o => inside(p, o.id, place)), mid = was.length ? middle(was) : 67, line = round(r.notes), k = as ? as.k : step(p, place.t, line), up = as ? as.up : Object.fromEntries([k, 0].map(d => [d, octaves(line.map(o => ({ ...o, n: o.n + d })), mid)]));
  const moved = (d, tr) => line.map(o => ({ ...o, n: o.n + d + up[d] - tr, v: M.round(o.v) })), tr = t.tr || 0;
  const out = [{ title: 'Mine, in the key of the song', note: notes(k ? `Moved ${k > 0 ? 'up' : 'down'} by ${plural(Math.abs(k), 'semitone')}, as a whole` : 'As you hummed it, it fits', hush, cut), project: onto(gone, t.id, moved(k, tr), 'My tune') }];
  if (k) { const q = shifted(gone, place, -k); if (as || q !== gone) out.push({ title: 'Mine as hummed', note: notes('The chords and the bass go along here', hush, cut), project: onto(q, t.id, moved(0, tr), 'My tune') }); }
  if (was.length) { const [q, own] = twin(base, t, 'Second voice'); out.push({ title: 'Both', note: notes('Mine as a second voice', cut), project: onto(q, own, moved(k, 0), 'My tune') }); }
  if (as || out.length < 3) out.push({ title: 'Mine, an octave higher', note: notes(hush, cut), project: onto(gone, t.id, moved(k, tr).map(o => ({ ...o, n: o.n + 12 })), 'My tune') });
  return Object.assign(out, { by: { k, up } });
}
const twin = (p, t, name) => M.addTrack(p, { name, role: t.role, kind: t.kind, voices: t.voices, fx: [], gain: t.gain, ...(t.rows ? { rows: t.rows } : {}), ...(t.sound ? { sound: t.sound } : {}), ...(t.sounds ? { sounds: t.sounds } : {}) });
function shifted(p, { t, len }, k) {
  let q = p; for (const tr of p.tracks.filter(o => o.kind === 'notes' && !o.mute && HARMONIC.has(o.role))) { for (const at of [t, t + len]) q = M.splitClips(q, M.index(q).lanes.get(tr.id).map(c => c.id), at)[0]; const ids = M.index(q).lanes.get(tr.id).filter(c => c.t >= t - 1e-3 && c.t < t + len - 1e-3).map(c => c.id); if (ids.length) q = M.setClips(q, ids, c => ({ ...c, tr: (c.tr || 0) + k })); } return q;
}
