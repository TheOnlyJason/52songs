import { BANDS, HOP, LOUD, LOWS, course, db, hear, loudness } from '../doctor/ear.js';
import { ZONES, dot } from '../doctor/measure.js';
import { chroma, find, firstBar, onsets } from '../split/find.js';
import { simpleKey } from './keys.js';

const GROUPS = 13, SILENT_BARS = 2, NO_TEMPO_BAR = 2, ALIKE = 0.75;
const round = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n + 0, clamp = (x, a, b) => Math.min(Math.max(x, a), b), mean = l => l.reduce((a, x) => a + x, 0) / (l.length || 1);
const quantile = (l, q) => { const s = [...l].sort((a, b) => a - b); return s[Math.round((s.length - 1) * q)] ?? 0; };

function balance(sound, from, to) {
  const sum = new Float64Array(BANDS), side = new Float64Array(BANDS); for (let f = from; f < to; f++) for (let k = 0, o = f * BANDS; k < BANDS; k++, o++) { const both = sound.ll[o] + sound.rr[o]; sum[k] += both; side[k] += both / 2 - sound.lr[o]; }
  const all = Math.max(sum.reduce((a, x) => a + x, 0), 1e-12), share = zone => dot(ZONES[zone], sum) / all, weighed = (x, last = BANDS) => { let s = 0; for (let k = 0; k < last; k++) s += x[k] * LOUD[k]; return s; };
  const tone = Object.fromEntries(['rumble', 'low', 'mud', 'warm', 'body', 'bite', 'air', 'top'].map(z => [z, round(share(z), 4)])); tone.bright = round(share('top') / Math.max(share('warm'), 1e-9), 4);
  return { tone, bands: Array.from(sum, x => round(Math.max(db(x / all), -90), 1)), wide: round(weighed(side) / Math.max(weighed(sum), 1e-12), 3), wideLow: round(weighed(side, LOWS) / Math.max(weighed(sum, LOWS), 1e-12), 3) };
}

const hits = (o, least) => { const m = mean(o), s = Math.sqrt(mean(o.map(x => (x - m) ** 2))), out = []; for (let i = 1; i < o.length - 1; i++) if (o[i] > m + least * s && o[i] >= o[i - 1] && o[i] > o[i + 1] && i - (out.at(-1) ?? -9) > 5) out.push(i); return out; };

/** Only how far the off-beats lag is told, never where the hits are: a groove to go by, not a beat to copy. */
function swingOf(curve, first, beat) {
  const late = length => { const bins = new Float64Array(50); for (let i = 0; i < curve.length; i++) { const x = (i / 100 - first) / length; if (x >= 0) bins[Math.floor((x - Math.floor(x)) * 50)] += curve[i]; } const floor = quantile(bins, 0.25), top = Math.max(bins[0], bins[1], bins[49]) - floor; let k = 21; for (let i = 21; i < 36; i++) if (bins[i] > bins[k]) k = i; const a = bins[k - 1] - floor, b = bins[k] - floor, c = bins[k + 1] - floor; return { at: (k + 0.5 + (c - a) / Math.max(a + b + c, 1e-9)) / 50, strong: top > 0 ? b / top : 0 }; };
  const fine = late(beat / 2), wide = late(beat), use = fine.strong > 0.3 && beat > 0.4 ? fine : wide; return use.strong > 0.25 ? round(clamp(use.at, 0.5, 0.75)) : null;
}

/** What a bar sounds like, as numbers that can be compared: colour in broad bands, level, how busy it is. */
function looks(sound, power, curve, edges, rate) {
  const frame = s => clamp(Math.round(s * rate / HOP), 0, sound.frames), rows = edges.slice(0, -1).map((from, i) => {
    const a = Math.min(frame(from), sound.frames - 1), z = Math.max(frame(edges[i + 1]), a + 1), row = new Float64Array(GROUPS + 2); let p = 0; for (let f = a; f < z; f++) { p += power[f] / (z - a); for (let k = 0, o = f * BANDS; k < BANDS; k++, o++) row[Math.floor(k * GROUPS / BANDS)] += (sound.ll[o] + sound.rr[o]) / (z - a); }
    for (let g = 0; g < GROUPS; g++) row[g] = db(row[g] + 1e-8); row[GROUPS] = db(p + 1e-8); let up = 0; const c0 = Math.floor(from * 100), c1 = Math.min(Math.ceil(edges[i + 1] * 100), curve.length); for (let c = c0; c < c1; c++) up += curve[c]; row[GROUPS + 1] = Math.sqrt(up / Math.max(c1 - c0, 1)); return { row, power: p };
  });
  const n = rows.length, spread = Array.from({ length: GROUPS + 2 }, (_, g) => { const l = rows.map(r => r.row[g]), m = mean(l); return [m, Math.max(Math.sqrt(mean(l.map(x => (x - m) ** 2))), g > GROUPS ? 0.05 : 1.2)]; });
  return { power: rows.map(r => r.power), marks: rows.map(r => r.row.map((x, g) => clamp((x - spread[g][0]) / spread[g][1], -3, 3) * (g === GROUPS ? 2 : 1))), n };
}

/** The cuts that explain the bars best; songs change after 4, 8 or 16 bars far more often than anywhere else. */
function cut(marks) {
  const n = marks.length, d = marks[0].length, sums = [new Float64Array(d)], squares = [0]; for (const m of marks) { sums.push(sums.at(-1).map((x, i) => x + m[i])); squares.push(squares.at(-1) + m.reduce((a, x) => a + x * x, 0)); }
  const apart = (a, z) => { let s = squares[z] - squares[a]; for (let i = 0; i < d; i++) s -= (sums[z][i] - sums[a][i]) ** 2 / (z - a); return s; }, price = d * 1.1, odd = len => (len % 8 === 0 ? 0 : len % 4 === 0 ? 0.25 : len % 2 === 0 ? 0.7 : 1) + (len < 4 ? 0.8 : 0) + (len > 16 ? 0.15 : 0);
  const best = [{ cost: 0, from: 0 }]; for (let z = 1; z <= n; z++) { best[z] = { cost: Infinity, from: 0 }; for (let a = Math.max(0, z - 32); a < z; a++) { const cost = best[a].cost + apart(a, z) + price * (1 + (z === n || a === 0 ? odd(z - a) / 3 : odd(z - a))); if (cost < best[z].cost) best[z] = { cost, from: a }; } }
  const out = []; for (let z = n; z > 0; z = best[z].from) out.unshift([best[z].from, z]);
  for (let i = 0; i < out.length && out.length > 1; i++) if (out[i][1] - out[i][0] < 2) { if (i < out.length - 1) out[i + 1][0] = out[i][0]; else out[i - 1][1] = out[i][1]; out.splice(i--, 1); }   // a count-in bar belongs to what it leads into
  return out;
}

/** Three or four: what a song does comes back after whole bars. Lags of 12 and 24 beats fit both and say nothing. */
function beatsOfBar(tones, onset, bpm) {
  const back = lag => { const l = []; for (let i = 0; i + lag < tones.length; i++) l.push(kindred(tones[i], tones[i + lag])); return mean(l); }, m = mean(onset), z = onset.map(x => x - m), beat = lag => { let a = 0, b = 0; for (let i = 0; i + lag < z.length; i++) a += z[i] * z[i + lag]; for (const x of z) b += x * x; return b ? a / b : 0; };
  if (tones.length < 48) return { per: 4, sure: 0 }; const fit = lags => mean(lags.map(l => back(l) + 0.3 * beat(l))), three = fit([3, 6, 18]), four = fit([4, 8, 16]); return three > four + 0.03 ? { per: bpm > 140 ? 6 : 3, sure: clamp((three - four) * 5, 0, 1) } : { per: 4, sure: clamp((four - three) * 5, 0, 1) };
}

const kindred = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? s / Math.sqrt(x * y) : 0; };
function families(parts, marks, tones, loud) {
  const middle = parts.map(([a, z]) => Float64Array.from(marks[0], (_, i) => mean(marks.slice(a, z).map(m => m[i])))), typical = quantile(tones.flatMap((t, i) => tones.slice(i + 1).map(u => kindred(t, u))), 0.5), far = (i, j) => {
    const [a, y] = parts[i], [b, z] = parts[j], n = Math.min(y - a, z - b), colour = Math.sqrt(mean([...middle[i]].slice(0, GROUPS).map((x, k) => (x - middle[j][k]) ** 2))); let chords = -1; for (const lag of [0, 1, -1]) { const l = []; for (let k = 0; k < n; k++) if (b + k + lag >= b && b + k + lag < z) l.push(kindred(tones[a + k], tones[b + k + lag])); if (l.length) chords = Math.max(chords, mean(l)); }
    return colour * 0.7 + Math.abs(loud[i] - loud[j]) * 0.14 + clamp(1 - (chords - typical) / (1 - typical), 0, 1.3) * 0.7;
  };
  let groups = parts.map((_, i) => [i]); const gap = parts.map((_, i) => parts.map((_, j) => i < j ? far(i, j) : j < i ? far(j, i) : 0)), between = (a, b) => mean(a.flatMap(i => b.map(j => gap[i][j])));
  for (;;) { let best = [ALIKE, -1, -1]; for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { const d = between(groups[i], groups[j]); if (d < best[0]) best = [d, i, j]; } if (best[1] < 0) break; groups[best[1]] = [...groups[best[1]], ...groups[best[2]]].sort((a, b) => a - b); groups = groups.filter((_, k) => k !== best[2]); }
  groups.sort((a, b) => a[0] - b[0]); return parts.map((_, i) => groups.findIndex(g => g.includes(i)));
}

/** Nobody can read the names of sections off a recording: the loudest part that comes back is taken for the hook, the softer one that comes back for the verse. */
function named(secs) {
  const groups = new Map(); for (const s of secs) groups.set(s.same, [...(groups.get(s.same) || []), s]); const total = l => l.reduce((a, s) => a + s.bars, 0), level = l => l.reduce((a, s) => a + s.energy * s.bars, 0) / total(l), all = [...groups.values()], back = all.filter(l => l.length > 1), pool = back.length ? back : all;
  const hook = [...pool].sort((a, b) => level(b) * Math.min(1, 0.8 + total(b) / 80) - level(a) * Math.min(1, 0.8 + total(a) / 80))[0], loud = level(hook), softer = pool.filter(l => l !== hook && level(l) < loud * 0.97 && l.some(s => s.bars >= 6)).sort((a, b) => total(b) - total(a))[0], clear = clamp((back.length ? 0.5 : 0.2) + (softer ? (loud - level(softer)) : 0), 0.1, 0.9);
  secs.forEach((s, i) => {
    const group = groups.get(s.same), next = secs[i + 1], last = i === secs.length - 1, once = group.length === 1; let kind = 'other', sure = 0.3;
    if (group === hook) { kind = 'hook'; sure = clear; } else if (i === 0 && s.bars <= 16 && !(group === softer && s.bars >= 8)) { kind = 'intro'; sure = 0.6; } else if (last && s.energy <= loud) { kind = 'outro'; sure = 0.6; } else if (group === softer) { kind = 'verse'; sure = clear; } else if (next && groups.get(next.same) === hook && s.bars <= 8) { kind = 'pre'; sure = 0.4; } else if (once && s.energy > loud * 0.95 && !back.length) kind = 'hook'; else if (once && s.energy < loud * 0.45) { kind = 'break'; sure = 0.4; } else if (once && s.from > secs.at(-1).to * 0.55) { kind = 'bridge'; sure = 0.35; } else if (s.energy < loud * 0.9) { kind = 'verse'; sure = 0.25; }
    s.kind = kind; s.sure = round(sure);
  });
}

export function study(left, right, { name = '', like = 0, rate = 44100, step = () => {} } = {}) {
  const n = left.length, seconds = n / rate, whole = new Int16Array(2 * n); let top = 0; for (let i = 0; i < n; i++) { whole[2 * i] = clamp(left[i], -1, 1) * 32767; whole[2 * i + 1] = clamp(right[i], -1, 1) * 32767; top = Math.max(top, Math.abs(left[i]), Math.abs(right[i])); } if (top < 1e-3) throw new Error('silent');
  step(0.05); const found = find({ mix: whole }, { rate, like }); step(0.45); const sound = hear([left, right], rate); step(0.75); const mono = i => (left[i] + right[i]) / 2, { all: curve, low } = onsets(mono, n, rate), power = course(sound); step(0.9);
  const t = found.tempo, steady = Boolean(t && t.sure > 0.15), beatTones = steady ? chroma(mono, n, Array.from({ length: Math.max(Math.floor((seconds - t.first) * t.bpm / 60), 1) }, (_, b) => [t.first + b * 60 / t.bpm, t.first + (b + 1) * 60 / t.bpm]), rate) : [], per = steady ? beatsOfBar(beatTones, beatTones.map((_, b) => { const i = Math.round((t.first + b * 60 / t.bpm) * 100); return Math.max(low[i] || 0, low[i + 1] || 0, low[i - 1] || 0); }), t.bpm).per : 4, long = steady ? per * 60 / t.bpm : NO_TEMPO_BAR, first = steady ? per === 4 ? found.bar : firstBar(t, per, beatTones, low, found.start) : 0, edges = []; for (let s = first; s < seconds - long * 0.4; s += long) edges.push(s); if (edges[0] > long * 0.5) edges.unshift(Math.max(edges[0] - long, 0)); edges.push(Math.min(edges.at(-1) + long, seconds));
  while (edges.length > SILENT_BARS && power.slice(Math.floor(edges.at(-2) * rate / HOP)).every(p => p < 1e-7)) edges.pop();
  const { power: bars, marks } = looks(sound, power, curve, edges, rate), tones = chroma(mono, n, edges.slice(0, -1).map((s, i) => [s, edges[i + 1]]), rate), parts = cut(marks), levels = parts.map(([a, z]) => db(mean(bars.slice(a, z)) + 1e-9)), same = families(parts, marks, tones, levels), frame = s => Math.min(Math.round(s * rate / HOP), sound.frames);
  const strength = parts.map(([a, z]) => mean(bars.slice(a, z))), most = Math.max(...strength), sections = parts.map(([a, z], i) => ({ from: round(edges[a]), to: round(edges[z]), at: a + 1, bars: z - a, energy: round(Math.sqrt(strength[i] / most)), loud: round(loudness(power, frame(edges[a]), Math.max(frame(edges[z]), frame(edges[a]) + 1)), 1), same: same[i] })); named(sections);
  const hook = sections.filter(s => s.kind === 'hook').sort((a, b) => b.loud - a.loud)[0] || [...sections].sort((a, b) => b.loud - a.loud)[0], strong = balance(sound, frame(hook.from), Math.max(frame(hook.to), frame(hook.from) + 1)), short = Math.round(3 * rate / HOP), windows = []; for (let f = 0; f + short <= power.length; f += short >> 2) windows.push(db(mean([...power.slice(f, f + short)]))); const audible = windows.filter(x => x > Math.max(...windows) - 20), beats = steady ? seconds * t.bpm / 60 : seconds;
  const k = found.key; step(1);
  return { v: 1, name: String(name).trim().slice(0, 80), at: Date.now(), seconds: round(seconds, 1), bpm: steady ? t.bpm : null, bpmSure: t ? round(t.sure) : 0, others: steady ? t.others : [], steady: t ? round(t.steady) : 0, bar: per, first: round(first), key: k ? simpleKey(k.key) : null, keySure: k ? round(k.sure) : 0, loud: round(loudness(power), 1), peak: round(20 * Math.log10(top), 1), range: audible.length > 2 ? round(quantile(audible, 0.95) - quantile(audible, 0.1), 1) : 0,
    ...balance(sound, 0, sound.frames), hook: { loud: hook.loud, tone: strong.tone, bands: strong.bands, wide: strong.wide }, drums: { busy: round(hits(curve, 0.6).length / beats, 1), low: round(hits(low, 0.8).length / beats, 1), swing: steady && t.steady > 0.5 ? swingOf(curve, t.first, 60 / t.bpm) : null, sure: round(steady ? t.sure * t.steady : 0) }, sections, curve: bars.map(p => round(Math.min(Math.sqrt(p / most), 2))) };
}
