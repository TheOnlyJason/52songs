import * as M from '../model.js';
import * as R from './steps.js';
import { sounding } from '../score.js';
import { gridOf, kindOf, loopView } from './groove.js';

const { index, round } = M, mean = l => l.reduce((s, x) => s + x, 0) / l.length, middle = l => { const s = [...l].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; }, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const FULL_SWING = 0.32, SURE = 3;

/** the swing of a guide song (app.brain.guide.drums), whose scale goes from 0.5, straight, to 0.67, triplets */
export const guideFeel = guide => { const d = guide?.drums; return d && typeof d.swing === 'number' && d.sure >= 0.3 ? { swing: round(clamp((2 * d.swing - 1) / FULL_SWING, 0, 1)), swingOnly: true } : null; };
export const kitOf = (p, from = 0, to = Infinity) => p.tracks.filter(t => t.kind === 'drums').map(t => [t, sounding(p, t.id, from, to).length]).sort((a, b) => b[1] - a[1])[0]?.[0];

/**
 * How a drum part is played, never what: swing, and for each 16th of the bar how far ahead or behind it comes and how loud it is against the usual hit of the same drum.
 * Null where there is too little to learn from, or where the beats are divided in another way than `like` divides them.
 */
export function feelOf(p, from, to, like = p) {
  const g = gridOf(p); if (g.beat !== gridOf(like).beat) return null; const kit = kitOf(p, from, to); if (!kit) return null;
  const hits = sounding(p, kit.id, from, to).map(h => { const s = h.t - from, k = Math.round(s / g.step); return { k: ((k % g.bar) + g.bar) % g.bar, off: s - k * g.step, v: (h.m.v ?? 1) / R.normalOf(p, kit.id, h.row), kind: kindOf(kit.rows[h.row]) }; }).filter(h => h.kind !== 'crash' && Math.abs(h.off) < g.step * 0.4);   // what lies between two steps is a roll, not a feel
  if (hits.length < 8) return null;
  const odd = hits.filter(h => h.k % 2).map(h => h.off), late = odd.length >= SURE ? middle(odd) : 0, swing = odd.length < SURE ? null : late > g.step * 0.02 ? round(clamp(late / g.step / FULL_SWING, 0, 1)) : 0, at = {}, level = {}, put = (o, key, x) => { (o[key] ||= []).push(x); };
  for (const h of hits) { put(at, h.k, h.off - (h.k % 2 ? swing * g.step * FULL_SWING : 0)); put(level, `${h.kind} ${h.k}`, h.v); put(level, `any ${h.k % g.beat}`, h.v); }
  const steady = (o, fn) => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, round(fn(l))])); return { swing, beat: g.beat, bar: g.bar, step: g.step, at: steady(at, l => { const x = clamp(middle(l) / g.step, -0.4, 0.4); return Math.abs(x) < 0.01 ? 0 : x; }), level: steady(level, mean), any: hits.length };
}

/** The feel on the loop that plays here. Which steps are played stays; ghost notes stay ghost notes. */
export function withFeel(p, track, view, feel) {
  const g = gridOf(p); if (!feel) return p; if (feel.swingOnly) return R.setSwing(p, feel.swing); if (feel.beat !== g.beat) return p; const v = loopView(p, track, view), at = R.blockAt(p, track, v.from); if (!at) return p; const q = feel.swing === null ? p : R.setSwing(p, feel.swing), t = index(q).tracks.get(track), loop = index(q).pats.get(at.q.id), shift = Math.round(v.from / g.step);
  return M.setNotes(q, loop.id, loop.notes.map(n => {
    const s = R.straight(q, n.t), k = Math.round(s / g.step); if (n.t >= loop.len - 1e-4 || Math.abs(s - k * g.step) > g.step * 0.45) return n; const place = (((k + shift) % feel.bar) + feel.bar) % feel.bar, r = M.rowOf(t, n), kind = kindOf(t.rows[r]), base = R.normalOf(p, track, r), soft = (n.v ?? 1) < base * 0.72;
    const off = feel.at[place] ?? feel.at[place % feel.beat] ?? 0, accent = feel.level[`${kind} ${place}`] ?? feel.level[`any ${place % feel.beat}`] ?? 1, level = round(base * (soft ? accent < 0.72 ? clamp(accent, 0.3, 0.7) : R.LOUD.o : clamp(accent, 0.75, 1.5)));   // never across the line between a hit and a ghost note, or a second time would change it again
   
    const { v: _, ...rest } = n; return { ...rest, t: k === 0 && off < 0 ? 0 : round(clamp(R.swung(q, round(k * g.step)) + off * g.step, 0, loop.len - 0.01)), ...(level === 1 ? {} : { v: level }) };
  }));
}
