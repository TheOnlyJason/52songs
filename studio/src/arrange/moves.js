import { inKey, stepInKey } from '../theory.js';
import { layerEnvelope } from '../compile.js';
import { rowOf, round } from '../model.js';
import { EPS, mod } from './cast.js';
import { gapsIn, maybeTune } from './band.js';
import { breaksOff, crowned, goesFurther, homecoming, lastCall, newLine, opensNew } from './onward.js';

const near = (a, b, by = 0.04) => Math.abs(a - b) < by, byTime = l => [...l].sort((a, b) => a.t - b.t || a.n - b.n);
export function hitsOf(notes) { const out = []; for (const m of byTime(notes)) { const h = out.at(-1); if (h && near(h.t, m.t)) h.notes.push(m); else out.push({ t: m.t, notes: [m] }); } return out; }
const barOf = (t, bar) => Math.floor(t / bar + 0.005), inBar = (t, bar) => Math.max(t - barOf(t, bar) * bar, 0);
export const pulses = M => M.compound ? Array.from({ length: Math.round(M.bar) }, (_, i) => i) : M.bar % 2 === 0 && M.bar >= 4 ? Array.from({ length: M.bar / 2 }, (_, i) => i * 2) : [0];
const eighth = M => M.compound ? 1 / 3 : 1 / 2, sixteenth = M => eighth(M) / 2;
const onBeat = (t, by = 0.04) => near(t, Math.round(t), by);
const holds = (T, m) => { const v = T.track.voices[m.x || 0]; return v.layers.some(la => la.m === 's' || la.m === 'r') && v.layers.every(la => { const e = layerEnvelope(la, v, 4); return la.y[0] === '*' || (e.sustain || 0) + (e.release ?? 1) + (e.attack || 0) > 1; }); };
/** G5: as far up as a tune goes that somebody may want to sing */
export const SUNG = 79;
// the section may still be moved up a key after its notes are made
const roofIn = x => SUNG - Math.max(x.S.lift || 0, 0);
const softer = f => l => l.map(m => ({ ...m, v: round(m.v * f) })), up = by => l => l.map(m => ({ ...m, n: m.n + by }));
function nearest(n, ok) { for (let d = 0; d < 12; d++) { if (ok(Math.round(n) - d)) return Math.round(n) - d; if (ok(Math.round(n) + d)) return Math.round(n) + d; } return Math.round(n); }
const chordTone = (x, t, n) => { const c = x.chord(t), pcs = c && [...c.pcs].filter(pc => x.key.pcs.has(pc)); return nearest(n, k => pcs && pcs.length > 1 ? pcs.includes(mod(k + x.tr, 12)) : inKey(k + x.tr, x.key)); };
const keyTone = (x, n) => nearest(n, k => inKey(k + x.tr, x.key));

export const whole = (x, share) => { const u = x.bars >= 12 ? 4 : x.bars >= 8 ? 2 : 1; return x.bars < 4 ? x.len * share : Math.max(Math.ceil(x.bars * share / u - 0.01), 1) * u * x.bar; };
const part = (x, m) => x.T.kit.part[rowOf(x.T.track, m)], only = (...parts) => (l, x) => l.filter(m => parts.includes(part(x, m)));
const hit = (x, kind, t, v, like) => { const { kit } = x.T, row = kit.rows(kind)[0]; if (row === undefined) return null; const old = x.T.notes.find(m => rowOf(x.T.track, m) === row), any = old || like || x.T.notes[0], i = old ? old.x : kit.voice(row); return { t: round(t), n: old ? old.n : 60, l: old ? old.l : x.T.track.voices[i].len || 0.25, ...(old?.p ? { p: old.p } : {}), v: round(v * (old ? usual(x, row) : 1)), x: i, u: any?.u ?? -1, ...(any?.run === undefined ? {} : { run: any.run }) }; };
const usual = (x, row) => { const l = x.T.notes.filter(m => rowOf(x.T.track, m) === row).map(m => m.v).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 1; };
const add = (l, ...more) => byTime([...l, ...more.filter(m => m && !l.some(k => near(k.t, m.t) && k.x === m.x))]);
const backbeat = M => M.compound ? Math.floor(M.bar / 2) : M.bar === 3 ? 2 : M.bar / 2;
const breathing = (x, m) => ({ ...m, v: round(m.v * (onBeat(inBar(m.t, x.bar)) ? 1 : 0.72)) });

// where the kick comes a second time under a beat in half time, in every first and every second bar
const HALVES = [[[], [3.5]], [[1.5], [1.5, 3.5]], [[], [2.5]], [[0.75], [0.75, 3.5]], [[3], [1.5]], [[1.5], []], [[2.75], [3.5]]];
const DRUM = {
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
  half(l, x) {
    const { M, bar } = x, kind = song(x), plain = M.compound || bar < 4, back = backbeat(M), e = eighth(M), kick = plain ? [[], []] : HALVES[kind % HALVES.length], ticks = [t => onBeat(t), t => near(mod(t, 1), 0.5, 0.06), t => near(mod(t / e, 1), 0, 0.1) || near(mod(t / e, 1), 1, 0.1), t => near(mod(t, 2), 0) || near(mod(t, 2), 1.5, 0.06)][plain ? 0 : (kind >> 2) % 4];
    const small = l.filter(m => ['perc', 'hat'].includes(part(x, m))), own = small.filter(m => ticks(inBar(m.t, bar))), out = []; for (let b = 0; b < x.bars; b++) { out.push(hit(x, 'kick', b * bar, 1), hit(x, 'snare', b * bar + back, 1)); for (const t of kick[b % 2]) out.push(hit(x, 'kick', b * bar + t, 0.75)); }
    return add((own.length >= x.bars ? own : small.filter(m => onBeat(inBar(m.t, bar)))).map(m => ({ ...m, v: round(m.v * 0.7) })), ...out);
  },
  hats(l, x) { let out = l.filter(m => ['hat', 'perc'].includes(part(x, m))).map(m => breathing(x, { ...m, v: m.v * 0.8 })); if (!out.length && x.T.kit.has('hat')) for (let t = 0; t < x.len - EPS; t += eighth(x.M)) out.push(hit(x, 'hat', t, onBeat(t) ? 0.75 : 0.5)); if (!out.length) out = l.filter(m => part(x, m) === 'open').map(m => ({ ...m, v: round(m.v * 0.6) })); return out.length ? byTime(out) : softer(0.6)(l.filter(m => part(x, m) === 'snare')); },
  kick(l, x) { const own = only('kick')(l, x); return own.length || x.M.has('kick') ? own : DRUM.hats(l, x); },
  grow: (l, x) => l.filter(m => { const k = part(x, m); return k === 'kick' || (['hat', 'perc'].includes(k) && m.t >= whole(x, 0.25) - EPS) || (k !== 'crash' && m.t >= whole(x, 0.5) - EPS); }),
  shed: (l, x) => l.filter(m => { const k = part(x, m); return k === 'kick' || (['hat', 'perc'].includes(k) && m.t < whole(x, 0.75) - EPS) || (k !== 'crash' && m.t < whole(x, 0.5) - EPS); }),
  nokick: (l, x) => l.filter(m => part(x, m) !== 'kick'),
  open(l, x) {
    const { M, bar } = x, out = [...l], rings = l.some(m => part(x, m) === 'open'); if (!M.has('open') && x.T.kit.has('hat') && x.T.part === 'drums') { const e = sixteenth(M), rate = l.filter(m => part(x, m) === 'hat').length / x.bars; if (rate && rate <= bar / eighth(M) + 0.5) for (let t = 0; t < x.len - EPS; t = round(t + e)) if (!l.some(m => part(x, m) === 'hat' && near(m.t, t))) out.push(hit(x, 'hat', t, onBeat(t) ? 0.6 : 0.42)); }
    if (!rings && x.T.kit.has('open')) for (let b = 0; b < x.bars; b++) for (let k = 0; k < bar - EPS; k++) out.push(M.compound ? (k % 2 ? hit(x, 'open', b * bar + k + 2 / 3, 0.7) : null) : hit(x, 'open', b * bar + k + 0.5, 0.75));
    return DRUM.crash(byTime(out.filter(Boolean)), x);
  },
  halfway(l, x) { const at = four(x); return byTime([...DRUM.crash(DRUM.half(l, { ...x, bars: Math.round(at / x.bar), len: at }), x).filter(m => m.t < at - EPS), ...DRUM.blaze(l, x).filter(m => m.t >= at - EPS)]); },
  blaze: (l, x) => add(DRUM.open(l, x), ...Array.from({ length: Math.ceil(x.bars / 2) }, (_, k) => hit(x, 'crash', k * 2 * x.bar, k % 2 ? 0.7 : 0.9))),
  crash: (l, x) => { const spots = [0]; if (x.bars >= 16) spots.push(Math.floor(x.bars / 2) * x.bar); return add(l, ...spots.map(t => hit(x, 'crash', t, 1))); },
  build(l, x) {
    const { M, len } = x, out = [], steps = M.compound ? [1, 1, 1 / 3, 1 / 6] : [1, 1, 0.5, 0.25], shape = t => { const f = t / len; return steps[f < 0.5 ? 0 : f < 0.75 ? 2 : 3]; }, who = x.T.kit.has('snare') ? 'snare' : M.has('snare') ? null : x.T.kit.has('hat') ? 'hat' : 'perc';   // the snare may be an instrument of its own
    if (who) for (let t = 0; t < len - EPS; t = round(t + shape(t))) out.push(hit(x, who, t, 0.4 + 0.7 * t / len)); for (let t = 0; t < len * 0.75 - EPS; t++) out.push(hit(x, 'kick', t, 0.85)); return add(l.filter(m => part(x, m) === 'hat' && m.t < len / 2).map(m => ({ ...m, v: round(m.v * 0.7) })), ...out);
  },
  lift(l, x) { const from = x.len / 2, base = DRUM.light(l, x).filter(m => m.t < from || part(x, m) !== 'snare'), tail = DRUM.build(l, { ...x, len: x.len }).filter(m => m.t >= from - EPS && part(x, m) !== 'kick'); return add(base, ...tail); },
};
export function stir(l, x) {
  if (x.T.part !== 'drums' || x.bars < 8 || (x.S.with?.[x.T.id] || []).some(w => ['build', 'lift', 'kick', 'grow', 'shed', 'hats', 'half'].includes(w))) return l; const { bar, M } = x, sign = b => l.filter(m => barOf(m.t, bar) === b).map(m => `${inBar(m.t, bar).toFixed(2)} ${m.x}`).join(); let out = l;
  for (let b = 3, k = x.S.n || 0; b < x.bars - 1; b += 4, k++) { if (sign(b) !== sign(b - 1) || !sign(b)) continue; const e = eighth(M), at = b * bar; out = k % 3 === 0 ? add(out, hit(x, 'snare', at + bar - e / 2, 0.45)) : k % 3 === 1 ? add(out, hit(x, 'kick', at + bar - e, 0.8)) : add(out.filter(m => !(part(x, m) === 'hat' && near(m.t, at + bar - e))), hit(x, 'open', at + bar - e, 0.7) || hit(x, 'hat', at + bar - e / 2, 0.6)); }
  return out;
}

const same = (a, b) => a.map(m => m.n).sort().join() === b.map(m => m.n).sort().join();
function voicings(l, x) {
  const out = [], hits = hitsOf(l), step = x.bar >= 4 ? x.bar / 2 : x.bar; for (let t = 0; t < x.len - EPS; t += step) { const own = hits.filter(h => h.t >= t - 0.05 && h.t < t + step - 0.05); if (!own.length) { if (x.bar >= 4 && out.length && mod(t, x.bar) > EPS) continue; out.push({ t, notes: [] }); continue; } const most = Math.max(...own.map(h => h.notes.length)), pick = own.find(h => h.notes.length === most); let notes = pick.notes; if (most < 3) { const seen = new Map(); for (const h of own) for (const m of h.notes) if (!seen.has(m.n)) seen.set(m.n, m); notes = [...seen.values()].slice(0, 4); } const last = out.at(-1); if (last && last.notes.length && same(last.notes, notes) && mod(t, x.bar) > EPS) continue; out.push({ t: round(t), notes }); }
  return out.map((v, i) => ({ ...v, len: (out[i + 1]?.t ?? x.len) - v.t })).filter(v => v.notes.length);
}
const CHORDS = {
  held: (l, x) => { const rate = hitsOf(l).length / x.bars; if (rate <= 1.3) return l; return voicings(l, x).flatMap(v => v.notes.flatMap(m => holds(x.T, m) ? [{ ...m, t: v.t, l: round(v.len * 0.96) }] : [{ ...m, t: v.t }])); },
  thin(l, x) {
    const hits = hitsOf(l), { M, bar } = x; if (hits.length / x.bars <= 3.5) return hits.flatMap(h => h.notes.length > 2 ? h.notes.slice(1) : h.notes); const spots = M.compound ? pulses(M) : bar === 4 ? [0, 1.5, 3] : bar % 1 ? [0] : Array.from({ length: bar }, (_, i) => i);
    const kept = hits.filter(h => spots.some(s => near(inBar(h.t, bar), s))), base = kept.length >= x.bars ? kept : hits.filter(h => onBeat(inBar(h.t, bar))); return base.flatMap(h => h.notes.map(m => ({ ...m, l: Math.min(m.l, 1) })));
  },
  broken(l, x) {
    const v = voicings(l, x); if (!v.length || Math.max(...v.map(c => c.notes.length)) < 3) return CHORDS.thin(l, x); const s = Math.max(...x.T.track.voices.map(k => k.layers[0].a.attack || 0)) > 0.2 ? 1 : eighth(x.M), out = []; for (const c of v) { const own = byTime(c.notes.map(m => ({ ...m, t: 0 }))); for (let k = 0; own.length < 4 && k < 4; k++) { const m = own[k]; if (m && !own.some(o => o.n === m.n + 12)) own.push({ ...m, n: m.n + 12 }); } own.sort((a, b) => a.n - b.n); const way = x.M.compound ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 3, 1, 2, 3, 2], n = own.length, mild = Math.min(...own.map(m => m.v)); for (let k = 0; k * s < c.len - EPS; k++) { const j = way[k % way.length], m = own[j % n]; out.push({ ...m, t: round(c.t + k * s), l: Math.min(round(s * 1.4), m.l > s ? 9 : m.l), v: round(mild * (k % (x.M.compound ? 3 : 4) ? 0.95 : 1.2)) }); } } return out;
  },
  drive(l, x) { if (hitsOf(l).length / x.bars > 2.5) return l; const s = x.M.compound ? 1 / 3 : 1; return byTime(voicings(l, x).flatMap(v => { const own = byTime(v.notes.map(m => ({ ...m, t: 0 }))), out = []; for (let k = 0; k * s < v.len - EPS; k++) { const strong = !(k % (x.M.compound ? 3 : 2)); for (const m of x.M.compound && !strong ? own.slice(-2) : own) out.push({ ...m, t: round(v.t + k * s), l: round(s * 0.95), v: round(m.v * (strong ? 1.1 : 0.85)) }); } if (own[0].n >= 45) out.push({ ...own[0], t: v.t, n: own[0].n - 12, l: round(v.len * 0.95) }); return out; })); },
  high: l => l.length && Math.max(...l.map(m => m.n)) <= 76 ? softer(0.85)(up(12)(l)) : l,
  wide: l => { const top = Math.max(...l.map(m => m.n)); return top > 84 ? l : byTime([...l, ...hitsOf(l).flatMap(h => h.notes.slice(-2).map(m => ({ ...m, n: m.n + 12, v: round(m.v * 0.55) })))]); },
};
const BASS = {
  held(l, x) { const hits = hitsOf(l), out = [], main = pulses(x.M); if (hits.length / x.bars <= 1.3) return l; for (const h of hits) { const m = h.notes[0], t = inBar(h.t, x.bar), last = out.at(-1); if (t < 0.05 || (main.some(b => near(b, t)) && last && mod(last.n - m.n, 12)) || !last || barOf(last.t, x.bar) !== barOf(h.t, x.bar)) out.push(m); } for (let i = 0; i < out.length; i++) { const m = out[i], b = barOf(m.t, x.bar) * x.bar; if (m.t - b < 0.8 && m.t - b > 0.05 && holds(x.T, m)) out[i] = { ...m, t: b }; }
    return out.map((m, i) => ({ ...m, v: round((m.v ?? 1) * 0.72), l: holds(x.T, m) ? round(Math.max(Math.min((out[i + 1]?.t ?? x.len) - m.t, x.bar) * 0.94, 0.1)) : m.l })); },   // a held note carries more than a struck one
  simple(l, x) { const hits = hitsOf(l); if (hits.length / x.bars <= 3) return l; const main = pulses(x.M), kept = hits.filter(h => main.some(b => near(b, inBar(h.t, x.bar))) || (!x.M.compound && x.bar === 4 && near(inBar(h.t, x.bar), 3.5))); return kept.filter(h => main.some(b => near(b, inBar(h.t, x.bar)))).length >= x.bars * main.length * 0.6 ? kept.map((h, i) => { const m = h.notes[0], gap = (kept[i + 1]?.t ?? x.len) - m.t; return { ...m, l: holds(x.T, m) ? round(Math.max(m.l, Math.min(gap * 0.55, 1.2))) : m.l }; }) : l; },
  octaves(l, x) { const last = x.bar - (x.M.compound ? 1 : Math.min(1, x.bar / 3)); return hitsOf(l).length / x.bars < 2.5 ? l : l.map((m, i) => inBar(m.t, x.bar) >= last - EPS && m.n + 12 <= 57 && l[i - 1]?.n === m.n ? { ...m, n: m.n + 12, v: round(m.v * 0.9) } : m); },
};
// without its word a note belongs to no line: with the mark of one left on it, a second voice would make every line look torn (wholeLines)
const bare = l => l.map(({ w, br, sp, ln, lk, lz, ...m }) => m);
export function phrases(l, x) { const out = []; for (const m of byTime(l)) { const p = out.at(-1), last = p?.at(-1); if (p && m.t - (last.t + Math.min(last.l, 2)) < (x.M.compound ? 0.6 : 0.95) && m.t - p[0].t < 4 * x.bar) p.push(m); else out.push([m]); } return out; }
const cellLength = x => x.bar >= 3 ? x.bar : 2 * x.bar;
// Four bars are one line with one high point, in its third bar, and one long landing. Several shapes, so that not every song gets the same one: which one comes from the song itself, so that building twice gives the same
const ARCS = [
  { arc: [[0, 5], [5, 2], [2, 9], [5, 0]], begin: [1, 0, 1, 0] }, { arc: [[7, 4], [4, 5], [7, 9], [5, 2]], begin: [0, 1, 0, 2] }, { arc: [[0, 2], [4, 5], [7, 9], [9, 4]], begin: [0, 2, 1, 1] }, { arc: [[5, 2], [0, 4], [5, 9], [7, 2]], begin: [2, 1, 2, 0] }, { arc: [[2, 5], [2, 0], [4, 9], [4, -1]], begin: [1, 1, 0, 1] },
];
const song = x => { const l = x.T.notes; return Math.abs(l.length * 3 + Math.round(l.reduce((s, m) => s + m.n, 0) / l.length) + x.M.key.tonic + Math.round(x.M.p.bpm)); };
// one row is four bars, each with the beats on which its notes begin
const LINES = {
  4: [[[0.5, 1, 1.5, 2, 2.5], [0, 1.5], [0.5, 1, 1.5, 2, 3], [0]], [[0, 1.5, 2.5], [0, 1.5, 3.5], [0.5, 1.5, 2.5, 3], [0, 1.5]], [[0, 3], [0, 2.5], [0, 3, 3.5], [0]], [[1.5, 2, 2.5, 3.5], [1, 2], [1.5, 2, 2.5, 3.5], [1.5]], [[0, 0.75, 1.5, 2], [0, 2], [0, 0.75, 1.5, 2, 3], [0.5, 1]], [[0, 0.5, 1], [2, 2.5, 3], [0, 0.5, 1, 2], [1.5, 2]],
    [[1, 2, 3], [0, 2], [1, 2, 3, 3.5], [0]], [[0, 1, 1.5, 3], [0], [0, 1, 1.5, 2.5], [0, 1]], [[0.5, 2, 2.5], [0.5, 2], [0.5, 2, 2.5, 3.5], [1]], [[2, 2.5, 3, 3.5], [0, 2], [2, 2.5, 3, 3.5], [0, 1.5]], [[0, 2, 2.75, 3.5], [0, 1], [0, 1, 2, 2.75], [0]], [[0, 0.5, 1.5], [0, 0.5, 1.5], [0, 0.5, 1.5, 2.5], [0, 2]]],
  3: [[[0, 1, 2], [0, 2], [0, 1, 1.5, 2], [0]], [[0.5, 1, 2], [0, 1.5], [0.5, 1, 1.5, 2], [0, 1]], [[0, 2], [0], [0, 2, 2.5], [0]], [[1, 1.5, 2], [0, 1], [1, 1.5, 2], [0]]],
};
const BRIDGES = { 4: [[[0, 1.5, 2], [0]], [[0], [1, 2]], [[0, 0.5, 1, 3], [1]], [[1, 3], [0, 2]]], 3: [[[0, 2], [0]], [[0], [0, 1, 2]], [[1, 2], [0]]] };
const own = x => x.T.notes.reduce((h, m) => mod(h * 31 + Math.round(m.n - x.T.notes[0].n) * 7 + Math.round(m.t * 4) + Math.round(m.l * 4), 99991), x.M.key.tonic * 17 + Math.round(x.M.p.bpm));
function lineOf(x, turn) {
  const bank = !x.M.compound && LINES[x.bar]; if (!bank) return null; const hook = x.T.notes.length / Math.max(new Set(x.T.notes.map(m => Math.floor(m.t / x.bar + EPS))).size, 1), size = l => l.flat().length / 4, some = bank.filter(l => size(l) <= hook * 1.4 + 0.6), l = some.length ? some : [bank[2]];
  const asks = l[mod(own(x) + turn * 5, l.length)], answers = l[mod(Math.floor(own(x) / 13) + turn * 3, l.length)]; return [asks[0], answers[1], asks[2], answers[3]];
}
function verseRhythm(x, cell, rank = 0) {
  const e = eighth(x.M), secs = 60 / x.M.p.bpm, hook = x.T.notes.length / Math.max(new Set(x.T.notes.map(m => Math.floor(m.t / cell + EPS))).size, 1), want = Math.max(Math.round(Math.min(cell * (secs < 0.45 ? 1.25 : secs < 0.75 ? 1.5 : 2), hook * 1.7 + 0.5)), 2), cells = Math.max(Math.floor(x.M.bars * x.bar / cell), 1);
  const taken = Array.from({ length: cells }, (_, k) => [...new Set(x.T.notes.filter(m => m.t >= k * cell - EPS && m.t < (k + 1) * cell - EPS).map(m => round(Math.round((m.t - k * cell) / e) * e)))].filter(t => t < cell - EPS)).sort((a, b) => Math.abs(a.length - want) - Math.abs(b.length - want));
  const pick = taken[Math.min(rank, taken.length - 1)], spots = new Set(pick.length ? pick : [0]); while (spots.size > want + 1) spots.delete([...spots].filter(t => !onBeat(t)).at(-1) ?? [...spots].at(-1));
  while (spots.size < want) { const l = [...spots, cell].sort((p, q) => p - q); let gap = l[0], at = 0; for (let i = 0; i + 1 < l.length; i++) if (l[i + 1] - l[i] > gap + EPS) { gap = l[i + 1] - l[i]; at = l[i]; } const t = round(at + Math.max(Math.floor(gap / 2 / e + EPS), 1) * e); if (gap < 2 * e - EPS || spots.has(t)) break; spots.add(t); } return [...spots].sort((p, q) => p - q);
}
// Hook notes over other chords would be wrong notes, and the hook heard early is no hook any more: verse, build and bridge get tunes of their own in its range.
const SHARE = { verse: 0.9, climb: 0.85, other: 0.9 };
// a sparse hook would sound smaller than a busy verse before it
function ownTune(l, x, style) {
  const own = composed(l, x, style), power = (notes, bars) => notes.reduce((s, m) => s + m.v * m.v * (holds(x.T, m) ? Math.min(m.l, x.bar) : 0.5), 0) / bars, most = power(x.T.notes, x.M.bars) * SHARE[style], is = power(own, x.bars); if (own === l || is <= most) return own;
  const f = Math.max(Math.sqrt(most / is), 0.4); return own.map(m => ({ ...m, v: round(m.v * f) }));
}
function composed(l, x, style) {
  if (!l.length || !x.T.notes.length) return l; const cell = cellLength(x), cells = Math.round(x.len / cell), e = eighth(x.M), src = x.T.notes, like = src.find(m => m.t >= 0) || src[0], mean = src.reduce((s, m) => s + m.n, 0) / src.length, peak = Math.max(...src.map(m => m.n)), level = src.reduce((s, m) => s + m.v, 0) / src.length, low = mean + x.tr - 8 >= 54 ? mean - 8 : mean + x.tr - 5 >= 54 ? mean - 5 : mean - 2, out = [];
  const above = (t, n) => { for (let k = 1; k < 9; k++) if (chordTone(x, t, n + k) === n + k) return n + k; return n; }, { w: _, run: __, s: ___, sl: _l, sn: _n, ...bareNote } = like, say = (t, n, len, v = 1) => out.push({ ...bareNote, t: round(t), n, l: round(len), v: round(level * v) });
  const highest = (t, most) => { for (let n = Math.round(most); n > most - 12; n--) if (chordTone(x, t, n) === n) return n; return Math.round(most); };
  if (style === 'climb') {
    const start = src.find(m => m.t >= -EPS)?.n ?? peak, goals = [], top = Math.max(Math.min(peak - 1, start + 4), low + 6), end = x.chord((cells - 1) * cell), floor = low + 2; let n = top; for (let c = cells - 1; c >= 0; c--) { n = highest(c * cell, Math.min(n, Math.max(top - (cells - 1 - c) * 1.3, floor))); goals[c] = n; }
    // a build that arrives at home has nothing left to lead to
    if (end?.root === x.M.key.tonic) goals[cells - 1] = nearest(goals[cells - 1], k => mod(k + x.tr - x.M.key.tonic, 12) === 2 && k <= top);
    const half = x.M.compound ? 2 / 3 : 0.5, e1 = half * 0.9, figures = [
      [[0, 0.85, 0], [1, e1, -2], [1 + half, e1, -1], [2, 0.85, 0]], [[0, e1, -2], [half, e1, -1], [1, 1.7, 0]], [[0, 0.85, 0], [1, e1, 0], [1 + half, e1, 1], [2, 0.85, 0]], [[half, e1, -1], [1, 0.85, 0], [2, e1, 1], [2 + half, e1, 0]],
    ].map(f => f.filter(([t]) => t < cell - 1 - EPS)), kind = song(x) + x.S.n * 2 + (x.S.n ? 1 : 0), order = x.S.n ? [0, 2, 1, 2] : [0, 1, 0, 2];
    goals.forEach((goal, c) => { if (c === cells - 1) say(c * cell, goal, Math.max(cell - 1, 1) * 0.95); else for (const [t, len, by] of figures[(kind + order[c % 4]) % figures.length]) say(c * cell + t, by ? stepInKey(goal + x.tr, by, x.key) - x.tr : t ? chordTone(x, c * cell + t, goal) : goal, len, by ? 0.8 : 1); });
    return out;
  }
  if (style === 'other') {
    const mid = low + 4, bank = !x.M.compound && BRIDGES[x.bar] || [[[0, 1.5, 2], [0]], [[0, 2, 3], [0, 2]]], pairs = [0, 1].map(k => bank[(song(x) + k) % bank.length].map(l => l.filter(t => t < cell - EPS))), climbs = Math.max(Math.min(peak - 2 - mid, 6), 0);
    for (let c = 0; c < cells; c++) { const t0 = c * cell, late = cells > 4 && c >= cells / 2, times = pairs[late ? 1 : 0][c % 2], a = chordTone(x, t0, mid + (c % 4 === 2 ? 3 : 0) + (late ? climbs * (c + 1) / cells : 0)); times.forEach((t, i) => { const strong = onBeat(t) && t !== 1, n = c % 2 ? chordTone(x, t0 + t, a - 3 + i * 2) : i && !strong ? keyTone(x, a - 2) : chordTone(x, t0 + t, a + (i > 1 ? 2 : 0)); say(t0 + t, n, ((times[i + 1] ?? cell) - t) * (i === times.length - 1 ? 0.8 : 0.92), strong ? 1 : 0.85); }); }
    return out;
  }
  const spots = verseRhythm(x, cell), second = x.S.n > 0, roof = Math.max(peak - 2, low + 3), other = verseRhythm(x, cell, 1), kind = song(x), lines = [lineOf(x, 0), lineOf(x, x.S.n ? 2 : 1)], landing = Math.max(cell / 2, 1); let last = null;
  for (let c = 0; c < cells; c++) {
    const t0 = c * cell, place = c % 4, late = Math.floor(c / 4) % 2, ends = place === 3 && !(second && c === cells - 1), half2 = place > 1, shape = ARCS[(kind + (late && place ? 1 : 0) + (second && half2 ? 2 : 0)) % ARCS.length], [from, to] = shape.arc[place], begin = shape.begin[place] * e, inner = (place === 2 ? other : spots).filter(t => t > begin + EPS), times = [begin, ...inner].filter((t, i, l) => ends ? i < 2 && t < landing - EPS : place === 1 ? t < landing + EPS || i < 2 : i < l.length); if (ends) times.push(Math.min(landing, cell - 1)); if (second && place === 3 && c < cells - 1) times.push(cell - e);
    const line = lines[late && place > 1 || second && late ? 1 : 0]; if (line) times.splice(0, times.length, ...line[place], ...(second && c === cells - 1 && line[place].at(-1) < cell - 1.5 ? [cell - 1] : []));
    times.forEach((t, i) => {
      const at = t0 + t, k = times.length > 1 ? i / (times.length - 1) : 1, goal = low - 1.5 + from + (to - from) * k + (late && ends ? 2 : 0), strong = onBeat(t) || i === times.length - 1; let n = strong ? chordTone(x, at, goal) : keyTone(x, goal); if (n > roof) n = highest(at, roof);
      if (n === last && !strong) n = stepInKey(n + x.tr, to >= from ? 1 : -1, x.key) - x.tr; if (n > roof) n = stepInKey(n + x.tr, -2, x.key) - x.tr; last = n; const next = times[i + 1] ?? cell, held = i === times.length - 1; say(at, n, held && (place === 1 || ends) ? (cell - t) * 0.8 : (next - t) * 0.88, strong ? 0.95 : 0.8);
    });
  }
  return out;
}
const MELODY = {
  line: newLine, opens: opensNew, lastcall: lastCall, further: goesFurther, crown: crowned, homecoming, breaksoff: breaksOff,
  tease(l, x) { const four = Math.min(x.M.bars, 4) * x.bar, cut = Math.max(four / 2, x.bar); return bare(l).filter(m => m.t < 0 || mod(m.t + EPS, four) < cut); },
  answer(l, x) { const four = (x.M.bars >= 4 ? 4 : 2) * x.bar, own = bare(l).filter(m => m.t >= 0 && mod(m.t + EPS, four) >= four / 2); return own.length ? own : bare(l).filter(m => m.t >= 0 && mod(m.t + EPS, four) >= four / 4); },
  verse: (l, x) => ownTune(l, x, 'verse'),
  climb: (l, x) => ownTune(l, x, 'climb'),
  other: (l, x) => ownTune(l, x, 'other'),
  sparse(l, x) { const own = bare(l).filter(m => onBeat(m.t) && (m.l >= 0.9 || pulses(x.M).some(b => near(b, inBar(m.t, x.bar))))); const kept = own.length >= x.bars / 2 ? own : bare(l); return kept.map((m, i) => ({ ...m, l: holds(x.T, m) ? round(Math.min(Math.max((kept[i + 1]?.t ?? x.len) - m.t, 0.2) * 0.94, Math.max(m.l, x.bar / 2))) : m.l })); },
  low: l => l.length && l.reduce((s, m) => s + m.n, 0) / l.length >= 60 ? up(-12)(bare(l)) : bare(l),
  high: l => l.length && Math.max(...l.map(m => m.n)) <= 84 ? softer(0.8)(up(12)(bare(l))) : bare(l),
  top(l, x) { const both = MELODY.double(l, x), at = x.len - Math.min(x.M.bars, Math.floor(x.bars / 2)) * x.bar; return x.bars < 8 || Math.max(...l.map(m => m.n)) + x.tr > 67 ? both : byTime([...both, ...bare(l).filter(m => m.t >= at - EPS && m.l >= 0.4).map(m => ({ ...m, n: m.n + (Math.max(...l.map(q => q.n)) + x.tr + 12 <= roofIn(x) ? 12 : -12), v: round(m.v * 0.35) }))]); },
  // same words, so the rhythm stays: only the pitches climb
  summit(l, x) {
    if (x.bars < 8 || x.T.track.kind === 'audio' || hitsOf(l).length < l.length * 0.8) return l; const from = x.len - 4 * x.bar, line = byTime(l).filter(m => m.t >= from - EPS), peak = Math.max(...l.map(m => m.n)), end = [...line].reverse().find(m => m.l >= 0.75) || line.at(-1); if (line.length < 4 || peak + x.tr > 81) return l;
    // a tune without words that is above G5 already is an instrument's, and may climb on
    const roof = x.T.track.role === 'vocal' || l.some(m => m.w) || peak + x.tr <= SUNG ? roofIn(x) : 86, up = [1, 2, 3, 4, 5, 6, 7].map(d => peak + d).find(n => chordTone(x, end.t, n) === n && n + x.tr <= roof) ?? peak; return l.map(m => { if (m.t < from - EPS) return m; if (m === end) return { ...m, n: up, l: round(Math.max(m.l, Math.min(x.len - m.t, x.bar / 2))) }; if (m.t > end.t) return { ...m, n: chordTone(x, m.t, up - 3) }; const f = (m.t - from) / Math.max(end.t - from, 1), to = Math.min(m.n + f * f * 6, up - 1); if (f < 0.35) return m; const n = onBeat(m.t) || m.l >= 1 ? chordTone(x, m.t, to) : keyTone(x, to); return n <= up ? { ...m, n } : m; });
  },
  // an octave up only as far as somebody could sing it; an octave below, the tune would no longer be the top line, and the page would look for another one
  octave: (l, x) => { const at = x.len - Math.min(x.M.bars, x.bars) * x.bar; return !l.length || Math.max(...l.map(m => m.n)) + x.tr + 12 > roofIn(x) ? l : byTime([...l, ...bare(l).filter(m => m.t >= at - EPS).map(m => ({ ...m, n: m.n + 12, v: round(m.v * 0.4) }))]); },
  double(l, x) {
    if (hitsOf(l).length < l.length * 0.8) return l; return byTime([...l, ...bare(l).filter(m => m.l >= 0.3).map(m => { const n = m.n + x.tr, c = x.chord(m.t), ok = k => inKey(k, x.key), fits = k => c && c.pcs.has(mod(k, 12)), d = c ? [3, 4, 5, 8, 9].find(k => fits(n - k)) : [3, 4].find(k => ok(n - k)); return d && inKey(n, x.key) ? { ...m, n: m.n - d, v: round(m.v * 0.5) } : null; }).filter(Boolean)]);
  },
};
export function turn(l, x) {
  if ((x.S.with?.[x.T.id] || []).includes('summit')) return l;
  const T = x.T, round_ = x.M.bars * x.bar; if (T.part !== 'melody' || x.len < 2 * round_ - EPS || hitsOf(l).length < l.length * 0.8) return l; const last = phrases(l.filter(m => m.t >= x.len - round_ / 2), x).at(-1), m = last?.at(-1); if (!m || last.length < 3 || m.l < 0.4) return l;
  const n = [stepInKey(m.n + x.tr, 2, x.key), stepInKey(m.n + x.tr, 4, x.key), stepInKey(m.n + x.tr, 3, x.key)].map(k => k - x.tr).find(k => chordTone(x, m.t, k) === k && k <= Math.max(...l.map(q => q.n))); return n && n - m.n <= 7 && n + x.tr <= 88 ? l.map(k => k === m ? { ...m, n } : k) : l;
}

const BY = { drums: DRUM, perc: DRUM, bass: BASS, chords: CHORDS, pad: CHORDS, melody: MELODY, counter: MELODY, backing: MELODY };
function turnedChords(x, first, bars) {
  const tunes = x.M.of('melody'), key = x.M.key, scale = [...key.pcs].sort((a, b) => mod(a - key.tonic, 12) - mod(b - key.tonic, 12)), triads = scale.map((_, i) => [0, 2, 4].map(k => scale[(i + k) % scale.length])), out = Array(first).fill(null);
  for (let b = first; b < bars; b++) {
    const was = x.chord(b * x.bar)?.root, from = mod(b, x.M.bars) * x.bar, tune = tunes.flatMap(T => T.notes.filter(m => m.t >= from - EPS && m.t < from + x.bar - EPS).map(m => ({ pc: mod(Math.round(m.n + (T.track.tr || 0)), 12), l: m.l, on: near(m.t, from) || onBeat(m.t) })));
    const fit = pcs => tune.reduce((s, m) => s + m.l * (m.on ? 1.5 : 1) * (pcs.includes(m.pc) ? 1 : pcs.some(p => [1, 11].includes(mod(p - m.pc, 12))) ? (m.on || m.l >= 0.5 ? -9 : -1.5) : -0.2), 0), good = triads.filter(t => t[0] !== was && t[0] !== out[b - 1]?.[0] && mod(t[2] - t[0], 12) === 7).map(t => [fit(t), t]).sort((p, q) => q[0] - p[0])[0]; out.push(good && good[0] > 0 ? good[1] : null);
  }
  return out;
}
const toChord = (h, c, old, tr) => {
  const taken = new Set(); if (h.notes.length === 1) { const [m] = h.notes, step = [...old.pcs].map(p => mod(p - old.root, 12)).sort((p, q) => p - q).indexOf(mod(Math.round(m.n + tr) - old.root, 12)), to = c[Math.max(step, 0) % 3]; return [{ ...m, n: nearest(m.n, k => mod(k + tr, 12) === to) }]; }
  return h.notes.map(m => { const left = c.filter(p => !taken.has(p)), n = nearest(m.n, k => (left.length ? left : c).includes(mod(k + tr, 12))); taken.add(mod(n + tr, 12)); return { ...m, n }; }).filter((m, i, own) => own.findIndex(k => k.n === m.n) === i);
};
function turned(l, x, first = 0, bars = Math.max(x.bars - 4, Math.ceil(x.bars / 2))) {
  const chords = turnedChords(x, first, bars); return hitsOf(l).flatMap(h => { const b = barOf(Math.max(h.t, 0), x.bar), c = chords[b], old = c && x.chord(b * x.bar); return c && old ? toChord(h, c, old, x.tr) : h.notes; });
}
// a second tune goes where the first does not: down when it goes up, and moving when it rests
function under(l, x) {
  const tunes = x.M.of('melody'), all = tunes.flatMap(T => T.notes.map(m => ({ t: m.t, n: m.n + (T.track.tr || 0) }))); if (!all.length || !l.length) return l; const mean = all.reduce((s, m) => s + m.n, 0) / all.length - x.tr, like = l.reduce((a, m) => m.v > a.v ? m : a), kind = song(x), whole_ = x.bar >= 4 && kind % 3 === 0, step = x.bar >= 4 && !whole_ ? x.bar / 2 : x.bar, out = [], tone3 = (t, n) => { const c = x.chord(t), pcs = c && [...c.pcs].filter(p => [0, 3, 4, 7].includes(mod(p - c.root, 12))); return pcs?.length > 1 ? nearest(n, k => pcs.includes(mod(k + x.tr, 12))) : chordTone(x, t, n); }; let n = mean - 5 + (kind % 5) - 2, way = kind % 2 ? 1 : -1;
  const { w: _, run: __, s: ___, ...tone } = like; for (let t = 0; t < x.len - EPS; t += step) { const here = all.filter(m => m.t >= mod(t, x.M.bars * x.bar) - EPS && m.t < mod(t, x.M.bars * x.bar) + step).map(m => m.n); if (here.length > 1) way = here.at(-1) > here[0] ? -1 : 1; let next = tone3(t, n + way * 2.5); if (next === out.at(-1)?.n) next = tone3(t, n + way * 4); if (next > mean + 1 || next < mean - 13) { way = -way; next = tone3(t, mean - 5); } n = next; out.push({ ...tone, t: round(t), n, l: round(step * 0.94), v: round(like.v * 0.9) }); }
  return x.T.part === 'chords' || x.T.part === 'pad' ? byTime([...l.map(m => ({ ...m, v: round(m.v * 0.8) })), ...out]) : out;
}
const sparkle = (l, x) => { const v = CHORDS.broken(l, x); return Math.max(...l.map(m => m.n)) > 76 ? l : byTime([...l, ...v.map(m => ({ ...m, n: m.n + 12, v: round(m.v * 0.6) }))]); };
const four = x => Math.min(4 * x.bar, x.len / 2), waits = x => (x.bars >= 8 ? 2 : 1) * x.bar;
// when the notes of a goodbye come, bar by bar: the same ones at the end of every song would be a signature
const GAITS = [[[1], [0, 2]], [[0], [0, 1, 2]], [[0, 3], [0]], [[0, 1.5], [0, 2]], [[2], [0]], [[0.5, 2], [0, 2.5]], [[0, 1, 2], [0]]];
// the song says goodbye with a few long notes on the way home: quoting the hook again would open what has just been closed
function farewell(l, x) {
  if (!l.length || x.bars < 3) return l; const like = l.reduce((a, m) => m.v > a.v ? m : a), mean = l.reduce((s, m) => s + m.n, 0) / l.length, { w: _, run: __, s: ___, ...tone } = like, out = [], steps = x.bars - 1, kind = song(x), gait = x.bar >= 4 ? GAITS[kind % GAITS.length] : x.bar >= 3 ? [[0], [0, 2]] : [[0]], falls = 1.5 + (kind >> 2) % 3; let n = mean + 2 + (kind >> 1) % 5;
  for (let b = 0; b < steps; b++) { const at = b * x.bar, down = chordTone(x, at, n - (b ? falls : 0)), next = b && down === n ? chordTone(x, at, n - 4) : down; n = next; if (b % 4 === 3) continue; const times = gait[b % gait.length]; times.forEach((t, k) => { const till = times[k + 1] ?? x.bar, tone1 = k === 0 ? n : k === times.length - 1 ? chordTone(x, at + t, keyTone(x, n - 2)) : keyTone(x, n + (kind % 2 ? 2 : -1)); out.push({ ...tone, t: round(at + t), n: tone1, l: round((till - t) * 0.92), v: round(like.v * (k ? 0.85 : 1)) }); }); }
  return [...out, { ...tone, t: round(steps * x.bar), n: chordTone(x, steps * x.bar, n), l: x.bar * 0.9 }];
}
const rising = (l, x) => l.map(m => m.t < x.len / 2 ? { ...m, v: round(m.v * 0.88) } : { ...m, v: round(m.v * (0.9 + 0.4 * (m.t - x.len / 2) / (x.len / 2))) });
// a bridge whose drums only thin out rests instead of going somewhere
const wakes = (l, x) => x.bars < 8 || !x.T.kit ? l : byTime([...DRUM.hats(l, x).filter(m => m.t >= x.len / 4 - EPS && m.t < x.len / 2 - EPS), ...DRUM.half(l, x).filter(m => m.t >= x.len / 2 - EPS && m.t < x.len * 0.75 - EPS), ...DRUM.build(l, x).filter(m => m.t >= x.len * 0.75 - EPS)]);
// The hit comes two bars before the last chord, however long the section is. Who has no note on that beat plays its next one as a note of the chord that is there: as it stands it belongs to another chord, and without it the hit is thin
const once = (l, x) => {
  const from = Math.max(x.bars - 4, 0) * x.bar, there = l.filter(m => Math.abs(m.t - from) < 0.05), next = there.length || x.T.kit || !['chords', 'pad', 'bass'].includes(x.T.part) ? [] : hitsOf(l.filter(m => m.t >= from))[0]?.notes || [], chord = x.chord(from), used = new Set();
  const lent = chord ? next.map(m => ({ ...m, t: from, n: nearest(m.n, k => { const pc = mod(k + x.tr, 12); return x.T.part === 'bass' ? pc === chord.root : [0, 3, 4, 7].includes(mod(pc - chord.root, 12)) && chord.pcs.has(pc) && !used.has(k); }) })).map(m => (used.add(m.n), m)) : [];
  const out = [...there, ...lent].map(m => ({ ...m, l: round(Math.min(m.l, 0.5)) })); return [...l.filter(m => m.t < from - 0.05).map(m => !x.T.kit && m.t + m.l > from ? { ...m, l: round(from - m.t) } : m), ...out, ...(x.T.kit && x.bars > 2 ? out.map(m => ({ ...m, t: round(m.t + 2 * x.bar) })) : [])];
};
// a band leads in before the bar line: nobody waits for the one with the hands in the lap
function runTo(l, x, to, from = null) {
  const first = l.find(m => m.t >= to - EPS); if (!first || first.t > to + 0.05) return []; const e = eighth(x.M), many = 2 + song(x) % 2, up = from === null ? song(x) % 3 ? 1 : -1 : from < first.n ? 1 : -1, { w: _, run: __, s: ___, whole: ____, ...tone } = first;
  return Array.from({ length: many }, (_, i) => ({ ...tone, t: round(first.t - (many - i) * e), n: deep(x, stepInKey(first.n + x.tr, -up * (many - i), x.key) - x.tr), l: round(e * 0.9), v: round(first.v * (0.7 + 0.08 * i)), led: 1 }));
}
function rollTo(x, to) { const who = x.T.kit.has('snare') ? 'snare' : x.T.kit.has('tom') ? 'tom' : null, s = sixteenth(x.M), shape = ['x--x-xxx', '--x-x-xx', 'x-x---xx', '----x-xx'][song(x) % 4]; return who ? [...shape].map((c, i) => c === 'x' ? hit(x, who, round(to - (8 - i) * s), 0.55 + 0.06 * i) : null).filter(Boolean).map(m => ({ ...m, led: 1 })) : []; }
const tuneIn = x => { const l = x.M.of('melody').flatMap(T => T.notes.map(m => ({ ...m, n: m.n + (T.track.tr || 0) }))).filter(m => m.t >= -EPS), one = x.M.bars * x.bar, out = []; for (let t = 0; t < x.len - EPS; t += one) out.push(...l.map(m => ({ ...m, t: round(m.t + t) }))); return byTime(out.filter(m => m.t < x.len - EPS)).filter((m, i, own) => !i || m.t - own[i - 1].t > 0.04); };
const figureBar = x => { const l = tuneIn(x), top = []; for (let b = Math.floor(x.bars / 4); b < x.bars - 2; b++) { const own = l.filter(m => m.t >= b * x.bar - EPS && m.t < (b + 1) * x.bar - EPS); if (own.length >= 3 && own.length <= 5 && near(own[0].t, b * x.bar)) top.push({ b, s: own.filter(m => !onBeat(m.t)).length + (own.some(m => m.l >= 1.4) ? 0.5 : 0) + (b % 4 === 1 || b % 4 === 2 ? 0.6 : 0) }); } return top.length ? top.sort((p, q) => q.s - p.s || p.b - q.b)[0].b : null; };
// a walk that goes below D1 is felt, not heard
const deep = (x, n) => x.T.part === 'bass' && n + x.tr < 26 ? n + 12 : n;
const waitsFor = x => (x.bars >= 8 ? 2 : 1) * x.bar;
const BAND = {
  leadin: (l, x) => byTime([...(x.T.kit ? rollTo(x, 0) : runTo(l, x, 0)), ...l]),
  upbeat: (l, x) => byTime([...runTo(l, x, 0).slice(-2), ...l]),
  // who comes in later does not fall in with the bar line either
  waits(l, x) { const at = waitsFor(x), own = l.filter(m => m.t >= at - EPS); return x.T.kit ? own : byTime([...(own.length && hitsOf(own)[0].notes.length === 1 ? runTo(own, x, at) : []), ...own]); },
  strokes: (l, x) => { const half = whole(x, 0.5), out = []; for (const h of hitsOf(l.filter(m => m.t < half - EPS))) if (!out.length || barOf(h.t, x.bar) !== barOf(out.at(-1).t, x.bar)) out.push(h); return byTime([...out.flatMap(h => h.notes.map(m => ({ ...m, l: holds(x.T, m) ? round(x.bar * 0.9) : m.l, v: round(m.v * 0.85) }))), ...l.filter(m => m.t >= half - EPS)]); },
  pulse: (l, x) => !x.T.kit ? l : l.filter(m => m.t >= whole(x, 0.5) - EPS || (x.M.has('kick') && x.T.kit.has('kick') ? part(x, m) === 'kick' : ['hat', 'perc'].includes(part(x, m)))),
  skips(l, x) { const said = phrases(l, x); if (said.length < 2) return l; const from = song(x) % 2, out = new Set(said.filter((_, i) => i % 2 === from).flat()); return l.filter(m => !out.has(m)); },
  // a second voice has one thing to do for four bars: it sings along or it answers. Both in turn, a note here and two there, is ornament
  job(l, x) {
    const tune = tuneIn(x), four_ = 4 * x.bar, out = []; if (!tune.length) return l; for (let t = 0, k = song(x); t < x.len - EPS; t += four_, k++) { const own = l.filter(m => m.t >= t - EPS && m.t < t + four_ - EPS), along = own.filter(m => tune.some(n => near(n.t, m.t, 0.06))), after = own.filter(m => !along.includes(m)); out.push(...(!along.length || !after.length ? own : k % 2 ? along : after)); } return l.filter(m => m.t < -EPS || out.includes(m));
  },
  hits(l, x) {
    const b = figureBar(x); if (b === null) return l; const from = b * x.bar, spots = tuneIn(x).filter(m => m.t >= from - EPS && m.t < from + x.bar - EPS), keep = l.filter(m => m.t < from - EPS || m.t >= from + x.bar - EPS).map(m => !x.T.kit && m.t < from && m.t + m.l > from ? { ...m, l: round(from - m.t) } : m);
    if (x.T.kit) return add(keep, ...spots.flatMap((m, i) => [hit(x, 'kick', m.t, 1), hit(x, 'snare', m.t, i ? 0.75 : 0.95)])); const here = hitsOf(l.filter(m => m.t >= from - EPS && m.t < from + x.bar - EPS)); if (!here.length) return l; const full = here.reduce((a, h) => h.notes.length > a.notes.length ? h : a);
    return byTime([...keep, ...spots.flatMap((s, i) => { const was = here.findLast(h => h.t <= s.t + 0.05 && h.notes.length >= full.notes.length) || full; return was.notes.map(m => ({ ...m, t: s.t, l: round(Math.max(Math.min(s.l, (spots[i + 1]?.t ?? from + x.bar) - s.t) * 0.85, 0.1)) })); })]);
  },
  echoes(l, x) { const tune = tuneIn(x), gaps = gapsIn(tune, x.bars, x.bar, 2); return gaps.length ? gaps.reduce((r, g) => says(r, x, g, tune), l.filter(m => m.t >= x.len - 2 * x.bar)) : l; },
  yields(l, x) {
    const tune = tuneIn(x), out = []; if (!tune.length || x.T.kit) return l; for (let b = 0; b < x.bars; b++) { const from = b * x.bar, own = hitsOf(l.filter(m => m.t >= from - EPS && m.t < from + x.bar - EPS)), sung = tune.filter(m => m.t >= from - EPS && m.t < from + x.bar - EPS).length; const rests = b % 4 === 3 && own.length >= 4; if (rests) { const all = own.slice(0, 3).flatMap(h => h.notes).filter((m, k, a) => a.findIndex(q => q.n === m.n) === k).slice(0, 4); out.push(...all.map(m => ({ ...m, t: round(from), l: holds(x.T, m) ? round(x.bar * 0.9) : m.l }))); continue; } if (sung < 4 || own.length < 4) { out.push(...own.flatMap(h => h.notes)); continue; }
      const half = [own.filter(h => h.t < from + x.bar / 2 - EPS), own.filter(h => h.t >= from + x.bar / 2 - EPS)]; for (const [i, g] of half.entries()) { if (!g.length) continue; const all = g.flatMap(h => h.notes).filter((m, k, a) => a.findIndex(q => q.n === m.n) === k).slice(0, 3); out.push(...all.map(m => ({ ...m, t: round(from + i * x.bar / 2), l: holds(x.T, m) ? round(x.bar * 0.46) : m.l, v: round(m.v * 0.8) }))); } } return byTime([...l.filter(m => m.t < -EPS), ...out]);
  },
  // what everybody knows by the second round needs another floor
  fresh(l, x) {
    if (x.M.compound || x.bar < 4) return l; const at = whole(x, 0.5), old = l.filter(m => m.t < at - EPS), own = l.filter(m => m.t >= at - EPS), e = eighth(x.M), kind = song(x);
    if (x.T.kit) { const push = [[1.5, 3.5], [2.5], [0.75, 2.5], [3, 3.5]][kind % 4], open = x.T.kit.has('open'), more = []; for (let b = Math.round(at / x.bar); b < x.bars; b++) { for (const t of push) if (!own.some(m => part(x, m) === 'kick' && near(m.t, b * x.bar + t, 0.1))) more.push(hit(x, 'kick', b * x.bar + t, 0.7)); if (open) for (let t = 0.5; t < x.bar; t++) if (!own.some(m => part(x, m) === 'open' && near(m.t, b * x.bar + t, 0.1))) more.push(hit(x, 'open', b * x.bar + t, 0.45)); } return add(l, ...more); }
    const many = hitsOf(own).length / Math.max((x.len - at) / x.bar, 1);
    if (x.T.part === 'bass' && many >= 10) return byTime([...old, ...own.filter(m => !near(mod(m.t, 1), 0.25, 0.06)).map(m => near(mod(m.t, 1), 0, 0.06) ? { ...m, l: round(Math.min(m.l * 1.6, 0.45)), v: round(m.v * 1.05) } : m)]);
    if (x.T.part === 'bass' && many >= 6) return byTime([...old, ...own.map(m => near(mod(m.t, 1), 0.5, 0.06) && m.n + x.tr + 12 <= 57 ? { ...m, n: m.n + 12, v: round(m.v * 0.9) } : m)]);
    if (x.T.part === 'bass') return byTime([...old, ...hitsOf(own).flatMap((h, i, all) => { const m = h.notes.at(-1), to = all[i + 1]?.notes.at(-1), gap = (all[i + 1]?.t ?? x.len) - m.t; if (!to || to.n === m.n || gap < 2 * e - EPS || barOf(m.t, x.bar) === barOf(to.t, x.bar)) return h.notes; const t = round(to.t - e); return [{ ...m, l: round(Math.min(m.l, t - m.t)) }, { ...m, t, l: round(e * 0.9), n: stepInKey(to.n + x.tr, to.n > m.n ? -1 : 1, x.key) - x.tr, v: round(m.v * 0.85) }]; })]);
    const rate = hitsOf(own).length / (x.bars / 2); if (rate <= 1.5) return byTime([...old, ...CHORDS.drive(own, x).filter(m => m.t >= at - EPS)]); const beats = [[0, 1.5, 3], [0, 0.75, 2.5], [0, 2, 3.5], [0.5, 1.5, 3]][kind % 4], out = []; for (let b = Math.round(at / x.bar); b < x.bars; b++) { const here = hitsOf(own.filter(m => barOf(m.t, x.bar) === b)); if (!here.length) continue; const full = here.reduce((a, h) => h.notes.length > a.notes.length ? h : a); if (full.notes.length < 2) { out.push(...here.flatMap(h => h.notes)); continue; } beats.forEach((t, i) => { const was = here.filter(h => h.t <= b * x.bar + t + 0.05 && h.notes.length > 1).at(-1) || full; out.push(...was.notes.map(m => ({ ...m, t: round(b * x.bar + t), l: round(((beats[i + 1] ?? x.bar) - t) * 0.8) }))); }); } return byTime([...old, ...out]);
  },
  listens: l => l,
};
export function newChord(x, b) { return turnedChords({ ...x, bars: b + 1 }, b, b + 1)[b] || null; }
export const movedTo = (l, x, b, c, half) => { const from = (b + (half ? 0.5 : 0)) * x.bar, to = (b + 1) * x.bar, old = x.chord(b * x.bar); return !c || !old ? l : byTime([...l.filter(m => m.t < from - EPS || m.t >= to - EPS).map(m => half && !x.T.kit && m.t < from && m.t + m.l > from ? { ...m, l: round(from - m.t) } : m), ...(half ? (h => h.length ? h : hitsOf(l.filter(m => m.t >= b * x.bar - EPS && m.t < from)).slice(0, 1).map(k => ({ t: from, notes: k.notes.map(m => ({ ...m, t: round(from), l: round(Math.min(m.l, x.bar / 2)) })) })))(hitsOf(l.filter(m => m.t >= from - EPS && m.t < to - EPS))) : hitsOf(l.filter(m => m.t >= from - EPS && m.t < to - EPS))).flatMap(h => toChord(h, c, old, x.tr))]); };
// not the pitch of the note before it: two different notes stay two
export function beneath(l, x, roof) { const top = roof - x.tr; let last = null; return byTime(l).map(m => { let n = m.n; if (n > top) { n = null; for (let k = Math.floor(top); k > top - 9; k--) if (chordTone(x, m.t, k) === k && (k !== last || last === null)) { n = k; break; } n ??= Math.floor(top); } last = n; return n === m.n ? m : { ...m, n }; }); }
export const heldEnd = (l, x) => { const at = x.len - x.bar, here = hitsOf(l.filter(m => m.t >= at - EPS)); if (!here.length || here[0].t > at + 0.05) return l; const first = here.reduce((a, h) => h.t < at + 1.1 && h.notes.length > a.notes.length ? h : a); return [...l.filter(m => m.t < at - EPS), ...first.notes.map(m => ({ ...m, t: round(at), l: holds(x.T, m) ? round(x.bar * 0.95) : m.l }))]; };
/** the best answer is the end of what was just sung: `tune` has the notes up to there */
export function says(l, x, { from, to }, tune = []) {
  const e = eighth(x.M), kind = song(x) + Math.round(from), { w: _, s: __, whole: ___, run: ____, ...like } = l.findLast(m => m.t < to - EPS) || l[0] || x.T.notes[0];
  if (x.T.kit) { const s = sixteenth(x.M), who = x.T.kit.rows('tom').length > 1 && kind % 2 ? 'tom' : x.T.kit.has('snare') ? 'snare' : 'tom'; return add(l, ...['x-xx', '-x-x', 'xx-x', '--xx'][kind % 4].split('').map((c, i) => c === 'x' ? hit(x, who, round(to - (4 - i) * s), 0.4 + 0.08 * i) : null)); }
  if (x.T.part === 'bass') {
    // a walk ends on the one, where the bass has its next note anyway: anywhere else it leaves a hole behind it
    const one = Math.floor((to + 0.3) / x.bar) * x.bar, target = l.find(m => near(m.t, one, 0.05)); if (!target || one - from < 1 || one > x.len - EPS) return l; const at = one - 1.5, up = target.n > like.n || target.n === like.n && kind % 2 ? 1 : -1;
    return byTime([...l.filter(m => m.t < at - EPS || m.t >= one - EPS).map(m => m.t < at && m.t + m.l > at ? { ...m, l: round(at - m.t) } : m), ...[3, 2, 1].map(i => ({ ...like, t: round(one - i * e), n: deep(x, stepInKey(target.n + x.tr, -up * i, x.key) - x.tr), l: round(e * 0.9), v: round(target.v * 0.9) }))]);
  }
  const said = tune.filter(m => m.t < from + 0.1).slice(-3); if (said.length < 2 || !x.T.notes.length) return l; const mean = x.T.notes.reduce((s, m) => s + m.n, 0) / x.T.notes.length + x.tr, by = 12 * Math.max(Math.min(Math.round((mean + 3 - said[0].n) / 12), 1), -1), start = Math.ceil(from * 2) / 2, first = said[0].t, notes = said.map((m, i) => ({ ...like, t: round(start + m.t - first), l: round(Math.min(Math.max(m.l, 0.4), 1)), n: (i === said.length - 1 ? chordTone(x, start + m.t - first, m.n + by - x.tr) : keyTone(x, m.n + by - x.tr)), v: round(like.v * 1.05) })).filter(m => m.t < to - 0.2);
  return notes.length < 2 ? l : byTime([...l.filter(m => m.t < start - EPS || m.t >= to - EPS || m.l >= 1.4), ...notes]);
}
const leaves = part => (l, x) => l.filter(m => m.t < x.len * part - EPS).map(m => !x.T.kit && m.t + m.l > x.len * part ? { ...m, l: round(x.len * part - m.t) } : m);
const finale = (l, x) => { const at = x.len - x.bar, own = l.filter(m => m.t >= at - EPS); return own.length ? own : (hitsOf(l).at(-1)?.notes || []).map(m => ({ ...m, t: at })); };
/** plays the first beat that the bars before have promised, lets it ring for a bar and is there again for the last chord */
const lands = (l, x) => x.T.kit ? [hit(x, 'kick', 0, 1), hit(x, 'crash', 0, 0.8)].filter(Boolean) : [...l.filter(m => Math.abs(m.t) < 0.05).map(m => ({ ...m, l: holds(x.T, m) ? round(x.bar * 0.95) : m.l })), ...finale(l, x)];
const ALL = { ...BAND, lands, out1: leaves(0.25), out2: leaves(0.5), out3: leaves(0.75), once, rising, wakes, farewell, turned: (l, x) => turned(l, x), anew: (l, x) => turned(l, x, Math.ceil(x.bars / 2), x.bars - 2), under, sparkle, enter: (l, x) => x.bars < 4 ? l : add(l.filter(m => m.t >= waits(x) - EPS), ...(x.T.kit && x.T.part === 'drums' && x.S.hook ? [hit(x, 'crash', waits(x), 1)] : [])), after: (l, x) => l.filter(m => m.t >= four(x) - EPS), gap: (l, x) => { const at = Math.floor(x.bars / 2) * x.bar; return x.bars < 8 ? l : l.filter(m => m.t < at - x.bar - EPS || m.t >= at - EPS).map(m => !x.T.kit && m.t < at - x.bar && m.t + m.l > at - x.bar ? { ...m, l: round(at - x.bar - m.t) } : m); }, finale, quiet: softer(0.72), soft: softer(0.85), late: (l, x) => l.filter(m => m.t >= whole(x, 0.5) - EPS), early: (l, x) => l.filter(m => m.t < whole(x, 0.5) - EPS), fadein: (l, x) => l.map(m => ({ ...m, v: round(m.v * (0.25 + 0.75 * Math.max(m.t, 0) / x.len)) })), fadeout: (l, x) => l.map(m => ({ ...m, v: round(m.v * (1 - 0.8 * Math.max(m.t, 0) / x.len)) })) };
export const WAYS = { lands: 'plays the first beat and the last chord', out1: 'leaves after a quarter', out2: 'leaves in the middle', out3: 'leaves after three quarters', leadin: 'leads in before the bar line', upbeat: 'begins before the bar line', waits: 'waits two bars', strokes: 'first one stroke a bar', pulse: 'first only the pulse', skips: 'does not answer every time', job: 'sings along or answers, not both', hits: 'one bar together with the tune', echoes: 'repeats the end of each line', yields: 'steps back while much is sung', drops: 'is gone for one bar', fresh: 'something new in the second half', listens: 'answers where the tune rests', once: 'one hit, then silence', opens: 'soon leaves the first verse', lastcall: 'alone once more, and home', rising: 'grows towards the hook', wakes: 'silent, then a pulse, then everybody', line: 'a new last line', further: 'goes on another way', crown: 'climbs further the second time', breaksoff: 'begins the hook again and breaks off', homecoming: 'the hook once more, half as fast, and home', light: 'lighter', half: 'half time', hats: 'only hi-hats and shakers', kick: 'only the kick', grow: 'kick first, then the rest', shed: 'the kick stays longest', nokick: 'without the kick', open: 'opens up', blaze: 'at its fullest', halfway: 'half time, then at its fullest', crash: 'with a crash', build: 'builds up', lift: 'gathers speed', held: 'long notes', thin: 'fewer notes', broken: 'broken chords', drive: 'on every beat', wide: 'wider', simple: 'holds back', octaves: 'jumps octaves', tease: 'only a hint', answer: 'answers', verse: 'a verse tune of its own', climb: 'climbs towards the hook', other: 'another tune', octave: 'later an octave higher, too', sparse: 'only the main notes', low: 'an octave lower', high: 'an octave higher', summit: 'ends higher', double: 'with a second voice', top: 'with a second voice, later a high one', quiet: 'quiet', soft: 'softer', late: 'from the middle on', early: 'only the first half', enter: 'comes in after a breath', farewell: 'a few long notes on the way home', turned: 'other chords', anew: 'other chords the second time', under: 'a second tune', sparkle: 'with a high figure', after: 'comes in after four bars', gap: 'holds its breath once', finale: 'only the last chord', fadein: 'fades in', fadeout: 'fades out', muffled: 'opens slowly', dull: 'muffled' };
export const waysOf = T => T.track.kind === 'audio' ? ['quiet', 'late', 'early', 'muffled', 'dull'] : [...Object.keys(T.part === 'fx' ? {} : BY[T.part] && (T.track.kind === 'drums') === (BY[T.part] === DRUM) ? BY[T.part] : T.track.kind === 'drums' ? DRUM : CHORDS), ...Object.keys(ALL), 'muffled', 'dull'];
// a single line on a piano may be the tune somebody played: it can wait, get softer or rest, but nobody breaks it up or gives it other notes
const SPARES = new Set(['late', 'early', 'after', 'enter', 'waits', 'fadein', 'fadeout', 'gap', 'drops', 'once', 'finale', 'lands', 'out1', 'out2', 'out3']);
export function played(l, all, x) { const ways = maybeTune(x.T) ? all.filter(w => SPARES.has(w)) : all, can = new Set(waysOf(x.T)), own = x.T.track.kind === 'drums' ? DRUM : BY[x.T.part] && BY[x.T.part] !== DRUM ? BY[x.T.part] : CHORDS; for (const w of ways) if (can.has(w) && l.length) l = byTime((own[w] || ALL[w] || (k => k))(l, x)); return l; }

export function fill(l, x, big, k = 0) {
  if (x.T.part !== 'drums') return l; const { M, bar, len } = x, kit = x.T.kit, long = big ? bar : M.compound || bar <= 3 ? 1 : 2, from = len - long, s = sixteenth(M), n = Math.round(long / s), out = l.filter(m => m.t < from - EPS || (['kick', 'perc'].includes(part(x, m)) && kit.has('snare') && !big));
  const toms = kit.rows('tom'), who = kit.has('snare') ? 'snare' : M.has('snare') ? 'none' : toms.length ? 'tom' : kit.has('hat') ? 'hat' : 'perc', shapes = M.compound ? ['x-xxxx', '--x-xx', 'x-x-xx'] : ['--x-xxxx', 'x--x-xxx', 'x-x-xxxx'], shape = shapes[k % shapes.length], more = [];
  for (let i = 0; i < n; i++) { if (shape[(i + shape.length * 8 - n % shape.length) % shape.length] !== 'x') continue; const f = i / n, m = hit(x, who, from + i * s, 0.6 + 0.5 * f); if (m && toms.length > 1 && f >= 0.5) { const row = toms[Math.min(Math.floor((f - 0.5) * 2 * toms.length), toms.length - 1)], own = x.T.notes.find(q => rowOf(x.T.track, q) === row); more.push({ ...m, x: own ? own.x : kit.voice(row), n: own ? own.n : 60, v: round(0.75 + 0.3 * f), l: 0.5 }); } else more.push(m); } return add(out, ...more);
}
export function together(l, x) {
  if (x.M.compound || x.bar !== 4 || x.bars < 8 || !['bass', 'drums'].includes(x.T.part)) return l; const figure = [[2, 2.75, 3.5], [2.5, 3, 3.5], null, [2, 3, 3.5], [1.5, 2, 3]][Math.floor(song(x) / 3) % 5]; if (!figure) return l; let out = l;
  for (let b = 3; b < x.bars; b += 8) { const at = b * x.bar, of = m => m.t >= at + figure[0] - EPS && m.t < at + x.bar - EPS;
    if (x.T.kit) { if (x.T.kit.has('kick')) out = add(out.filter(m => !(of(m) && part(x, m) === 'kick')), ...figure.map((t, i) => hit(x, 'kick', at + t, i === 1 ? 0.85 : 1))); continue; }
    const root = l.filter(m => m.t >= at - EPS && m.t < at + figure[0] - EPS)[0]; if (root) out = byTime([...out.filter(m => !of(m)).map(m => m.t < at + figure[0] && m.t + m.l > at + figure[0] ? { ...m, l: round(at + figure[0] - m.t) } : m), ...figure.map((t, i) => ({ ...root, t: round(at + t), l: round(((figure[i + 1] ?? 4) - t) * 0.85) }))]); }
  return out;
}
export function leadIn(l, x, target) { if (x.T.part !== 'bass' || target === undefined || !l.length) return l; const last = l.at(-1), e = eighth(x.M), at = round(x.len - e); if (last.n === target || last.t > at + 0.02) return l; const n = stepInKey(target + (x.T.track.tr || 0), last.n < target ? -1 : 1, x.key) - (x.T.track.tr || 0); const c = x.chord(at), here = mod(n + (x.T.track.tr || 0), 12); if (n === last.n || Math.abs(n - last.n) > 9 || (c && [1, 11].some(d => c.pcs.has(mod(here + d, 12)) && !x.key.pcs.has(mod(here + d, 12))))) return l; return [...l.map(m => m === last ? { ...m, l: round(Math.min(m.l, at - m.t)) } : m).filter(m => m.l > 0.04), { ...last, t: at, l: round(e * 0.9), n, v: round(last.v * 0.9) }]; }
export const landing = (l, x) => x.T.part === 'drums' && l.some(m => m.t < x.bar && part(x, m) === 'kick') ? add(l, hit(x, 'crash', 0, 0.75)) : l;
export function hush(l, x, beats) { const at = x.len - beats; return l.filter(m => m.t < at - EPS).map(m => m.t + m.l > at && x.T.kit === null ? { ...m, l: round(Math.max(at - m.t, 0.05)) } : m); }
/** all land on the last word together, and that is the end */
export function onWord(l, x, word) {
  const { T } = x; if (T.part === 'fx') return l; const cut = l.filter(m => m.t < word.t - EPS).map(m => !T.kit && m.t + m.l > word.t ? { ...m, l: round(word.t - m.t) } : m); if (T.part === 'melody') return l.filter(m => m.t < word.t + 0.05); if (T.kit) return T.part === 'drums' ? add(cut, ...[hit(x, 'kick', word.t, 1), hit(x, 'crash', word.t, 0.8)].filter(Boolean)) : cut;
  const was = hitsOf(l.filter(m => m.t < word.t + 0.1)).at(-1)?.notes || [], there = hitsOf(l.filter(m => m.t >= word.t - EPS && m.t < word.t + 0.1)).at(-1)?.notes || was, c = x.chord(word.t), used = new Set(); return byTime([...cut, ...there.map(({ w: _, s: __, ...m }) => { const n = c ? nearest(m.n, k => c.pcs.has(mod(k + x.tr, 12)) && (T.part !== 'bass' || mod(k + x.tr, 12) === c.root) && !used.has(k)) : m.n; used.add(n); return { ...m, n, t: round(word.t), l: round(Math.min(Math.max(word.l, 2), x.len - word.t)) }; })]);
}
/** the second half of the section, or its only round, dies away */
export const faded = (l, x) => { const from = x.bars >= 2 * x.M.bars || x.bars >= 16 ? x.len / 2 : x.len / 4; return l.map(m => m.t <= from ? m : { ...m, v: round(m.v * Math.max(1 - (m.t - from) / (x.len - from), 0.01) ** 1.5) }); };
/** the band stops, and the last word comes back twice, softer each time */
export function echoed(l, x) {
  const { T } = x, at = x.len - 2; if (T.part === 'fx') return l; if (T.part !== 'melody') return hush(l, x, 2); const last = byTime(l).findLast(m => m.t < at + 0.3); if (!last || last.t < at - x.bar) return hush(l, x, 0.5); const kept = l.filter(m => m.t <= last.t + EPS), from = Math.max(last.t + Math.min(last.l, 1), at), { w: _, br: __, ln: ___, lk, lz, s, ...tone } = last;
  return [...kept.map(m => m === last ? { ...m, l: round(Math.min(m.l, 1)) } : m), ...[0.5, 1.25].map((d, i) => ({ ...tone, t: round(from + d), l: 0.5, v: round((last.v ?? 1) * [0.45, 0.25][i]) })).filter(m => m.t < x.len - 0.2)];
}
const third = c => c.pcs.has(mod(c.root + 4, 12)) || c.pcs.has(mod(c.root + 3, 12)) ? 1 : 0;
// a hook that goes up a step out of nowhere sounds like a mistake: the last two beats before it are the dominant of the new key
export function turnUp(l, x, lift) {
  const { T } = x, at = x.len - 2, root = mod(x.M.key.tonic + lift + 7, 12), pcs = [root, mod(root + 4, 12), mod(root + 7, 12)]; if (T.kit || T.part === 'fx' || !l.length) return l;
  const before = l.filter(m => m.t < at - EPS).map(m => m.t + m.l > at ? { ...m, l: round(at - m.t) } : m); if (['melody', 'counter', 'backing'].includes(T.part)) return before; const like = hitsOf(l.filter(m => m.t < x.len - EPS)).reduce((a, h) => h.notes.length > a.notes.length ? h : a).notes, used = new Set();
  const notes = (T.part === 'bass' ? like.slice(0, 1) : like).map(m => ({ ...m, n: nearest(m.n, k => (T.part === 'bass' ? mod(k + x.tr, 12) === root : pcs.includes(mod(k + x.tr, 12)) && !used.has(k))) })).map(m => (used.add(m.n), m)).filter((m, i, own) => own.findIndex(k => k.n === m.n) === i);
  return [...before, ...notes.map(({ w, s: _, sl, sn, ...m }) => ({ ...m, t: round(at), l: 1.8 }))];
}
export function stabs(l, x) {
  const at = x.len - x.bar, from = l.filter(m => m.t >= at - EPS && m.t < x.len - EPS), { T } = x, keep = l.filter(m => m.t < at - EPS).map(m => m.t + m.l > at && !T.kit ? { ...m, l: round(at - m.t) } : m); if (T.part === 'fx' || !from.length) return l; const beats = [0, 1, 2].filter(b => b < x.bar - 0.9);
  if (T.kit) return add(keep, ...beats.flatMap(b => [hit(x, 'kick', at + b, 1), hit(x, 'snare', at + b, 0.9)])); const chord = hitsOf(from).reduce((a, h) => h.notes.length > a.notes.length ? h : a).notes; if (T.part === 'melody' || T.part === 'counter') return hush(l, x, 1); return [...keep, ...beats.flatMap(b => chord.map(m => ({ ...m, t: round(at + b), l: 0.4 })))];
}
// the last chord has two bars to die away in, or a fast song is over before one knows it
export const restsFor = x => x.S.kind === 'outro' && x.S.rings !== 'first' && x.bars >= 4 && !x.S.same ? 2 : 1;
export function ring(l, x) {
  const at = x.S.rings === 'first' ? 0 : x.len - x.bar * restsFor(x), { T, M } = x, before = l.filter(m => m.t < at - EPS).map(m => ['fx'].includes(T.part) ? m : { ...m, l: T.kit ? m.l : round(Math.min(m.l, at - m.t)) }); if (T.part === 'fx') return before; if (T.kit) return add(before, ...(l.some(m => m.t >= at - x.bar - EPS && m.t < at + x.bar) ? [hit(x, 'kick', at, 1), T.kit.has('crash') ? hit(x, 'crash', at, 0.9) : T.kit.has('open') ? hit(x, 'open', at, 0.8) : null].filter(Boolean) : []));
  const home = [...Array(M.bars).keys()].filter(b => { const c = M.chord(b * M.bar); return c && c.root === M.key.tonic; }).sort((a, b) => third(M.chord(b * M.bar)) - third(M.chord(a * M.bar)) || a - b)[0] ?? 0, there = M.chord(home * M.bar),
    // a hook that never touches the home chord would leave the song hanging on its first one
    chord = there && there.root !== M.key.tonic && x.S.kind === 'outro' && !x.S.same ? { root: M.key.tonic, pcs: new Set([0, M.key.pcs.has(mod(M.key.tonic + 4, 12)) ? 4 : 3, 7].map(d => mod(M.key.tonic + d, 12))) } : there, tones = chord ? [...chord.pcs] : null, lands = tones && tones.filter(k => [0, 3, 4, 7].includes(mod(k - chord.root, 12))), end = T.notes.filter(m => m.t >= home * M.bar - EPS && m.t < (home + 1) * M.bar - EPS), hits = hitsOf(end.length ? end : (x.S.with?.[T.id] || []).includes('finale') ? T.notes.filter(m => m.t >= -EPS) : []); if (!hits.length || !l.length) return before;
  const line = T.part === 'melody' || T.part === 'counter' || T.part === 'backing'; let last = (T.part === 'melody' || T.part === 'counter' ? [hits[0].notes.at(-1)] : hits.reduce((a, h) => h.notes.length > a.notes.length ? h : a).notes); const tr = x.tr ?? (T.track.tr || 0); const may = line && lands?.length ? lands : tones; if (may) last = last.map(m => ({ ...m, n: may.includes(mod(m.n + tr, 12)) ? m.n : nearest(m.n, k => may.includes(mod(k + tr, 12))) })); if (line && T.part !== 'backing' && (x.alone || !chord || chord.root === M.key.tonic)) last = last.map(m => ({ ...m, n: nearest(m.n - 2, k => mod(k + tr, 12) === M.key.tonic) })); if (T.part === 'bass' && chord) { const l = T.notes.map(m => m.n).sort((a, b) => a - b), roots = l.filter(k => mod(k + tr, 12) === chord.root); last = [{ ...last[0], n: roots[roots.length >> 1] ?? nearest(l[l.length >> 1], k => mod(k + tr, 12) === chord.root) }]; }
  last = last.filter((m, i) => last.findIndex(k => k.n === m.n) === i); return [...before, ...last.map(({ w, ...m }) => ({ ...m, t: at, l: round(holds(T, m) ? (x.len - at) * 0.97 : m.l) }))];
}
