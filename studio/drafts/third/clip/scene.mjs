// Pure: what a clip shows. No page, no canvas; times in beats of the song.
import { sounding } from '/score.js';
import { kindOf } from '/rack/groove.js';

const EPS = 1e-6, clean = w => String(w || '').replace(/[-~]+$/, '').replace(/\s+/g, ' ').trim();
/** the sung lines in this stretch: [{from, to, syl: [{t, l, n, w, join}]}]; join: the word goes on in the next syllable */
export function linesOf(p, from, to) {
  const voices = p.tracks.filter(t => t.kind === 'notes' && !t.mute && p.patterns.some(q => q.track === t.id && q.notes.some(n => n.w)));
  if (!voices.length) return []; const lead = voices.find(t => t.role === 'vocal') || voices[0], hits = sounding(p, lead.id, from, to), lines = []; let now = null;
  for (const h of hits) {
    // a loop can hold several lines: a new one begins after a rest, or every two bars
    const w = h.m.w, last = now?.syl.at(-1), n = now?.syl.length || 0, two = p.bar * (p.bar * 60 / p.bpm > 2.6 ? 1 : 2), rest = last && !last.join && ((n > 3 && h.t - last.t - last.l > 0.6) || (n > 4 && h.q.len > two * 2.2 && Math.floor((h.t - h.c.t) / two + 0.05) > Math.floor((now.syl[0].t - h.c.t) / two + 0.05)) || n > 13); if (!now || h.c !== now.c || h.k !== now.k || (rest && w && w !== '~')) lines.push(now = { c: h.c, k: h.k, syl: [], of: h.q.notes.filter(m => m.w && m.w !== '~').length });
    if (!w || w === '~') { const last = now.syl.at(-1); if (last) last.l = h.t + h.m.l - last.t; continue; }
    now.syl.push({ t: h.t, l: h.m.l, n: h.n, w: clean(w), join: /-$/.test(w) });
  }
  const list = lines.filter(l => l.syl.length && !(l.syl[0].t > to - p.bar && l.c && l.syl.length < l.of / 2)).flatMap(cards); list.forEach((l, i) => { l.from = l.syl[0].t; l.to = Math.max(...l.syl.map(s => s.t + s.l)); l.i = i; delete l.c; delete l.k; });
  // a line is on the screen from the end of the one before, so that it can be read before it is sung
  list.forEach((l, i) => { const prev = list[i - 1]; l.on = i ? Math.min(Math.max(Math.min(prev.to, l.from - 0.05), prev.syl.at(-1).t + 0.5), l.from) : from; }); list.forEach((l, i) => { l.off = list[i + 1]?.on ?? to; }); return list;
}
const SMALL = /^(a|an|the|of|to|in|on|at|and|or|but|with|for|from|by|my|your|its|it|is|was|were|be|as|so|if|that|this|i)$/i, plain = w => w.map(s => s.w).join('').replace(/[^\p{L}']/gu, '');
/**
 * Syllables -> words -> at most three rows that fill the width. Letters as large as they can be come first, then a break where the singer breathes or at a comma,
 * and no row that only holds words nobody would shout ("with a")
 */
export function rowsOf(line, measure, { width, gap, most = 3, high = 400, tall = 900 }) {
  const words = []; for (const s of line.syl) { const w = words.at(-1); if (w && w.at(-1).join) w.push(s); else words.push([s]); }
  const unit = w => w.reduce((a, s) => a + measure(s.w), 0), size = (r, pads) => (width - pads) / r.reduce((a, w) => a + unit(w), 0); let top = null; const n = words.length;
  const tries = (from, rows) => {
    if (from < n) { if (rows.length < most) for (let k = rows.length === most - 1 ? n : from + 1; k <= n; k++) tries(k, [...rows, words.slice(from, k)]); return; }
    const pack = rows.map(r => Math.min(size(r, r.length * gap * 2 + (r.length - 1) * gap), high)), sum = pack.reduce((a, s) => a + s * 1.32, 0), scale = Math.min(1, tall / sum); let good = Math.min(...pack) * scale + pack.reduce((a, s) => a + s, 0) / pack.length * scale * 0.2; if (Math.min(...pack) < 20) return;
    rows.forEach((r, i) => { const a = r.at(-1).at(-1), b = rows[i + 1]?.[0][0]; if (r.every(w => SMALL.test(plain(w)))) good -= 110; if (!b) return; if (/[,.!?;:]$/.test(a.w)) good += 60; if (SMALL.test(plain(r.at(-1)))) good -= 25; good += Math.min(Math.max(b.t - a.t - a.l, 0), 1) * 30 + Math.min(a.l, 1.5) * 10; }); if (!top || good > top.good) top = { good, rows, pack: pack.map(s => s * scale) };
  }; tries(0, []); return top.rows.map((words, i) => ({ size: top.pack[i], words }));
}
/** a line with more than eight syllables is two pictures: cut where the singer breathes, holds a note or makes a comma, near the middle */
function cards(l) {
  const n = l.syl.length; if (n < 9) return [l]; let best = null; for (let k = 3; k <= n - 3; k++) { const a = l.syl[k - 1], b = l.syl[k]; if (a.join) continue; const good = Math.min(Math.max(b.t - a.t - a.l, 0), 1) * 2 + Math.min(a.l, 2) + (/[,.!?;:]$/.test(a.w) ? 1.5 : 0) - (SMALL.test(a.w) ? 0.8 : 0) - Math.abs(k - n / 2) / n * 2; if (!best || good > best.good) best = { good, k }; }
  return best ? [...cards({ ...l, syl: l.syl.slice(0, best.k) }), ...cards({ ...l, syl: l.syl.slice(best.k) })] : [l];
}
/** every sounding note as a light: {t, l, v, col, row, color, kind} on a wall with a column for every 8th of the bar */
export function lightsOf(p, from, to, lead) {
  const compound = /^\s*(6|9|12)\/8/.test(p.meter || ''), per = compound ? 3 : 2, cols = Math.max(Math.round(p.bar * per), 4), out = [], drums = p.tracks.filter(t => t.kind === 'drums' && !t.mute), tuned = p.tracks.filter(t => t.kind === 'notes' && !t.mute && t.id !== lead);
  const bands = [], add = (key, color, n) => { bands.push({ key, color, n }); }, of = new Map(), has = (t, r) => sounding(p, t.id, from, to).some(h => r === undefined || h.row === r);
  for (const t of drums) { const kinds = [...new Set(t.rows.map(kindOf))]; for (const kind of ['kick', 'snare', 'clap', 'hat', 'open', 'perc', 'tom', 'crash', ...kinds]) if (kinds.includes(kind) && !bands.some(b => b.key === kind) && t.rows.some((n, r) => kindOf(n) === kind && has(t, r))) add(kind, t.color, 1); }
  const place = { bass: 0, chords: 1, pad: 2, keys: 3, lead: 4, backing: 5 }; for (const t of [...tuned].sort((a, b) => (place[a.role] ?? 3) - (place[b.role] ?? 3))) if (has(t)) add(t.id, t.color, t.role === 'bass' ? 2 : t.role === 'chords' ? 3 : 2);
  const spare = Math.max(Math.round(1920 / (1080 / cols)) - bands.reduce((a, b) => a + b.n, 0), 0); let row = 0; bands.forEach((b, i) => { b.row = row; row += b.n; }); const rows = Math.max(row, Math.round(1920 / (1080 / cols)));
  // rows that are left over go to the bands from the top down, so that the wall is full
  for (let k = 0; k < spare; k++) bands[bands.length - 1 - k % bands.length].n++; row = 0; for (const b of bands) { b.row = row; row += b.n; of.set(b.key, b); }
  for (const t of drums) for (const h of sounding(p, t.id, from, to)) { const kind = kindOf(t.rows[h.row]), b = of.get(kind); if (b) out.push({ t: h.t, l: Math.min(h.m.l, 0.5), v: h.m.v ?? 1, band: b, row: b.row, rows: b.n, color: t.color, kind }); }
  for (const t of tuned) { const l = sounding(p, t.id, from, to), b = of.get(t.id); if (!b || !l.length) continue; const lo = Math.min(...l.map(h => h.n)), hi = Math.max(...l.map(h => h.n)); for (const h of l) out.push({ t: h.t, l: h.m.l, v: h.m.v ?? 1, band: b, row: b.row + Math.min(Math.floor((h.n - lo) / Math.max(hi - lo + 1, 1) * b.n), b.n - 1), rows: 1, color: t.color, kind: t.role }); }
  for (const h of out) { h.at = (h.t - from) * per; h.col = ((Math.round(h.at) % cols) + cols) % cols; h.end = h.t + h.l; } out.sort((a, b) => a.t - b.t);
  // what plays alone gets more of the wall
  for (const h of out) { const near = new Set(out.filter(k => k.t < h.t + 0.6 && k.end > h.t - 0.6).map(k => k.band)); h.alone = near.size <= 1 ? 1 : near.size === 2 ? 0.45 : 0; } return { cols, rows: Math.round(1920 / (1080 / cols)), per, lights: out, bands };
}
/** where a clip should be: the hook, whole bars, 15 to 30 seconds, begun so that the first word comes at once */
export function windowOf(p, facts, { least = 15, most = 30 } = {}) {
  const spb = 60 / p.bpm, hooks = p.sections.filter(s => s.hook), list = hooks.length ? hooks : p.sections, energy = s => facts?.sections?.find(f => Math.abs(f.from - s.t) < EPS)?.energy ?? 0, best = [...list].sort((a, b) => energy(b) - energy(a))[0]; let from = best.t, to = best.t + best.len;
  while ((to - from) * spb > most) to -= p.bar * ((to - from) / p.bar > 8 ? 4 : 1); while ((to - from) * spb < least) to = Math.min(to + p.bar * 4, p.length || Infinity); return { from, to, name: best.name };
}

/** a hook without words: its tune in pieces of two bars (one when the song is slow) */
export function tuneOf(p, from, to, lead) {
  if (!lead) return []; const step = p.bar * (p.bar * 60 / p.bpm > 2.6 ? 1 : 2), hits = sounding(p, lead, from, to), out = []; for (let b = from, i = 0; b < to - EPS; b += step, i++) { const notes = hits.filter(h => h.t >= b - EPS && h.t < b + step - EPS).map(h => ({ t: h.t, l: Math.min(h.m.l, b + step - h.t), n: h.n })); if (notes.length) out.push({ from: b, to: Math.min(b + step, to), i, notes }); } return out;
}
