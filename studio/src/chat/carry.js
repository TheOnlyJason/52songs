import { bars as barsIn, places } from '../ops.js';
import { follow, lengthOf } from '../model.js';

const PLACED = new Set(['insert_bars', 'remove_bars', 'repeat_section', 'remove_section', 'move_section', 'arrange']);
const runs = l => l.reduce((out, b) => { const e = out.at(-1); if (e && e[1] === b - 1) e[1] = b; else out.push([b, b]); return out; }, []).map(([a, b]) => a === b ? String(a) : `${a}-${b}`).join(',');

/**
 * The operations that Claude wrote for the song `a`, for the song `b` in which sections were copied, moved or removed meanwhile: {ops, gone: bars of `a` that are no longer there}.
 * null: nothing of the place is left, or the operations build on places that they moved themselves.
 */
export function carriedOver(ops, a, b) {
  const known = new Map(), last = Math.round(lengthOf(a) / a.bar), at = n => { if (!known.has(n)) { const r = n > last ? null : follow(a, b, [(n - 1) * a.bar, n * a.bar]); known.set(n, r ? Math.round(r[0] / b.bar) + 1 : null); } return known.get(n); }, gone = new Set();
  const list = text => places(a, text).flatMap(s => Array.from({ length: Math.max(Math.ceil(s.to / a.bar - 1e-6) - Math.floor(s.from / a.bar + 1e-6), 0) }, (_, i) => Math.floor(s.from / a.bar + 1e-6) + i + 1));
  const moved = l => { const out = []; for (const n of l) { const m = at(n); if (m === null) gone.add(n); else out.push(m); } return [...new Set(out)].sort((x, y) => x - y); }, whole = text => { try { return places(a, text).some(s => s.all); } catch { return false; } }, none = () => { throw new Error('gone'); };
  const spot = text => { const l = moved(list(text)); return l.length ? runs(l) : none(); }, first = v => { const m = /^\s*(?:bar\s*)?(\d+)\s*$/i.exec(String(v)); const n = m ? +m[1] : list(v)[0]; return at(n) ?? none(); };
  const notes = text => { const out = String(text).split('\n').flatMap(line => { const m = /^(\s*)(\d+(?:\s*[-–]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–]\s*\d+)?)*)\s*:(.*)$/.exec(line); if (!m) return [line]; const l = moved(list(m[2].replace(/–/g, '-'))); return l.length ? [`${m[1]}${runs(l)}:${m[3]}`] : []; }); return out.some(s => /^\s*\d/.test(s)) ? out.join('\n') : none(); };
  const out = []; let left = 0, turned = false;
  for (const o of ops) {
    const placed = ['bars', 'section', 'notes', 'from', 'at', 'before', 'after'].some(k => o[k] !== undefined && o[k] !== null); if (turned && placed) return null; if (PLACED.has(o.op)) turned = true;
    try {
      const q = { ...o }, text = barsIn(o); if (PLACED.has(o.op)) { for (const k of ['section', 'before', 'after']) if (o[k] !== undefined && o[k] !== null) q[k] = named(o[k]); if (o.op === 'arrange') return null; if (o.op === 'remove_bars') q.bars = spot(text); if (o.op === 'insert_bars' && o.at !== undefined) q.at = first(o.at); out.push(q); continue; }
      if (text !== undefined && !whole(text) && o.op !== 'rename_section') { delete q.section; q.bars = spot(text); } if (o.op === 'rename_section') q.section = named(o.section ?? o.bars); if (typeof o.notes === 'string') q.notes = notes(o.notes); if (o.op === 'copy' && o.to !== undefined) q.to = [o.to].flat().map(first);
      if (o.op === 'fade' && o.from !== undefined) { const f = Number(o.from), t = Number(o.to), x = moved(Array.from({ length: t - f + 1 }, (_, i) => f + i)); if (!x.length || x.at(-1) - x[0] !== x.length - 1) none(); q.from = x[0]; q.to = x.at(-1); } out.push(q);
    } catch (e) { if (e.message !== 'gone') return null; left++; }
  }
  return out.length ? { ops: out, gone: [...gone].sort((x, y) => x - y), left } : null;

  /** the section that now holds the first bar of the one that was meant */
  function named(text) { const n = list(text)[0], m = at(n), s = m && b.sections.find(s => s.t <= (m - 1) * b.bar + 1e-3 && s.t + s.len > (m - 1) * b.bar + 1e-3); return s ? s.name : none(); }
}
