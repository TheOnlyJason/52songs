import { OUTPUT, bell, pass, shelf, through } from './change.js';
import { BANDS, EDGES, MIDDLES, db, hear, spread } from './ear.js';
import { blocks, filtered, integrated, truePeak } from './loud.js';

const round = (x, n = 10) => Math.round(x * n) / n, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
// -9 LUFS: as loud as a loud record. `squeeze`: dB the limiter may take away on average; beyond that it is heard, and the song stays softer instead, but not softer than it was: for that it may take up to `most`, and as much as the person's own limiter took. The streaming services ask for -1 dBTP, so that their encoders do not clip; half a dB is kept for the places between the pieces that were heard. `eq`: gentler than for a guide song, because the average of all records is not the sound of every style.
export const AIM = { loud: -9, peak: -1.5, squeeze: 2, most: 5, hook: 2.8, deep: 0.004, eq: 3, guided: 6, slack: 1.5, wide: [0.03, 0.12] };

// The average of commercial records: a peak around 100 Hz, about 2 dB less per octave up to 4 kHz, steeper above (Pestana et al., AES 135, 2013).
const slope = hz => hz < 60 ? -14 * Math.log2(60 / hz) : hz < 120 ? 0 : hz < 4000 ? -2 * Math.log2(hz / 120) : -2 * Math.log2(4000 / 120) - 4 * Math.log2(hz / 4000) - (hz > 10000 ? 6 * Math.log2(hz / 10000) : 0);
const share = power => { const all = power.reduce((a, b) => a + b, 0); return Float64Array.from(power, v => db(Math.max(v / Math.max(all, 1e-12), 1e-9))); };
export const RECORD = share(Float64Array.from(MIDDLES, (hz, k) => 10 ** (slope(hz) / 10) * Math.log2(EDGES[k + 1] / EDGES[k])));
const smooth = bands => { const w = Float64Array.from(bands, (d, k) => 10 ** (d / 10)); return Float64Array.from(MIDDLES, hz => { let p = 0, n = 0; MIDDLES.forEach((m, k) => { const g = Math.exp(-((Math.log2(m / hz) / 0.55) ** 2)); p += g * w[k]; n += g * Math.log2(EDGES[k + 1] / EDGES[k]); }); return db(p / n); }); };

const PLACES = { low: [70, 100, 150], high: [4500, 7000, 10000], a: [220, 300, 420, 600, 850], b: [1200, 1800, 2700, 4000] };
const setting = (key, hz, d) => key === 'low' || key === 'high' ? [hz, d] : [hz, d, 0.7], curve = strip => Float64Array.from(MIDDLES, hz => db(through(strip, hz)));
// Shares of the energy from which on a range is not lifted, however far below the average of all records it is. A little below what the check of the mix complains about (LIMIT in examine.js), which hears the tune and the others apart. Measured in 16 mixes: 2.5 dB more at 220 Hz helped where 220 to 520 Hz had 19 % and did harm from 22 % on
const ENOUGH = { mud: [220, 520, 0.22], bite: [2500, 6000, 0.065], air: [6000, 16200, 0.045], low: [0, 250, 0.7] };
export function enough(bands) { const w = bands.map(d => 10 ** (d / 10)), sum = (a, b) => MIDDLES.reduce((n, hz, k) => n + (hz >= a && hz < b ? w[k] : 0), 0), all = sum(0, 3e4); return Object.keys(ENOUGH).filter(k => { const [a, b, most] = ENOUGH[k]; return sum(a, b) / all > most; }); }
const LIFTS = { mud: (key, hz) => key === 'a' && hz < 600 || key === 'low' && hz > 100, bite: (key, hz) => key === 'b' && hz > 1500 || key === 'high' && hz < 8000, air: key => key === 'high', low: key => key === 'low' };
/** taken: what the person has set on the whole mix already stays theirs */
export function balance(bands, aim, { taken = {}, most = AIM.eq, slack = AIM.slack, part = 1, against = [] } = {}) {
  const a = smooth(bands), b = smooth(aim), heard = MIDDLES.map(hz => hz > 40 && hz < 12000 ? 1 : 0.15), off = Float64Array.from(a, (v, k) => v - b[k]); let mean = 0, n = 0; off.forEach((v, k) => { mean += v * heard[k]; n += heard[k]; }); mean /= n;
  const wish = off.map(v => { const d = v - mean; return -Math.sign(d) * Math.max(Math.abs(d) - slack, 0) * part; }), keys = Object.keys(PLACES).filter(k => !taken[k]), strip = {};
  const cost = s => { const c = curve(s); let m = 0; c.forEach((v, k) => { m += (v - wish[k]) * heard[k]; }); m /= n; let e = 0; c.forEach((v, k) => { e += (v - m - wish[k]) ** 2 * heard[k]; }); return e + Object.values(s).reduce((x, v) => x + v[1] ** 2 * 0.12, 0); }; let best = cost(strip);
  for (let turn = 0; turn < 3; turn++) for (const key of keys) for (const hz of PLACES[key]) for (let d = -most; d <= most && !(d > 0 && against.some(w => LIFTS[w](key, hz))); d += 0.5) { const s = { ...strip }; if (d) s[key] = setting(key, hz, d); else delete s[key]; const c = cost(s); if (c < best - 1e-6) { best = c; delete strip[key]; Object.assign(strip, s); } }
  for (const key of keys) if (strip[key] && Math.abs(strip[key][1]) < 1) delete strip[key]; return strip;
}
export const distance = (bands, aim) => { const a = smooth(bands), b = smooth(aim), l = []; MIDDLES.forEach((hz, k) => { if (hz > 40 && hz < 12000) l.push(a[k] - b[k]); }); const m = l.reduce((x, y) => x + y, 0) / l.length; return Math.sqrt(l.reduce((x, y) => x + (y - m) ** 2, 0) / l.length); };

const RATE = 44100, UP = Math.exp(Math.log(0.1) / (0.0005 * RATE)), DOWN = Math.exp(Math.log(0.1) / (0.12 * RATE)), LATE = 66;
// The same arithmetic as data/defs/studio_limit.py and studio_wide.py: a change there has to be made here, too. The trial in the engine would show the difference.
export function limited([l, r], push, top) {
  const u = 10 ** (push / 20), t = 10 ** (top / 20), n = l.length, L = new Float32Array(n), R = new Float32Array(n); let env = 0, less = 0, busy = 0;
  for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(l[i]), Math.abs(r[i])) * u; env = v + (v > env ? UP : DOWN) * (env - v); const g = env > t ? t / env : 1; if (env > t * 0.05) { less -= 20 * Math.log10(g); busy++; } const a = i >= LATE ? l[i - LATE] * u * g : 0, b = i >= LATE ? r[i - LATE] * u * g : 0; L[i] = clamp(a, -t, t); R[i] = clamp(b, -t, t); }
  return { sound: [L, R], less: busy ? less / busy : 0 };
}
const LAST = [OUTPUT[0], pass(20500, Math.SQRT2, false), ...OUTPUT.slice(1), pass(20500, Math.SQRT2, false)];
/** everything behind the equaliser but the limiter, and then studio_end.py: it listens between two samples, too */
export const arriving = sound => sound.map(c => LAST.reduce(filtered, c));
const HALF = [0.613706, -0.153044, 0.046133, -0.006795], W = 8;
function betweenSamples(sound, top) {
  const n = sound[0].length, high = new Float32Array(n), fit = new Float32Array(n).fill(1), out = [new Float32Array(n), new Float32Array(n)]; let sum = W;
  for (const x of sound) for (let i = 7; i < n; i++) { let m = 0; for (let k = 0; k < 4; k++) m += HALF[k] * (x[i - 3 + k] + x[i - 4 - k]); high[i] = Math.max(high[i], Math.abs(m), Math.abs(x[i - 4])); }
  for (let i = 0; i < n; i++) { let m = 0; for (let k = Math.max(i - W + 1, 0); k <= i; k++) if (high[k] > m) m = high[k]; fit[i] = m > top ? top / m : 1; sum += fit[i] - (i >= W ? fit[i - W] : 1); if (i >= W + 3) for (const c of [0, 1]) out[c][i] = sound[c][i - W - 3] * sum / W; }
  return out;
}
/** less: dB taken away on average while something sounds; hook: the same where it is loudest, and deep: the share of that time in which more than 10 dB go, which takes the punch out of a snare */
export function ended(sound, push, top, hooks = [[0, sound[0].length]]) {
  const u = 10 ** (push / 20), t = 10 ** (top / 20), n = sound[0].length, out = [new Float32Array(n), new Float32Array(n)]; let env = 0, less = 0, busy = 0, h = 0, hook = 0, beat = 0, deep = 0;
  for (let i = 0; i < n; i++) { let v = 0; for (const x of sound) { const a = x[i - 1] || 0, b = x[i - 2] || 0, m = (a + b) * 0.5625 - (x[i] + (x[i - 3] || 0)) * 0.0625; v = Math.max(v, Math.abs(a), Math.abs(m)); } v *= u; env = v + (v > env ? UP : DOWN) * (env - v); const g = env > t ? t / env : 1; if (env > t * 0.05) { const d = -20 * Math.log10(g); less += d; busy++; while (h < hooks.length && i >= hooks[h][1]) h++; if (h < hooks.length && i >= hooks[h][0]) { hook += d; beat++; if (d > 10) deep++; } } if (i > LATE) for (const c of [0, 1]) out[c][i] = clamp(sound[c][i - LATE - 1] * u * g, -t, t); }
  return { sound: betweenSamples(out, t), less: busy ? less / busy : 0, hook: beat ? hook / beat : 0, deep: beat ? deep / beat : 0 };
}
export function widened([l, r], mix) {
  const n = l.length, m = new Float32Array(n), up = Math.max(mix, 0); for (let i = 0; i < n; i++) m[i] = (l[i] + r[i]) / 2; let a = filtered(m, pass(350, 1.2, true));
  for (const t of [0.0061, 0.0093, 0.0137]) { const d = Math.round(t * RATE), g = 10 ** (-3 * t / 0.04), y = new Float32Array(n), w = new Float32Array(n); for (let i = 0; i < n; i++) { const old = i >= d ? w[i - d] : 0; w[i] = a[i] + g * old; y[i] = old - g * w[i]; } a = y; }
  const L = new Float32Array(n), R = new Float32Array(n), k = (1 + Math.min(mix, 0)) * (1 + 0.6 * up); for (let i = 0; i < n; i++) { const s = (l[i] - r[i]) / 2 * k + a[i] * 0.6 * up; L[i] = m[i] + s; R[i] = m[i] - s; } return [L, R];
}
export const equalized = (sound, s) => { const l = [...(s.low ? [shelf(...s.low, false)] : []), ...(s.a ? [bell(...s.a)] : []), ...(s.b ? [bell(...s.b)] : []), ...(s.high ? [shelf(...s.high, true)] : [])]; return l.length ? sound.map(c => l.reduce(filtered, c)) : sound; };
export const leaving = sound => sound.map(c => OUTPUT.reduce(filtered, c));
const times = (sound, g) => sound.map(c => c.map(v => v * g));

export const breadth = sound => { const h = hear(sound); let side = 0, all = 0; for (let i = 0; i < h.ll.length; i++) { side += (h.ll[i] + h.rr[i] - 2 * h.lr[i]) / 2; all += h.ll[i] + h.rr[i]; } return side / Math.max(all, 1e-12); };
/** places: {from, to, weight, hook} in samples: weight, how many seconds of the song the piece stands for */
const spans = (n, places) => places.map(s => [Math.ceil(s.from / RATE * 10) + 2, Math.min(Math.floor(s.to / RATE * 10) - 4, n - 1), s.weight]);
const weightsOf = (n, places) => { if (!places) return undefined; const w = new Float64Array(n); for (const [a, b, g] of spans(n, places)) w.fill(g / Math.max(b - a + 1, 1), a, b + 1); return w; };
const levels = (power, places) => spans(power.length, places).map(([a, b]) => integrated(power.subarray(a, b + 1)));
const SILENT = 20;
const range = all => { const l = all.filter(x => x > Math.max(...all) - SILENT); if (l.length < 2) return 0; const [top, ...rest] = [...l].sort((a, b) => b - a); return top - rest[rest.length >> 1]; };
const heardOf = (sound, places) => { const power = blocks(sound, RATE); return { loud: integrated(power, weightsOf(power.length, places)), each: places ? levels(power, places) : [] }; };
const strongest = (places, loud, each) => { const sounds = places?.filter((s, i) => each[i] > loud - SILENT), hook = sounds?.filter(s => s.hook); return hook?.length ? hook : sounds?.length ? sounds : places; };
const bandsOf = (sound, strong) => { const bands = new Float64Array(BANDS); for (const s of strong || [{ from: 0, to: sound[0].length }]) spread(hear(sound.map(c => c.subarray(s.from, s.to)))).forEach((v, k) => { bands[k] += v; }); return Array.from(share(bands), v => round(v)); };
export function verdict(sound, places, scale = 1) {
  if (scale !== 1) sound = times(sound, scale);
  const { loud, each } = heardOf(sound, places), strong = strongest(places, loud, each);
  const piece = strong ? sound.map(c => c.subarray(strong[0].from, strong[0].to)) : sound; return { loud, each, range: range(each), peak: truePeak(sound), bands: bandsOf(sound, strong), wide: breadth(piece) };
}
// Loudest, quietest, one between and the one with the highest peak: what decides peak, loudness and range. All pieces are heard again in the proof.
function few(places, each, sound, most = 5) {
  if (!places || places.length <= most) return places; const l = places.map((s, i) => [each[i], s]).sort((a, b) => b[0] - a[0]).map(x => x[1]), quiet = l.findLast((s, i) => each[places.indexOf(s)] > each[places.indexOf(l[0])] - 14); const high = places.map(s => [Math.max(...sound.map(c => { let m = 0; for (let i = s.from; i < s.to; i++) m = Math.max(m, Math.abs(c[i])); return m; })), s]).sort((a, b) => b[0] - a[0])[0][1]; return [...new Set([high, l[0], l[1], l[l.length >> 1], quiet])];
}
const joined = (sound, places) => { let n = 0; const at = places.map(s => ({ ...s, from: n, to: n += s.to - s.from })); return { places: at, sound: sound.map(c => { const o = new Float32Array(n); places.forEach((s, i) => o.set(c.subarray(s.from, s.to), at[i].from)); return o; }) }; };
/** the limiter takes most from the hook and would flatten the step into it. A section that steps back is pressed less, so it takes a few rounds */
function stepsBack(x, places, push, top) {
  if (!places.some(s => s.hook) || places.every(s => s.hook)) return null; const before = heardOf(x, places).each, back = places.map(() => 0);
  for (let turn = 0; turn < 3; turn++) {
    const y = x.map(c => c.slice()); places.forEach((s, i) => { const g = 10 ** (back[i] / 20); if (back[i]) for (const c of y) for (let k = s.from; k < s.to; k++) c[k] *= g; }); const after = heardOf(ended(y, push, top).sound, places).each, lost = after.map((v, i) => before[i] - v), most = Math.max(...lost.filter((_, i) => places[i].hook));
    places.forEach((s, i) => { if (!s.hook) back[i] = clamp(back[i] + (lost[i] - most) * 1.2, -8, 0); });
  } return back.some(d => d < -0.2) ? back.map(d => round(d)) : null;
}
/**
 * own: {push, top, last} of a limiter of the person's that this one replaces; `sound` and `whole` are without it, floor: how loud the song was with it.
 * level: from there to the page's output. sound: the mix as one hears it now; whole: the same before its level and the output stage (render.js).
 */
export function design(sound, whole, { level = 0.3, places, taken = {}, own = null, floor, guide = null } = {}) {
  const was = verdict(sound, places), aim = guide?.bands || RECORD, before = floor ?? was.loud, goal = Number.isFinite(guide?.loud) ? clamp(guide.loud, -16, -8) : clamp(before, AIM.loud, -8), against = guide ? [] : enough(was.bands), toned = by => balance(was.bands.map((v, k) => v + (by?.[k] || 0)), aim, { taken, against, ...(guide ? { most: AIM.guided, slack: 0.7 } : { part: 0.75 }) }), all = { whole, places }; let strip = toned();
  if (places) { const some = few(places, was.each, equalized(whole, strip)); sound = joined(sound, some).sound; ({ sound: whole, places } = joined(whole, some)); } const off = heardOf(sound, places).loud - was.loud;
  const [thin, wide] = Number.isFinite(guide?.wide) ? [Math.max(guide.wide - 0.03, 0), guide.wide + 0.06] : AIM.wide; let width = 0; const piece = whole.map(c => c.subarray(0, RATE * 6));
  if (was.wide < thin) { const had = breadth(piece); for (width = 0.1; width < 0.5; width += 0.1) if (breadth(widened(piece, width)) - had >= thin - was.wide) break; } else if (Number.isFinite(guide?.wide) && was.wide > wide) width = -clamp((was.wide - wide) / was.wide * 0.6, 0.1, 0.4);
  width = round(width); const coming = (x, s) => arriving(times(equalized(width ? widened(x, width) : x, s), level)), at = heardOf(sound, places), strong = strongest(places, at.loud, at.each), had = bandsOf(sound, strong), far0 = distance(had, aim);
  const loudest = strong?.filter(p => p.hook), hooks = (loudest?.length ? loudest : [{ from: 0, to: whole[0].length }]).map(p => [p.from, p.to]).sort((a, b) => a[0] - b[0]);
  const run = (clean, push, top) => { const { sound: y, ...how } = ended(clean, push, top, hooks); return { y, ...how, loud: heardOf(y, places).loud - off, peak: truePeak(y) }; };
  const need = Math.min(goal, before + 0.2), squeeze = Math.max(AIM.squeeze, own ? (own.last ? ended : limited)(own.last ? coming(whole, strip) : whole, own.push, own.top).less : 0), most = Math.max(AIM.most, squeeze);
  const tried = (strip, goal) => {
    const clean = coming(whole, strip); let top = AIM.peak, push = clamp(goal - heardOf(clean, places).loud + off, -12, 20), best = null;
    for (let k = 0; k < 7; k++) {
      const r = run(clean, push, top); best = { strip, push: round(push), top: round(top, 100), ...r }; const over = r.peak - (AIM.peak - 0.05), low = goal - r.loud, free = own ? Infinity : r.deep > AIM.deep ? -Math.max(1.2, r.hook - AIM.hook) : r.deep > AIM.deep * 0.6 ? 0 : AIM.hook - r.hook, room = Math.max(Math.min(squeeze - r.less, free), Math.min(need - r.loud, most - r.less)), step = room < 0 ? room : Math.min(low, room);
      if (Math.abs(step) < 0.15 && over < 0.1 && over > -0.3) break; top = clamp(top - over, -8, AIM.peak); push = clamp(push + step, -12, 20);
    }
    const { y, ...rest } = best, bands = bandsOf(y, strong); return { ...rest, bands, far: distance(bands, aim) };
  };
  // The limiter presses the beats of the bass and leaves the middle, so a song that gets much louder comes out with another balance than it went in: what it did is counted in, the best of the tries is taken, and what is still worse than before gets less loud instead
  let best = tried(strip, goal); const better = r => { if (r.far < best.far - 0.05) best = r; };
  if (best.far > Math.max(far0 - 0.3, 1.5)) { const c = curve(strip), next = toned(best.bands.map((v, k) => v - had[k] - c[k])); if (JSON.stringify(next) !== JSON.stringify(strip)) better(tried(next, goal)); if (best.far > far0) better(tried({}, goal)); }
  for (let g = best.loud - 1.5; best.far > far0 + 0.05 && g > before; g -= 1.5) { const r = tried(best.strip, g); if (r.far >= best.far - 0.02) break; best = r; }
  let back = null; if (all.places?.length > 1) back = stepsBack(coming(all.whole, best.strip), all.places, best.push, best.top);
  const { far, ...set } = best; return { was, width, back, ...set, goal };
}
