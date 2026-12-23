// How an instrument can play its loop differently. A way of playing takes the notes of a section and gives others: fewer, held, broken up, an octave
// away, answering. Everything stays in the key and on the grid of the song. Pure functions.
//   notes: [{t: beats from the section's beginning, n, l, v, x: voice, u: effect, w?: syllable, run?}]     x: {S: the section, T: the instrument in the take, M: the take, len, bar, chord(t), key}
import { inKey, stepInKey } from '../theory.js';
import { layerEnvelope } from '../compile.js';
import { rowOf, round } from '../model.js';
import { EPS, mod } from './cast.js';

const near = (a, b, by = 0.04) => Math.abs(a - b) < by, byTime = l => [...l].sort((a, b) => a.t - b.t || a.n - b.n);
/** hits: the notes that start together */
export function hitsOf(notes) { const out = []; for (const m of byTime(notes)) { const h = out.at(-1); if (h && near(h.t, m.t)) h.notes.push(m); else out.push({ t: m.t, notes: [m] }); } return out; }
const barOf = (t, bar) => Math.floor(t / bar + 0.005), inBar = (t, bar) => Math.max(t - barOf(t, bar) * bar, 0);
/** beats of the bar that carry it: 1 and 3 in 4/4, 1 and 4 (counts) in 6/8, 1 in 3/4 */
export const pulses = M => M.compound ? Array.from({ length: Math.round(M.bar) }, (_, i) => i) : M.bar % 2 === 0 && M.bar >= 4 ? Array.from({ length: M.bar / 2 }, (_, i) => i * 2) : [0];
const eighth = M => M.compound ? 1 / 3 : 1 / 2, sixteenth = M => eighth(M) / 2;
const onBeat = (t, by = 0.04) => near(t, Math.round(t), by);
/** can this sound be held? A sample that rings out by itself cannot */
const holds = (T, m) => { const v = T.track.voices[m.x || 0]; return v.layers.some(la => la.m === 's' || la.m === 'r') && v.layers.every(la => { const e = layerEnvelope(la, v, 4); return la.y[0] === '*' || (e.sustain || 0) + (e.release ?? 1) + (e.attack || 0) > 1; }); };
const softer = f => l => l.map(m => ({ ...m, v: round(m.v * f) })), up = by => l => l.map(m => ({ ...m, n: m.n + by }));
/** the pitch nearest to n whose name is allowed */
function nearest(n, ok) { for (let d = 0; d < 12; d++) { if (ok(Math.round(n) - d)) return Math.round(n) - d; if (ok(Math.round(n) + d)) return Math.round(n) + d; } return Math.round(n); }
const chordTone = (x, t, n) => { const c = x.chord(t), pcs = c && [...c.pcs].filter(pc => x.key.pcs.has(pc)); return nearest(n, k => pcs && pcs.length > 1 ? pcs.includes(mod(k + x.tr, 12)) : inKey(k + x.tr, x.key)); };
const keyTone = (x, n) => nearest(n, k => inKey(k + x.tr, x.key));

/** the beat after this share of a section, at the beginning of four bars when the section is long enough for that */
export const whole = (x, share) => { const u = x.bars >= 8 ? 4 : 1; return x.bars < 4 ? x.len * share : Math.max(Math.ceil(x.bars * share / u - 0.01), 1) * u * x.bar; };
// ---------------------------------------------------------------- drums
const part = (x, m) => x.T.kit.part[rowOf(x.T.track, m)], only = (...parts) => (l, x) => l.filter(m => parts.includes(part(x, m)));
const hit = (x, kind, t, v, like) => { const { kit } = x.T, row = kit.rows(kind)[0]; if (row === undefined) return null; const old = x.T.notes.find(m => rowOf(x.T.track, m) === row), any = old || like || x.T.notes[0], i = old ? old.x : kit.voice(row); return { t: round(t), n: old ? old.n : 60, l: old ? old.l : x.T.track.voices[i].len || 0.25, v: round(v * (old ? usual(x, row) : 1)), x: i, u: any?.u ?? -1, ...(any?.run === undefined ? {} : { run: any.run }) }; };
const usual = (x, row) => { const l = x.T.notes.filter(m => rowOf(x.T.track, m) === row).map(m => m.v).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 1; };
const add = (l, ...more) => byTime([...l, ...more.filter(m => m && !l.some(k => near(k.t, m.t) && k.x === m.x))]);
/** what beats of a snare keep time when it plays half as often */
const backbeat = M => M.compound ? Math.floor(M.bar / 2) : M.bar === 3 ? 2 : M.bar / 2;
/** loud hits on the beats, the ones between them half as loud: a hi-hat that breathes */
const breathing = (x, m) => ({ ...m, v: round(m.v * (onBeat(inBar(m.t, x.bar)) ? 1 : 0.72)) });

const DRUM = {
  /** a verse: kick and snare in their place, a quiet hi-hat, nothing that rings */
  light(l, x) {
    const { M, bar } = x, main = pulses(M), snares = l.filter(m => part(x, m) === 'snare').length / x.bars, kicks = l.filter(m => part(x, m) === 'kick').length / x.bars, double = snares > 3.2, keep = [], hats = l.some(m => part(x, m) === 'hat'), has = x.T.kit.has('hat'); let twice = 0;
    for (const m of l) {
      const k = part(x, m), t = inBar(m.t, bar);
      if (k === 'kick') { if (kicks <= 2.5 || main.some(b => near(t, b)) || (kicks < 4 && t > bar / 2)) keep.push(m); }
      else if (k === 'snare') { if (!double) keep.push(m); }
      else if (k === 'hat') { if (near(mod(t / eighth(M), 1), 0, 0.1) || near(mod(t / eighth(M), 1), 1, 0.1)) keep.push(breathing(x, { ...m, v: m.v * 0.85 })); }
      else if (k === 'open' && !hats && has) twice++;
      else if (k === 'perc' && !hats && !has) keep.push(breathing(x, m));
    }
    const more = []; for (let b = 0; b < x.bars; b++) { if (double) more.push(hit(x, 'snare', b * bar + backbeat(M), 1.05)); if (twice) for (let s = 0; s < bar - EPS; s += eighth(M)) more.push(hit(x, 'hat', b * bar + s, onBeat(s) ? 0.8 : 0.55)); }
    return add(keep, ...more);
  },
  /** half as fast: kick on one, snare in the middle, room above */
  half(l, x) { const { M, bar } = x, out = [], shaker = l.filter(m => ['perc', 'hat'].includes(part(x, m)) && onBeat(inBar(m.t, bar))).map(m => ({ ...m, v: round(m.v * 0.7) })); for (let b = 0; b < x.bars; b++) { out.push(hit(x, 'kick', b * bar, 1), hit(x, 'snare', b * bar + backbeat(M), 1)); if (b % 2 && !M.compound && bar >= 4) out.push(hit(x, 'kick', b * bar + backbeat(M) + 1.5, 0.75)); } return add(shaker, ...out); },
  /** only what ticks: hi-hat, shaker, sticks */
  hats(l, x) { let out = l.filter(m => ['hat', 'perc'].includes(part(x, m))).map(m => breathing(x, { ...m, v: m.v * 0.8 })); if (!out.length && x.T.kit.has('hat')) for (let t = 0; t < x.len - EPS; t += eighth(x.M)) out.push(hit(x, 'hat', t, onBeat(t) ? 0.75 : 0.5)); if (!out.length) out = l.filter(m => part(x, m) === 'open').map(m => ({ ...m, v: round(m.v * 0.6) })); return out.length ? byTime(out) : softer(0.6)(l.filter(m => part(x, m) === 'snare')); },
  /** the kick alone, to mix in and to dance to */
  kick(l, x) { const own = only('kick')(l, x); return own.length || x.M.has('kick') ? own : DRUM.hats(l, x); },
  /** the kick alone, then the hi-hats, then the snare; and the way back */
  grow: (l, x) => l.filter(m => { const k = part(x, m); return k === 'kick' || (['hat', 'perc'].includes(k) && m.t >= whole(x, 0.25) - EPS) || (k !== 'crash' && m.t >= whole(x, 0.5) - EPS); }),
  shed: (l, x) => l.filter(m => { const k = part(x, m); return k === 'kick' || (['hat', 'perc'].includes(k) && m.t < whole(x, 0.75) - EPS) || (k !== 'crash' && m.t < whole(x, 0.5) - EPS); }),
  nokick: (l, x) => l.filter(m => part(x, m) !== 'kick'),
  /** the hook: everything, cymbals open, a crash where it begins */
  open(l, x) {
    const { M, bar } = x, out = [...l], rings = l.some(m => part(x, m) === 'open'); if (!M.has('open') && x.T.kit.has('hat') && x.T.part === 'drums') { const e = sixteenth(M), rate = l.filter(m => part(x, m) === 'hat').length / x.bars; if (rate && rate <= bar / eighth(M) + 0.5) for (let t = 0; t < x.len - EPS; t = round(t + e)) if (!l.some(m => part(x, m) === 'hat' && near(m.t, t))) out.push(hit(x, 'hat', t, onBeat(t) ? 0.6 : 0.42)); }   // no open hi-hat: the closed one runs through
    if (!rings && x.T.kit.has('open')) for (let b = 0; b < x.bars; b++) for (let k = 0; k < bar - EPS; k++) out.push(M.compound ? (k % 2 ? hit(x, 'open', b * bar + k + 2 / 3, 0.7) : null) : hit(x, 'open', b * bar + k + 0.5, 0.75));
    return DRUM.crash(byTime(out.filter(Boolean)), x);
  },
  crash: (l, x) => { const spots = [0]; if (x.bars >= 16) spots.push(Math.floor(x.bars / 2) * x.bar); return add(l, ...spots.map(t => hit(x, 'crash', t, 1))); },
  /** a build-up: kicks and snares come closer and closer */
  build(l, x) {
    const { M, len } = x, out = [], steps = M.compound ? [1, 1, 1 / 3, 1 / 6] : [1, 1, 0.5, 0.25], shape = t => { const f = t / len; return steps[f < 0.5 ? 0 : f < 0.75 ? 2 : 3]; }, who = x.T.kit.has('snare') ? 'snare' : M.has('snare') ? null : x.T.kit.has('hat') ? 'hat' : 'perc';   // the snare may be an instrument of its own
    if (who) for (let t = 0; t < len - EPS; t = round(t + shape(t))) out.push(hit(x, who, t, 0.4 + 0.7 * t / len)); for (let t = 0; t < len * 0.75 - EPS; t++) out.push(hit(x, 'kick', t, 0.85)); return add(l.filter(m => part(x, m) === 'hat' && m.t < len / 2).map(m => ({ ...m, v: round(m.v * 0.7) })), ...out);
  },
  /** goes on as it is, and the snare gathers speed towards the end */
  lift(l, x) { const from = x.len / 2, base = DRUM.light(l, x).filter(m => m.t < from || part(x, m) !== 'snare'), tail = DRUM.build(l, { ...x, len: x.len }).filter(m => m.t >= from - EPS && part(x, m) !== 'kick'); return add(base, ...tail); },
};
/** something small that is different in every fourth bar when a beat only repeats itself */
export function stir(l, x) {
  if (x.T.part !== 'drums' || x.bars < 8 || (x.S.with?.[x.T.id] || []).some(w => ['build', 'lift', 'kick', 'grow', 'shed', 'hats', 'half'].includes(w))) return l; const { bar, M } = x, sign = b => l.filter(m => barOf(m.t, bar) === b).map(m => `${inBar(m.t, bar).toFixed(2)} ${m.x}`).join(); let out = l;
  for (let b = 3, k = x.S.n || 0; b < x.bars - 1; b += 4, k++) { if (sign(b) !== sign(b - 1) || !sign(b)) continue; const e = eighth(M), at = b * bar; out = k % 3 === 0 ? add(out, hit(x, 'snare', at + bar - e / 2, 0.45)) : k % 3 === 1 ? add(out, hit(x, 'kick', at + bar - e, 0.8)) : add(out.filter(m => !(part(x, m) === 'hat' && near(m.t, at + bar - e))), hit(x, 'open', at + bar - e, 0.7) || hit(x, 'hat', at + bar - e / 2, 0.6)); }
  return out;
}

// ---------------------------------------------------------------- chords
const same = (a, b) => a.map(m => m.n).sort().join() === b.map(m => m.n).sort().join();
/** the full chord of every half bar: [{t, notes}] where it changes */
function voicings(l, x) {
  const out = [], hits = hitsOf(l), step = x.bar >= 4 ? x.bar / 2 : x.bar; for (let t = 0; t < x.len - EPS; t += step) { const own = hits.filter(h => h.t >= t - 0.05 && h.t < t + step - 0.05); if (!own.length) { if (x.bar >= 4 && out.length && mod(t, x.bar) > EPS) continue; out.push({ t, notes: [] }); continue; } const most = Math.max(...own.map(h => h.notes.length)), pick = own.find(h => h.notes.length === most); let notes = pick.notes; if (most < 3) { const seen = new Map(); for (const h of own) for (const m of h.notes) if (!seen.has(m.n)) seen.set(m.n, m); notes = [...seen.values()].slice(0, 4); } const last = out.at(-1); if (last && last.notes.length && same(last.notes, notes) && mod(t, x.bar) > EPS) continue; out.push({ t: round(t), notes }); }
  return out.map((v, i) => ({ ...v, len: (out[i + 1]?.t ?? x.len) - v.t })).filter(v => v.notes.length);
}
const CHORDS = {
  /** one long chord instead of many short ones */
  held: (l, x) => { const rate = hitsOf(l).length / x.bars; if (rate <= 1.3) return l; return voicings(l, x).flatMap(v => v.notes.flatMap(m => holds(x.T, m) ? [{ ...m, t: v.t, l: round(v.len * 0.96) }] : [{ ...m, t: v.t }])); },
  /** a few touches in the bar instead of all of them */
  thin(l, x) {
    const hits = hitsOf(l), { M, bar } = x; if (hits.length / x.bars <= 3.5) return hits.flatMap(h => h.notes.length > 2 ? h.notes.slice(1) : h.notes); const spots = M.compound ? pulses(M) : bar === 4 ? [0, 1.5, 3] : bar % 1 ? [0] : Array.from({ length: bar }, (_, i) => i);
    const kept = hits.filter(h => spots.some(s => near(inBar(h.t, bar), s))), base = kept.length >= x.bars ? kept : hits.filter(h => onBeat(inBar(h.t, bar))); return base.flatMap(h => h.notes.map(m => ({ ...m, l: Math.min(m.l, 1) })));
  },
  /** the notes of the chord one after the other */
  broken(l, x) {
    const v = voicings(l, x); if (!v.length || Math.max(...v.map(c => c.notes.length)) < 3) return CHORDS.thin(l, x); const s = Math.max(...x.T.track.voices.map(k => k.layers[0].a.attack || 0)) > 0.2 ? 1 : eighth(x.M), out = []; for (const c of v) { const own = byTime(c.notes.map(m => ({ ...m, t: 0 }))); for (let k = 0; own.length < 4 && k < 4; k++) { const m = own[k]; if (m && !own.some(o => o.n === m.n + 12)) own.push({ ...m, n: m.n + 12 }); } own.sort((a, b) => a.n - b.n); const way = x.M.compound ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 3, 1, 2, 3, 2], n = own.length, mild = Math.min(...own.map(m => m.v)); for (let k = 0; k * s < c.len - EPS; k++) { const j = way[k % way.length], m = own[j % n]; out.push({ ...m, t: round(c.t + k * s), l: Math.min(round(s * 1.4), m.l > s ? 9 : m.l), v: round(mild * (k % (x.M.compound ? 3 : 4) ? 0.95 : 1.2)) }); } } return out;
  },
  /** struck again on every beat, with the lowest note an octave below: chords that carry a chorus alone */
  drive(l, x) { if (hitsOf(l).length / x.bars > 2.5) return l; const s = x.M.compound ? 1 / 3 : 1; return byTime(voicings(l, x).flatMap(v => { const own = byTime(v.notes.map(m => ({ ...m, t: 0 }))), out = []; for (let k = 0; k * s < v.len - EPS; k++) { const strong = !(k % (x.M.compound ? 3 : 2)); for (const m of x.M.compound && !strong ? own.slice(-2) : own) out.push({ ...m, t: round(v.t + k * s), l: round(s * 0.95), v: round(m.v * (strong ? 1.1 : 0.85)) }); } if (own[0].n >= 45) out.push({ ...own[0], t: v.t, n: own[0].n - 12, l: round(v.len * 0.95) }); return out; })); },
  high: l => l.length && Math.max(...l.map(m => m.n)) <= 76 ? softer(0.85)(up(12)(l)) : l,
  /** also an octave higher */
  wide: l => { const top = Math.max(...l.map(m => m.n)); return top > 84 ? l : byTime([...l, ...hitsOf(l).flatMap(h => h.notes.slice(-2).map(m => ({ ...m, n: m.n + 12, v: round(m.v * 0.55) })))]); },
};
// ---------------------------------------------------------------- bass
const BASS = {
  /** holds back: the first note of each harmony, long */
  held(l, x) { const hits = hitsOf(l), out = [], main = pulses(x.M); if (hits.length / x.bars <= 1.3) return l; for (const h of hits) { const m = h.notes[0], t = inBar(h.t, x.bar), last = out.at(-1); if (t < 0.05 || (main.some(b => near(b, t)) && last && mod(last.n - m.n, 12)) || !last || barOf(last.t, x.bar) !== barOf(h.t, x.bar)) out.push(m); } for (let i = 0; i < out.length; i++) { const m = out[i], b = barOf(m.t, x.bar) * x.bar; if (m.t - b < 0.8 && m.t - b > 0.05 && holds(x.T, m)) out[i] = { ...m, t: b }; }   // an off-beat line stands on the beat now
    return out.map((m, i) => ({ ...m, v: round((m.v ?? 1) * 0.72), l: holds(x.T, m) ? round(Math.max(Math.min((out[i + 1]?.t ?? x.len) - m.t, x.bar) * 0.94, 0.1)) : m.l })); },   // a held note carries more than a struck one: softer
  /** only on the beats that carry the bar */
  simple(l, x) { const hits = hitsOf(l); if (hits.length / x.bars <= 3) return l; const main = pulses(x.M), kept = hits.filter(h => main.some(b => near(b, inBar(h.t, x.bar))) || (!x.M.compound && x.bar === 4 && near(inBar(h.t, x.bar), 3.5))); return kept.filter(h => main.some(b => near(b, inBar(h.t, x.bar)))).length >= x.bars * main.length * 0.6 ? kept.map((h, i) => { const m = h.notes[0], gap = (kept[i + 1]?.t ?? x.len) - m.t; return { ...m, l: holds(x.T, m) ? round(Math.max(m.l, Math.min(gap * 0.55, 1.2))) : m.l }; }) : l; },
  /** jumps an octave between the beats */
  octaves(l, x) { const hits = hitsOf(l); if (hits.length / x.bars < 2.5) return l; if (hits.length / x.bars < 5) return l.map(m => { const h = hits.findLast(k => barOf(k.t, x.bar) === barOf(m.t, x.bar)); return near(h.t, m.t) && !near(inBar(m.t, x.bar), 0) && m.n + 12 <= 57 ? { ...m, n: m.n + 12, v: round(m.v * 0.9) } : m; }); return hits.map(h => { const m = h.notes[0]; return onBeat(inBar(m.t, x.bar)) || m.n + 12 > 57 ? m : { ...m, n: m.n + 12, v: round(m.v * 0.9) }; }); },
};
// ---------------------------------------------------------------- melody
const bare = l => l.map(({ w, ...m }) => m);
/** a line that belongs to one breath */
export function phrases(l, x) { const out = []; for (const m of byTime(l)) { const p = out.at(-1), last = p?.at(-1); if (p && m.t - (last.t + Math.min(last.l, 2)) < (x.M.compound ? 0.6 : 0.95) && m.t - p[0].t < 4 * x.bar) p.push(m); else out.push([m]); } return out; }
const MELODY = {
  /** the first line, then silence: a promise */
  tease(l, x) { const four = Math.min(x.M.bars, 4) * x.bar, cut = Math.max(four / 2, x.bar); return bare(l).filter(m => m.t < 0 || mod(m.t + EPS, four) < cut); },
  /** waits, and answers at the end of each four bars */
  answer(l, x) { const four = (x.M.bars >= 4 ? 4 : 2) * x.bar, own = bare(l).filter(m => m.t >= 0 && mod(m.t + EPS, four) >= four / 2); return own.length ? own : bare(l).filter(m => m.t >= 0 && mod(m.t + EPS, four) >= four / 4); },
  /** the same rhythm, calmer and lower: another tune that belongs to this one */
  verse(l, x) {
    if (!l.length) return l; const mean = l.reduce((s, m) => s + m.n, 0) / l.length, base = mean - (mean + x.tr - 5 >= 57 ? 5 : mean + x.tr > 79 ? 7 : 1), lines = phrases(bare(l), x), way = x.S.n % 2 ? -1 : 1; let last = null;   // the second verse goes down where the first goes up
    return lines.flatMap((line, k) => line.filter((m, i) => line.length < 5 || i === 0 || i === line.length - 1 || onBeat(m.t, 0.05) || m.l > 0.6 || (i + k) % 3).map((m, i, own) => {
      const strong = onBeat(m.t) || m.l >= 1 || i === own.length - 1, lean = x.S.n % 2 ? 1 : -1; let n = base + (m.n - mean) * 0.5 * way + (i ? 0 : lean * 1.5) + (k % 2 ? 1 : -1); n = strong ? chordTone(x, m.t, n) : keyTone(x, n); const moved = i ? Math.sign(m.n - own[i - 1].n) * way : 0; if (n === last && moved) { if (strong) { const find = d => { for (let k = 1; k < 8; k++) if (chordTone(x, m.t, n + d * k) === n + d * k) return n + d * k; return n; }, a = find(moved); n = Math.abs(a - base) <= 9 ? a : find(-moved); } else n = stepInKey(n + x.tr, moved, x.key) - x.tr; } last = n; const next = own[i + 1]; return { ...m, n, v: round(m.v * 0.92), l: next && next.t - m.t < 2 ? round(Math.max(m.l, (next.t - m.t) * 0.9)) : m.l };
    }));
  },
  /** only the notes that matter, longer */
  sparse(l, x) { const own = bare(l).filter(m => onBeat(m.t) && (m.l >= 0.9 || pulses(x.M).some(b => near(b, inBar(m.t, x.bar))))); const kept = own.length >= x.bars / 2 ? own : bare(l); return kept.map((m, i) => ({ ...m, l: holds(x.T, m) ? round(Math.min(Math.max((kept[i + 1]?.t ?? x.len) - m.t, 0.2) * 0.94, Math.max(m.l, x.bar / 2))) : m.l })); },
  low: l => l.length && l.reduce((s, m) => s + m.n, 0) / l.length >= 60 ? up(-12)(bare(l)) : bare(l),
  high: l => l.length && Math.max(...l.map(m => m.n)) <= 84 ? softer(0.8)(up(12)(bare(l))) : bare(l),
  /** a second voice below */
  double(l, x) {
    if (hitsOf(l).length < l.length * 0.8) return l; return byTime([...l, ...bare(l).filter(m => m.l >= 0.3).map(m => { const n = m.n + x.tr, c = x.chord(m.t), ok = k => inKey(k, x.key), fits = k => c && c.pcs.has(mod(k, 12)), d = c ? [3, 4, 5, 8, 9].find(k => fits(n - k)) : [3, 4].find(k => ok(n - k)); return d && inKey(n, x.key) ? { ...m, n: m.n - d, v: round(m.v * 0.5) } : null; }).filter(Boolean)]);
  },
};
/** the last line of a melody that comes round again ends differently: on another note of the chord */
export function turn(l, x) {
  const T = x.T, round_ = x.M.bars * x.bar; if (T.part !== 'melody' || x.len < 2 * round_ - EPS || hitsOf(l).length < l.length * 0.8) return l; const last = phrases(l.filter(m => m.t >= x.len - round_ / 2), x).at(-1), m = last?.at(-1); if (!m || last.length < 3 || m.l < 0.4) return l;
  const n = [stepInKey(m.n + x.tr, 2, x.key), stepInKey(m.n + x.tr, 4, x.key), stepInKey(m.n + x.tr, 3, x.key)].map(k => k - x.tr).find(k => chordTone(x, m.t, k) === k); return n && n - m.n <= 7 && n + x.tr <= 88 ? l.map(k => k === m ? { ...m, n } : k) : l;
}

const BY = { drums: DRUM, perc: DRUM, bass: BASS, chords: CHORDS, pad: CHORDS, melody: MELODY, counter: MELODY, backing: MELODY };
const ALL = { quiet: softer(0.72), soft: softer(0.85), late: (l, x) => l.filter(m => m.t >= whole(x, 0.5) - EPS), early: (l, x) => l.filter(m => m.t < whole(x, 0.5) - EPS), fadein: (l, x) => l.map(m => ({ ...m, v: round(m.v * (0.25 + 0.75 * Math.max(m.t, 0) / x.len)) })), fadeout: (l, x) => l.map(m => ({ ...m, v: round(m.v * (1 - 0.8 * Math.max(m.t, 0) / x.len)) })) };
/** names of the ways of playing, for people. muffled is an effect (build.js) */
export const WAYS = { light: 'lighter', half: 'half time', hats: 'only hi-hats and shakers', kick: 'only the kick', grow: 'kick first, then the rest', shed: 'the kick stays longest', nokick: 'without the kick', open: 'opens up', crash: 'with a crash', build: 'builds up', lift: 'gathers speed', held: 'long notes', thin: 'fewer notes', broken: 'broken chords', drive: 'on every beat', wide: 'wider', simple: 'holds back', octaves: 'jumps octaves', tease: 'only a hint', answer: 'answers', verse: 'a calmer tune', sparse: 'only the main notes', low: 'an octave lower', high: 'an octave higher', double: 'with a second voice', quiet: 'quiet', soft: 'softer', late: 'from the middle on', early: 'only the first half', fadein: 'fades in', fadeout: 'fades out', muffled: 'opens slowly', dull: 'muffled' };
/** which of them this instrument can do; the plain way of playing is none of them */
export const waysOf = T => T.track.kind === 'audio' ? ['quiet', 'late', 'early', 'muffled', 'dull'] : [...Object.keys(T.part === 'fx' ? {} : BY[T.part] && (T.track.kind === 'drums') === (BY[T.part] === DRUM) ? BY[T.part] : T.track.kind === 'drums' ? DRUM : CHORDS), ...Object.keys(ALL), 'muffled', 'dull'];
/** the notes of a section, played these ways one after the other */
export function played(l, ways, x) { const can = new Set(waysOf(x.T)), own = x.T.track.kind === 'drums' ? DRUM : BY[x.T.part] && BY[x.T.part] !== DRUM ? BY[x.T.part] : CHORDS; for (const w of ways) if (can.has(w) && l.length) l = byTime((own[w] || ALL[w] || (k => k))(l, x)); return l; }

// ---------------------------------------------------------------- the end of a section
/** a drum fill in the last beats of a section; `big`: a whole bar */
export function fill(l, x, big, k = 0) {
  if (x.T.part !== 'drums') return l; const { M, bar, len } = x, kit = x.T.kit, long = big ? bar : M.compound || bar <= 3 ? 1 : 2, from = len - long, s = sixteenth(M), n = Math.round(long / s), out = l.filter(m => m.t < from - EPS || (['kick', 'perc'].includes(part(x, m)) && kit.has('snare') && !big));
  const toms = kit.rows('tom'), who = kit.has('snare') ? 'snare' : M.has('snare') ? 'none' : toms.length ? 'tom' : kit.has('hat') ? 'hat' : 'perc', shapes = M.compound ? ['x-xxxx', '--x-xx', 'x-x-xx'] : ['--x-xxxx', 'x--x-xxx', 'x-x-xxxx'], shape = shapes[k % shapes.length], more = [];
  for (let i = 0; i < n; i++) { if (shape[(i + shape.length * 8 - n % shape.length) % shape.length] !== 'x') continue; const f = i / n, m = hit(x, who, from + i * s, 0.6 + 0.5 * f); if (m && toms.length > 1 && f >= 0.5) { const row = toms[Math.min(Math.floor((f - 0.5) * 2 * toms.length), toms.length - 1)], own = x.T.notes.find(q => rowOf(x.T.track, q) === row); more.push({ ...m, x: own ? own.x : kit.voice(row), n: own ? own.n : 60, v: round(0.75 + 0.3 * f), l: 0.5 }); } else more.push(m); } return add(out, ...more);
}
/** the bass walks to the first note of what follows: the step below or above it, on the last half beat */
export function leadIn(l, x, target) { if (x.T.part !== 'bass' || target === undefined || !l.length) return l; const last = l.at(-1), e = eighth(x.M), at = round(x.len - e); if (last.n === target || last.t > at + 0.02) return l; const n = stepInKey(target + (x.T.track.tr || 0), last.n < target ? -1 : 1, x.key) - (x.T.track.tr || 0); const c = x.chord(at), here = mod(n + (x.T.track.tr || 0), 12); if (n === last.n || Math.abs(n - last.n) > 9 || (c && [1, 11].some(d => c.pcs.has(mod(here + d, 12)) && !x.key.pcs.has(mod(here + d, 12))))) return l; return [...l.map(m => m === last ? { ...m, l: round(Math.min(m.l, at - m.t)) } : m).filter(m => m.l > 0.04), { ...last, t: at, l: round(e * 0.9), n, v: round(last.v * 0.9) }]; }
/** silence before what follows. A melody that leads into it goes on */
export function hush(l, x, beats) { const at = x.len - beats; return l.filter(m => m.t < at - EPS).map(m => m.t + m.l > at && x.T.kit === null ? { ...m, l: round(Math.max(at - m.t, 0.05)) } : m); }
const third = c => c.pcs.has(mod(c.root + 4, 12)) || c.pcs.has(mod(c.root + 3, 12)) ? 1 : 0;
/** the last bar: everybody lands on the first beat and lets it ring */
export function ring(l, x) {
  const at = x.len - x.bar, { T, M } = x, before = l.filter(m => m.t < at - EPS).map(m => ['fx'].includes(T.part) ? m : { ...m, l: T.kit ? m.l : round(Math.min(m.l, at - m.t)) }); if (T.part === 'fx') return before; if (T.kit) return add(before, ...(l.some(m => m.t >= at - x.bar - EPS) ? [hit(x, 'kick', at, 1), T.kit.has('crash') ? hit(x, 'crash', at, 0.9) : T.kit.has('open') ? hit(x, 'open', at, 0.8) : null].filter(Boolean) : []));
  const home = [...Array(M.bars).keys()].filter(b => { const c = M.chord(b * M.bar); return c && c.root === M.key.tonic; }).sort((a, b) => third(M.chord(b * M.bar)) - third(M.chord(a * M.bar)) || a - b)[0] ?? 0, chord = M.chord(home * M.bar), tones = chord ? [...chord.pcs] : null, lands = tones && tones.filter(k => [0, 3, 4, 7].includes(mod(k - chord.root, 12))), end = T.notes.filter(m => m.t >= home * M.bar - EPS && m.t < (home + 1) * M.bar - EPS), hits = hitsOf(end.length ? end : []); if (!hits.length || !l.length) return before;
  const line = T.part === 'melody' || T.part === 'counter' || T.part === 'backing'; let last = (T.part === 'melody' || T.part === 'counter' ? [hits[0].notes.at(-1)] : hits.reduce((a, h) => h.notes.length > a.notes.length ? h : a).notes); const tr = x.tr ?? (T.track.tr || 0); const may = line && lands?.length ? lands : tones; if (may) last = last.map(m => ({ ...m, n: may.includes(mod(m.n + tr, 12)) ? m.n : nearest(m.n, k => may.includes(mod(k + tr, 12))) })); if (line && x.alone) last = last.map(m => ({ ...m, n: nearest(m.n - 2, k => mod(k + tr, 12) === M.key.tonic) }));   // nobody else says that this is the end if (T.part === 'bass' && chord) { const l = T.notes.map(m => m.n).sort((a, b) => a - b), roots = l.filter(k => mod(k + tr, 12) === chord.root); last = [{ ...last[0], n: roots[roots.length >> 1] ?? nearest(l[l.length >> 1], k => mod(k + tr, 12) === chord.root) }]; }
  return [...before, ...last.map(({ w, ...m }) => ({ ...m, t: at, l: round(holds(T, m) ? x.bar * 0.95 : m.l) }))];
}
