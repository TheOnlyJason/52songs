import { round } from '../model.js';
import { dice } from '../fresh/dice.js';
import { sing } from '../fresh/tunes.js';
import { EPS, mod } from './cast.js';

function chordsOf(x) {
  const out = [], step = x.bar / 4; for (let t = 0; t < x.len - EPS; t += step) { const c = x.chord(t), pcs = c ? [...c.pcs].sort((a, b) => mod(a - c.root, 12) - mod(b - c.root, 12)) : null, last = out.at(-1), name = pcs ? `${c.root} ${pcs}` : ''; if (last?.name === name) last.len += step; else out.push({ at: t, len: step, name, root: c?.root, pcs }); }
  const home = [0, [...x.key.pcs].some(p => mod(p - x.key.tonic, 12) === 3) ? 3 : 4, 7].map(d => mod(x.key.tonic + d, 12)); return out.map(c => c.pcs ? c : { ...c, root: x.key.tonic, pcs: home });
}
const seedOf = l => l.reduce((h, m) => mod(h * 31 + Math.round(m.n) * 7 + Math.round(m.t * 4), 99991), 7);
const barAt = (m, x) => Math.floor(m.t / x.bar + 0.005);

/**
 * New notes for some bars of a tune. What comes before stays and is recognised; `wish(m, i)` says how far a note should lie from where it was, `high` is as far up as it may go.
 * peak: the bar in which the longest note becomes the highest.
 */
function retold(l, x, from, to, { wish, high, peak = null, home = null }) {
  const own = l.filter(m => m.t >= from - EPS && m.t < to - EPS).sort((a, b) => a.t - b.t || b.n - a.n), tops = own.filter((m, i) => !i || m.t - own[i - 1].t > 0.04); if (tops.length < 4) return l; const chords = chordsOf(x).map(c => ({ ...c, pcs: c.pcs.map(p => mod(p - x.tr, 12)), root: mod(c.root - x.tr, 12) })), key = { tonic: mod(x.key.tonic - x.tr, 12), pcs: new Set([...x.key.pcs].map(p => mod(p - x.tr, 12))) };
  const before = l.filter(m => m.t < from - EPS), low = Math.min(...l.map(m => m.n)) - 2, slots = tops.map((m, i) => ({ t: m.t, l: m.l, want: m.n + wish(m, i, tops.length) })); if (peak !== null) { const there = slots.filter((_, i) => barAt(tops[i], x) === peak); if (there.length) { const top = there.reduce((a, b) => b.l > a.l + 0.01 ? b : a); top.want = high; top.top = true; } }
  const last = slots.at(-1), c = chords.findLast(k => k.at <= last.t + EPS); last.home = home || c.pcs.slice(0, 3).filter(p => key.pcs.has(p)); if (!last.home.length) last.home = c.pcs; const n = sing(slots, { key, chords, low, high, roll: dice(seedOf(l)), before: before.at(-1)?.n ?? null }); return [...before, ...tops.map((m, i) => ({ ...m, n: n[i] })), ...l.filter(m => m.t >= to - EPS)];
}
/** the last bar as one long note, or, where it was one long note already, with a run into it: the same words said another way */
function rephrased(l, x, bar) {
  const from = bar * x.bar, own = l.filter(m => m.t >= from - EPS && m.t < from + x.bar - EPS), rest = l.filter(m => !own.includes(m)); if (!own.length) return l; const first = own[0], end = Math.max(...own.map(m => m.t + m.l));
  if (own.length > 2) { const keep = own.slice(0, own.length > 3 ? 2 : 1), last = keep.at(-1); return [...rest, ...keep.slice(0, -1), { ...last, l: round(Math.min(Math.max(end - last.t, last.l), from + x.bar - last.t - x.bar / 8)) }].sort((a, b) => a.t - b.t); }
  const e = x.M.compound ? 1 / 3 : 0.5, long = own.reduce((a, b) => b.l > a.l ? b : a); if (long.l < 4 * e) return l; return [...rest, ...own.filter(m => m !== long), { ...long, l: round(e * 0.95) }, { ...long, t: round(long.t + e), l: round(e * 0.95) }, { ...long, t: round(long.t + 2 * e), l: round(long.l - 2 * e) }].sort((a, b) => a.t - b.t);
}
// a rhythm that has come in most of the bars gives way once: that bar has the highest note, and it is held
function broken(l, x, bar) {
  const of = b => l.filter(m => barAt(m, x) === b).map(m => Math.round((m.t - b * x.bar) * 4)).join(), like = Array.from({ length: x.bars }, (_, b) => of(b)); return like.filter(k => k === like[bar]).length > x.bars / 4 ? rephrased(l, x, bar) : l;
}
const able = (l, x) => x.T.track.kind === 'notes' && x.M.bars >= 4 && x.bar >= 2 && l.length > 7 && !l.some(m => m.w) && l.filter((m, i) => i && m.t - l[i - 1].t < 0.04).length < l.length * 0.2;
const rounds = x => { const n = Math.min(x.M.bars, 8); return Array.from({ length: Math.floor(x.bars / n) }, (_, r) => [r * n, n]); };
const topOf = l => Math.max(...l.map(m => m.n));

/** a hook that comes back has a new last line, in every round after the first time it was heard. Only its pitches are new: it is sung with the words of the first hook, syllable by syllable */
export function newLine(l, x) {
  if (!able(l, x)) return l; const high = topOf(l); let out = l; for (const [b, n] of rounds(x)) {
    if (!(x.S.n > 0) && !b) continue; const from = b + n - Math.max(Math.round(n * 3 / 8), 1), was = out.filter(m => barAt(m, x) === b + n - 1).at(-1); 
    // the end of the first half turns up instead of down, so that the news does not wait for the last bars
    if (n >= 8) out = retold(out, x, (b + n / 2 - 1) * x.bar, (b + n / 2) * x.bar, { high, wish: (m, i, all) => 2 + 3 * (i + 1) / all });
    const c = was && x.chord(was.t), other = c ? [...c.pcs].map(p => mod(p - x.tr, 12)).filter(p => p !== mod(was.n, 12) && x.key.pcs.has(mod(p + x.tr, 12))) : null; out = retold(out, x, from * x.bar, (b + n) * x.bar, { high, peak: from, home: other?.length ? other : null, wish: (m, i, all) => barAt(m, x) === from ? 3 : i < all - 2 ? -3 + 5 * (i / all) : -2 });
  } return out;
}
/** a second verse says hello in one bar and is somewhere else in the next */
export function opensNew(l, x) { const n = Math.min(x.M.bars, 8); return !able(l, x) || n < 8 ? l : retold(l, x, x.bar, n / 2 * x.bar, { high: topOf(l), wish: (m, i, all) => 5 - 4 * (i / Math.max(all - 1, 1)) }); }
/** a verse that goes on: it opens as the listener knows it and then takes another way, higher in its middle */
export function goesFurther(l, x) {
  if (!able(l, x)) return l; let out = l; for (const [b, n] of rounds(x)) { const from = b + Math.max(Math.round(n / 4), 1), mean = l.reduce((s, m) => s + m.n, 0) / l.length; out = rephrased(out, x, b + n / 2 - 1); out = retold(out, x, from * x.bar, (b + n) * x.bar, { high: topOf(l) + 2, peak: b + Math.round(n * 5 / 8), wish: (m, i, all) => (mean - m.n) * 1.4 + 4 * Math.sin(Math.PI * i / Math.max(all - 1, 1)) }); } return out;
}
/** the second round of the last hook climbs where the first one stayed; the very end is left alone, it has its own */
export function crowned(l, x) {
  const all = rounds(x); if (!able(l, x) || !all.length) return l; const [b, n] = all.at(-1), [b0, n0] = all[0], quarter = Math.max(Math.round(n / 4), 1), high = topOf(l), half = Math.round(n0 / 2);
  // what is known gets four bars; the first round then turns another way, but keeps its highest note for the second
  const first = n0 < 8 ? l : retold(rephrased(l, x, b0 + n0 - 1), x, (b0 + half) * x.bar, (b0 + n0) * x.bar, { high: high - 2, peak: b0 + half + 1, wish: (m, i, k) => 4 * Math.sin(Math.PI * (i + 1) / k) - 1 }); return all.length < 2 ? first : retold(broken(first, x, b + n - 2 * quarter + 1), x, (b + quarter) * x.bar, (b + n - quarter) * x.bar, { high, peak: b + n - 2 * quarter + 1, wish: (m, i, k) => 3 + 3 * (i / Math.max(k - 1, 1)) });
}
/** everybody stops, the tune alone calls once more, and all come in on its last note */
export function lastCall(l, x) {
  if (x.T.track.kind !== 'notes' || x.bars < 4 || !l.length) return l; const at = (x.bars - 2) * x.bar, first = l.find(m => m.t >= -EPS), from = barAt(first, x), one = l.filter(m => barAt(m, x) === from), { w: _, br: __, ln: ___, ...tone } = first; const stop = at - 2 * x.bar; return [...l.filter(m => m.t >= -EPS && m.t < stop - EPS).map(m => m.t + m.l > stop ? { ...m, l: round(stop - m.t) } : m), ...one.map(m => ({ ...m, t: round(m.t - from * x.bar + at - x.bar) })), { ...tone, t: at, l: round(1.9 * x.bar), n: nearestHome(one.at(-1).n, x) }];
}
/** the hook begins once more, breaks off sooner the second time, and only its home note is left */
export function breaksOff(l, x) {
  if (x.T.track.kind !== 'notes' || x.bars < 4 || !l.length) return l; const bars = x.bars - 2, own = b => l.filter(m => barAt(m, x) === b), one = own(0).length ? own(0) : own(1), out = []; if (!one.length) return l; const from = barAt(one[0], x) * x.bar;
  for (let b = 0; b < bars; b += bars > 3 ? 2 : 1) { const many = Math.max(one.length - 2 * out.filter(o => o.first).length, 2); one.slice(0, many).forEach((m, i) => out.push({ ...m, t: round(m.t - from + b * x.bar), v: round((m.v ?? 1) * (1 - 0.08 * b)), ...(i ? {} : { first: true }) })); }
  const { w: _, ...tone } = one[0]; return [...out.map(({ first, ...m }) => m), { ...tone, t: bars * x.bar, l: round(1.9 * x.bar), n: nearestHome(one.at(-1).n, x) }];
}
/** the way home: the beginning of the hook once more, half as fast, and it comes to rest where the song is at home */
export function homecoming(l, x) {
  if (x.T.track.kind !== 'notes' || x.bars < 4 || !l.length) return l; const long = x.bars >= 6 ? 2 : 1, till = (x.bars - 2) * x.bar, head = l.filter(m => m.t >= -EPS && m.t < till / 2 - EPS && !(m.t % 1 > 0.3 && m.l < 0.3)).filter((m, i, own) => !i || m.t - own[i - 1].t > 0.04).slice(0, 5 + 2 * long); if (head.length < 2) return l; const like = head.reduce((a, m) => m.v > a.v ? m : a), { w: _, br: __, ln: ___, lk, lz, s, sl, sn, run, ...tone } = like;
  const slow = head.map((m, i) => ({ ...tone, t: round(m.t * 2), n: m.n, l: round(Math.min((head[i + 1]?.t ?? till / 2) - m.t, m.l + 0.5) * 1.9), v: round(like.v * (0.95 - 0.02 * i)) })), end = { ...tone, t: till, n: nearestHome(slow.at(-1).n, x), l: round(1.9 * x.bar), v: like.v }; const all = [...slow, end], chords = chordsOf(x).map(c => ({ ...c, pcs: c.pcs.map(p => mod(p - x.tr, 12)) })), key = { tonic: mod(x.key.tonic - x.tr, 12), pcs: new Set([...x.key.pcs].map(p => mod(p - x.tr, 12))) };
  const n = sing(all.map((m, i) => ({ t: m.t, l: m.l, want: m.n, ...(i === all.length - 1 ? { home: [key.tonic] } : {}) })), { key, chords, low: Math.min(...all.map(m => m.n)) - 3, high: Math.max(...all.map(m => m.n)) + 2, roll: dice(3) }); return all.map((m, i) => ({ ...m, n: n[i] }));
}
function nearestHome(n, x) { for (let d = 0; d < 12; d++) for (const k of [n - d, n + d]) if (mod(k + x.tr, 12) === x.key.tonic) return k; return n; }
/** the voices under a tune that has other notes now: what lay on the old ones goes, the held new ones get a third or sixth below, answers stay where they do not rub */
export function followed(l, x, was, now, takes) {
  const changed = now.filter(m => !was.some(k => Math.abs(k.t - m.t) < 0.03 && k.n === m.n && Math.abs(k.l - m.l) < 0.1)), spans = changed.map(m => [m.t, m.t + m.l]); if (!changed.length || !l.length) return l; const gone = was.filter(m => !now.some(k => Math.abs(k.t - m.t) < 0.03 && k.n === m.n)), like = l.reduce((a, m) => m.v > a.v ? m : a), { w: _, br: __, ...tone } = like;
  const kept = l.filter(m => !gone.some(k => Math.abs(k.t - m.t) < 0.05) && !spans.some(([a, b], i) => m.t < b - 0.1 && m.t + m.l > a + 0.1 && [0, 1, 2, 10, 11].includes(Math.abs(m.n + x.tr - changed[i].n - takes) % 12))); const under = changed.filter(m => m.l >= 0.9 && !kept.some(k => k.t < m.t + m.l - 0.05 && k.t + k.l > m.t + 0.05)).flatMap(m => { const c = x.chord(m.t), n = c && [3, 4, 5, 8, 9].map(d => m.n + takes - d).find(k => c.pcs.has(mod(k, 12))); return n ? [{ ...tone, t: m.t, l: m.l, n: n - x.tr, v: round(like.v * 0.85) }] : []; }); return [...kept, ...under].sort((a, b) => a.t - b.t);
}
