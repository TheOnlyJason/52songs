// Which chord sounds when, read from the notes of all pitched instruments. Pure functions.
// Every bar is heard on its own: what its instruments play, cut where the harmony changes. A bar that sounds like one heard before (in this song or in an earlier version of it) is
// not worked out again, so an edit costs only the bars it touches.
import { index, lengthOf, round } from '../model.js';
import { parseKey, spell, spellIn } from './keys.js';

const mod = (a, n) => ((a % n) + n) % n, EPS = 1e-4;
/** name, semitones above the root, how much less likely than a plain triad */
const KINDS = [['', [0, 4, 7], 0], ['m', [0, 3, 7], 0], ['5', [0, 7], 0.05], ['7', [0, 4, 7, 10], 0.04], ['maj7', [0, 4, 7, 11], 0.04], ['m7', [0, 3, 7, 10], 0.03], ['sus2', [0, 2, 7], 0.09], ['sus4', [0, 5, 7], 0.08], ['7sus4', [0, 5, 7, 10], 0.08],
  ['6', [0, 4, 7, 9], 0.1], ['m6', [0, 3, 7, 9], 0.1], ['add9', [0, 2, 4, 7], 0.08], ['madd9', [0, 2, 3, 7], 0.09], ['maj9', [0, 2, 4, 7, 11], 0.22], ['m9', [0, 2, 3, 7, 10], 0.22], ['9', [0, 2, 4, 7, 10], 0.22],
  ['dim', [0, 3, 6], 0.07], ['m7b5', [0, 3, 6, 10], 0.07], ['dim7', [0, 3, 6, 9], 0.12], ['aug', [0, 4, 8], 0.1], ['mmaj7', [0, 3, 7, 11], 0.12]];
const ALL = Array.from({ length: 12 }, (_, root) => KINDS.map(([kind, steps, cost]) => ({ root, kind, cost, size: steps.length, pcs: steps.map(s => mod(root + s, 12)), fifth: mod(root + 7, 12), mask: steps.reduce((m, s) => m | 1 << mod(root + s, 12), 0), plain: !/^(dim|aug|s)/.test(kind) }))).flat(), SCORE = new Float64Array(ALL.length), SUM = new Float64Array(12), A = new Float64Array(12), B = new Float64Array(12), C = new Float64Array(12), NONE = new Float64Array(12), POP = Uint8Array.from({ length: 4096 }, (_, x) => { let n = 0; for (; x; x &= x - 1) n++; return n; });
/** the chords a melody alone most likely stands on, by the step of their root */
const LIKELY = [0.12, 0, 0, 0, 0, 0.06, 0, 0.07, 0, 0, 0, 0];
/** how much an instrument says about the harmony; the melody only where nothing else tells */
const WEIGHT = { bass: 0.6, pad: 1, chords: 1, keys: 1, arp: 1, backing: 0.6, lead: 0.5 };
const ROLES = new Set([...Object.keys(WEIGHT), 'vocal', 'drums', 'perc', 'fx']), known = new WeakMap(), bars = new Map();

const ALIAS = [[/^(maj|M|major|Δ)$/, ''], [/^(min|mi|minor|-)$/, 'm'], [/^(M7|Δ7|ma7|Maj7|major7)$/, 'maj7'], [/^(min|mi|-)(?=\d|add|b)/, 'm'], [/^(M|Maj|ma)9$/, 'maj9'], [/^(o|°)/, 'dim'], [/^\+$/, 'aug'], [/^sus$/, 'sus4'], [/^(7sus|9sus4?|11)$/, '7sus4'], [/^ø7?$|^m7-5$|^m7♭5$/, 'm7b5'], [/^(add2|2)$/, 'add9'], [/^m?6\/9$/, '6'], [/^m(M7|\(maj7\)|Maj7)$/, 'mmaj7'], [/^(dom7|13|7alt|alt)$/, '7'], [/^(maj|M)(11|13)$/, 'maj9'], [/^m13$/, 'm9'], [/^7([#b♯♭+-](5|9|11|13))+$/, '7'], [/^m11$/, 'm7']];
/** 'F#m7' or 'A/C#' (what is more than the studio tells apart becomes the nearest kind: E7#9 is E7) -> {root, kind, pcs, bass, name}, or null */
export function readChord(text) {
  const m = /^\s*([A-Ga-g])([#b♯♭]?)\s*(.*?)\s*(?:\/\s*([A-Ga-g])([#b♯♭]?))?\s*$/.exec(text || ''); if (!m) return null; const pc = (l, a) => mod({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l.toUpperCase()] + (/[#♯]/.test(a) ? 1 : a ? -1 : 0), 12), sign = a => a ? /[#♯]/.test(a) ? '#' : 'b' : '';
  let kind = m[3].replace(/[\s,]+/g, '').replace(/^m\(maj7\)$/i, 'mmaj7').replace(/[()]/g, ''); for (const [re, to] of ALIAS) if (re.test(kind)) { kind = kind.replace(re, to); break; } const k = KINDS.find(x => x[0] === kind); if (!k) return null;
  const root = pc(m[1], m[2]), bass = m[4] ? pc(m[4], m[5]) : root; return { root, kind: k[0], pcs: new Set(k[1].map(s => mod(root + s, 12))), bass, name: `${m[1].toUpperCase()}${sign(m[2])}${k[0]}${m[4] && bass !== root ? `/${m[4].toUpperCase()}${sign(m[5])}` : ''}` };
}
/** what a chord is called in this key (parseKey); the bass is named when it is not the root */
export function chordName(c, key) {
  const root = spell(c.root, key); if (c.bass === undefined || c.bass === null || c.bass === c.root) return `${root}${c.kind}`; const steps = KINDS.find(k => k[0] === c.kind)?.[1] || [];
  return `${root}${c.kind}/${steps.includes(mod(c.bass - c.root, 12)) ? spellIn(c.bass, c.root, root, key) : spell(c.bass, key)}`;
}

/**
 * What the pitched instruments hold, slot by slot (a slot is a beat; the last one of a bar in 7/8 is shorter): {n, per: slots of a bar, len: their lengths, tones (accompaniment), low (its lowest notes), tune (melody), rich (1: more than a bass)}, 12 numbers for each slot.
 * Blocks that go on with their loop where the one before stops count as one: a held chord that was cut is still held.
 */
function profile(p) {
  const total = Math.max(Math.round(lengthOf(p) / p.bar), 1), per = Math.max(Math.ceil(p.bar - 0.01), 1), n = total * per, end = total * p.bar, tones = new Float64Array(n * 12), low = new Float64Array(n * 12), tune = new Float64Array(n * 12), deep = new Float64Array(n).fill(999), rich = new Uint8Array(n), x = index(p), last = p.bar - per + 1;
  for (const t of p.tracks) {
    const own = p.brain?.parts?.[t.id], role = ROLES.has(own) ? own : ROLES.has(t.role) ? t.role : 'keys'; if (t.kind !== 'notes' || t.mute || ['fx', 'drums', 'perc'].includes(role)) continue; const notes = [], lane = x.lanes.get(t.id) || []; let prev = null;
    for (const c of lane) {
      if (c.mute) continue; const q = x.pats.get(c.p), off = c.off || 0, up = (c.tr || 0) + (t.tr || 0), g = Math.min(c.g ?? 1, 1.5), goes = prev && prev.p === c.p && (prev.tr || 0) === (c.tr || 0) && Math.abs(prev.t + prev.len - c.t) < EPS && Math.abs(mod((prev.off || 0) + prev.len - off + q.len / 2, q.len) - q.len / 2) < EPS;
      for (let k = Math.floor(off / q.len + EPS) - (goes ? 1 : 0); k * q.len - off < c.len - EPS; k++) for (const m of q.notes) {
        if (m.t > q.len - EPS) continue; const rel = k * q.len - off + m.t; if (rel > c.len - EPS || (rel < -EPS && (!goes || rel + m.l < 0.05))) continue;
        const a = c.t + Math.max(rel, 0), z = Math.min(c.t + rel + Math.max(m.l, 0.25), c.t + Math.max(c.len, 0.25), end), v = Math.min((m.v ?? 1) * g, 1.5); if (v > 0.02 && z > a) notes.push(a, z, m.n + up, v, rel < -EPS ? 1 : 0);   // the last: it began before this block
      }
      prev = c;
    }
    if (!notes.length) continue; const starts = new Set(); for (let i = 0; i < notes.length; i += 5) if (!notes[i + 4]) starts.add(Math.round(notes[i] * 24)); const poly = notes.length / 5 / Math.max(starts.size, 1), w0 = role === 'keys' && poly < 1.2 ? lineOf(notes) : role, melody = w0 === 'vocal' || ((w0 === 'backing' || w0 === 'lead') && poly < 1.5), w = melody ? 1 : WEIGHT[w0] ?? 0.8, sums = new Map(), hits = new Uint8Array(n + 1);
    for (let i = 0; i < notes.length; i += 5) { if (notes[i + 4]) continue; const b = Math.floor((notes[i] + 0.06) / p.bar), s = b * per + Math.min(Math.floor(notes[i] + 0.06 - b * p.bar), per - 1); if (hits[s] < 9) hits[s]++; }
    for (let i = 0; i < notes.length; i += 5) {
      const a = notes[i], z = notes[i + 1], pitch = notes[i + 2], v = notes[i + 3], pc = mod(Math.round(pitch), 12); let bar = Math.floor((a + 0.06) / p.bar), k = Math.min(Math.floor(a + 0.06 - bar * p.bar), per - 1);   // a note that comes a hair early belongs to its beat
      for (let s = bar * per + k; s < n; s++) {
        bar = Math.floor(s / per); k = s - bar * per; const from = bar * p.bar + k, share = Math.min(z, from + (k === per - 1 ? last : 1)) - Math.max(a, from - 0.06); if (from > z - 0.05) break; if (share <= 0) continue;
        if (!melody && (a < from - 0.06 || notes[i + 4]) && hits[s] && (poly < 1.5 ? s % per === 0 : (hits[s] > 1 || s % per === 0) && (z - from < 1.01 || (s % per === 0 && z - a < p.bar)))) break;   // what rings on while the instrument already plays the next chord
        const at = s * 12 + pc; if (melody) { tune[at] += share * v; continue; } if (w0 !== 'bass') rich[s] = 1; sums.set(at, Math.min((sums.get(at) || 0) + share * Math.sqrt(v) * (w0 === 'bass' && a > from + 0.06 ? 0.2 : 1), 1));   // a step of the bass between the beats leads on, it is not part of the chord
           // a chord doubled by three guitars is one chord
        if (pitch < deep[s] - 0.5) { deep[s] = pitch; low.fill(0, s * 12, s * 12 + 12); } if (Math.abs(pitch - deep[s]) < 0.5) low[at] += share;
      }
    }
    for (const [at, v] of sums) tones[at] += v * w;
  }
  return { n, per, last, tones, low, tune, rich };
}

/** single notes on an instrument that could be anything: a bass down there, a tune when it mostly goes in steps, else a broken chord */
function lineOf(notes) {
  let low = 0, steps = 0, moves = 0; const l = []; for (let i = 0; i < notes.length; i += 5) if (!notes[i + 4]) { l.push([notes[i], notes[i + 2]]); low += notes[i + 2]; } if (l.length < 3) return 'keys'; if (low / l.length < 46) return 'bass';
  l.sort((a, b) => a[0] - b[0]); for (let i = 1; i < l.length; i++) { const d = Math.abs(l[i][1] - l[i - 1][1]); if (d > 0.5) moves++; if (d > 0.5 && d < 2.5) steps++; } return moves > 2 && steps > moves * 0.55 ? 'lead' : 'keys';
}

/** the chord that fits these 12 weights best: {i, score, next: score of the best other chord, bass, thin: only a melody, many: how many different notes}. tones: what the accompaniment holds; tune: the melody; low: the bass; rich: false when only a bass plays; near: the chord before, which a melody alone goes on with */
function hear(tones, tune, low, key, { rich = true, near = -1 } = {}) {
  let a = 0, m = 0, l = 0, bass = -1; for (let i = 0; i < 12; i++) { a += tones[i]; m += tune[i]; l += low[i]; if (low[i] > (bass < 0 ? 0 : low[bass] + 1e-6)) bass = i; }
  const thin = a < 0.2 && m > a, u = thin ? 1 : Math.min(0.12 * a / Math.max(m, 1e-6), 0.12), sum = thin ? m : a + m * u, least = (thin ? m : a) * 0.06; let many = 0, there = 0, home = 0; for (let i = 0; i < 12; i++) { SUM[i] = (thin ? 0 : tones[i]) + tune[i] * u; if ((thin ? tune[i] : tones[i]) > least) { there |= 1 << i; many++; } if (key.pcs.has(i)) home |= 1 << i; }
  if (!rich && !thin && bass >= 0) there |= 1 << bass; const few = many > 2 && rich && !thin ? 2 : 1; let best = -1, over = false; for (let i = 0; i < ALL.length; i++) {
    const c = ALL[i], held = POP[c.mask & there]; SCORE[i] = -9; if (held < few) continue; const own = bass < 0 || c.mask >> bass & 1, all = (c.mask & there) === c.mask, diatonic = (c.mask & home) === c.mask;
    if (thin ? c.kind !== '' && c.kind !== 'm' : !rich && (c.size > 3 || c.kind[0] === 's' || c.root !== bass)) continue; if (c.kind === '5' && !all) continue;
    let s = 0; for (const pc of c.pcs) s += SUM[pc]; s /= sum;
    const slash = !own && many > 2 && c.size === 3 && all && c.plain; if (slash) s *= sum / Math.max(sum - (thin ? 0 : Math.min(low[bass] / l, 1) * tones[bass]), 1e-6);   // a triad over a bass note of its own: Cb/Db
    s = s * 1.6 - 0.6 * (1 - held / c.size) - c.cost + (bass === c.root ? 0.3 : own ? bass === c.fifth ? 0.07 : 0.1 : slash ? home >> bass & 1 ? 0.17 : 0.05 : -0.2) + (diatonic ? 0.06 : thin ? -0.25 : 0) - (many === 1 && c.root !== bass && !thin ? 0.3 : 0);
    if (thin) s += i === near ? 0.4 : LIKELY[(c.root - key.tonic + 12) % 12]; SCORE[i] = s; if (best < 0 || s > SCORE[best]) { best = i; over = slash; }
  }
  const b = ALL[best]; let next = -9; for (let i = 0; i < ALL.length; i++) if (SCORE[i] > next && !(ALL[i].root === b.root && ((ALL[i].mask & b.mask) === b.mask || (ALL[i].mask & b.mask) === ALL[i].mask))) next = SCORE[i];   // the same chord with another note on top is no rival
  return { i: best, score: SCORE[best], next, bass: over || (bass >= 0 && b.mask >> bass & 1) ? bass : b.root, thin, many };
}

/** the chords of one bar: [{k: first slot, n: how many, i, bass, sure}], i = -1 where nothing pitched sounds */
function barOf({ tones, tune, low, rich, per }, at, key, near) {
  const add = (from, k, n, o) => { o.fill(0); for (let s = k; s < k + n; s++) for (let i = 0; i < 12; i++) o[i] += from[(at + s) * 12 + i]; return o; }, any = (from, k) => { let x = 0; for (let i = 0; i < 12; i++) x += from[(at + k) * 12 + i]; return x; };
  const loud = Array.from({ length: per }, (_, k) => any(tones, k) > 0.05), out = [], half = per % 2 ? -1 : per / 2;
  if (!loud.includes(true)) {   // only a melody: one guess for the bar, when there is enough of it
    const t = add(tune, 0, per, A), sum = t.reduce((a, x) => a + x, 0), kinds = t.filter(x => x > sum * 0.06).length; if (sum < 0.9 || kinds < 2) return [{ k: 0, n: per, i: -1, bass: null, sure: 0, tune: sum > 0.05 }];
    const h = hear(NONE, t, NONE, key, { near }); return [{ k: 0, n: per, i: h.i, bass: ALL[h.i].root, sure: round(Math.min(0.15 + Math.max(h.score - h.next, 0) * 0.3, 0.35)) }];
  }
  // the bar cut into stretches: how well each fits its chord, and what a cut costs, least in the middle
  const shape = k => { let m = 0; for (let i = 0; i < 12; i++) m |= (tones[(at + k) * 12 + i] > 0.03 ? 1 : 0) << i | (low[(at + k) * 12 + i] > 0.03 ? 4096 : 0) << i; return m; }, even = loud.every((x, k) => x && shape(k) === shape(0));
  const step = even ? per : per > 8 ? 2 : 1, best = [{ s: 0, from: null }]; for (let z = step; z <= per; z = z < per ? Math.min(z + step, per) : per + 1) { best[z] = null; for (let a = 0; a < z; a += step) { if (!best[a]) continue; const l = add(low, a, z - a, C); if (loud[a]) for (let i = 0; i < 12; i++) if (low[(at + a) * 12 + i] > 0) l[i] += 0.5;   // the bass on the first beat of a stretch says most
      const t = add(tones, a, z - a, A), quiet = !loud.slice(a, z).includes(true), h = quiet ? null : hear(t, add(tune, a, z - a, B), l, key, { rich: rich.subarray(at + a, at + z).includes(1) }), len = (z - a) / per, v = best[a].s + (quiet ? 0.5 * len : h.score * len) - (a === 0 ? 0 : (a === half ? 0.09 : 0.2) + (h && h.many < 2 ? 0.12 : 0)); if (!best[z] || v > best[z].s + 1e-9) best[z] = { s: v, from: a, h }; } }
  for (let z = per; z > 0; z = best[z].from) { const { from, h } = best[z]; out.unshift(h ? { k: from, n: z - from, i: h.i, bass: h.bass, sure: round(Math.min(Math.max(Math.min(h.score / 1.7, 1) * 0.55 + Math.min(Math.max(h.score - h.next, 0) / 0.35, 1) * 0.45, 0.05), 1) * (h.many < 2 || (h.bass !== ALL[h.i].root && !(ALL[h.i].mask >> h.bass & 1) && !key.pcs.has(h.bass)) ? 0.6 : 1)) } : { k: from, n: z - from, i: -1, bass: null, sure: 0 }); }
  return out;
}

/** the chords of one bar as the person writes them, 'Am7' or 'C G/B' (they share the bar evenly): 1 to 4 chords, or null */
export function readChords(text) { const one = readChord(text); if (one) return [one]; const l = String(text ?? '').trim().split(/[\s,|]+/).map(readChord); return l.length > 1 && l.length <= 4 && l.every(Boolean) ? l : null; }
/** a bar that the person has named: {i: section, k: copy, n: bar in it (from 0)} -> its key in project.brain.chords, which stays right when sections are moved or copied */
export const placeOf = (p, bar) => { const at = (bar - 1) * p.bar, s = p.sections.findLast(x => x.t <= at + EPS && at < x.t + x.len - EPS); return s ? `${s.i ?? p.sections.indexOf(s)}/${s.k || 0}:${Math.round((at - s.t) / p.bar)}` : String(bar); };
/** what the person says about the chord of a bar, or undefined. A copy of a section knows what was said about the section; '' there: not in this copy */
export function said(p, bar) { const all = p.brain?.chords; if (!all) return undefined; const k = placeOf(p, bar); return all[k] ?? all[k.replace(/\/\d+:/, '/0:')] ?? all[bar]; }

/**
 * The chords of a song: [{at, len, name, root, kind, pcs: Set, bass, sure, full: Set, by?}], in beats, at least one entry per bar, more where the harmony changes inside it.
 * name null: no harmony sounds there. sure: 0 to 1; below 0.4 it is a guess from very little (a melody alone). full: the notes of the chord with the third that the key gives a chord without one. by 'you': the person said so.
 */
export function chordsOf(p) {
  let out = known.get(p); if (out) return out; const key = parseKey(p.key), f = profile(p), { per } = f, total = f.n / per, seed = [...(p.key || '')].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 5381); let near = -1; out = []; if (bars.size > 6000) bars.clear();
  for (let b = 0; b < total; b++) {
    const at = b * f.per, own = readChords(said(p, b + 1)); if (own) { own.forEach((c, k) => out.push({ at: round((b + k / own.length) * p.bar), len: round(p.bar / own.length), ...c, sure: 1, full: fill(c, key), by: 'you' })); continue; }
    // what the bar sounds like, as one number
    let held = false, u = seed, v = per * 7919; for (const x of [f.tones, f.low, f.tune]) for (let i = at * 12, z = i + per * 12; i < z; i++) { const q = x[i] ? Math.round(x[i] * 100) + 1 : 0; if (q && x === f.tones) held = true; u = Math.imul(u ^ q, 16777619); v = Math.imul(v, 33) + q ^ v >>> 17; }
    for (let k = 0; k < per; k++) u = Math.imul(u ^ (held ? f.rich[at + k] : 0), 16777619); if (!held) v = v * 31 + near | 0; const mark = (u >>> 0) * 2097152 + (v >>> 11); let l = bars.get(mark); if (!l) bars.set(mark, l = barOf(f, at, key, near)); near = held ? l.at(-1).i : -1;
    for (const e of l) { const start = round(b * p.bar + e.k), len = round((e.k + e.n === f.per ? (b + 1) * p.bar : start + e.n) - start); if (e.i < 0) { out.push({ at: start, len, name: null, root: null, kind: '', pcs: new Set(), bass: null, sure: 0, full: new Set() }); continue; }
      const c = ALL[e.i], r = { root: c.root, kind: c.kind, bass: e.bass, pcs: new Set(c.pcs) }, prev = out.at(-1), name = chordName(r, key); if (e.k && prev && (prev.name === name || (prev.root === c.root && prev.bass === e.bass && c.kind === '5' && prev.kind.length < 2))) { prev.len = round(prev.len + len); continue; } out.push({ at: start, len, name, ...r, sure: e.sure, full: fill(r, key) }); }
  }
  known.set(p, out); return out;
}
const fill = (c, key) => { const s = new Set(c.pcs); if (c.kind === '5') s.add(key.pcs.has(mod(c.root + 3, 12)) && !key.pcs.has(mod(c.root + 4, 12)) ? mod(c.root + 3, 12) : mod(c.root + 4, 12)); return s; };
export const chordAt = (p, beat) => { const l = chordsOf(p); let a = 0, z = l.length; while (z - a > 1) { const m = (a + z) >> 1; if (l[m].at <= beat + EPS) a = m; else z = m; } return l[a] || null; };
