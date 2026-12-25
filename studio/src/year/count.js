const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], WEEK = 7;
export const inWords = n => WORDS[n] ?? String(n), started = s => s.replace(/^./, c => c.toUpperCase());
/** when a song was begun: its id says it (newSongId in model.js). Until Christmas 2026 hummed and jammed songs had only the time in it, without the two letters behind */
export const born = id => { const at = parseInt(String(id).slice(1, 9), 36); return at > 1.6e12 && at < 4e12 ? at : null; };

const PAGE = /^((my|new) (.{1,40} )?song|my week \d+|song|untitled|(take|idea|tune|beat|sound|recording) \d+|(tune|beat|sound|recording|idea)\b.*\d{1,2}[:.]\d\d.*|like .*)?( \(copy\))?( \d+)?$/i;
const named = p => p.given ? p.title !== p.given : !PAGE.test((p.title || '').trim());
/** Is there something in it that the person did, beyond pressing a style and listening? Reads a packed project, too: the list of songs asks for every one */
export function real(p) {
  if (!p.patterns?.length) return false; if (p.done || p.out || p.counts || (p.sections?.length || 0) > 1 || named(p)) return true; const worded = p.packed ? n => n[6] : n => n.w;
  return !p.sketch && p.tracks.some(t => t.aside || (t.kind === 'audio' && /^(vocal|backing)$/.test(t.role))) || p.patterns.some(q => q.notes.some(worded));
}
// until Christmas 2026 `year` was the number of the idea a song was begun from. A week the person gave it has `since` beside it from then, `zero` or `since` from now
const byIdea = p => p.year > 0 && !p.zero && p.since === undefined;
/** what the list of songs has to know of each for the year */
export const yearly = p => ({ year: byIdea(p) ? undefined : p.year, idea: p.idea, done: p.done, counts: p.counts, zero: p.zero, since: p.since, out: p.out, real: byIdea(p) || real(p) });

const dayOf = at => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };   // whole days, also where a clock is changed in between
export const weekOf = (began, now = Date.now()) => began ? Math.max(Math.floor((dayOf(now) - dayOf(began)) / WEEK), 0) + 1 : 0;
/** the first day of a year in which it is week `week` at the time `at` */
export const beginning = (week, at = Date.now()) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (week - 1) * WEEK, 12).getTime(); };
/** the day the person's year began: what they said last about it, else the day of their first song. Deleted ones count, else the weeks would jump back */
export function beganAt(songs, said = null) {
  const zero = [said, ...songs.map(s => s.zero)].filter(z => Array.isArray(z) && z.every(Number.isFinite)).sort((a, b) => b[1] - a[1])[0]; if (zero) return zero[0]; const l = songs.filter(s => s.real && s.year !== 0).map(s => born(s.week)).filter(Boolean); return l.length ? Math.min(...l) : null;
}
/** the week a song belongs to: the one the person gave it, else the one it was begun in; 0: none */
export const placed = (s, began) => s.year ?? (s.real && began ? weekOf(began, born(s.week) ?? Date.now()) : 0);
/** the songs of a week, the one that counts first: what the person said, then a done one before a try, then the one that was there first */
export const ranked = l => [...l].sort((a, b) => (b.counts || 0) - (a.counts || 0) || Boolean(b.done) - Boolean(a.done) || (born(a.week) || 0) - (born(b.week) || 0));
/** week -> its songs */
export function sorted(songs, began) { const m = new Map(); for (const s of songs) { const w = placed(s, began); if (w > 0) (m.get(w) || m.set(w, []).get(w)).push(s); } for (const [w, l] of m) m.set(w, ranked(l)); return m; }
export function tally(weeks) { const n = { done: 0, begun: 0 }; for (const [s] of weeks.values()) n[s.done ? 'done' : 'begun']++; return n; }
export const said = n => started([n.done && `${inWords(n.done)} done`, n.begun && `${inWords(n.begun)} begun`].filter(Boolean).join(', ') || 'no song yet');
