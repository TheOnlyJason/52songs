import { chroma, keyOf, onsets } from '../split/find.js';
import { strikes } from '../split/beats.js';
import { parseKey } from '../theory.js';
import { apart } from './stretch.js';

// A fifth sounds along in every single note, so a part of each note's strength belongs to the note below it
const MAJORS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].map(k => `${k} major`), MINORS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'], CLOSE = 0.004, MANY = 3, SUNG = /\b(vocals?|vox|voice|sing\w*|rap|acapella|take)\b/i, FIFTH = 0.15, BASS = 0.25, CHANGE = 0.06, DEEP = 0.08, LAGS = [0, 0.01, 0.02, 0.03, -0.01], SHORT = 0.9, LONG = 62, COUNTS = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128];
const NOTES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, NAMES = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] };

export function said(name) {
  const text = name.replace(/\.\w{2,4}$/, ''), b = /(?:^|[^\d])(\d{2,3})\s*[-_]?\s*bpm/i.exec(text) || /bpm\s*[-_]?\s*(\d{2,3})/i.exec(text), bare = b ? null : /(?:^|[ _-])(\d{2,3})(?=$|[ _-])/.exec(text), bpm = +(b || bare)?.[1] || null;
  const k = /(?:^|[ _\-([])([A-Ga-g])\s?([#♯b♭]|sharp|flat)?\s?(maj(?:or)?|min(?:or)?|m)(?=$|[ _\-)\]\d])/.exec(text) || /(?:^|[ _\-([])([A-G])([#♯b♭])?()(?=$|[ _\-)\]])/.exec(text); let key = null;
  if (k && (k[3] || bpm)) { const pc = (NOTES[k[1].toLowerCase()] + (/[#♯]|sharp/.test(k[2] || '') ? 1 : k[2] ? 11 : 0)) % 12, mode = /^m(in|$)/i.test(k[3]) && k[3] !== 'M' ? 'minor' : 'major'; key = k[3] ? `${NAMES[mode][pc]} ${mode}` : null; }
  return { bpm: bpm >= 40 && bpm <= 240 ? bpm : null, sure: Boolean(b), key };
}

function edges(x, n, rate) {
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(x(i))); if (top < 1e-4) return null; let a = 0, b = n; while (a < n && Math.abs(x(a)) < top * 0.01) a++; while (b > a && Math.abs(x(b - 1)) < top * 0.002) b--; return { top, first: a / rate, last: b / rate };
}

// The files of a sound library are cut to whole bars: a length that is a round number of beats at a round tempo says more than anything that is heard
function counted(seconds, curve, words) {
  const o = curve, mean = o.reduce((s, v) => s + v, 0) / o.length, at = t => { const i = Math.round(t * 100); return Math.max(o[i] || 0, o[i - 1] || 0, o[i + 1] || 0); }, list = [];
  for (const n of COUNTS) {
    const bpm = n * 60 / seconds; if (bpm < 55 || bpm > 200) continue; const beat = seconds / n, on = Array.from({ length: n }, (_, k) => at(k * beat)), half = Array.from({ length: n }, (_, k) => at((k + 0.5) * beat)), quarter = Array.from({ length: 2 * n }, (_, k) => at((k + 0.5) * beat / 2)), avg = l => l.reduce((s, v) => s + v, 0) / l.length;
    const strong = []; for (let i = 0; i < o.length - 1; i++) if (o[i] > 2.5 * mean && o[i] >= (o[i - 1] || 0) && o[i] > o[i + 1]) strong.push(i); const all = strong.reduce((s, i) => s + o[i], 0); let hit = 0;
    for (const lag of LAGS) { let h = 0; for (const i of strong) { const q = (i / 100 - lag) / (beat / 4); if (Math.abs(q - Math.round(q)) * beat / 4 < 0.018) h += o[i]; } hit = Math.max(hit, h * (1 - Math.abs(lag) * 4)); }
    const round = Math.abs(bpm - Math.round(bpm)), tight = Math.max(1 - round / Math.max(0.0008 * bpm, 0.03), 0), spoken = words.bpm && Math.abs(bpm / words.bpm - 1) < 0.012 ? 1 : 0, grid = all ? hit / all : 0;
    const beats = (avg(on) - mean) / (avg(on) + mean + 1e-9), sub = Math.max(avg(half), avg(quarter)) / (avg(on) + 1e-9);
    list.push({ beats: n, bpm, strikes: strong.length, grid, tight, spoken, mark: 1.2 * grid + 0.9 * beats + 0.8 * tight + (words.sure ? 2.5 : 1.2) * spoken - Math.abs(Math.log2(bpm / 112)) * 0.45 - (n % 3 === 0 ? 1.6 : 0) - Math.max(sub - 1, 0) * 0.2 });
  } return list.sort((a, b) => b.mark - a.mark);
}

// How well the onsets lie on the sixteenths of a beat, by how loud they are; one that is 18 ms beside counts for nothing
function fitOf(strong, beat) { let best = 0, all = 0; for (const [, v] of strong) all += v; for (const lag of LAGS) { let h = 0; for (const [t, v] of strong) { const q = (t - lag) / (beat / 4), d = Math.abs(q - Math.round(q)) * beat / 4; if (d < 0.018) h += v * (1 - (d / 0.018) ** 2 * 0.5); } best = Math.max(best, h); } return all ? best / all : 0; }
const strongIn = (o, from) => { const mean = o.reduce((s, v) => s + v, 0) / o.length, out = []; for (let i = 0; i < o.length - 1; i++) if (o[i] > 2.5 * mean && o[i] >= (o[i - 1] || 0) && o[i] > o[i + 1]) out.push([i / 100 - from, o[i]]); return out.filter(([t]) => t > -0.02); };

function named(words, length, first, last) {
  const { bpm } = words, room = (length - first) * bpm / 60, full = length * bpm / 60, near = Math.round(full); if (near >= 1 && !(near % 4 && first > 0.02) && Math.abs(full - near) < 0.04 * Math.sqrt(near / 4 + 1)) return { beats: near, from: 0, seconds: Math.abs(full - near) < 0.01 * near ? length : near * 60 / bpm };
  const least = Math.max(Math.ceil((last - first) * bpm / 60 - 0.12), 1), bars = Math.ceil(least / 4) * 4, beats = bars <= room + 0.15 ? bars : least; return { beats, from: first, seconds: beats * 60 / bpm };
}
// Silence around a loop, or what an MP3 encoder puts in front: its length has to be found from the sound alone
function padded(curve, length, first, last) {
  const strong = strongIn(curve, first), span = last - first; if (strong.length < 6) return null; let best = null; for (let bpm = 60; bpm <= 190; bpm++) for (const beats of COUNTS) { const seconds = beats * 60 / bpm; if (seconds < span - 0.03 || seconds > Math.min(length - first + 0.06, span + 1.2 * 60 / bpm)) continue; const fit = fitOf(strong, 60 / bpm), mark = fit - Math.abs(Math.log2(bpm / 112)) * 0.05 - (beats % 3 ? 0 : 0.2); if (fit > 0.85 && (!best || mark > best.mark)) best = { beats, from: first, seconds, mark }; } return best;
}
function odd(curve, length, best) {
  const strong = strongIn(curve, 0), was = best ? fitOf(strong, best.seconds / best.beats) : 0; let top = null; if (strong.length < 8) return null; for (let beats = 12; beats <= 124; beats += 4) { if (COUNTS.includes(beats) && beats % 3) continue; const bpm = beats * 60 / length; if (bpm < 60 || bpm > 190 || Math.abs(bpm - Math.round(bpm)) > 0.02) continue; const fit = fitOf(strong, 60 / bpm); if (fit > 0.9 && fit > was + 0.2 && (!top || fit > top.fit + 0.02)) top = { beats, from: 0, seconds: length, fit }; } return top;
}

function counting(left, right, rate, name = '', told = false) {
  const n = left.length, x = right && right !== left ? i => (left[i] + right[i]) / 2 : i => left[i], seconds = n / rate, words = said(name), e = seconds >= SHORT && seconds <= LONG && edges(x, n, rate); if (!e) return null; const quiet = !told && SUNG.test(name.replace(/_/g, ' ')), first = e.first > 0.012 ? e.first : 0;
  if (words.sure && words.bpm) { const by = named(words, seconds, first, e.last); if (by.seconds >= SHORT) return { ...by, loop: true, words }; }
  const curve = onsets(x, n, rate).all, best = counted(seconds, curve, words)[0] || null, whole = best && { ...best, from: 0, seconds }, sure = best && best.strikes >= MANY && best.tight > 0.8 && best.grid > 0.5, cut = !quiet && (first > 0.02 || seconds - e.last > 0.03) && padded(curve, seconds, first, e.last), other = !quiet && odd(curve, seconds, whole) || cut && (!sure || first > 0.02 && fitOf(strongIn(curve, first), cut.seconds / cut.beats) > fitOf(strongIn(curve, 0), seconds / best.beats) + 0.1) && cut; if (other) return { ...other, loop: true, words };
  if (!whole) return null; const loop = told || !quiet && best.strikes >= MANY && (sure || best.grid > 0.75 && (best.tight > 0.5 || best.beats >= 8 && best.grid > 0.9)); return { ...whole, loop, words };
}

const own = tones => tones.map((v, i) => Math.max(v - FIFTH * tones[(i + 5) % 12], 0));
export function keyIn(tones) {
  const top = Math.max(...tones) || 1, c = own(tones).map(v => v / top), first = keyOf(c); if (!first) return null; const all = c.reduce((a, b) => a + b, 0), fits = k => [...parseKey(k).pcs].reduce((a, p) => a + c[p], 0) / all, same = (a, b) => [...parseKey(a).pcs].every(p => parseKey(b).pcs.has(p));
  // Keys a fifth apart differ in one note. Where another set of notes holds nearly as much of the sound, about half of the answers were wrong; elsewhere one in ten
  const sets = MAJORS.map(k => ({ k, fits: fits(k) })).filter(x => !same(x.k, first.key)).sort((a, b) => b.fits - a.fits), minor = / minor$/.test(first.key), near = sets.slice(0, 2).map(x => minor ? `${MINORS[(parseKey(x.k).tonic + 9) % 12]} minor` : x.k), margin = fits(first.key) - sets[0].fits;
  return { key: first.key, sure: margin < CLOSE ? 0.2 : Math.min(0.5 + margin * 12, 1), twin: first.others.find(k => same(k, first.key)), others: near };
}

export function chordsIn(tones, lows, step, key) {
  const pcs = key ? parseKey(key).pcs : null, all = Array.from({ length: 24 }, (_, i) => ({ root: i % 12, kind: i < 12 ? '' : 'm', third: i < 12 ? 4 : 3 })), size = v => Math.hypot(...v) || 1;
  const costs = tones.map((t, b) => { const c = own(t), n = size(c), l = lows?.[b] || t, m = Math.max(...l) || 1; return all.map(({ root, third }) => { const has = [root, (root + third) % 12, (root + 7) % 12]; return -(c[has[0]] + c[has[1]] + 0.8 * c[has[2]]) / n / 1.65 - BASS * (lows ? l[root] / m : 0) + (pcs ? 0.12 * has.filter(p => !pcs.has(p)).length : 0); }); });
   let cost = costs[0] || []; const from = [null]; for (let b = 1; b < costs.length; b++) { const best = cost.indexOf(Math.min(...cost)), back = [], change = CHANGE * (b * step % 4 ? 2 : 1); cost = costs[b].map((c, i) => { const stay = cost[i] <= cost[best] + change; back.push(stay ? i : best); return c + (stay ? cost[i] : cost[best] + change); }); from.push(back); }
  const path = []; for (let b = costs.length - 1, i = cost.indexOf(Math.min(...cost)); b >= 0; b--) { path.unshift(i); if (b) i = from[b][i]; } return path.map((i, b) => [b * step, all[i].root, all[i].kind]).filter((c, b, l) => !b || c[1] !== l[b - 1][1] || c[2] !== l[b - 1][2]);
}

// C major and A minor have the same notes; the chord that a loop begins with is home more often than not
function home({ key, twin }, chords) { const [, root, kind] = chords[0] || []; return twin && parseKey(twin).tonic === root && /minor/.test(twin) === (kind === 'm') ? twin : key; }

const lowpass = (x, n, rate, hz) => { const y = new Float32Array(n), k = 1 - Math.exp(-2 * Math.PI * hz / rate); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += k * (x(i) - a); b += k * (a - b); y[i] = b; } return y; };

export function hearLoop(left, right, rate, name = '', told = false) {
  const found = counting(left, right, rate, name, told); if (!found?.loop) return null; const { from, seconds, beats, words } = found, a = Math.round(from * rate), n = Math.round(seconds * rate), x = Float32Array.from({ length: n }, (_, i) => ((left[a + i] || 0) + ((right || left)[a + i] || 0)) / 2), at = i => x[i];
  const some = Math.min(n, 6 * rate), { sharp } = apart([x.subarray(0, some)], some), high = l => { let s = 0, q = 0; for (let i = 0; i < some; i++) { q += 0.03 * (l[i] - q); s += (l[i] - q) ** 2; } return s; }, struck = high(sharp[0]) / (high(x) || 1), step = beats >= 8 ? 2 : 1, spans = l => Array.from({ length: Math.round(beats / l) }, (_, i) => [i * l * seconds / beats, (i + 1) * l * seconds / beats]);
  const tones = chroma(at, n, spans(step), rate), clear = tones.reduce((s, t) => { const all = t.reduce((p, q) => p + q, 0) || 1; return s + [...t].sort((p, q) => q - p).slice(0, 4).reduce((p, q) => p + q, 0) / all; }, 0) / tones.length, drums = /\b(drums?|beat|perc|percussion|hats?|break|tops?)\b/i.test(name.replace(/_/g, ' ')) || struck > 0.15 && clear < 0.47;
  const hits = strikes(at, n, rate).map(i => Math.round(i / rate * 1e4) / 1e4), base = { from, seconds, beats, hits, ...(drums ? { drums: 1 } : {}) }; if (drums) return base;
  const low = lowpass(at, n, rate, 180), all = chroma(at, n, [[0, seconds]], rate)[0], share = low.reduce((s, v) => s + v * v, 0) / x.reduce((s, v) => s + v * v, 1e-9), heard = keyIn(all), chords = heard || words.key ? chordsIn(tones, share > DEEP ? chroma(i => low[i], n, spans(step), rate) : null, step, words.key || heard.key) : [], key = words.key || (heard ? home(heard, chords) : null), sure = words.key ? 1 : heard?.sure ?? 0;
  return { ...base, ...(key ? { key, sure: Math.round(sure * 100) / 100, others: words.key ? [] : heard.others, chords } : {}) };
}
