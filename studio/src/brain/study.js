import { BANDS, HOP, LOUD, LOWS, course, db, hear, loudness } from '../doctor/ear.js';
import { ZONES, dot } from '../doctor/measure.js';
import { chroma, find, firstBar, onsets } from '../split/find.js';
import { FFT, hann } from '../split/core.js';
import { hearKey, simpleKey } from './keys.js';

const GROUPS = 13, BLOCK = 9, NO_TEMPO_BAR = 2, ALIKE = 0.75;
const round = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n + 0, clamp = (x, a, b) => Math.min(Math.max(x, a), b), mean = l => l.reduce((a, x) => a + x, 0) / (l.length || 1);
const quantile = (l, q) => { const s = [...l].sort((a, b) => a - b); return s[Math.round((s.length - 1) * q)] ?? 0; };

function balance(sound, from, to) {
  const sum = new Float64Array(BANDS), side = new Float64Array(BANDS); for (let f = from; f < to; f++) for (let k = 0, o = f * BANDS; k < BANDS; k++, o++) { const both = sound.ll[o] + sound.rr[o]; sum[k] += both; side[k] += both / 2 - sound.lr[o]; }
  const all = Math.max(sum.reduce((a, x) => a + x, 0), 1e-12), share = zone => dot(ZONES[zone], sum) / all, weighed = (x, last = BANDS) => { let s = 0; for (let k = 0; k < last; k++) s += x[k] * LOUD[k]; return s; };
  const tone = Object.fromEntries(['rumble', 'low', 'mud', 'warm', 'body', 'bite', 'air', 'top'].map(z => [z, round(share(z), 4)])); tone.bright = round(share('top') / Math.max(share('warm'), 1e-9), 4);
  return { tone, bands: Array.from(sum, x => round(Math.max(db(x / all), -90), 1)), wide: round(weighed(side) / Math.max(weighed(sum), 1e-12), 3), wideLow: round(weighed(side, LOWS) / Math.max(weighed(sum, LOWS), 1e-12), 3) };
}

/** Ripples in a held bass are no hits, and a quiet file has as many hits as a loud one: what counts is measured against the strong ones. */
const hits = (o, share) => { const tops = [], out = []; for (let i = 1; i < o.length - 1; i++) if (o[i] >= o[i - 1] && o[i] > o[i + 1]) tops.push(i); const least = share * quantile(tops.map(i => o[i]).filter(x => x > 0), 0.95); for (const i of tops) if (o[i] > least) { if (i - (out.at(-1) ?? -99) > 6) out.push(i); else if (o[i] > o[out.at(-1)]) out[out.length - 1] = i; } return out; };

/** What begins below 110 Hz. The click of a hat or a snare reaches down there in any spectrum, but its energy does not. */
function deepOnsets(x, n, rate) {
  const k = 1 - Math.exp(-2 * Math.PI * 110 / rate), hop = rate / 100, level = new Float64Array(Math.floor(n / hop)); let a = 0, b = 0, c = 0, d = 0; for (let t = 0; t < level.length; t++) { let s = 0; const from = Math.floor(t * hop), to = Math.floor((t + 1) * hop); for (let i = from; i < to; i++) { a += k * (x(i) - a); b += k * (a - b); c += k * (b - c); d += k * (c - d); s += d * d; } level[t] = Math.sqrt(s / (to - from)); }
  const smooth = level.map((v, i) => Math.max(v, level[i - 1] || 0, level[i + 1] || 0)); return smooth.map((v, i) => Math.max(v - Math.min(smooth[i - 3] ?? 0, smooth[i - 4] ?? 0), 0));
}

/** Only how far the off-beats lag is told, never where the hits are: a groove to go by, not a beat to copy. */
function swingOf(curve, first, beat) {
  const late = length => { const bins = new Float64Array(50); for (let i = 0; i < curve.length; i++) { const x = (i / 100 - first) / length; if (x >= 0) bins[Math.floor((x - Math.floor(x)) * 50)] += curve[i]; } const floor = quantile(bins, 0.25), top = Math.max(bins[0], bins[1], bins[49]) - floor; let k = 21; for (let i = 21; i < 37; i++) if (bins[i] > bins[k]) k = i; const a = bins[k - 1] - floor, b = bins[k] - floor, c = bins[k + 1] - floor; return { at: (k + 0.5 + (c - a) / Math.max(a + b + c, 1e-9)) / 50, strong: top > 0 ? b / top : 0 }; };
  const [fine, wide, slow] = [beat / 2, beat, beat * 2].map(late), shuffled = [wide, slow, fine].find(x => x.at > 0.55 && x.strong > 0.3); if (shuffled) return round(clamp(shuffled.at, 0.5, 0.75)); const use = wide.strong > 0.25 ? wide : fine; return use.strong > 0.25 ? round(clamp(use.at, 0.5, 0.75)) : null;
}

/** How strong the twelve notes are in every stretch, and again for the bass alone. A drum lasts a frame or two: the middle of five frames leaves it out, so that no kick passes for a note. */
function notesOf(mono, n, edges, rate) {
  const step = 4, r = rate / step, N = 4096, hop = N / 4, m = Math.floor(n / step), y = new Float32Array(m); for (let i = 0; i < m; i++) { let s = 0; for (let k = 0; k < step; k++) s += mono(i * step + k); y[i] = s / step; }
  const fft = new FFT(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), frames = Math.max(Math.floor((m - N) / hop) + 1, 1), all = Array.from({ length: frames }, () => new Float32Array(24));
  for (let f = 0; f < frames; f++) { for (let i = 0; i < N; i++) { re[i] = (y[f * hop + i] || 0) * w[i]; im[i] = 0; } fft.go(re, im); const p = k => Math.hypot(re[k], im[k]); for (let k = 13; k < 560; k++) { const v = p(k); if (v < 1e-3 || v < p(k - 1) || v < p(k + 1)) continue; const l = Math.log(p(k - 1) + 1e-9), c = Math.log(v), h = Math.log(p(k + 1) + 1e-9), hz = (k + 0.5 * (l - h) / (l - 2 * c + h || 1)) * r / N, note = ((Math.round(69 + 12 * Math.log2(hz / 440)) % 12) + 12) % 12; if (hz < 175) all[f][12 + note] += v; if (hz > 100) all[f][note] += Math.sqrt(v); } }
  const held = all.map((_, f) => { const out = new Float32Array(24); for (let i = 0; i < 24; i++) { const l = [-2, -1, 0, 1, 2].map(d => all[clamp(f + d, 0, frames - 1)][i]).sort((a, b) => a - b); out[i] = l[2]; } return out; }), at = s => clamp(Math.round((s * r - N / 2) / hop), 0, frames - 1);
  const bars = edges.slice(0, -1).map((from, b) => { const sum = new Float64Array(24), a = at(from), z = Math.max(at(edges[b + 1]), a + 1); for (let f = a; f < z; f++) for (let i = 0; i < 24; i++) sum[i] += held[f][i] / (z - a); return sum; });
  return { tones: bars.map(b => b.slice(0, 12)), bass: bars.map(b => b.slice(12)) };
}
/** A key and its relative have the same notes. The bass where sections begin tells them apart as far as anything does; when it leaves doubt, both are named. A bass that never moves is more likely a tuned kick than a bass. */
function keyIn({ tones, bass }, parts) {
  const sum = new Float64Array(12), roots = new Float64Array(12), opening = new Float64Array(12), root = b => { let k = -1; for (let i = 0; i < 12; i++) if (b[i] > (k < 0 ? 0 : b[k])) k = i; return k; }, opens = new Map(parts.flatMap(([a, z]) => Array.from({ length: Math.ceil((z - a) / 4) }, (_, k) => [a + 4 * k, k ? 1 : 4])));
  tones.forEach((t, i) => { const all = t.reduce((a, x) => a + x, 0) || 1; for (let k = 0; k < 12; k++) sum[k] += t[k] / all; const at = root(bass[i]); if (at >= 0) { roots[at]++; opening[at] += opens.get(i) || 0; } }); const least = quantile(sum, 0.2); for (let k = 0; k < 12; k++) sum[k] = Math.max(sum[k] - least, 0);
  const moves = Math.max(...roots) < 0.8 * roots.reduce((a, x) => a + x, 0), first = moves ? root(opening) : -1, share = first < 0 ? 0 : opening[first] / opening.reduce((a, x) => a + x, 0), heard = hearKey(Array.from(sum), moves ? Array.from(roots) : null, share > 0.5 ? first : null, first < 0 ? null : first); if (!heard) return null;
  const [best, next] = heard.all, gap = best.score - next.score, twins = best.mode !== next.mode && (best.mode === 'major' ? (next.tonic + 3) % 12 === best.tonic : (best.tonic + 3) % 12 === next.tonic), doubt = twins && gap < 0.45; if (!moves && heard.sure < 0.18) return null; return { key: best.name, sure: heard.sure * (moves ? 1 : 0.35) * (doubt ? 0.4 + gap : 1), other: doubt || gap < 0.06 ? next.name : null };
}

function looks(sound, power, curve, edges, rate) {
  const frame = s => clamp(Math.round(s * rate / HOP), 0, sound.frames), rows = edges.slice(0, -1).map((from, i) => {
    const a = Math.min(frame(from), sound.frames - 1), z = Math.max(frame(edges[i + 1]), a + 1), row = new Float64Array(GROUPS + 2); let p = 0; for (let f = a; f < z; f++) { p += power[f] / (z - a); for (let k = 0, o = f * BANDS; k < BANDS; k++, o++) row[Math.floor(k * GROUPS / BANDS)] += (sound.ll[o] + sound.rr[o]) / (z - a); }
    for (let g = 0; g < GROUPS; g++) row[g] = db(row[g] + 1e-8); row[GROUPS] = db(p + 1e-8); let up = 0; const c0 = Math.floor(from * 100), c1 = Math.min(Math.ceil(edges[i + 1] * 100), curve.length); for (let c = c0; c < c1; c++) up += curve[c]; row[GROUPS + 1] = Math.sqrt(up / Math.max(c1 - c0, 1)); return { row, power: p };
  });
  const n = rows.length, spread = Array.from({ length: GROUPS + 2 }, (_, g) => { const l = rows.map(r => r.row[g]), m = mean(l); return [m, Math.max(Math.sqrt(mean(l.map(x => (x - m) ** 2))), g > GROUPS ? 0.05 : 1.2)]; });
  return { power: rows.map(r => r.power), marks: rows.map(r => r.row.map((x, g) => clamp((x - spread[g][0]) / spread[g][1], -3, 3) * (g === GROUPS ? 2 : 1))), n };
}

/** Songs change after 4, 8 or 16 bars far more often than anywhere else. */
function cut(marks) {
  const n = marks.length, d = marks[0].length, sums = [new Float64Array(d)], squares = [0]; for (const m of marks) { sums.push(sums.at(-1).map((x, i) => x + m[i])); squares.push(squares.at(-1) + m.reduce((a, x) => a + x * x, 0)); }
  const apart = (a, z) => { let s = squares[z] - squares[a]; for (let i = 0; i < d; i++) s -= (sums[z][i] - sums[a][i]) ** 2 / (z - a); return s; }, price = d * 1.1, odd = len => (len % 8 === 0 ? 0 : len % 4 === 0 ? 0.25 : len % 2 === 0 ? 0.7 : 1) + (len < 4 ? 0.8 : 0) + (len > 16 ? 0.15 : 0);
  const best = [{ cost: 0, from: 0 }]; for (let z = 1; z <= n; z++) { best[z] = { cost: Infinity, from: 0 }; for (let a = Math.max(0, z - 32); a < z; a++) { const cost = best[a].cost + apart(a, z) + price * (1 + (z === n || a === 0 ? odd(z - a) / 3 : odd(z - a))); if (cost < best[z].cost) best[z] = { cost, from: a }; } }
  const out = []; for (let z = n; z > 0; z = best[z].from) out.unshift([best[z].from, z]);
  for (let i = 0; i < out.length && out.length > 1; i++) if (out[i][1] - out[i][0] < 2) { if (i < out.length - 1) out[i + 1][0] = out[i][0]; else out[i - 1][1] = out[i][1]; out.splice(i--, 1); }   // a count-in bar belongs to what it leads into
  return out;
}

/** Three or four: what a song does comes back after whole bars. Lags of 12 and 24 beats fit both and say nothing. */
function beatsOfBar(tones, onset) {
  const back = lag => { const l = []; for (let i = 0; i + lag < tones.length; i++) l.push(kindred(tones[i], tones[i + lag])); return mean(l); }, m = mean(onset), z = onset.map(x => x - m), beat = lag => { let a = 0, b = 0; for (let i = 0; i + lag < z.length; i++) a += z[i] * z[i + lag]; for (const x of z) b += x * x; return b ? a / b : 0; };
  if (tones.length < 48) return 4; const fit = lags => mean(lags.map(l => back(l) + 0.3 * beat(l))), three = fit([3, 6, 18]), four = fit([4, 8, 16]); return three > four + 0.03 ? 3 : 4;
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

/** Nobody can read the names of sections off a recording: the loudest part that comes back is taken for the hook, the softer one that comes back for the verse. What is far below the loudest part is no hook, however often it comes. */
function named(secs) {
  const groups = new Map(); for (const s of secs) groups.set(s.same, [...(groups.get(s.same) || []), s]); const total = l => l.reduce((a, s) => a + s.bars, 0), level = l => l.reduce((a, s) => a + s.energy * s.bars, 0) / total(l), all = [...groups.values()], long = all.filter(l => total(l) >= 4), top = Math.max(...(long.length ? long : all).map(level)), strong = all.filter(l => level(l) >= top * 0.8 && (total(l) >= 4 || !long.length)), back = strong.filter(l => l.length > 1), pool = back.length ? back : strong;
  const weight = l => level(l) * Math.min(1, 0.8 + total(l) / 80), hook = [...pool].sort((a, b) => weight(b) - weight(a))[0], loud = level(hook), softer = all.filter(l => l !== hook && level(l) < loud * 0.97 && l.some(s => s.bars >= 4)).sort((a, b) => (b.length > 1) - (a.length > 1) || total(b) - total(a))[0], clear = clamp((back.length ? 0.5 : 0.25) + (softer ? loud - level(softer) : -0.2), 0.1, 0.9);
  secs.forEach((s, i) => {
    const group = groups.get(s.same), next = secs[i + 1], last = i === secs.length - 1, once = group.length === 1; let kind = 'other', sure = 0.3;
    if (group === hook) { kind = 'hook'; sure = clear; } else if (i === 0 && s.bars <= 16 && !(group === softer && s.bars >= 8)) { kind = 'intro'; sure = 0.6; } else if (last && s.energy <= loud && !(group === softer && !once && s.bars >= 8)) { kind = 'outro'; sure = 0.6; } else if (group === softer && !(once && next && next.same === hook[0].same && s.bars <= 4)) { kind = 'verse'; sure = clear; } else if (next && groups.get(next.same) === hook && s.bars <= 8) { kind = 'pre'; sure = 0.4; } else if (once && s.energy > loud) { kind = 'hook'; sure = 0.3; } else if (once && s.energy < loud * 0.45) { kind = 'break'; sure = 0.4; } else if (once && s.from > secs.at(-1).to * 0.55) { kind = 'bridge'; sure = 0.35; } else if (s.energy < loud * 0.9) { kind = 'verse'; sure = 0.25; }
    s.kind = kind; s.sure = round(sure);
  });
}

const NEAR = 0.04;
/** Half and double tempo cannot be told apart by listening. The open song decides only between these, never for a tempo of its own. */
const asWritten = (t, like) => { if (!like) return t; const better = [t.bpm / 2, t.bpm * 2].find(b => Math.abs(b / like - 1) < NEAR && b >= 50 && b <= 220); return better && Math.abs(t.bpm / like - 1) > NEAR ? { ...t, chosen: true, bpm: round(better), others: [t.bpm, ...t.others.filter(b => Math.abs(b / better - 1) > 0.02)].slice(0, 3) } : t; };

const LILT = 126, PAIRED = 0.5;
/** Three quick beats are felt as one: a song in 6/8 is counted in two slow beats of three. */
const lilting = (bpm, like) => like && Math.abs(bpm / 3 / like - 1) < NEAR || bpm >= LILT;

/** In 6/8 the harmony changes with every second group of three, in a waltz with any of them. */
function pairedBars({ tones, bass }, n) {
  const deep = bass.map(b => b.reduce((a, x) => a + x, 0)), least = 0.2 * quantile(deep, 0.8), held = i => deep[i] > least && deep[i - 1] > least;
  const change = [0, 0], count = [0, 0]; for (let i = 1; i < n; i++) { change[i % 2] += 1 - kindred(tones[i - 1], tones[i]) + (held(i) ? 1 - kindred(bass[i - 1], bass[i]) : 0); count[i % 2]++; } const [a, b] = change.map((x, i) => x / Math.max(count[i], 1)); return Math.abs(a - b) / Math.max(a + b, 1e-9) > PAIRED;
}

function barLines(mono, n, found, low, power, rate, like, pairs = true) {
  const { tempo: t } = found, seconds = n / rate; let per = 4, compound = false, first = found.start, long = NO_TEMPO_BAR;
  if (t) {
    const beat = 60 / t.bpm, tones = chroma(mono, n, Array.from({ length: Math.max(Math.floor((seconds - t.first) / beat), 1) }, (_, b) => [t.first + b * beat, t.first + (b + 1) * beat]), rate), kicks = tones.map((_, b) => { const i = Math.round((t.first + b * beat) * 100); return Math.max(low[i] || 0, low[i + 1] || 0, low[i - 1] || 0); });
    per = beatsOfBar(tones, kicks); compound = pairs && per === 3 && !t.chosen && lilting(t.bpm, like); if (compound) per = 6; long = per * beat; first = firstBar(t, per, tones, low, found.start);
  }
  // the frames of hear() look 0.2 s ahead, so the end of a silent bar already hears the next one
  first = Math.max(first, 0); const edges = [], sounds = (a, z) => { let s = 0, k = 0; for (let f = Math.max(Math.floor(a * rate / HOP), 0); f < Math.min(z * rate / HOP, power.length); f++, k++) s += power[f]; return k > 0 && s / k > loudest * 1e-5; }, loudest = Math.max(...power);
  for (let s = first; s < seconds - long * 0.4; s += long) edges.push(s); edges.push(Math.min((edges.at(-1) ?? 0) + long, seconds)); if (first > long * 0.75 && sounds(first - long, first - 0.2 * long)) edges.unshift(Math.max(first - long, 0));
  while (edges.length > 2 && !sounds(edges.at(-2), edges.at(-1))) edges.pop(); while (edges.length > 2 && !sounds(edges[0], edges[1] - 0.2 * long)) edges.shift(); return { per: compound ? 2 : per, compound, edges };
}

/** The standard for loudness gates blocks of 0.4 s: single frames would leave out the gaps between drum hits. */
const inBlocks = power => { const out = new Float64Array(power.length); let s = 0; for (let f = 0; f < power.length; f++) { s += power[f]; if (f >= BLOCK) s -= power[f - BLOCK]; out[f] = Math.max(s, 0) / Math.min(f + 1, BLOCK); } return out; };

export function study(left, right, { name = '', like = 0, rate = 44100, step = () => {} } = {}) {
  const n = left.length, seconds = n / rate, whole = new Int16Array(2 * n); let top = 0, square = 0; for (let i = 0; i < n; i++) { whole[2 * i] = clamp(left[i], -1, 1) * 32767; whole[2 * i + 1] = clamp(right[i], -1, 1) * 32767; top = Math.max(top, Math.abs(left[i]), Math.abs(right[i])); square += left[i] ** 2 + right[i] ** 2; } if (top < 1e-3) throw new Error('silent');
  step(0.05); const found = find({ mix: whole }, { rate }); if (found.tempo) found.tempo = found.tempo.sure > 0.15 ? asWritten(found.tempo, like) : null; const t = found.tempo; step(0.4);
  const sound = hear([left, right], rate), power = course(sound), gain = 0.1 / Math.sqrt(square / (2 * n)), mono = i => (left[i] + right[i]) / 2 * gain; step(0.65);
  const { all: curve, low } = onsets(mono, n, rate), lines = pairs => { const l = barLines(mono, n, found, low, power, rate, like, pairs), seen = looks(sound, power, curve, l.edges, rate); return { ...l, bars: seen.power, marks: seen.marks, parts: cut(seen.marks) }; };
  let laid = lines(true); if (laid.compound && !(like && Math.abs(t.bpm / 3 / like - 1) < NEAR)) { const single = lines(false); if (!pairedBars(notesOf(mono, n, single.edges, rate), single.edges.length - 1)) laid = single; } const { per, compound, edges, bars, marks, parts } = laid; step(0.8);
  const notes = notesOf(mono, n, edges, rate), levels = parts.map(([a, z]) => db(mean(bars.slice(a, z)) + 1e-9)), same = families(parts, marks, notes.tones, levels), key = keyIn(notes, parts); step(0.95);
  const frame = s => clamp(Math.round(s * rate / HOP), 0, sound.frames - 1), blocks = inBlocks(power), strength = parts.map(([a, z]) => mean(bars.slice(a, z))), most = Math.max(...strength);
  const sections = parts.map(([a, z], i) => ({ from: round(edges[a]), to: round(edges[z]), at: a + 1, bars: z - a, energy: round(Math.sqrt(strength[i] / most)), loud: round(loudness(blocks, frame(edges[a]), frame(edges[z]) + 1), 1), same: same[i] })); named(sections);
  const hook = sections.filter(s => s.kind === 'hook').sort((a, b) => b.loud - a.loud)[0] || [...sections].sort((a, b) => b.loud - a.loud)[0], sounds = Object.fromEntries([...new Set(same)].map(k => { const s = sections.filter(x => x.same === k).sort((a, b) => b.loud - a.loud)[0]; return [k, { loud: s.loud, ...balance(sound, frame(s.from), frame(s.to) + 1) }]; })), strong = sounds[hook.same], short = Math.round(3 * rate / HOP), windows = []; for (let f = 0; f + short <= power.length; f += short >> 2) windows.push(db(mean([...power.slice(f, f + short)])));
  const loudest = Math.max(...windows), audible = windows.filter(x => x > loudest - 20), slow = compound ? 3 : 1, bpm = t && round(t.bpm / slow), beats = (edges.at(-1) - edges[0]) * (t ? t.bpm / slow / 60 : 1), all = hits(curve, 0.2).length, deep = Math.min(hits(deepOnsets(mono, n, rate), 0.4).length, all); step(1);
  return { v: 1, name: String(name).trim().slice(0, 80), at: Date.now(), seconds: round(seconds, 1), bpm: t ? bpm : null, bpmSure: t ? round(t.sure) : 0, others: t ? compound ? [t.bpm, ...t.others].slice(0, 3) : t.others : [], steady: t ? round(t.steady) : 0, bar: per, first: round(edges[0]), key: key ? simpleKey(key.key) : null, keySure: key ? round(key.sure) : 0, keyOther: key?.other ? simpleKey(key.other) : null, loud: round(loudness(blocks), 1), peak: round(20 * Math.log10(top), 1), range: audible.length > 2 ? round(quantile(audible, 0.95) - quantile(audible, 0.1), 1) : 0,
    ...balance(sound, 0, sound.frames), hook: { loud: strong.loud, tone: strong.tone, bands: strong.bands, wide: strong.wide }, drums: { busy: round(all / beats, 1), low: round(deep / beats, 1), swing: t && !compound && t.steady > 0.7 ? swingOf(curve, t.first, 60 / t.bpm) : null, sure: round(t ? t.sure * t.steady : 0) }, sections, sounds, curve: bars.map(p => round(Math.min(Math.sqrt(p / most), 2))) };
}
