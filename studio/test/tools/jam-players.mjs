export const dice = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const bell = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const RIFFS = {
  minorWalk: { key: 'A minor', len: 8, bar: 4, notes: [[0, 57, 1], [1, 60, 0.5], [1.5, 62, 0.5], [2, 64, 1.5], [3.5, 62, 0.5], [4, 60, 1], [5, 57, 0.5], [5.5, 55, 0.5], [6, 57, 2]] },
  funk: { key: 'E minor', len: 4, bar: 4, notes: [[0, 52, 0.25, 1], [0.75, 52, 0.25], [1.5, 55, 0.5], [2.25, 57, 0.25], [2.75, 55, 0.25], [3, 52, 0.5, 0.9], [3.5, 50, 0.5]] },
  chordsPop: { key: 'C major', len: 16, bar: 4, notes: [0, 4, 8, 12].flatMap((b, i) => { const c = [[48, 64, 67, 72], [43, 62, 67, 71], [45, 60, 64, 69], [41, 60, 65, 69]][i]; return [[b, c, 1.5, 0.9], [b + 1.5, c.slice(1), 1, 0.7], [b + 3, c.slice(1), 1, 0.7]]; }) },
  quarters: { key: 'D minor', len: 8, bar: 4, notes: [[0, 50, 1, 0.9], [1, 57, 1], [2, 53, 1], [3, 57, 1], [4, 48, 1, 0.9], [5, 55, 1], [6, 52, 1], [7, 55, 1]] },
  slowChords: { key: 'F major', len: 16, bar: 4, notes: [[0, [53, 57, 60], 3, 0.8], [3, 65, 1], [4, [50, 57, 62], 3, 0.8], [7, 65, 1], [8, [46, 58, 62], 3, 0.8], [11, 65, 1], [12, [48, 58, 64], 2, 0.8], [14, 60, 1], [15, 62, 1]] },
  sixteenths: { key: 'G minor', len: 4, bar: 4, notes: [55, 58, 62, 58, 55, 58, 62, 65, 53, 57, 60, 57, 53, 57, 60, 62].map((n, i) => [i / 4, n, 0.25, i % 4 ? 0.65 : 0.9]) },
  shuffle: { key: 'E minor', len: 8, bar: 4, notes: [[0, 52, 0.6, 0.9], [2 / 3, 52, 0.3], [1, 55, 0.6], [5 / 3, 57, 0.3], [2, 58, 0.6, 0.9], [8 / 3, 57, 0.3], [3, 55, 1], [4, 52, 0.6, 0.9], [14 / 3, 55, 0.3], [5, 57, 0.6], [17 / 3, 55, 0.3], [6, 52, 1.5]] },
  offbeat: { key: 'A minor', len: 8, bar: 4, notes: [[0, 45, 0.5, 1], [0.5, [60, 64, 69], 0.3], [1.5, [60, 64, 69], 0.3], [2, 45, 0.5, 0.9], [2.5, [60, 64, 69], 0.3], [3.5, [60, 64, 69], 0.3], [4, 41, 0.5, 1], [4.5, [60, 65, 69], 0.3], [5.5, [60, 65, 69], 0.3], [6, 43, 0.5, 0.9], [6.5, [59, 62, 67], 0.3], [7.5, [59, 62, 67], 0.3]] },
  tresillo: { key: 'C minor', len: 4, bar: 4, notes: [[0, 48, 0.75, 1], [0.75, 55, 0.75], [1.5, 60, 0.5], [2, 58, 0.75, 0.9], [2.75, 55, 0.75], [3.5, 51, 0.5]] },
  waltz: { key: 'D major', len: 6, bar: 3, notes: [[0, 50, 1, 1], [1, [62, 66], 1, 0.6], [2, [62, 66], 1, 0.6], [3, 45, 1, 1], [4, [61, 64], 1, 0.6], [5, [61, 64], 1, 0.6]] },
  seven: { key: 'E minor', len: 7, bar: 7, notes: [[0, 52, 1, 1], [1, 55, 0.5], [1.5, 57, 0.5], [2, 59, 1], [3, 57, 0.5], [3.5, 55, 0.5], [4, 52, 1, 0.95], [5, 50, 1], [6, 50, 0.5], [6.5, 51, 0.5]] },
  five: { key: 'A minor', len: 5, bar: 5, notes: [[0, 45, 1.5, 1], [1.5, 52, 0.5], [2, 55, 1], [3, 57, 1, 0.95], [4, 55, 0.5], [4.5, 52, 0.5]] },
  pickup: { key: 'G major', len: 8, bar: 4, start: 7, notes: [[0, 67, 1, 0.95], [1, 64, 0.5], [1.5, 62, 0.5], [2, 59, 1], [3, 62, 1], [4, 64, 1, 0.95], [5, 62, 0.5], [5.5, 59, 0.5], [6, 55, 1], [7, 62, 0.5], [7.5, 64, 0.5]] },
  sparse: { key: 'C# minor', len: 8, bar: 4, notes: [[0, [49, 56], 2, 0.9], [2.5, 64, 0.5], [3, 63, 1], [4, [45, 57], 2, 0.9], [6.5, 61, 0.5], [7, 59, 1]] },
  boogie: { key: 'A minor', len: 4, bar: 4, notes: [[0, 45, 0.5, 0.9], [0.5, 45, 0.5], [1, 52, 0.5], [1.5, 45, 0.5], [2, 55, 0.5, 0.9], [2.5, 45, 0.5], [3, 52, 0.5], [3.5, 50, 0.5]] },
  longLine: { key: 'Eb major', len: 16, bar: 4, notes: [[0, 63, 1.5], [1.5, 65, 0.5], [2, 67, 2], [4, 70, 1], [5, 67, 1], [6, 65, 2], [8, 63, 1], [9, 62, 0.5], [9.5, 63, 0.5], [10, 65, 1.5], [11.5, 67, 0.5], [12, 63, 2], [14, 58, 1], [15, 60, 1]] },
};
export const NAMES = Object.keys(RIFFS), TEMPO = { minorWalk: 92, funk: 104, chordsPop: 118, quarters: 128, slowChords: 74, sixteenths: 86, shuffle: 112, offbeat: 140, tresillo: 96, waltz: 144, seven: 126, five: 110, pickup: 100, sparse: 82, boogie: 132, longLine: 88 };
export function person(riff, { bpm, loose = 0.015, drift = 'none', listens = 0.1, seed = 1, seconds = 40, level = () => 1, thin = () => 0, slips = 0, rest = [], vary = 0, shift = 0, hands = null } = {}) {
  // hands: {wait: [[beat, beats]], fix: [beat], rush: 0.06, left: 0.05}: a pause before what comes at that beat, a wrong chord put right at once, every fourth bar too fast, the low notes too late; lost: [[beat, notes up]]: one bar of a wrong chord, in time; speed: beat => how many times as fast
  const waits = new Map(hands?.wait || []), fixes = new Set(hands?.fix || []), late = [];
  const r = dice(seed), R = typeof riff === 'string' ? RIFFS[riff] : riff, p0 = 60 / (bpm || TEMPO[riff] || 100), list = [...R.notes].sort((a, b) => a[0] - b[0]); let beat = R.start || 0, i = list.findIndex(n => n[0] >= beat - 1e-6), round = 0, now = 0.5, at = beat, p = p0, away = 0; const beats = [];
  const go = to => { while (at < to - 1e-9) { const step = Math.min(to - at, Math.floor(at + 1e-9) + 1 - at); if (Math.abs(at - Math.round(at)) < 1e-6) { beats.push([Math.round(at), now]); if (drift === 'wander') p = Math.min(Math.max(p * (1 + 0.004 * bell(r)), p0 * 0.92), p0 * 1.08); else if (drift === 'faster') p *= 1 - 0.0016; else if (drift === 'slower') p *= 1 + 0.0016; now += away * listens * 0.5; p *= 1 + away / p * listens * 0.12; away = 0; } now += step * p / (hands?.speed?.(at) || 1) * (hands?.rush && Math.floor(at / R.bar + 1e-9) % 4 === 3 ? 1 - hands.rush : 1); at += step; } };
  return { beats, late, p: () => p, key: R.key, bar: R.bar, len: R.len, p0,
    until(end, band) {
      const out = []; for (;;) {
        const n = list[i], target = round * R.len + n[0]; if (this.next === undefined) {
          go(target); const w = waits.get(target) || 0, k = beats.findIndex(x => x[0] === target); if (w) { waits.delete(target); now += w * p; if (k >= 0) beats[k][1] = now; late.push([now, target, w]); }
          if (fixes.has(target)) { fixes.delete(target); const chord = Array.isArray(n[1]) ? n[1] : [n[1]]; chord.forEach(m => out.push({ t: now, n: m + shift + (chord.length > 1 ? 2 : 1), v: 0.7, len: 0.3 * p, beat: target, wrong: true })); now += 0.75 * p; if (k >= 0) beats[k][1] = now; late.push([now, target, 0.75]); }
          this.next = now;
        } if (this.next >= end || this.next > seconds) break;
        const b = target, wrong = r() < slips, change = r() < vary && round > 0; if (!rest.some(([x, y]) => b >= x && b < y) && r() >= thin(b)) { const chord = Array.isArray(n[1]) ? n[1] : [n[1]], base = this.next + loose * bell(r); chord.forEach((m, k) => out.push({ t: base + k * 0.004 * r() + (hands?.left && chord.length > 1 && !k || hands?.left && m < 52 ? hands.left * r() : 0), n: m + shift + (hands?.lost?.find(([from]) => b >= from && b < from + R.bar)?.[1] || 0) + (wrong && !k ? (r() < 0.5 ? 1 : -1) : 0) + (change && !k ? (r() < 0.5 ? 12 : 0) : 0), v: Math.min(Math.max((n[3] || 0.75) * level(b) * (1 + 0.1 * bell(r)), 0.05), 1.2), len: n[2] * p * 0.9, beat: b, wrong: wrong && !k })); }
        if (band) { const d = band(this.next); if (d !== null && Math.abs(d) < p * 0.4) away = d; } this.next = undefined; if (++i >= list.length) { i = 0; round++; }
      }
      return out.sort((a, b) => a.t - b.t);
    },
    time(b) { const k = beats.findIndex(x => x[0] === b); return k < 0 ? null : beats[k][1]; } };
}

export function anyRiff(seed) {
  const r = dice(seed * 7919), pick = l => l[Math.floor(r() * l.length)], len = pick([4, 4, 8, 8, 8]), feel = pick(['eighths', 'eighths', 'sync', 'quarters', 'sixteenths', 'shuffle']), minor = r() < 0.6, tonic = Math.floor(r() * 12), scale = (minor ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14]), notes = [];
  const chance = { eighths: { 0: 0.85, 0.5: 0.6 }, sync: { 0: 0.6, 0.5: 0.55, 0.75: 0.4, 0.25: 0.1 }, quarters: { 0: 0.9, 0.5: 0.15 }, sixteenths: { 0: 0.95, 0.5: 0.8, 0.25: 0.5, 0.75: 0.6 }, shuffle: { 0: 0.9, [2 / 3]: 0.65 } }[feel]; let k = 0;
  for (let b = 0; b < len; b++) for (const q of Object.keys(chance).map(Number).sort((a, c) => a - c)) if ((b === 0 && q === 0) || r() < chance[q]) { k = b === 0 && q === 0 ? 0 : Math.min(Math.max(k + pick([-1, -1, 1, 1, 0, 2, -2]), 0), 6); notes.push([b + q, 48 + tonic + scale[k], 0.4, q ? 0.62 + 0.1 * r() : b % 2 ? 0.75 : 0.88]); }
  notes.forEach((n, i) => { n[2] = Math.min((notes[i + 1]?.[0] ?? len) - n[0], 1.5); }); return { key: `${['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][tonic]} ${minor ? 'minor' : 'major'}`, len, bar: 4, notes, feel, bpm: Math.round((feel === 'sixteenths' ? 66 : 76) + r() * (feel === 'sixteenths' ? 40 : 70)) };
}

const four = [[0, [45, 57, 60, 64]], [4, [41, 57, 60, 65]], [8, [48, 55, 60, 64]], [12, [43, 55, 59, 62]]], pop = { key: 'A minor', bar: 4, len: 16, start: 0, notes: four.flatMap(([b, c]) => [0, 1, 2, 3].map(k => [b + k, c, 0.9, k ? 0.65 : 0.85])) }, every = n => ({ ...pop, notes: pop.notes.filter(x => x[0] % n === 0).map(x => [x[0], x[1], n * 0.9, x[3]]) });
/** what somebody plays who learned four chords: [name, riff, tempo] */
export const FIRST = [['a chord on every beat', pop, 100], ['every two beats', every(2), 96], ['one chord a bar', every(4), 92], ['eighths', { ...pop, notes: pop.notes.flatMap(x => [x, [x[0] + 0.5, x[1].slice(1), 0.4, 0.55]]) }, 100], ['a tune', RIFFS.minorWalk, 92], ['a riff', RIFFS.funk, 104]];
/** two places to stumble at, the second when the band is full: at(bar of the riff) */
export const PLACES = (R, seed) => { const r = dice(seed * 31), on = [...new Set(R.notes.map(n => n[0]).filter(b => b % 1 === 0))], a = Math.ceil(28 / R.len) * R.len; return [a, a + Math.ceil(32 / R.len) * R.len].map(b => b + on[Math.floor(r() * on.length)]); };
