import { index } from '../model.js';
import { sounding } from '../score.js';

const LONG = 9, WIDE = 46, REST = 1.4;
const words = list => { const out = []; for (const h of list) { const w = h.m.w; if (!w) { if (out.length) out.at(-1).end = Math.max(out.at(-1).end, h.t + h.m.l); continue; } const last = out.at(-1), part = w.endsWith('-') && w.length > 1 ? w.slice(0, -1) : w; if (last?.open) { last.text += part; last.end = h.t + h.m.l; last.open = part !== w; } else out.push({ t: h.t, end: h.t + h.m.l, text: part, open: part !== w }); } return out.map(({ open, ...w }) => w); };
const said = l => l.map(w => w.text).join(' '), line = l => ({ t: l[0].t, end: Math.max(...l.map(w => w.end)), text: said(l), words: l });
/** too long to be read at a glance: cut at the longest breath near the middle, a comma counts as one */
function short(l) {
  if (l.length <= LONG && said(l).length <= WIDE || l.length < 4) return [l]; let best = 0, at = l.length >> 1; for (let i = 2; i <= l.length - 2; i++) { const v = l[i].t - l[i - 1].end + (/[,.;:!?]$/.test(l[i - 1].text) ? 1 : 0) + 1 - Math.abs(i / l.length - 0.5) * 2; if (v > best) { best = v; at = i; } } return [...short(l.slice(0, at)), ...short(l.slice(at))];
}
/** who sings here: the instrument with the most words, else the voice, else the tune */
export function voiceOf(p, from, to) {
  const l = p.tracks.filter(t => t.kind === 'notes' && !t.mute).map(t => { const h = sounding(p, t.id, from, to); return { id: t.id, role: t.role, n: h.length, w: h.filter(k => k.m.w).length }; }).filter(t => t.n); return (l.filter(t => t.w).sort((a, b) => b.w - a.w)[0] || l.find(t => t.role === 'vocal') || l.find(t => t.role === 'lead'))?.id ?? null;
}
/** What is sung from beat `from` to beat `to`: {track, notes: [{t, end, n}], lines: [{t, end, text, words: [{t, end, text}]}]}. Every block with words is a line, long rests and long lines are cut */
export function linesOf(p, from, to) {
  const track = voiceOf(p, from, to); if (!track) return { track, notes: [], lines: [] }; const list = sounding(p, track, from, to).sort((a, b) => a.t - b.t), groups = []; let key = null;
  for (const h of list) { const k = `${h.c.id} ${h.k}`, last = groups.at(-1), rest = last && h.t - Math.max(...last.map(o => o.t + o.m.l)) > REST && !last.at(-1).m.w?.endsWith('-'); if (k !== key || rest) groups.push([h]); else last.push(h); key = k; }
  return { track, notes: list.map(h => ({ t: h.t, end: Math.min(h.t + h.m.l, to), n: h.n })), lines: groups.map(words).filter(l => l.length).flatMap(short).map(line) };
}
/** The same from what `app.words.lines(from, to)` gives (part Words): of all who sing there the one with the most words. Its lines are cut to be read at a glance, the notes come from the song */
export function linesFrom(all, p, from, to) {
  all = all.filter(l => l.text && l.words.length && (l.from + l.to) / 2 >= from && (l.from + l.to) / 2 < to);   // a line that only rings on from the part before is not sung here, a pick-up into this one is
  const many = new Map(); for (const l of all) many.set(l.track, (many.get(l.track) || 0) + l.words.length); const track = [...many].sort((a, b) => b[1] - a[1])[0]?.[0]; if (!track) return linesOf(p, from, to);
  return { track, notes: sounding(p, track, from, to).sort((a, b) => a.t - b.t).map(h => ({ t: h.t, end: Math.min(h.t + h.m.l, to), n: h.n })), lines: all.filter(l => l.track === track).flatMap(l => short(l.words.map(w => ({ t: w.from, end: w.to, text: w.text })))).map(line) };
}
/** which line stands there at this beat: the one that has begun, before the first the first */
export const lineAt = (lines, beat) => Math.max(lines.findLastIndex(l => l.t <= beat + 1e-3), 0);
/** rows of a recording that lie on this voice: its bars are silent while the person's own voice sings them */
export const rowFor = (p, from, to) => { const x = index(p), rows = p.tracks.filter(t => t.kind === 'audio' && t.role === 'vocal'); return rows.find(t => (x.lanes.get(t.id) || []).some(c => c.t < to && c.t + c.len > from))?.id ?? rows.find(t => !(x.lanes.get(t.id) || []).length)?.id ?? rows[0]?.id; };

/**
 * Two parts of one performance become one: b was sung from beat `at` on, a little before a was cut off. {ch, rate, pre, secs}: pre seconds lie before the first beat of the part.
 * They meet at the quietest place that both have, and b becomes as loud as a was there.
 */
export function joined(a, b, gap, room) {
  const { rate } = a, zero = Math.round((a.pre + gap) * rate) - Math.round(b.pre * rate), end = Math.min(a.ch[0].length, Math.round((a.pre + a.secs) * rate)), lo = Math.round((a.pre + gap) * rate), hi = Math.min(end, lo + Math.round(room * rate), zero + b.ch[0].length), n = Math.round(0.012 * rate), step = Math.round(0.005 * rate), x = a.ch[0], y = b.ch[0];
  const power = (s, from, to) => { let e = 0, k = 0; for (let i = Math.max(from, 0); i < Math.min(to, s.length); i++) { e += s[i] * s[i]; k++; } return k ? e / k : 0; }, loud = (s, from, to) => { const l = []; for (let i = from; i < to; i += step * 4) l.push(power(s, i, i + step * 4)); l.sort((p, q) => p - q); return Math.sqrt(l[Math.floor(l.length * 0.8)] || 0); };
  const both = [loud(x, lo, hi), loud(y, lo - zero, hi - zero)], all = [loud(x, 0, end), loud(y, 0, y.length)], [u, v] = both[0] > 0.02 && both[1] > 0.02 ? both : all, k = v > 1e-4 ? Math.min(Math.max(u / v, 0.25), 4) : 1;
  let at = Math.max(Math.min(lo, hi - n), 0), least = Infinity; for (let i = lo; i < hi - n; i += step) { const e = power(x, i - step, i + n) + k * k * power(y, i - zero - step, i - zero + n); if (e < least) { least = e; at = i; } }
  const long = Math.max(zero + y.length, at + n), ch = Array.from({ length: Math.max(a.ch.length, b.ch.length) }, (_, c) => { const p = a.ch[c] || a.ch[0], q = b.ch[c] || b.ch[0], out = new Float32Array(long); out.set(p.subarray(0, at)); for (let i = at; i < long; i++) { const f = Math.min((i - at) / n, 1), w = i < p.length && f < 1 ? p[i] * (1 - f) : 0, z = i - zero; out[i] = w + (z >= 0 && z < q.length ? q[z] * k * f : 0); } return out; });
  let top = 0; for (const c of ch) for (const s of c) top = Math.max(top, Math.abs(s)); if (top > 0.95) for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= 0.9 / top; return { ...a, ch, secs: gap + b.secs, over: a.over || b.over };
}
/** seconds after the first beat at which the first sound of the voice begins */
export function firstSound({ ch: [x], rate, pre }) { const n = Math.round(rate / 50); let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); for (let i = 0; i + n < x.length; i += n) { let e = 0; for (let k = i; k < i + n; k++) e += x[k] * x[k]; if (Math.sqrt(e / n) > top * 0.08) return Math.max(i / rate - pre, 0); } return 0; }
