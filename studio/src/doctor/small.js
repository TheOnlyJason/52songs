import { placeOf } from '../speakers.js';
import { bell, pass, shelf } from './change.js';
import { blocks, filtered, integrated } from './loud.js';

const filtersOf = place => place.bands.map(([type, hz, q, db]) => type === 'highpass' ? pass(hz, 1 / q, true) : type === 'lowpass' ? pass(hz, 1 / q, false) : type === 'peaking' ? bell(hz, db, q) : shelf(hz, db, type === 'highshelf'));
const RATE = 44100, AIM = 5, MOST = 0.47;   // dB that the bass may still fall back, LU that the whole mix may gain: a little inside of what elsewhere.js accepts
export const LOST = 6;
const mono = ([l, r]) => Float32Array.from(l, (v, i) => (v + r[i]) / 2), loud = x => integrated(blocks([x, x], RATE));
export const small = (sound, place) => { const x = place.side ? sound[0] : mono(sound); return filtersOf(place).reduce(filtered, x); };
const plus = (a, b, g) => a.map((v, i) => v + b[i] * g), energy = x => { let s = 0; for (const v of x) s += v * v; return s; };
const deep = x => { const y = [pass(120, 1 / 0.5412, false), pass(120, 1 / 1.3066, false)].reduce(filtered, x); return 10 * Math.log10(Math.max(energy(y), 1e-12)); };
/** the instruments added up as they leave their channels: what the whole mix does to all of them alike cancels out in a comparison */
const whole = tracks => { const all = Object.values(tracks), n = all[0][0].length, out = [new Float32Array(n), new Float32Array(n)]; for (const t of all) for (const c of [0, 1]) for (let i = 0; i < n; i++) out[c][i] += t[c][i]; return out; };

let before = null;
export function lossesAt({ place: id, parts, bass = [], was, id: only }) {
  const place = placeOf(id), copies = new Set(bass.map(b => b.copy)), own = Object.fromEntries(Object.entries(parts.tracks).filter(([k]) => !copies.has(k))), all = whole(own), M = mono(all), m = small(all, place), L = loud(M), l = loud(m);
  const fall = (x, y) => (x - L) - (y - l);
  const lost = []; for (const [k, t] of Object.entries(own)) { if (was && k === only) continue; const x = loud(mono(t)); if (x < L - 20) continue; const y = loud(small(t, place)), loss = fall(x, y); if (loss < LOST) continue; const c = bass.find(b => b.id === k), o = { id: k, loss, behind: l - y }; if (c) o.mix = amount(t, parts.tracks[c.copy]); lost.push(o); }
  lost.sort((a, b) => b.loss - a.loss); if (was) { const b = own[only]; return { lost, loss: fall(loud(mono(b)), loud(small(b, place))), low: deep(M) - before.deep, loud: loud(mono(parts.mix)) - before.mix }; }
  before = { deep: deep(M), mix: loud(mono(parts.mix)) }; return { lost, falls: L - l };
  function amount(t, over) {
    const T = mono(t), O = mono(over), st = small(t, place), so = small(over, place); let lo = 0, hi = 1; const fits = g => loud(plus(M, O, g)) - L <= MOST, enough = g => loud(plus(T, O, g)) - loud(plus(M, O, g)) - loud(plus(st, so, g)) + loud(plus(m, so, g)) <= AIM;
    for (let k = 0; k < 8; k++) { const g = (lo + hi) / 2; if (!fits(g) || enough(g)) hi = g; else lo = g; } return Math.round(hi * 1000) / 1000;
  }
}
