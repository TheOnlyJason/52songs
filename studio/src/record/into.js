import * as M from '../model.js';
import { inKey, parseKey } from '../theory.js';
import { HARMONIC, lay } from '../ghost/compose.js';
import { emptied, heardAt, inside } from '../ghost/next.js';
import { octaves, rowsFor } from './hum.js';
import { sketch } from './free.js';

const TUNES = ['vocal', 'lead'], CLOSER = 0.1, mod = (a, n) => ((a % n) + n) % n;   // how much of the tune has to fit better before it is moved another semitone away
const middle = l => l.map(o => o.n).sort((a, b) => a - b)[l.length >> 1];

/** by how many semitones a tune is moved as a whole so that it fits the key and the chords of its place: -6 to 5, the smallest of those that fit alike */
export function step(p, from, notes) {
  const key = parseKey(p.key), chord = heardAt(p, from), all = notes.reduce((s, o) => s + o.l, 0); let best = null; for (let k = -6; k < 6; k++) { let fits = 0; for (const o of notes) { const c = chord(o.t), pc = mod(o.n + k, 12); fits += o.l * ((inKey(o.n + k, key) ? 1 : 0) + (c?.pcs?.has?.(pc) ? 0.5 : 0) * (Math.abs(o.t - Math.round(o.t)) < 0.01 ? 1 : 0.5)); } const v = fits / all - Math.abs(k) * CLOSER / 6; if (!best || v > best.v) best = { k, v }; } return best.k;
}
/** the tempo of the song counts, not the one that was heard; but a tune hummed as fast as the song may have been heard as half or double of it */
export function read(heard, p) { const one = sketch(heard, { bar: p.bar }); if (!one) return null; const way = [1, 0.5, 2].map(f => ({ f, off: Math.abs(Math.log2(one.bpm * f / p.bpm)) })).sort((a, b) => a.off - b.off)[0].f; return way === 1 ? one : sketch(heard, { bar: p.bar, faster: way }); }

/** what was hummed or beaten, for the bars {t, len} of a song: [{title, note, project}] to compare. Nothing outside of them changes */
export function versions(p, heard, place, put) {
  const r = read(heard, p); if (!r) return null; const long = Math.min(r.bars * r.bar, place.len), rounds = Math.max(Math.floor(place.len / long + 1e-6), 1), round = l => Array.from({ length: rounds }, (_, i) => l.filter(o => o.t < long).map(o => ({ ...o, t: o.t + i * long }))).flat(), much = t => inside(p, t.id, place).length;
  const onto = (q, id, notes, name) => lay(q, id, notes, place.t, rounds * long, name)[0];
  if (r.hits) {
    const t = p.tracks.filter(t => t.kind === 'drums').sort((a, b) => much(b) - much(a))[0]; if (!t) return null; const rows = rowsFor(t.rows), hits = round(r.hits).map(h => ({ t: h.t, n: 60, l: 0.25, v: M.round(h.v), x: Math.max(t.voices.findIndex(v => (v.row ?? 0) === rows[h.drum]), 0) })), [q, own] = twin(p, t, 'Second beat');
    return [{ title: 'My beat', note: `In place of ${t.name}`, project: onto(emptied(p, t.id, place), t.id, hits, 'My beat') }, { title: 'Both', note: 'Mine on top', project: onto(q, own, hits, 'My beat') }];
  }
  const tunes = p.tracks.filter(t => t.kind === 'notes' && TUNES.includes(t.role)).sort((a, b) => much(b) - much(a)); let base = p, t = tunes[0]; if (!t) { let id; [base, id] = put(p, null, 'real-grand', { name: 'My tune' }); base = M.setTrack(base, id, { role: 'lead' }); t = M.index(base).tracks.get(id); }
  const was = inside(p, t.id, place).map(o => ({ n: o.n })), mid = was.length ? middle(was) : 67, line = round(r.notes), k = step(p, place.t, line), at = (notes, tr) => notes.map(o => ({ ...o, n: o.n - tr, v: M.round(o.v) })), moved = (d, tr) => { const l = line.map(o => ({ ...o, n: o.n + d })), up = octaves(l, mid); return at(l.map(o => ({ ...o, n: o.n + up })), tr); }, gone = emptied(base, t.id, place);
  const out = [{ title: 'Mine, in the key of the song', note: k ? `Moved by ${Math.abs(k)} semitone${Math.abs(k) > 1 ? 's' : ''} ${k > 0 ? 'up' : 'down'}, as a whole` : 'As you hummed it, it fits', project: onto(gone, t.id, moved(k, t.tr || 0), 'My tune') }];
  if (k) { const q = shifted(gone, place, -k); if (q !== gone) out.push({ title: 'Mine as hummed', note: 'The chords and the bass go along here', project: onto(q, t.id, moved(0, t.tr || 0), 'My tune') }); }
  if (was.length) { const [q, own] = twin(base, t, 'Second voice'); out.push({ title: 'Both', note: 'Mine as a second voice', project: onto(q, own, moved(k, 0), 'My tune') }); }
  if (out.length < 3 && !k) out.push({ title: 'Mine, an octave higher', note: '', project: onto(gone, t.id, moved(0, t.tr || 0).map(o => ({ ...o, n: o.n + 12 })), 'My tune') });
  return out;
}
const twin = (p, t, name) => M.addTrack(p, { name, role: t.role, kind: t.kind, voices: t.voices, fx: [], gain: t.gain, ...(t.rows ? { rows: t.rows } : {}), ...(t.sound ? { sound: t.sound } : {}), ...(t.sounds ? { sounds: t.sounds } : {}) });
/** chords and bass of these bars in another key */
function shifted(p, { t, len }, k) {
  let q = p; for (const tr of p.tracks.filter(o => o.kind === 'notes' && !o.mute && HARMONIC.has(o.role))) { for (const at of [t, t + len]) q = M.splitClips(q, M.index(q).lanes.get(tr.id).map(c => c.id), at)[0]; const ids = M.index(q).lanes.get(tr.id).filter(c => c.t >= t - 1e-3 && c.t < t + len - 1e-3).map(c => c.id); if (ids.length) q = M.setClips(q, ids, c => ({ ...c, tr: (c.tr || 0) + k })); } return q;
}
