import { RANGES, follow, notes } from './notes.js';
import { hits } from './beats.js';

const voicedShare = ({ pitch, level }) => {
  const top = Math.max(...level); let loud = 0, voiced = 0, run = 0;
  for (let t = 0; t < pitch.length; t++) { if (level[t] > top - 30) loud++; const steady = pitch[t] && t && pitch[t - 1] && Math.abs(pitch[t] - pitch[t - 1]) < 0.6; run = steady ? run + 1 : 0; if (run === 9) voiced += 9; else if (run > 9) voiced++; } return loud ? voiced / loud : 0;
};
const middle = pitch => { const l = [...pitch].filter(Boolean).sort((a, b) => a - b); return l[l.length >> 1] ?? 60; };

export function listen(left, right, rate, kind = 'auto') {
  const n = left.length, x = right ? i => (left[i] + right[i]) / 2 : i => left[i]; let sure = 1, heard = null;
  if (kind === 'auto') {
    heard = follow(x, n, RANGES.melody, rate); let share = voicedShare(heard), deep = follow(x, n, RANGES.bass, rate); const low = middle(deep.pitch), deepShare = voicedShare(deep);
    if (Math.max(share, deepShare) < 0.5) { kind = 'drums'; sure = Math.min((0.5 - Math.max(share, deepShare)) * 4, 1); } else { kind = low < 45 && deepShare > share - 0.1 ? 'bass' : 'tune'; sure = Math.min((Math.max(share, deepShare) - 0.5) * 4, 1, Math.abs(low - 45) / 6); if (kind === 'bass') heard = deep; }
    // a deep kick has a pitch, too, but always the same one, and other drums between
    if (kind === 'bass') { const pitches = new Set(notes(deep).notes.map(o => o.n)), beat = hits(x, n, rate); if (pitches.size < 3 && beat.filter(h => h.drum !== 'kick').length > beat.length * 0.3) { kind = 'drums'; sure = 0.4; } }
  }
  if (kind === 'drums') return { kind, sure, off: 0, notes: [], hits: hits(x, n, rate).map(({ at, v, drum }) => ({ at, v, drum })) };
  heard ||= follow(x, n, kind === 'bass' ? RANGES.bass : RANGES.melody, rate); return { kind, sure, hits: [], ...notes(heard) };
}
