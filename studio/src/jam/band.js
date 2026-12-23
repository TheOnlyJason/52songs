// What each player plays, half a beat at a time. Pure: the same situation gives the same notes.
// A situation S: {b: the half beat (band's count), bar: beats in a bar, pos: beat in the bar, bars: bars since the band came in, per: 4 | 3 (swung), swing, riff: cells of ear.js, at(beat) -> cell number, chord(beat) -> chord, notes: Set of pitch classes,
//   key, degree: 0..6 how open the drums are, held: the pitches of the last chord of the keys, sounds(b): Set of pitch classes the person sounds there, heat, you: {mid: usual pitch, busy: notes per beat}, fill: beats of fill at the end of this bar or 0, crash, seed;
//   and from the leader: build: 0..1 on the way up (long: beats it takes), stop | end: beats since everybody stopped together or ended, hats: no more than a hi-hat, sing: the bass is alone, under: somebody plays a solo}
// Returned notes: {who, b, n, v, l, x?: drum, up?: comes from so many semitones away, in so many beats}
const mod = (a, n) => ((a % n) + n) % n, R = x => Math.round(x * 1e4) / 1e4;
/** a number from 0 to 1 that belongs to a place */
export const luck = (...a) => { let h = 2166136261; for (const x of a) { h ^= Math.round(x * 48) + 0x9e37; h = Math.imul(h, 16777619); h ^= h >>> 13; } return ((Math.imul(h ^ (h >>> 16), 2246822507) >>> 0) % 65536) / 65536; };
/** where kick and snare belong in bars of 3, 4, 5 and 7 beats */
export const METRE = { 3: { kick: [0], snare: [1, 2], half: [2] }, 4: { kick: [0, 2], snare: [1, 3], half: [2] }, 5: { kick: [0, 3], snare: [2, 4], half: [4] }, 7: { kick: [0, 4], snare: [2, 6], half: [5] } };
export const metre = bar => METRE[bar] || { kick: [0], snare: [Math.floor(bar / 2)], half: [Math.floor(bar / 2)] };

/** the places of the riff worth hitting together: steps of the bar at `b0`, the strongest first */
export function accents(S, b0) {
  if (!S.riff) return []; const out = [], M = metre(S.bar); for (let i = 0; i < S.bar * S.per; i++) { const c = S.riff[S.at(b0) + i < S.riff.length ? S.at(b0) + i : (S.at(b0) + i) % S.riff.length], q = i / S.per; if (c.on < 0.6 || M.snare.includes(q)) continue; out.push({ q, w: c.on * (0.4 + c.v) + (S.you.mid - c.low > 4 ? 0.3 : 0) + (i % S.per ? 0.08 : 0) }); } return out.sort((a, b) => b.w - a.w);
}
export const swung = (S, q) => { const w = Math.floor(q + 1e-6), f = q - w; if (S.per === 3) return w + (Math.abs(f - 0.5) < 0.02 ? S.swing : f); return Math.abs(f - 0.5) < 0.02 ? w + S.swing : f > 0.5 ? w + S.swing + (f - 0.5) * 2 * (1 - S.swing) : w + f * 2 * S.swing; };

export function drums(S) {
  const out = [], d = S.degree, M = metre(S.bar), b0 = S.b - S.pos, q0 = S.pos, whole = q0 % 1 === 0, beat = Math.floor(q0), g = S.gain ?? 1, hit = (x, q, v, more) => { if (q >= q0 - 1e-6 && q < q0 + 0.5 - 1e-6) out.push({ who: 'drums', x, b: b0 + swung(S, q), n: 60, v: R(v * g * (0.94 + 0.12 * luck(S.b, q, x.length, S.seed))), l: 0.25, ...more }); };
  const fast = S.p < 0.36, lock = accents(S, b0).filter(a => a.q > 0), solid = S.solid, last = S.fill && q0 >= S.bar - S.fill;
  if (S.end !== undefined) { if (S.end === 0) { hit('kick', q0, 1); hit('crash', q0, 1); } return out; }
  if (S.stop !== undefined) { if (S.stop === 0) { hit('kick', q0, 1); hit('snare', q0, 0.8); hit('open', q0, 0.6); } else if (S.stop >= S.bar - 1) hit('snare', q0, 0.5 + 0.4 * (S.stop - S.bar + 1)); return out; }   // together, silence, and a call for what comes
  if (S.build !== undefined) { const x = S.build, v = 0.35 + 0.6 * x, n = x < 0.25 ? 1 : x < 0.6 ? 2 : 4; if (x > 1 - 0.5 / S.long - 1e-6) return out; if (whole) hit('kick', q0, 0.6 + 0.35 * x); for (let k = 0; k < 4 / 2; k++) if ((q0 * 4 + k) % (4 / n) === 0) hit('snare', q0 + k / 4, v * (k ? 0.8 : 1)); hit('hat', q0, 0.4 + 0.3 * x); return out; }   // half a beat of nothing before it lands
  if (S.hats) { if (whole) hit('hat', q0, 0.32); return out; }
  // cymbals keep the time
  if (!last || d < 2) {
    const up = q0 + 0.5, a = [0.28, 0.4, 0.5, 0.62, 0.62, 0.62, 0.75][d]; if (d <= 3) { if (whole) hit('hat', q0, a * (solid ? (M.snare.includes(beat) ? 1.15 : 1) : 0.95)); else if (!(fast && d < 2)) hit('hat', q0, a * (S.level === 'even' ? 0.95 : 0.72)); }
    if (d === 3 && !fast && S.per === 4 && luck(S.bars, q0, 3) > 0.72) hit('hat', q0 + 0.25, a * 0.45);
    if (d === 4) { for (const f of S.per === 4 && !fast ? [0, 0.25] : [0]) hit('hat', q0 + f, a * (f ? 0.5 : whole ? 1 : 0.8)); if (!whole && beat === S.bar - 1 && S.bars % 2) hit('open', q0, 0.55); }
    if (d === 5) { hit('ride', q0, whole ? 0.75 : 0.5); if (!whole && luck(S.bars, q0, 9) > 0.7) hit('open', q0, 0.5); } if (d === 6) { hit(whole ? 'crashride' : 'open', q0, whole ? 0.8 : 0.45); }
    void up;
  }
  if (S.crash && q0 === 0) hit('crash', 0, 0.55 + 0.07 * d); if (d === 0 || !solid) return out;
  // kick: the bar's own places, and where the riff is strong
  const own = d === 1 ? [0] : M.kick, more = lock.slice(0, [0, 0, 1, 2, 2, 3, 4][d]).map(a => a.q), kicks = [...new Set([...own, ...more])], kv = [0, 0.55, 0.68, 0.82, 0.9, 1, 1.08][d]; for (const q of kicks) if (!(last && q > S.bar - S.fill)) hit('kick', q, kv * (own.includes(q) ? 1 : 0.85));
  // backbeat
  const back = S.bar === 3 && d < 4 ? [2] : M.snare; if (!last) for (const q of back) { if (d <= 1) hit('rim', q, 0.4); else if (d === 2) hit('rim', q, 0.65); else hit('snare', q, [0, 0, 0, 0.7, 0.82, 0.95, 1.05][d]); }
  if (!last && d >= 3 && d < 6 && S.per === 4 && !fast) for (const f of [0.25]) { const q = q0 + f; if (!kicks.includes(q) && luck(S.bars % 4, q, 5) > (d > 3 ? 0.62 : 0.8)) hit('snare', q, 0.16 + 0.03 * d); }   // ghost notes
  if (last && d >= 2) for (const [q, x, v] of fillOf(S, d)) hit(x, q, v);
  return out;
}
/** the way into the next bar: [[beat of the bar, drum, level]] */
function fillOf(S, d) {
  const from = S.bar - S.fill, per = S.per === 3 ? 3 : S.p < 0.36 ? 2 : 4, out = [], kind = Math.floor(luck(S.bars, S.seed, 1) * 3), n = Math.round(S.fill * per); for (let i = 0; i < n; i++) { const q = from + i / per, x = i / n, up = 0.45 + 0.1 * d * 0.5 + 0.4 * x; if (kind === 0) out.push([q, 'snare', up * (i % 2 ? 0.7 : 1)]); else if (kind === 1) out.push([q, x < 0.34 ? 'snare' : x < 0.67 ? 'tom' : 'floor', up]); else if (i % 2 === 0 || x > 0.5) out.push([q, i % 4 === 2 ? 'tom' : 'snare', up]); } if (S.fill >= 1) out.push([from, 'kick', 0.8]); return out;
}

const bassAt = pc => 28 + mod(pc - 4, 12);   // E1 to D#2
export function bass(S) {
  if (S.sing) S = { ...S, degree: Math.max(S.degree, 4) }; const chord = S.chord(S.b); if (!chord) return []; const out = [], b0 = S.b - S.pos, d = S.degree, q0 = S.pos, M = metre(S.bar), before = S.chord(S.b - 0.5), change = q0 === 0 || !before || chord.root !== before.root || chord.minor !== before.minor, root = bassAt(chord.root), v = 0.62 + 0.06 * d;
  if (S.end !== undefined || S.stop !== undefined) return (S.end ?? S.stop) === 0 ? [{ who: 'bass', b: S.b, n: root, v: 0.95, l: S.end === 0 ? 3 : 0.4 }] : out; if (S.build !== undefined) { if (S.build <= 1 - 0.5 / S.long - 1e-6) out.push({ who: 'bass', b: S.b, n: root, v: R(0.6 + 0.35 * S.build), l: 0.4 }); return out; }
  if (S.enter === S.b) { out.push({ who: 'bass', b: S.b, n: root, v: 0.85, l: Math.max(1.5, S.bar / 2 - 0.25), up: -5, over: 0.45 }); return out; } if (S.enter !== undefined && S.b < S.enter + Math.max(1.5, S.bar / 2 - 0.25)) return out;
  const lock = accents(S, b0).filter(a => a.q > 0).map(a => a.q), want = d <= 1 ? [0] : d === 2 ? [0, M.kick[1], ...lock.slice(0, 1)] : [0, M.kick[1], ...lock.slice(0, d + 0)], places = [...new Set(want.filter(q => q !== undefined))].sort((a, b) => a - b); 
  for (let q = q0; q < q0 + 0.499; q += 1 / S.per) {
    q = R(q); const here = places.some(x => Math.abs(x - q) < 0.02), first = q === q0 && change; if (!here && !first) continue; const next = places.find(x => x > q + 0.02) ?? S.bar, then = Math.min(next, S.bar), l = Math.min(then - q, d <= 1 ? S.bar : 2), strong = q === 0 || first; let n = root;
    if (!strong) { const k = luck(S.bars % 2, q, 11, S.seed), fifth = root + 7 <= 41 ? root + 7 : root - 5, soon = S.chord(b0 + S.bar + 0.01) || chord; if (d >= 3 && q >= S.bar - 0.6 && soon.root !== chord.root) { const to = bassAt(soon.root), step = [to - 1, to - 2, to + 1, to + 2].find(x => S.notes.has(mod(x, 12)) && Math.abs(x - n) > 0) ?? n; n = step; } else if (d >= 2 && k > 0.72) n = chord.pcs.includes(mod(fifth, 12)) ? fifth : n; else if (d >= 4 && k > 0.5) n = root + 12; }
    out.push({ who: 'bass', b: b0 + swung(S, q), n, v: R(v * (strong ? 1 : 0.86)), l: R(Math.max(l * (d <= 2 ? 0.94 : 0.8), 0.2)) });
  }
  return out;
}

/** three notes of a chord close to a pitch, moving as little as possible from what was held before */
export function voicing(pcs, mid, before) {
  let best = null, top = 1e9; for (let i = 0; i < pcs.length; i++) for (const o of [-1, 0, 1]) { const low = mid - 5 + mod(pcs[i] - (mid - 5), 12) + 12 * o, l = [low]; for (let k = 1; k < 3; k++) l.push(l[k - 1] + (mod(pcs[(i + k) % 3] - l[k - 1], 12) || 12)); const c = Math.abs((l[0] + l[1] + l[2]) / 3 - mid) + (before ? l.reduce((a, x, k) => a + Math.abs(x - before[k]), 0) * 0.5 : 0); if (c < top) { top = c; best = l; } } return best;
}
export function keys(S) {
  const chord = S.chord(S.b); if (!chord) return []; const out = [], d = S.degree, before = S.chord(S.b - 0.5), q0 = S.pos, b0 = S.b - q0, you = S.you, mid = you.mid > 63 ? 56 : you.mid > 52 ? 70 : 64, all = voicing(chord.pcs, mid, S.held), rub = S.sounds(S.b), clear = all.filter(n => !rub.has(mod(n + 1, 12)) && !rub.has(mod(n - 1, 12))), notes = clear.length ? clear : all.slice(0, 1), change = q0 === 0 || !before || chord.root !== before.root || chord.minor !== before.minor, room = S.under || S.heat < -0.35 || you.busy < 0.9 || you.quiet > 3; S.voiced(all); if (!clear.length) return out;
  if (S.end !== undefined || S.stop !== undefined) return (S.end ?? S.stop) === 0 ? notes.map((n, i) => ({ who: 'keys', b: S.b + i * 0.01, n, v: 0.8, l: S.end === 0 ? 3 : 0.3 })) : out; if (S.build !== undefined) { if (S.build <= 1 - 0.5 / S.long - 1e-6) notes.forEach((n, i) => out.push({ who: 'keys', b: S.b + i * 0.006, n: n + (S.build >= 0.5 ? 12 : 0), v: R(0.4 + 0.45 * S.build), l: 0.3 })); return out; }
  const cell = q => S.riff ? S.riff[(S.at(b0) + Math.round(q * S.per)) % S.riff.length] : { on: 0, busy: 0 }, g = 0.5 + 0.05 * d;
  if (room) {   // the person leaves room: a held chord, and little figures in the gaps
    if (change) { let l = 0.5; while (l < S.bar && S.chord(S.b + l)?.root === chord.root && q0 + l < S.bar) l += 0.5; notes.forEach((n, i) => out.push({ who: 'keys', b: b0 + swung(S, q0) + i * 0.012, n, v: R(g * 0.8), l: l * 0.96 })); }
    else if (!S.under) for (const f of [0, S.per === 4 ? 0.25 : 1 / 3]) { const q = q0 + f, c = you.quiet > 3 ? { on: 0, busy: 0 } : cell(q); if ((f && you.busy > 0.5) || c.on > 0.3 || c.busy > 0.95 && c.on > 0.1 || luck(S.bars % 4, q, 21, S.seed) < (f ? 0.8 : 0.45)) continue; const up = [...notes, ...notes.slice(0, 2).map(n => n + 12)], n = up[Math.floor(luck(S.bars % 4, q, 22, S.seed) * up.length)] + (S.heat < -0.7 ? 12 : 0); out.push({ who: 'keys', b: b0 + swung(S, q), n: n > 88 ? n - 12 : n, v: R(g * 0.75), l: 0.6 }); }
    return out;
  }
  // otherwise short chords where the riff is not
  const free = []; for (let q = 0; q < S.bar; q += 0.5) { const c = cell(q), m = S.per === 4 ? cell(q + 0.25).on * 0.3 : 0; free.push({ q, w: (q % 1 ? 0.3 : 0) + (q === 0 ? -0.3 : 0) - c.on - m + 0.25 * luck(q, S.seed, Math.floor(S.bars / 4), 31) }); } const count = [0, 1, 2, 2, 3, 3, 3][d], at = free.sort((a, b) => b.w - a.w).filter(x => x.w > -0.45).slice(0, count).map(x => x.q);
  if (!at.length) { if (change) { let l = 0.5; while (q0 + l < S.bar && S.chord(S.b + l)?.root === chord.root) l += 0.5; notes.forEach((n, i) => out.push({ who: 'keys', b: b0 + swung(S, q0) + i * 0.012, n, v: R(g * 0.62), l: l * 0.94 })); } return out; }   // no room anywhere: a soft chord under it all
  if (at.includes(q0) || (change && q0 === 0 && d >= 5)) notes.forEach((n, i) => out.push({ who: 'keys', b: b0 + swung(S, q0) + i * 0.006, n, v: R(g * (i === 2 ? 1 : 0.85)), l: d >= 4 ? 0.3 : 0.42 })); return out;
}
