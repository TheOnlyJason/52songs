import { Jam } from '../../src/jam/jam.js';
import { RIFFS, TEMPO, person } from './jam-players.mjs';
import { parseKey } from '../../src/theory.js';
export const AHEAD = 0.16, TICK = 0.025;
const mid = a => { const s = a.filter(x => x !== null && Number.isFinite(x)).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; }, part = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(Math.floor(s.length * q), s.length - 1)] : null; };
export { mid, part };
function* steps(riff, o = {}) {
  const P = person(riff, { bpm: typeof riff === 'string' ? TEMPO[riff] : riff.bpm, ...o }), jam = new Jam({ seed: o.seed || 1 }), out = [], you = [], end = o.seconds || 40, ups = [];
  const band = t => { if (!jam.clock || !jam.on.drums) return null; const b = Math.round(jam.beatOf(t)), k = P.beats.findLast(x => x[1] <= t + 0.02); if (!k) return null; const d = jam.timeOf(b) - k[1], p = P.p(); return ((d + p / 2) % p + p) % p - p / 2; };
  for (let now = 0; now < end; now += TICK) {
    for (const e of P.until(now, band)) { you.push(e); const again = ups.findIndex(u => u[1] === e.n); if (again >= 0) { jam.up(e.t, e.n); ups.splice(again, 1); } ups.push([e.t + e.len, e.n]); jam.down(e.t, e.n, e.v); } for (let i = ups.length - 1; i >= 0; i--) if (ups[i][0] < now) { jam.up(...ups[i]); ups.splice(i, 1); } yield [jam, now, P]; for (const e of jam.plan(now + AHEAD, now)) out.push({ ...e, late: e.t < now ? now - e.t : 0 });
  }
  return { jam, out, you, P, end };
}
export function together(riff, o, more = {}) { const g = steps(riff, o); for (;;) { const s = g.next(); if (s.done) return s.value; more.each?.(...s.value); } }
/** the same with an `each` that is waited for: for what answers later */
export async function slowly(riff, o, each) { const g = steps(riff, o); for (;;) { const s = g.next(); if (s.done) return s.value; await each(...s.value); } }
export const meant = (P, t) => { const l = P.beats; let i = l.findIndex(x => x[1] > t); if (i < 1) return null; const [b, a] = l[i - 1], z = l[i][1]; return b + (t - a) / (z - a); };
export function judge({ jam, out, you, P }) {
  const first = you[0]?.t ?? 0, hats = out.filter(e => e.who === 'drums'), start = hats[0]?.t, beats = [], place = []; for (const [b, t] of jam.clock?.laid || []) { if (b % 1 || b < jam.came) continue; const x = meant(P, t); if (x === null) continue; const near = Math.round(x * 2) / 2, gap = (x - near) * P.p() * 1000; beats.push(Math.abs(gap)); place.push([near % 1 === 0, b, x]); }
  const key = parseKey(P.key), pitched = out.filter(e => e.who === 'bass' || e.who === 'keys' || e.who === 'lead'), wrong = pitched.filter(e => !key.pcs.has(((e.n % 12) + 12) % 12)).length, bass = out.find(e => e.who === 'bass'), keys = out.find(e => e.who === 'keys'), own = jam.key && [...key.pcs].every(x => jam.tones.has(x) || true) && jam.key.tonic, laid = (jam.clock?.laid || []).filter(x => x[0] % 1 === 0), pace = laid.length > 4 ? (laid.at(-1)[1] - laid.at(-5)[1]) / 4 : 0, downs = laid.filter(([b]) => b > jam.came + 8 && (b - jam.one) % jam.bar === 0).map(([, t]) => meant(P, t)).filter(x => x !== null);
  return { hat: start === undefined ? null : start - first, hatRight: beats.length ? Math.abs(beats[0]) < 55 : false, err: mid(beats), p90: part(beats, 0.9), on: place.length ? place.filter(p => p[0]).length / place.length : 0, ratio: pace ? P.p() / pace : null, one: downs.length ? downs.filter(x => { const r = Math.round(x); return Math.abs(x - r) < 0.3 && r % P.bar === 0; }).length / downs.length : null, bar: jam.bar, loop: jam.loop, bass: bass ? bass.t - first : null, bassRight: bass ? key.pcs.has(((bass.n % 12) + 12) % 12) : null, keys: keys ? keys.t - first : null, wrong: pitched.length ? wrong / pitched.length : 0, tonic: own === key.tonic, keyName: jam.key, late: Math.max(0, ...out.map(e => e.late)), n: out.length };
}
