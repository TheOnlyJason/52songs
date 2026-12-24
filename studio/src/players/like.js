import { HANDS } from './drummers.js';
import { isCompound } from '../theory.js';
import { kindOf, swung } from '../rack/swing.js';

const mean = l => l.reduce((s, x) => s + x, 0) / l.length, middle = l => { const s = [...l].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; }, tenth = x => Math.round(x * 10) / 10 || 0, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const ENOUGH = 8;
/**
 * How somebody plays, from taps [{beat of the song, name of the drum, level}]: per 16th of the bar how far beside the line and how strong, per drum how far behind the kick, and how even.
 * The delay of a device looks like playing late, so only distances between the taps count, never how late all of them are. Null: too few, or not in time.
 */
export function likeTaps(p, taps) {
  const six = isCompound(p), per = six ? 6 : 4, bar = Math.round(p.bar * per), ms = 60000 / p.bpm, hits = taps.map(({ beat, drum, level }) => { let best = null; for (let k = Math.floor(beat * per) - 1; k <= Math.ceil(beat * per); k++) { const off = beat - swung(p, k / per); if (!best || Math.abs(off) < Math.abs(best.off)) best = { k, off }; } const kind = kindOf(drum); return { k: ((best.k % bar) + bar) % bar, off: best.off * ms, as: HANDS[kind]?.as || 'open', dB: 20 * Math.log10(level) }; });
  if (hits.length < ENOUGH) return null; const kicks = hits.filter(h => h.as === 'kick'), base = middle((kicks.length > 1 ? kicks : hits).map(h => h.off)), wide = Math.min(ms / per * 0.42, 60), good = hits.filter(h => Math.abs(h.off - base) < wide); if (good.length < Math.max(ENOUGH, hits.length * 0.7)) return null;
  const by = (l, key) => { const m = new Map(); for (const h of l) (m.get(h[key]) || m.set(h[key], []).get(h[key])).push(h); return m; }, at = Object.fromEntries([...by(good, 'as')].map(([k, l]) => [k, l.length > 1 && k !== 'kick' ? tenth(clamp(middle(l.map(h => h.off)) - base, -40, 40)) : 0])), left = good.map(h => ({ ...h, rest: h.off - base - at[h.as], place: h.k % per }));
  // one tap says little, the same place in every beat says more
  const beats = by(left, 'place'), places = by(left, 'k'), usual = mean(left.map(h => h.dB)), of = (fn, k) => { const own = places.get(k), like = beats.get(k % per), wide_ = like ? fn(like) * like.length / (like.length + 1) : 0; return own ? (fn(own) * own.length + wide_) / (own.length + 1) : wide_; }, all = Array.from({ length: bar }, (_, k) => k);
  const line = all.map(k => tenth(clamp(of(l => mean(l.map(h => h.rest)), k), -40, 40))), db = all.map(k => tenth(clamp(0.7 * of(l => mean(l.map(h => h.dB)) - usual, k), -8, 6))), rest = Math.sqrt(mean(left.map(h => (h.rest - line[h.k]) ** 2)));
  if (Math.sqrt(mean(left.map(h => h.rest ** 2))) > ms / per * 0.2) return null; return { ms: line, db, at, loose: Math.round(clamp(rest / 6, 0.4, 1.6) * 100) / 100 };
}
