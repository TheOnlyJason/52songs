const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const inWords = n => WORDS[n] ?? String(n), started = s => s.replace(/^./, c => c.toUpperCase());
/** when a song came to be: its id says it (rack/songs.js, newId) */
export const born = id => { const at = parseInt(String(id).slice(1, -2), 36); return at > 1.6e12 && at < 4e12 ? at : null; };
/** the day the person's year began: with the first song they had on the wall. Deleted ones count, else the weeks would jump back */
export const beganAt = (songs, kept = 0) => { const l = songs.filter(s => s.year).map(s => s.since || born(s.week)).filter(Boolean); if (kept > 0) l.push(kept); return l.length ? Math.min(...l) : null; };
const dayOf = at => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };   // whole days, also where a clock is changed in between
export const weekOf = (began, now = Date.now()) => began ? Math.max(Math.floor((dayOf(now) - dayOf(began)) / 7), 0) + 1 : 0;
/** the songs of a week: a done one stands on the wall before a later try, and the one changed last before the others */
export const ranked = l => [...l].sort((a, b) => Boolean(b.done) - Boolean(a.done) || b.at - a.at);
/** cards, and what stands for each: {done, begun, waiting, made} */
export function tally(cards, songsOf) { const n = { done: 0, begun: 0, waiting: 0, made: 0 }; for (const c of cards) { const [s] = songsOf(c.week); n[s ? s.done ? 'done' : 'begun' : c.done ? 'made' : 'waiting']++; } return n; }
export const said = n => started([n.done && `${inWords(n.done)} done`, n.begun && `${inWords(n.begun)} begun`].filter(Boolean).join(', ') || 'none begun');
