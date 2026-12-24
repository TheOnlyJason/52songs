import { weigh } from '../jam/pulse.js';
import { hearKey, simpleKey } from '../brain/keys.js';
import { octaves, whole } from './hum.js';

const LOW = { kick: 36, snare: 38, hat: 42 }, NEAR = 0.05, FIRST = 2, LONG = 2, STEP = 0.25, MIDDLE = 67, SLOW = 50, FAST = 200;   // seconds beside a beat that still count; what a first note and long notes on the beat are worth beside weigh()'s own score
const beside = x => Math.abs(x - Math.round(x)), mod = (a, n) => ((a % n) + n) % n;

/** Beats in something that was hummed or tapped without any: {p: seconds per beat, at: where one lies}. weigh() is made for playing that goes on; a hummed line is short, and there its beginning and its long notes say more */
export function pulse(hits) {
  const list = hits.length > 3 ? weigh(hits, hits.at(-1).t + 0.01, { window: Infinity }) : []; if (!list.length) return even(hits);
  const gaps = hits.map((h, i) => Math.min((hits[i + 1]?.t ?? h.t + h.l) - h.t, 1.5)), mean = gaps.reduce((a, b) => a + b, 0) / gaps.length || 1, long = gaps.map(g => Math.max(g / mean - 1, 0)), all = long.reduce((a, b) => a + b, 0);
  const value = c => { const on = h => { const e = beside((h.t - c.at) / c.p) * c.p / NEAR; return Math.exp(-e * e / 2); }; return c.score + FIRST * on(hits[0]) + (all ? LONG * hits.reduce((s, h, i) => s + long[i] * on(h), 0) / all : 0); };
  return list.map(c => ({ c, v: value(c) })).sort((a, b) => b.v - a.v)[0].c;
}
/** a few notes: the usual distance between them is a beat, or half or twice of one */
function even(hits) { const d = hits.slice(1).map((h, i) => h.t - hits[i].t).sort((a, b) => a - b); let p = d[d.length >> 1] || 0.6; while (p < 0.4) p *= 2; while (p > 0.9) p /= 2; return { p, at: hits[0].t }; }

/**
 * What listen() heard, without song or tempo -> a sketch in its own tempo: {bpm, key, notes: [{t, n, l, v}] or hits: [{t, drum, v}], bars, lead: seconds of the sound before bar 1}. The key only names the tune, no note is moved.
 * faster: 2 or 0.5 when the tempo was heard as half or double; shift: beats by which the beat was heard beside its place; step: the finest place of a note, a third of a beat in 6/8
 */
export function sketch({ kind, notes, hits }, { faster = 1, shift = 0, bar = 4, step = STEP } = {}) {
  const drums = kind === 'drums', line = drums ? hits.map(h => ({ ...h, len: 0.1 })) : whole(notes.map(o => ({ ...o, n: Math.round(o.n) }))); if (line.length < 3) return null;
  const { p: heard, at } = pulse(together(line.map(o => ({ t: o.at, ns: [drums ? LOW[o.drum] : o.n], v: 0.5 + 0.4 * (o.v ?? 0.5), l: o.len })))), p = heard / faster, bpm = Math.round(60 / p), from = at + shift * p, raw = o => (o.at - from) / p, start = Math.floor(raw(line[0]) + STEP);
  let was = -step; const place = o => { const t = Math.max(Math.round((raw(o) - start) / step) * step, was + step, 0); was = t; return t; }, out = { bpm, bar, kind, lead: from + start * p };
  if (drums) { const seen = new Set(); out.hits = line.map(o => ({ t: Math.max(Math.round((raw(o) - start) / step) * step, 0), drum: o.drum, v: 0.55 + 0.45 * o.v })).filter(o => !seen.has(`${o.t} ${o.drum}`) && seen.add(`${o.t} ${o.drum}`)); }
  else {
    const ts = line.map(place), up = octaves(line, MIDDLE), tones = Array(12).fill(0); for (const o of line) tones[mod(o.n, 12)] += o.len; const key = hearKey(tones, null, mod(line.at(-1).n, 12), mod(line[0].n, 12));
    out.notes = line.map((o, i) => { const l = Math.max(Math.round(o.len / p / step) * step, step), room = (ts[i + 1] ?? Infinity) - ts[i]; return { t: ts[i], n: o.n + up, l: l > room - 0.6 * step - 0.25 ? Math.min(room, l + 0.5) : l, v: 0.6 + 0.4 * (o.v ?? 0.5) }; }); if (key) Object.assign(out, { key: simpleKey(key.name), sure: key.sure });
  }
  const last = (out.notes || out.hits).at(-1).t, bars = Math.ceil((last + 0.5) / bar); return { ...out, bars: bars < 3 ? 2 : Math.ceil(bars / 4) * 4, slower: bpm / 2 >= SLOW, quicker: bpm * 2 <= FAST };
}
/** kick and hat of one stroke count once */
function together(hits) { const out = []; for (const h of hits) { const l = out.at(-1); if (l && h.t - l.t < 0.045) { l.ns.push(...h.ns); l.v = Math.max(l.v, h.v); } else out.push({ ...h }); } return out; }
