import { RANGES, follow, notes } from './notes.js';
import { hits } from './beats.js';
import { HOP, notes as held, track } from '../tune/voice.js';
import { meant, uncrackled } from './meant.js';

const voicedShare = ({ pitch, level }) => {
  const top = Math.max(...level); let loud = 0, voiced = 0, run = 0;
  for (let t = 0; t < pitch.length; t++) { if (level[t] > top - 30) loud++; const steady = pitch[t] && t && pitch[t - 1] && Math.abs(pitch[t] - pitch[t - 1]) < 0.6; run = steady ? run + 1 : 0; if (run === 9) voiced += 9; else if (run > 9) voiced++; } return loud ? voiced / loud : 0;
};
const middle = pitch => { const l = [...pitch].filter(Boolean).sort((a, b) => a - b); return l[l.length >> 1] ?? 60; };

function sung(x, n, rate) {
  const line = track(Float32Array.from({ length: n }, (_, i) => x(i)), rate), { f } = line, T = Math.floor(n / rate * 100), long = Math.round(rate * 0.024), level = new Float64Array(T); let top = 0; for (let i = 0; i < n; i += 3) top = Math.max(top, Math.abs(x(i)));
  for (let t = 0; t < T; t++) { let e = 0; const a = Math.round(t * rate / 100 - long / 2); for (let i = Math.max(a, 0); i < Math.min(a + long, n); i++) e += x(i) ** 2; level[t] = 10 * Math.log10(e / long + 1e-10); }
  return { level, line, pitch: top < 0.005 ? new Float64Array(T) : Float64Array.from({ length: T }, (_, t) => f[Math.round(t / 100 / HOP)] || 0) };
}

const BRIEF = 0.26, BESIDE = 0.9;
/** People slide over half an octave from note to note. What lies on the way is short, and the careful look of tune/voice.js holds no note at that pitch there: its time goes to the note the voice is on its way to */
export function arrived(result, line) {
  const sure = held(line), all = result.notes.map(o => ({ ...o })), passing = o => o.len < BRIEF && !sure.some(m => Math.min(m.b, o.at + o.len) - Math.max(m.a, o.at) > 0.02 && Math.abs(m.n - o.p - result.off) < BESIDE);
  for (let i = all.length - 1; i >= 0; i--) { const o = all[i]; if (!sure.length || !passing(o)) continue; const next = all[i + 1], was = all[i - 1]; if (next && next.at - o.at - o.len < 0.03) { next.len += next.at - o.at; next.at = o.at; } else if (was && o.at - was.at - was.len < 0.03) was.len = o.at + o.len - was.at; all.splice(i, 1); }
  return { ...result, notes: all };
}

export function listen(left, right, rate, kind = 'auto') {
  const n = left.length, x = right ? i => (left[i] + right[i]) / 2 : i => left[i]; let sure = 1, heard = null;
  if (kind === 'auto') {
    heard = sung(x, n, rate); let share = voicedShare(heard), deep = follow(x, n, RANGES.bass, rate); const low = middle(deep.pitch), deepShare = voicedShare(deep);
    if (Math.max(share, deepShare) < 0.5) { kind = 'drums'; sure = Math.min((0.5 - Math.max(share, deepShare)) * 4, 1); } else { kind = low < 45 && deepShare > share - 0.1 ? 'bass' : 'tune'; sure = Math.min((Math.max(share, deepShare) - 0.5) * 4, 1, Math.abs(low - 45) / 6); if (kind === 'bass') heard = deep; }
    // a deep kick has a pitch, too, but always the same one, and other drums between
    if (kind === 'bass') { const pitches = new Set(notes(deep, { sung: false }).notes.map(o => o.n)), beat = hits(x, n, rate); if (pitches.size < 3 && beat.filter(h => h.drum !== 'kick').length > beat.length * 0.3) { kind = 'drums'; sure = 0.4; } }
  }
  if (kind === 'drums') return { kind, sure, off: 0, notes: [], hits: hits(x, n, rate).map(({ at, v, drum }) => ({ at, v, drum })) };
  heard ||= kind === 'bass' ? follow(x, n, RANGES.bass, rate) : sung(x, n, rate); const found = notes(heard, { sung: kind !== 'bass' }), whole = heard.line ? arrived(found, heard.line) : found, said = kind === 'bass' ? whole.notes : meant(uncrackled(whole.notes, Float32Array.from({ length: n }, (_, i) => x(i)), rate)); return { kind, sure, hits: [], ...whole, notes: said.map(({ struck, ...o }) => o) };
}
