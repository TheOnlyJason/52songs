import { many } from '../doctor/examine.js';
import { index } from '../model.js';
import { low, the, turn } from './repair.js';

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), dB = x => `${Math.abs(Math.round(x * 2) / 2)} dB`, hertz = x => x >= 1000 ? `${Math.round(x / 100) / 10} kHz` : `${Math.round(x)} Hz`;
/** What is different about an instrument, in one line that names it. */
function lineOf(was, now) {
  const out = [], a = was.strip || {}, b = now.strip || {}, level = 20 * Math.log10(Math.max(now.vol ?? 1, 1e-4) / Math.max(was.vol ?? 1, 1e-4)), bands = [['low', x => `below ${hertz(x * 1.4)}`], ['a', x => `around ${hertz(x)}`], ['b', x => `around ${hertz(x)}`], ['high', x => `above ${hertz(x * 0.7)}`]];
  if (!same(a.comp, b.comp)) out.push('as loud as before'); if (Math.abs(level) >= 0.25) out.push(`${dB(level)} ${level > 0 ? 'louder' : 'softer'}`);
  if (!same(was.duck, now.duck)) { const more = (now.duck?.db || 0) - (was.duck?.db || 0); out.push(`${more < 0 ? 'less' : 'more'} room for the kick`); }
  for (const [k, where] of bands) { const d = (b[k]?.[1] || 0) - (a[k]?.[1] || 0); if (Math.abs(d) >= 0.25) out.push(`${dB(d)} ${d > 0 ? 'more' : 'less'} ${where(b[k]?.[0] ?? a[k][0])}`); }
  return `${now.name}: ${out.join(', ') || 'other settings'}`;
}

/** The same as something to say yes to, without figures. */
function askOf(was, now) { const level = 20 * Math.log10(Math.max(now.vol ?? 1, 1e-4) / Math.max(was.vol ?? 1, 1e-4)), who = the(now.name); return Math.abs(level) >= 0.25 ? turn(who, level) : `Make ${who} as loud as before`; }

/**
 * The repairs by instrument, so that each can be switched off by itself: no two of them change the same setting. {done, steps}, one step for each.
 * Notes come first and what concerns all instruments last, as they were found.
 */
export function gather(after, { done, steps, project }) {
  if (!done.length) return { done: [], steps: [] }; let n = 0; while (done[n]?.notes) n++; const rest = done.slice(n), out = { done: done.slice(0, n), steps: steps.slice(0, n) }, end = index(project).tracks, touches = (d, id) => (d.tracks || (d.ops || []).filter(o => !o.bars).flatMap(o => o.tracks || [])).includes(id), reasons = l => [...new Set(l.map(d => d.for))].join('; ');
  let p = n ? steps[n - 1] : after; const add = (d, q) => { out.done.push(d); out.steps.push(p = q); };
  for (const t of p.tracks) { const now = end.get(t.id), { role: _, ...a } = t, { role: __, ...b } = now || {}; if (!now || same(a, b)) continue; const mine = rest.filter(d => touches(d, t.id)); add({ for: reasons(mine.length ? mine : rest), say: (mine[0] || rest[0]).say, ask: askOf(t, now), title: lineOf(t, now), tracks: [t.id] }, { ...p, tracks: p.tracks.map(x => x.id === t.id ? now : x) }); }
  const { tracks: _, ...a } = p, { tracks: __, ...b } = project, left = rest.filter(d => d.notes || (d.ops || []).some(o => o.bars || !o.tracks || o.tracks[0] === 'all')); if (!same(a, b)) add({ for: reasons(left.length ? left : rest), say: (left[0] || rest[0]).say, ask: (left.length ? left : rest).map((d, i) => i ? low(d.ask) : d.ask).join(' and '), title: (left.length ? left : rest).map(d => d.title).join('; '), tracks: [] }, project); else if (out.steps.length) out.steps[out.steps.length - 1] = project;
  return out;
}
