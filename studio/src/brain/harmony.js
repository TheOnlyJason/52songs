// Which chord sounds when, read from the notes of all pitched instruments. Pure functions.
import { index, lengthOf, round } from '../model.js';
import { sounding } from '../score.js';
import { noteName, parseKey } from '../theory.js';

const mod = (a, n) => ((a % n) + n) % n, EPS = 1e-4;
/** name, semitones above the root, how much less likely than a plain triad */
const KINDS = [['', [0, 4, 7], 0], ['m', [0, 3, 7], 0], ['5', [0, 7], 0.08], ['7', [0, 4, 7, 10], 0.05], ['maj7', [0, 4, 7, 11], 0.05], ['m7', [0, 3, 7, 10], 0.04], ['sus2', [0, 2, 7], 0.08], ['sus4', [0, 5, 7], 0.08],
  ['6', [0, 4, 7, 9], 0.1], ['m6', [0, 3, 7, 9], 0.1], ['add9', [0, 2, 4, 7], 0.08], ['madd9', [0, 2, 3, 7], 0.09], ['maj9', [0, 2, 4, 7, 11], 0.1], ['m9', [0, 2, 3, 7, 10], 0.1], ['9', [0, 2, 4, 7, 10], 0.11], ['dim', [0, 3, 6], 0.08], ['m7b5', [0, 3, 6, 10], 0.08], ['dim7', [0, 3, 6, 9], 0.12], ['aug', [0, 4, 8], 0.12]];
const ALL = Array.from({ length: 12 }, (_, root) => KINDS.map(([kind, steps, cost]) => ({ root, kind, cost, pcs: steps.map(s => mod(root + s, 12)) }))).flat();
/** how much an instrument says about the harmony */
const WEIGHT = { bass: 1.2, pad: 1, chords: 1, keys: 1, backing: 0.6, lead: 0.5, vocal: 0.3 };

const letter = (pc, key) => noteName(60 + pc, key).slice(0, -1), known = new WeakMap();
/** 'F#m7' or 'A/C#' -> {root, kind, pcs, bass, name}, or null */
export function readChord(text) {
  const m = /^\s*([A-Ga-g])([#b♯♭]?)\s*([^/\s]*)\s*(?:\/\s*([A-Ga-g])([#b♯♭]?))?\s*$/.exec(text || ''); if (!m) return null; const pc = (l, a) => mod({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l.toUpperCase()] + (/[#♯]/.test(a) ? 1 : a ? -1 : 0), 12);
  const kind = m[3].replace(/^(maj|M)$/, '').replace(/^(min|-)/, 'm').replace(/^M7$/, 'maj7').replace(/^(o|°)/, 'dim').replace(/^\+$/, 'aug').replace(/^sus$/, 'sus4').replace(/^ø7?$/, 'm7b5'), k = KINDS.find(x => x[0] === kind); if (!k) return null;
  const root = pc(m[1], m[2]), bass = m[4] ? pc(m[4], m[5]) : root; return { root, kind: k[0], pcs: new Set(k[1].map(s => mod(root + s, 12))), bass, name: text.trim() };
}
/** what a chord is called in this key; the bass is named when it is not the root */
export const chordName = (c, key) => `${letter(c.root, key)}${c.kind}${c.bass !== undefined && c.bass !== c.root ? `/${letter(c.bass, key)}` : ''}`;

/**
 * The chords of a song: [{at, len, name, root, kind, pcs: Set, bass, sure}], in beats, at least one entry per bar, more where the harmony changes inside it.
 * name null: nothing pitched sounds there. sure: 0 to 1.
 */
export function chordsOf(p) {
  let out = known.get(p); if (out) return out; const key = parseKey(p.key), end = lengthOf(p), n = Math.max(Math.round(end), 1), sum = Array.from({ length: n }, () => new Float64Array(12)), low = Array.from({ length: n }, () => new Float64Array(12)), deep = new Array(n).fill(200);
  for (const t of p.tracks) {
    const w = WEIGHT[t.role] ?? 0; if (!w || t.kind !== 'notes' || t.mute) continue;
    for (const s of sounding(p, t.id)) {
      const z = Math.min(s.t + Math.max(Math.min(s.m.l, s.c.t + s.c.len - s.t), 0.1), end), g = Math.min((s.m.v ?? 1) * (s.c.g ?? 1), 1.5) * w, pc = mod(Math.round(s.n), 12);
      for (let b = Math.max(Math.floor(s.t + 0.06), 0); b < z - 0.05 && b < n; b++) { const share = Math.min(z, b + 1) - Math.max(s.t, b); if (share <= 0) continue; sum[b][pc] += share * g; if (s.n < deep[b] - 0.5) { deep[b] = s.n; low[b].fill(0); } if (Math.abs(s.n - deep[b]) < 0.5) low[b][pc] += share; }
    }
  }
  // the likeliest row of chords: how well each fits its beat, and what a change costs, least at a bar line
  const total = sum.map(c => c.reduce((a, x) => a + x, 0)), fit = (b, c) => { if (total[b] < 0.05) return 0; let inside = 0, there = 0; for (const pc of c.pcs) { inside += sum[b][pc]; if (sum[b][pc] > total[b] * 0.06) there++; } const bass = low[b].indexOf(Math.max(...low[b])); return inside / total[b] * 1.6 - 0.6 * (1 - there / c.pcs.length) - c.cost + (bass === c.root ? 0.35 : c.pcs.includes(bass) ? 0.08 : -0.15) + (c.pcs.every(pc => key.pcs.has(pc)) ? 0.06 : 0); };
  const bar = p.bar, back = []; let best = null; for (let b = 0; b < n; b++) {
    const f = ALL.map(c => fit(b, c)), change = Math.abs(b / bar - Math.round(b / bar)) < EPS ? 0.25 : Math.abs(b / (bar / 2) - Math.round(b / (bar / 2))) < EPS ? 0.55 : 0.95;
    if (!best) { best = f; back.push(null); continue; } let top = 0; for (let i = 1; i < ALL.length; i++) if (best[i] > best[top]) top = i; const from = new Int16Array(ALL.length); best = f.map((v, i) => { const stay = best[i], go = best[top] - change; from[i] = stay >= go ? i : top; return v + Math.max(stay, go); }); back.push(from);
  }
  const row = new Array(n); let i = best.indexOf(Math.max(...best)); for (let b = n - 1; b >= 0; b--) { row[b] = i; if (back[b]) i = back[b][i]; }
  out = []; for (let b = 0; b < n; b++) {
    const quiet = total[b] < 0.05, c = ALL[row[b]], last = out.at(-1), start = Math.abs(b / bar - Math.round(b / bar)) < EPS;
    if (last && !start && (last.name === null) === quiet && (quiet || last.i === row[b])) { last.len++; for (let k = 0; k < 12; k++) last.low[k] += low[b][k]; last.sum += fit(b, c); continue; }
    out.push({ at: b, len: 1, i: row[b], name: quiet ? null : '', low: Float64Array.from(low[b]), sum: fit(b, c) });
  }
  out = out.map(e => { if (e.name === null) return { at: e.at, len: e.len, name: null, root: null, kind: '', pcs: new Set(), bass: null, sure: 0 }; const c = ALL[e.i], deep = e.low.indexOf(Math.max(...e.low)), bass = c.pcs.includes(deep) ? deep : c.root, r = { root: c.root, kind: c.kind, bass }; return { at: round(e.at), len: round(e.len), name: chordName(r, key), ...r, pcs: new Set(c.pcs), sure: Math.min(Math.max(e.sum / e.len / 2, 0), 1) }; });
  known.set(p, out); return out;
}
export const chordAt = (p, beat) => { const l = chordsOf(p); let a = 0, z = l.length; while (z - a > 1) { const m = (a + z) >> 1; if (l[m].at <= beat + EPS) a = m; else z = m; } return l[a] || null; };
