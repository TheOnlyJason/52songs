// New bars for drums: the groove goes on, with small changes, and with a fill where a phrase ends. Pure.
import { EPS, dice, round, weight } from './context.js';
import { sources } from './melody.js';

const find = (rows, ...res) => { for (const re of res) { const i = rows.findIndex(r => re.test(r)); if (i >= 0) return i; } return -1; };
/** which row is which drum, by its name; -1: there is none */
export const kit = rows => ({ kick: find(rows, /kick|bass drum|\bbd\b|808/i), snare: find(rows, /snare/i, /clap|rim|\bsn\b/i), clap: find(rows, /clap/i), hat: find(rows, /closed|^\s*(hi-?)?\s*hat/i, /hat|shaker|tick/i), open: find(rows, /open/i), crash: find(rows, /crash|cymbal/i), toms: rows.map((r, i) => /tom/i.test(r) ? i : -1).filter(i => i >= 0) });

/** a fill in the last beats of a bar: snare and toms, in the grid the groove has */
function filled(c, b, k, way, loud) {
  const u = c.compound ? 1 / 3 : 0.5, fine = b.some(m => Math.abs(m.t / u - Math.round(m.t / u)) > 0.05) && !c.compound, len = c.compound ? c.bar / 2 : way === 1 ? 2 : 1, from = c.bar - Math.min(len, c.bar), step = way === 1 && !fine ? u : u / 2, count = Math.round((c.bar - from) / step), voice = k.toms.length >= 2 ? [k.snare >= 0 ? k.snare : k.toms[0], ...k.toms] : k.snare >= 0 ? [k.snare] : k.other >= 0 ? [k.other] : []; if (!voice.length) return b;
  const keep = b.filter(m => m.t < from - EPS || m.row === k.kick && weight(c, m.t) >= 0.6), out = []; for (let i = 0; i < count; i++) { if (voice.length === 1 && way === 0 && i === 1 && count > 2) continue; const row = voice[Math.min(Math.floor(i / count * voice.length), voice.length - 1)]; out.push({ t: round(from + i * step), l: 0.25, row, v: round(loud * (0.62 + 0.38 * i / Math.max(count - 1, 1))) }); } return [...keep, ...out];
}
/** the usual level of a row */
const level = (c, row) => { const l = c.notes.filter(m => m.row === row).map(m => m.v).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 1; };

export function drums(c, { n, idea, close, taste }) {
  const way = idea % 3, k = kit(c.track.rows), roll = dice(idea * 91 + c.next * 7), empty = !c.notes.length, out = [], beats = c.compound ? 2 : c.bar, u = c.compound ? 1 / 3 : 0.5, hit = (t, row, v = 1) => ({ t: round(t), l: 0.25, row, v });
  const start = () => { const b = []; if (c.compound) { for (let t = 0; t < c.bar - EPS; t += 1 / 3) if (k.hat >= 0) b.push(hit(t, k.hat, t % 1 < 0.05 ? 1 : 0.7)); if (k.kick >= 0) b.push(hit(0, k.kick)); if (k.snare >= 0) b.push(hit(c.bar / 2, k.snare)); return b; }
    if (k.hat >= 0) for (let t = 0; t < beats - EPS; t += way === 2 ? 1 : 0.5) b.push(hit(t, k.hat, t % 1 ? 0.7 : 1)); if (k.kick >= 0) for (const t of [[0, 2.5], [0, 1, 2, 3], [0, 1.5]][way]) if (t < beats) b.push(hit(t, k.kick)); if (k.snare >= 0) for (const t of way === 2 ? [2] : [1, 3]) if (t < beats) b.push(hit(t, k.snare)); if (!b.length) b.push(hit(0, 0), hit(beats / 2, 0)); return b; };
  const often = r => c.notes.filter(m => m.row === r).length, time = [k.hat, k.open, ...c.track.rows.map((r, i) => /shaker|tick|ride|hat|perc/i.test(r) ? i : -1)].filter(r => r >= 0).sort((a, b) => often(b) - often(a))[0] ?? -1;   // the row that keeps the time
  k.other = c.track.rows.findIndex((r, i) => i !== time && i !== k.kick && i !== k.crash && i !== k.open && often(i) > 0 && !/hat|shaker/i.test(r)); let fills = false, opens = false;
  const src = empty ? [] : sources(c, n); for (let i = 0; i < n; i++) {
    let b = empty ? start() : c.bars[src[i]].map(m => ({ ...m })); const last = i === n - 1, used = new Set(c.notes.map(m => m.row)); if (!empty && k.crash >= 0 && !(c.used === 1 && n === 1)) { const cr = b.some(m => m.row === k.crash && m.t < 0.1); if (cr && i % 4) b = b.filter(m => !(m.row === k.crash && m.t < 0.1)); }   // a crash belongs to the start of a phrase
    if (way === 1 && !empty) { const many = b.length; if (k.open >= 0 && k.open !== time && time === k.hat && used.has(k.hat)) { const t = c.bar - u, there = b.findIndex(m => m.row === k.hat && Math.abs(m.t - t) < 0.06), open = hit(t, k.open, round(level(c, k.hat) * 0.9)); opens = true; if (there >= 0) b[there] = open; else if (!b.some(m => m.row === k.open && Math.abs(m.t - t) < 0.06)) b.push(open); } if (k.kick >= 0 && !c.compound) { const spot = [2.5, 1.5, 3.5, 0.5].filter(t => t < c.bar && !b.some(m => m.row === k.kick && Math.abs(m.t - t) < 0.3)); if (spot.length && i % 2 === 0) b.push(hit(spot[0], k.kick, round(level(c, k.kick) * 0.9))); } else if (k.kick >= 0 && i % 2 && !b.some(m => m.row === k.kick && m.t > c.bar - 0.4)) b.push(hit(c.bar - u, k.kick, round(level(c, k.kick) * 0.7)));
      if (time >= 0 && b.length === many) for (const m of b.filter(m => m.row === time && m.t + u / 2 < c.bar)) if (weight(c, m.t) < 0.8 && !b.some(o => o.row === time && Math.abs(o.t - m.t - u / 2) < 0.08)) { b.push(hit(m.t + u / 2, time, round(m.v * 0.55))); if (b.length > many + 2) break; } }
    if (way === 2 && !empty) { const ticks = b.filter(m => m.row === time); if (ticks.length > 2) b = b.filter(m => m.row !== time || weight(c, m.t) >= 0.6 || roll() < 0.12); if (k.snare >= 0 && used.has(k.snare) && !c.compound && i % 2) { const s = level(c, k.snare), t = [1.75, 2.25, 3.75].find(t => t < c.bar && !b.some(m => m.row === k.snare && Math.abs(m.t - t) < 0.2)); if (t !== undefined) b.push(hit(t, k.snare, round(s * 0.35))); } }
    if (way === 0 && last && !close && n > 1 && !empty && k.kick >= 0) { const t = c.bar - u; if (!b.some(m => m.row === k.kick && m.t > t - 0.2)) b.push(hit(t, k.kick, round(level(c, k.kick) * 0.75))); else b = b.filter(m => !(m.row === time && m.t > t - 0.05)); }   // the last bar leads on
    if ((taste.density ?? 1) < 0.8) b = b.filter(m => weight(c, m.t) >= 0.3 || m.row === k.kick || m.row === k.snare); if (last && close && way !== 2) { const was = b; b = filled(c, b, k, way, level(c, k.snare >= 0 ? k.snare : k.other)); fills = b !== was; } out.push(...b.map(m => ({ t: round(c.at + i * c.bar + m.t), l: m.l, v: m.v, row: m.row, ...(m.i === undefined ? {} : { x: m.x, b: m.b, n: m.n }) })));
  }
  return { title: empty ? ['A beat to start with', 'Four on the floor', 'Half time'][way] : [fills ? 'Goes on, with a fill' : 'Goes on', `Busier${opens ? ', with an open hat' : ''}${fills ? `${opens ? ' and' : ', with'} a fill` : ''}`, 'Lighter'][way], notes: out };
}
