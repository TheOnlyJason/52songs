import { index, same as alike } from '../model.js';
import { makerOf } from '../maker.js';
import { barList, sounding } from '../score.js';
import { put } from '../ops.js';

// No list of words can tell a wish for another tune from one that leaves it alone, in no language. Claude has understood the sentence, so Claude says which words of the person ask for it, and the page only looks whether they were really written.
const plain = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Two or three letters of the alphabet stand in every sentence; two signs of Chinese can be the whole wish.
export function quoted(quote, said) { const q = plain(quote), least = /^[\x00-\x7f]*$/.test(q) ? 6 : 2; return Boolean(q) && said.some(s => { const t = plain(s); return t === q || q.length >= least && t.includes(q); }); }

const barsOf = (p, id, bar) => sounding(p, id, (bar - 1) * p.bar, bar * p.bar), notesOf = l => l.map(h => `${h.t.toFixed(2)} ${Math.round(h.n)} ${h.m.l.toFixed(2)}`).join(), wordsIn = l => l.map(h => h.m.w || '').filter(Boolean).join(' ');

/** the bars in which an instrument plays a tune that the person hummed, played, sang or wrote */
export function ownBars(p, t) {
  if (t.kind !== 'notes') return new Set(); const x = index(p), out = new Set(); for (const c of x.lanes.get(t.id) || []) { const q = x.pats.get(c.p); if (c.mute || makerOf(q)?.who !== 'me') continue; for (let b = Math.floor(c.t / p.bar + 1e-4); b * p.bar < c.t + c.len - 1e-4; b++) out.add(b + 1); } return out;
}
const sameBars = (a, b) => a.bar === b.bar && a.length === b.length && a.sections.length === b.sections.length && a.sections.every((s, i) => s.t === b.sections[i].t && s.len === b.sections[i].len);

/** in which key and with which swing the notes of a bar stand against before: null when they are other notes */
function carried(before, after, id, bar) {
  const a = barsOf(before, id, bar), b = barsOf(after, id, bar); if (!a.length || a.length !== b.length || a.some((h, i) => Math.abs(h.t - b[i].t) > 0.4)) return null; const by = new Set(a.map((h, i) => ((Math.round(b[i].n - h.n) % 12) + 12) % 12)), leaps = new Set(a.map((h, i) => Math.round(b[i].n - h.n)));
  return by.size === 1 ? { by: [...by][0], whole: leaps.size === 1, late: a.some((h, i) => Math.abs(h.t - b[i].t) > 0.01) } : null;
}
/** The tune is the same, and the band has gone the same way: another key, a swing. The bass may turn an octave to stay in its range */
function along(before, after, id, bar, swung) {
  const own = carried(before, after, id, bar); if (!own?.whole) return false; const band = before.tracks.filter(t => t.id !== id && t.role !== 'fx' && (t.kind === 'notes' || t.kind === 'drums') && barsOf(before, t.id, bar).length).map(t => ({ t, c: t.kind === 'drums' ? drumsLate(before, after, t.id, bar) : carried(before, after, t.id, bar) }));
  if (own.by) return band.filter(e => e.t.kind === 'notes').every(e => e.c?.by === own.by); return own.late && swung(id);
}
function drumsLate(before, after, id, bar) { const a = barsOf(before, id, bar), b = barsOf(after, id, bar); return a.length === b.length && a.every((h, i) => Math.abs(h.t - b[i].t) < 0.4) ? { by: 0, late: a.some((h, i) => Math.abs(h.t - b[i].t) > 0.01) } : null; }

/**
 * `after` with every tune of theirs and every sung word put back that was touched without leave: {project, said: [{track, bars, what}]}.
 * may: {tune, words: whether they asked for another one, selected: ids of the instruments that they had chosen}. Where bars have moved nothing is laid back: they keep their notes by themselves.
 */
export function guarded(before, after, may) {
  if (before === after || !sameBars(before, after)) return { project: after, said: [] }; let q = after; const said = [], now = index(after), end = Math.round(before.length / before.bar);
  // In a bar in which nobody else plays beside the beat a swing moves the tune alone, so the whole song says whether the band swings.
  const late = new Map(), lateOf = t => { if (!late.has(t.id)) late.set(t.id, Array.from({ length: end }, (_, k) => k + 1).some(b => (t.kind === 'drums' ? drumsLate : carried)(before, after, t.id, b)?.late)); return late.get(t.id); }, swung = id => before.tracks.some(t => t.id !== id && t.role !== 'fx' && (t.kind === 'notes' || t.kind === 'drums') && lateOf(t));
  for (const t of before.tracks) {
    if (t.kind !== 'notes' || !now.tracks.has(t.id) || may.selected?.has(t.id)) continue; const own = may.tune ? new Set() : ownBars(before, t), tune = [], words = [], back = new Map();
    for (let b = 1; b <= end; b++) {
      const was = barsOf(before, t.id, b), is = barsOf(after, t.id, b); if (!was.length || !is.length) continue;   // silent for a while is a matter of the arrangement, and the card says it
      const lost = own.has(b) && notesOf(was) !== notesOf(is) && !along(before, after, t.id, b, swung), other = !may.words && !may.tune && wordsIn(was) && wordsIn(was) !== wordsIn(is); if (!lost && !other) continue;
      if (lost) tune.push(b); else words.push(b); const sung = may.words && is.length === was.length && is.some(h => h.m.w) ? is : was; back.set(b, was.map((h, i) => ({ t: h.t, n: h.n, l: h.m.l, v: h.m.v ?? 1, w: sung[i].m.w, s: h.m.s })));
    }
    if (!back.size) continue; const rest = [...Array(end).keys()].every(k => back.has(k + 1) || exact(before, t.id, k + 1) === exact(after, t.id, k + 1)), kept = rest && !(may.words && [...back].some(([b, l]) => l.map(n => n.w || '').join(' ') !== barsOf(before, t.id, b).map(h => h.m.w || '').join(' '))); if (kept) q = asBefore(q, before, t.id); else [q] = put(q, t.id, back); if (tune.length) said.push({ track: t.name, bars: barList(tune), what: 'tune' }); if (words.length) said.push({ track: t.name, bars: barList(words), what: 'words' });
  }
  return { project: said.length && unheard(before, q) ? before : q, said };
}
const exact = (p, id, bar) => barsOf(p, id, bar).map(h => `${h.t.toFixed(3)} ${h.n} ${h.m.l.toFixed(3)} ${h.m.v ?? 1} ${h.m.x || 0} ${h.c.g ?? 1} ${h.m.w || ''}`).join();
// Notes that are written anew lose which of its sounds each of them had, so the blocks themselves come back where nothing else in the instrument has changed.
function asBefore(p, before, id) { const of = q => new Set(q.patterns.filter(x => x.track === id).map(x => x.id)), now = of(p), was = of(before); return { ...p, patterns: [...p.patterns.filter(x => !now.has(x.id)), ...before.patterns.filter(x => was.has(x.id))], clips: [...p.clips.filter(c => !now.has(c.p)), ...before.clips.filter(c => was.has(c.p))].sort((a, b) => a.t - b.t) }; }
/** what was laid back can stand in other blocks than before; when every instrument sounds as it did, nothing has changed */
function unheard(a, b) {
  const line = (p, id) => sounding(p, id).map(h => `${h.t.toFixed(3)} ${h.row ?? h.n} ${h.m.l.toFixed(3)} ${h.m.v ?? 1} ${h.m.x || 0} ${h.c.g ?? 1} ${h.m.w || ''}`).join(); return alike(a, { ...b, patterns: a.patterns, clips: a.clips }) && a.tracks.every(t => line(a, t.id) === line(b, t.id));
}
