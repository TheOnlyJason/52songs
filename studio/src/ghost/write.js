import { round } from '../model.js';
import { EPS, dice, pc } from './context.js';
import { ORDER, alikeStarts, shapeOf, sing } from './hooks.js';

// How a part speaks: how long its notes are, how much of a bar it fills, where it lies between the hook's middle and its top, how many bars go by before something new comes.
const PARTS = {
  hook: { lengths: [0.5, 0.5, 1, 1.5], fill: 0.8, lift: 0, shapes: [[0, 0, 1, 3], [-2, 0, 3, 1], [3, 1, 0, -1], [0, 2, 1, 3]] },
  verse: { lengths: [0.5, 0.5, 0.5, 1, 1], fill: 0.85, lift: -2, shapes: [[0, 1, 0, -1], [1, 0, 0, -2], [-2, -1, 0, 1], [0, 0, 1, 0]] },
  verse2: { lengths: [0.5, 0.5, 1, 1, 1.5], fill: 0.7, lift: -1, shapes: [[2, 1, 0, 1], [0, -2, 0, 2], [1, 1, 0, -1], [-1, 1, 2, 0]] },
  pre: { lengths: [0.5, 0.5, 1], fill: 0.7, lift: -1, shapes: [[-2, -1, 0, 1], [0, 0, 1, 2]] },
  bridge: { lengths: [1, 1.5, 2, 2], fill: 0.9, lift: 1, shapes: [[2, 1, 0, 0], [0, 2, 1, -1], [-2, 0, 1, 2]] },
}, CALM = /^(ballad|lofi|folk|rnb)$/, SIX = { 0.5: 1 / 3, 1: 2 / 3, 1.5: 1, 2: 1 };
const pick = (l, roll) => l[Math.floor(roll() * l.length)], along = (shape, x) => { const at = x * (shape.length - 1), k = Math.min(Math.floor(at), shape.length - 2); return Math.round(shape[k] + (shape[k + 1] - shape[k]) * (at - k)); };

function cell(P, shape, bar, roll, { late = 0, fill = P.fill, long = false } = {}) {
  const unit = bar === 2 ? SIX : null, out = []; let t = late; while (t < bar * fill - 0.2) { let l = pick(P.lengths, roll); if (unit) l = unit[l]; l = Math.min(l, bar - t); out.push([round(t), l]); t += l; } if (!out.length) return null; if (long) { const [a] = out.at(-1); out[out.length - 1] = [a, round(Math.max(bar - a - bar / 8, 0.4))]; } const n = Math.max(out.length - 1, 1); return out.map(([a, l], k) => [a, round(l * 0.92), along(shape, k / n)]);
}
function shaped(part, bar, bars, roll) {
  const P = PARTS[part], unit = bar === 2 ? 1 / 3 : 0.5, starts = bar === 2 ? [0, 1 / 3] : [0, 0.5, 1], [a, b] = [pick(P.shapes, roll), pick(P.shapes, roll)], first = cell(P, a, bar, roll, { late: pick(starts, roll) }), second = cell(P, b.map(x => x - 1), bar, roll, { late: pick(starts, roll), fill: P.fill * 0.55, long: true }); if (!first || !second || first.length + second.length < 4) return null;
  if (part === 'pre') { const up = (c, k) => c.map(([t, l, s]) => [t, l, s + k]), last = up(first, 3); last[last.length - 1][2] = 5; return { set: [first, up(first, 1), last, [[0, round(bar * 0.6), 4]]], row: [0, 1, 2, 3], high: 2 }; }
  const rise = first.map(([t, l, s], k, all) => [t, l, k === all.length - 1 ? 5 : s + 1]), end = [...second.slice(0, 2).map(([t, l], k) => [t, l, 2 - k]), [round(Math.ceil(Math.min((second[1]?.[0] ?? second[0][0]) + unit * 1.5, bar * 0.6) / unit - 0.01) * unit), bar * 0.4, 0]].filter((c, k, all) => !k || c[0] > all[k - 1][0] + 0.2), set = [first, second, rise, end];
  return bars === 4 ? { set, row: [0, 1, 2, 3], high: 2 } : { set, ...pick([{ row: [0, 1, 0, 1, 2, 1, 0, 3], high: 4 }, { row: [0, 1, 0, 1, 0, 1, 2, 3], high: 6 }, { row: [0, 1, 2, 1, 0, 1, 0, 3], high: 2 }], roll) };
}
const under = chords => t => chords.findLast(c => c.at <= t + 0.02) || null;
// a semitone beside a note of the chord is heard as wrong once it lasts
const sour = (l, chord) => l.some(m => { const c = chord(m.t); return c && m.l >= 0.6 && !c.pcs.has(pc(m.n)) && [...c.pcs].some(q => [1, 11].includes((m.n - q + 120) % 12)); });

function last(hook, { key, high, chord }) {
  const top = Math.max(...hook.map(m => m.n)), l = hook.map(m => ({ ...m })), at = l.findLast(m => m.n === top), c = chord(at.t), to = [1, 2, 3, 4, 5].map(d => top + d).find(n => n <= high && key.pcs.has(pc(n)) && (!c || c.pcs.has(pc(n)))); if (to === undefined) return null; at.n = to; const e = l.at(-1), k = chord(e.t), home = !k || k.pcs.has(key.tonic) ? q => q === key.tonic : q => k.pcs.has(q); for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6]) if (home(pc(e.n + d)) && e.n + d < to) { e.n += d; break; } return l;
}
// an answer may come in while the last long note of the hook still rings
function answer(hook, { key, bar, bars, low, high, chord, roll }) {
  const u = bar === 2 ? 1 / 3 : 0.5, end = bar * bars, out = [], mean = hook.reduce((a, m) => a + m.n, 0) / hook.length, shift = mean > (low + high) / 2 ? -7 : 7, turn = roll() < 0.5, gaps = hook.flatMap((m, i) => { const from = Math.ceil((m.t + Math.min(m.l, bar / 4) + 0.05) / u) * u, to = hook[i + 1]?.t ?? end; return to - from > u * 1.5 ? [{ i, from, to }] : []; }), few = gaps.length < 4;
  gaps.forEach(({ i, from, to }, k) => { if (!few && k % 2 && to - from < bar / 2) return; const said = hook.slice(Math.max(i - 2, 0), i + 1).map(x => x.n), n = Math.min(Math.floor((to - from) / u + 0.01), 4), notes = turn ? [...said].reverse() : said; for (let j = 0; j < n; j++) { const t = round(from + j * u), c = chord(t), want = notes[j % notes.length] + shift, fits = x => x >= low && x <= high && (c ? c.pcs.has(pc(x)) : key.pcs.has(pc(x))), pitch = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6].map(d => want + d).find(fits); if (pitch !== undefined) out.push({ t, n: pitch, l: round(j === n - 1 ? Math.min(to - t - 0.05, 1) : u * 0.9), v: 0.85 }); } });
  return out.length >= 3 ? out : null;
}

/**
 * A tune for one part of a song from nothing but its chords. The same seed gives the same tune; null when nothing good came out.
 * part: hook, verse, verse2, pre, bridge, last, answer. chords: [{at, len, root, pcs}]. hook: the notes of the hook, for every part but the hook itself
 */
export function writeTune({ part, key, bar, bars, chords, beat = null, low = 57, high = 77, seed = 0, hook = null, style = '' }) {
  if (![2, 3, 4].includes(bar) || !chords?.length) return null; const roll = dice(seed * 7919 + part.length * 131 + 17), chord = under(chords), top = hook ? Math.max(...hook.map(m => m.n)) : high; if ((part === 'last' || part === 'answer') && !hook?.length) return null; if (part === 'last') return last(hook, { key, high, chord }); if (part === 'answer') return answer(hook, { key, bar, bars, low, high, chord, roll }); const P = PARTS[part]; if (!P) return null;
  const roof = part === 'hook' ? high : Math.min(high, top - (part === 'pre' ? 1 : 2)), hits = beat ? [...beat.kick || [], ...beat.snare || []] : [], centre = part === 'hook' ? Math.min((low + high) / 2, high - 8) : Math.min(hook ? hook.reduce((a, m) => a + m.n, 0) / hook.length + P.lift : (low + high) / 2 + P.lift, roof - 6); let best = null;
  for (let k = 0; k < 60; k++) {
    const known = part === 'hook' && seed % 3 !== 2 && k < 6, kind = known ? ORDER[(seed + k) % 5] : 'free', shape = known ? shapeOf(kind, Math.floor(seed / 5) + k, { bar, bars, compound: bar === 2, fast: /trap|drill|dnb|house|poppunk/.test(style) }) : shaped(part, bar, bars, roll); if (!shape || !known && CALM.test(style) && shape.set[0].length > 5) continue;
    const l = sing({ ...shape, kind, key, bar, bars, centre: centre + [0, 1, -1, 2][k % 4], held: [], chord, low, top: roof - (part === 'hook' ? 5 : 2), open: part === 'pre' || part === 'verse' && roll() < 0.3 }).map(m => ({ ...m, n: m.n })), n = l.map(m => m.n), high_ = Math.max(...n), wide = high_ - Math.min(...n); if (high_ > roof - (part === 'hook' ? 3 : 0) || Math.min(...n) < low || wide > 16 || wide < 4 || new Set(n).size < (part === 'pre' || part === 'bridge' ? 3 : 4) || sour(l, chord) || n.some((x, i) => i && Math.abs(x - n[i - 1]) > 12)) continue;
    const like = hook ? alikeStarts(l, hook.filter(m => m.t < bars * bar - EPS)) : 0; if (like >= 0.6) continue; const on = hits.length ? l.filter(m => m.t < 2 * bar && hits.some(h => Math.abs(h - m.t) < 0.06)).length / Math.max(l.filter(m => m.t < 2 * bar).length, 1) : 0, cost = like - on * 0.3; if (known) return l; if (!best || cost < best.cost) best = { l, cost, n: (best?.n || 0) + 1 }; else best.n++; if (best.n >= 4) break;
  }
  return best?.l || null;
}
