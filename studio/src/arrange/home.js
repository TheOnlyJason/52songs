import { index } from '../model.js';
import { rework } from '../ops.js';
import { sounding } from '../score.js';
import { parseKey } from '../theory.js';
import { mod } from '../ghost/context.js';
import { HARMONIC, chordsFor, moved } from '../ghost/compose.js';

const EPS = 1e-3, SECOND = /^(?:backing|counter)$/;
/**
 * A chorus whose loop goes round comes home at its end: `s` is that section, lift: by how many semitones the band plays it higher than the key says.
 * Rhythm and sounds stay. Chords that somebody has written themselves stay, too. The tune is not touched: whoever calls this has to look at its last notes
 */
export function homeAt(p, s, lift = 0) {
  if (p.brain?.chords || s.len < p.bar * 2) return p; const written = parseKey(p.key), tonic = mod(written.tonic + lift, 12), key = { ...written, tonic, pcs: new Set([...written.pcs].map(n => mod(n + lift, 12))) }, end = s.t + s.len, bar = end - p.bar, was = chordsFor(p, bar, end), last = was(p.bar - 0.1); if (!last || last.root === tonic) return p;
  // a dominant is what makes home sound like home: then it keeps the first half of the bar, if somebody strikes a chord in the second
  const step = mod(last.root - tonic, 12), half = bar + p.bar / 2, struck = p.tracks.some(t => t.kind === 'notes' && t.role !== 'bass' && HARMONIC.has(t.role) && new Set(sounding(p, t.id, half, half + 0.3).filter(h => h.t >= half - EPS).map(h => h.n)).size > 2), at = p.bar >= 3 && (step === 7 || step === 11) && struck ? half : bar, minor = key.pcs.has(mod(tonic + 3, 12)) && !key.pcs.has(mod(tonic + 4, 12)), home = { root: tonic, pcs: new Set([tonic, mod(tonic + (minor ? 3 : 4), 12), mod(tonic + 7, 12)]), at: 0 }; let q = p;
  for (const t of p.tracks) {
    if (t.kind !== 'notes' || !HARMONIC.has(t.role) && !SECOND.test(t.role) || !index(p).lanes.get(t.id)) continue; const all = sounding(p, t.id, bar, end), patches = new Map(), patch = (h, d) => { if (!patches.has(h.c.id)) patches.set(h.c.id, new Map()); patches.get(h.c.id).set(`${h.k} ${h.m.i}`, d); };
    // what is held over from the old chord makes room, and what already leads on into the next section stays
    for (const h of all) if (h.t < at - EPS && h.t + h.m.l > at + 0.1 && !home.pcs.has(mod(h.n, 12))) patch(h, { l: at - h.t });
    const mine = all.filter(h => h.t >= at - EPS && !(t.role === 'bass' && h.t >= end - 0.51 && h.m.l < 0.6)); if (mine.length) { const notes = mine.map((h, j) => ({ t: h.t - at, l: h.m.l, n: h.n, j })), next = new Map(moved(notes, t.role === 'bass' ? 'bass' : 'chords', x => was(x + at - bar), () => home, key, p.bar).map(m => [m.j, m.n])); mine.forEach((h, j) => { const n = next.get(j), twice = mine.slice(0, j).some((o, i) => h.t - o.t < 0.25 && next.get(i) === n && o.n !== h.n); if (n === undefined || twice) patch(h, null); else if (n !== h.n) patch(h, { n: n - h.n }); }); }
    if (patches.size) q = rework(q, t.id, patches);
  }
  return q;
}
