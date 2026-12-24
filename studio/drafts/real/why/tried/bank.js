import { line } from '../rack/styles.js';
import { parseKey } from '../theory.js';
import { HOOKS } from './hooks.js';

const EPS = 1e-6, LOW = 57, HIGH = 79, mod = (a, n) => ((a % n) + n) % n, under = (chords, t) => chords.findLast(c => c.at <= t + EPS) || chords[0], small = key => key.pcs.has(mod(key.tonic + 3, 12));
const known = []; const bank = () => { if (!known.length) known.push(...HOOKS.map((h, i) => ({ i, ...h, tone: parseKey(h.key), notes: line(h.hook).notes }))); return known; };

/** what a note costs over its chord: nothing in it, little where it leans on the next one, much where it stays and rubs */
function sour(m, next, c, key) {
  const pc = mod(m.n, 12), pcs = [...c.pcs]; if (pcs.includes(pc)) return 0; const leads = next && Math.abs(next.n - m.n) <= 2 && next.t - m.t - m.l < 0.3, rub = pcs.some(p => mod(pc - p, 12) === 1), away = !key.pcs.has(pc) || pcs.some(p => !key.pcs.has(p) && [1, 11].includes(mod(p - pc, 12)));
  return m.l >= 1.5 && rub || m.l >= 0.75 && (rub || away) && !leads ? 3 : away && !leads ? 1.5 : m.l >= 1 && !leads ? 0.8 : rub && !leads ? 0.6 : 0.1;
}
/** a hook in another key and over other chords. Only a note that would rub moves, to the nearest one that does not. {notes, moved: how many, cost} or null when it does not lie in a voice */
export function fitted(h, key, chords) {
  const home = small(h.tone) === small(key) ? h.tone.tonic : mod(h.tone.tonic + (small(h.tone) ? 3 : -3), 12); let by = mod(key.tonic - home + 6, 12) - 6; const pitches = h.notes.map(m => m.n), top = Math.max(...pitches), low = Math.min(...pitches); if (top + by > HIGH) by -= 12; else if (low + by < LOW) by += 12; if (top + by > HIGH || low + by < LOW) return null;
  const own = h.notes.map(m => ({ ...m, n: m.n + by })), price = own.reduce((a, m, i) => a + sour(m, own[i + 1], under(chords, m.t), key), 0), peak = top + by; let moved = 0;
  const notes = own.map((m, i) => { const c = under(chords, m.t), next = own[i + 1], bad = n => sour({ ...m, n }, next, c, key) >= 1.5; if (!bad(m.n)) return m; const n = [1, -1, 2, -2, 3, -3, 4, -4].map(d => m.n + d).find(x => !bad(x) && (m.n === peak || x < peak) && x >= LOW && x <= HIGH && (key.pcs.has(mod(x, 12)) || c.pcs.includes?.(mod(x, 12)))); moved++; return { ...m, n: n ?? m.n }; });
  return { notes, moved, cost: price };
}
/** the written hooks that suit a song, best first: the same feeling of tempo, and hardly a note that has to give way */
export function suiting({ key, chords, bpm, most = 3 }) {
  if (!chords.length) return [];
  const beat = x => { const r = Math.abs(Math.log2(x / bpm)); return Math.min(r, Math.abs(r - 1) + 0.12); };
  return bank().map(h => ({ h, f: fitted(h, key, chords) })).filter(({ h, f }) => f && f.moved <= most && beat(h.bpm) < 0.42).map(({ h, f }) => ({ id: h.i, title: h.title, bpm: h.bpm, ...f, order: f.moved * 1.2 + f.cost + beat(h.bpm) * 4 })).sort((a, b) => a.order - b.order);
}
const CHORD = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/, FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], place = name => mod({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0), 12);
/** one of the written hooks for a new song of a style, with its own chords, in the key the style is written in: {title, chords, notes}, or null */
export function supplied(style, bpm, roll, gone = new Set()) {
  const key = parseKey(style.key), l = bank().filter(h => !gone.has(h.title) && small(h.tone) === small(key) && Math.abs(Math.log2(h.bpm / bpm)) < 0.42).flatMap(h => { let by = mod(key.tonic - h.tone.tonic + 6, 12) - 6; const pitches = h.notes.map(m => m.n), top = Math.max(...pitches), low = Math.min(...pitches); if (top + by > HIGH) by -= 12; if (low + by < LOW) by += 12; return top + by > HIGH || low + by < LOW ? [] : [{ h, by }]; }); if (!l.length) return null;
  const { h, by } = l[Math.floor(roll() * l.length)], names = key.flats ? FLAT : SHARP, moved = c => { const [, root, kind, bass] = CHORD.exec(c); return `${names[mod(place(root) + by, 12)]}${kind}${bass ? `/${names[mod(place(bass) + by, 12)]}` : ''}`; };
  return { title: h.title, chords: h.chords.split(' | ').map(b => b.trim().split(/\s+/).map(moved).join(' ')).join(' | '), notes: h.notes.map(m => ({ t: m.t, l: m.l, n: m.n + by })) };
}
