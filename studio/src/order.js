import { index } from './model.js';
import { makerOf } from './maker.js';

const TUNES = new Set(['vocal', 'lead']);
/** Rows in the order in which they come in, a tune or voice of the person's own first; what they sang before it was tuned, and noises, last. For a song at the moment it is made: rows that somebody knows are never moved */
export function inOrder(p) {
  const { lanes, pats } = index(p), first = t => { let at = Infinity; for (const c of lanes.get(t.id) || []) if (!c.mute) { const q = pats.get(c.p), n = q.notes.map(m => m.t - (c.off || 0)).filter(x => x > -1e-3 && x < c.len); if (n.length) at = Math.min(at, Math.floor((c.t + Math.min(...n)) / p.bar + 1e-3)); } return at; };
  // the tune of a style and one that was hummed are both unsigned until somebody works on them; beside a hummed one lies its sound
  const hummed = p.tracks.some(t => t.aside || t.name === 'My tune'), own = t => TUNES.has(t.role) && !t.aside && (t.kind === 'audio' || p.patterns.some(q => q.track === t.id && (makerOf(q)?.who ?? (hummed ? 'me' : '')) === 'me')), rank = t => t.aside || t.role === 'fx' ? [2, 0] : own(t) ? [0, 0] : [1, first(t)];
  const l = p.tracks.map((t, i) => ({ t, i, r: rank(t) })).sort((a, b) => a.r[0] - b.r[0] || (a.r[1] === b.r[1] ? 0 : a.r[1] - b.r[1]) || a.i - b.i).map(x => x.t); return l.every((t, i) => t === p.tracks[i]) ? p : { ...p, tracks: l };
}
