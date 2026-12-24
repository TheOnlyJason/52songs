const NOTE_NAMES = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11 };

const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], '7sus4': [0, 5, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mmaj7: [0, 3, 7, 11], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], '7b9': [0, 4, 7, 10, 13], 13: [0, 4, 10, 14, 21], m11: [0, 3, 7, 10, 17], '7#5': [0, 4, 8, 10] };
const mod = (a, n) => ((a % n) + n) % n;
export function chordOf(name) {
  const [, root, quality, , bass] = /^([A-G][#b]?)([^/]*)(\/([A-G][#b]?))?$/.exec(name) || [], steps = QUALITY[quality]; if (!steps) throw new Error(`unknown chord "${name}"`);
  const r = NOTE_NAMES[root]; return { name, root: r, bass: bass ? NOTE_NAMES[bass] : r, steps, pcs: steps.map(s => mod(r + s, 12)) };
}
/** 'Fm | Db Eb | Bbm' -> [{at, len, chord}] in beats of bars of four */
export function timeline(text) { const out = []; text.split('|').forEach((bar, i) => { const l = bar.trim().split(/\s+/), len = 4 / l.length; l.forEach((c, k) => out.push({ at: i * 4 + k * len, len, chord: chordOf(c) })); }); return out; }

const third = c => c.pcs[1];
// The bass has the root. What makes a chord this chord, its third and its colours, must be there; the fifth goes first.
// A pad (`calm`) keeps to third and fifth: a seventh or a root held through would rub against the chords that move.
function essential(c, n, calm) { const order = (calm ? [1, 2, 0] : [1, 3, 4, 0, 2]).filter(i => i < c.pcs.length); return [...new Set(order.map(i => c.pcs[i]))].slice(0, n); }
export function voicings(chords, { low = 53, high = 70, voices = 3, calm } = {}) {
  let before = null; const middle = (low + high) / 2;
  return chords.map(({ chord }) => {
    const pcs = essential(chord, voices, calm), found = []; const grow = (notes, left) => { if (!left.length) { found.push([...notes].sort((a, b) => a - b)); return; } for (let n = low; n <= high; n++) if (mod(n, 12) === left[0]) grow([...notes, n], left.slice(1)); }; grow([], pcs);
    const cost = v => { const span = v.at(-1) - v[0], tight = v.slice(1).filter((n, i) => n - v[i] < 2).length, muddy = v.filter((n, i) => i && v[i - 1] < 52 && n - v[i - 1] < 5).length, moves = before ? v.reduce((s, n, i) => s + Math.abs(n - (before[Math.min(i, before.length - 1)])), 0) + 0.8 * Math.abs(v.at(-1) - before.at(-1)) : 0; return moves + tight * 3 + muddy * 6 + Math.max(span - 14, 0) * 2 + Math.max(4 - span, 0) * 3 + Math.abs(v.reduce((s, n) => s + n, 0) / v.length - middle) * (before ? 0.35 : 1); };
    return before = found.reduce((a, b) => cost(b) < cost(a) ? b : a);
  });
}

const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const named = n => `${SHARP[mod(n, 12)]}${Math.floor(n / 12) - 1}`;
const events = bar => { let t = 0; return bar.trim().split(/\s+/).map(e => { const [what, len] = e.split(':'), at = t; t += +len; return { what, len, at }; }); };
const under = (chords, t) => { let i = chords.length - 1; while (chords[i].at > t + 1e-6) i--; return i; };
const BARS = 8;
/** chords in a rhythm: `c` the whole chord, `1` `2` ... its notes from below, `8` its lowest an octave up, `p` root, fifth and octave for loud guitars; marks behind them as in styles.js */
export function comp(rhythm, text, range) {
  const chords = timeline(text), v = voicings(chords, range), bars = Math.max(...chords.map(c => c.at + c.len)) / 4;
  return Array.from({ length: Math.min(bars, BARS) }, (_, b) => events(rhythm[b % rhythm.length]).map(({ what, len, at }) => { const m = /^([cp-]|\d)(.*)$/.exec(what), i = under(chords, b * 4 + at), l = v[i]; if (m[1] === '-') return `-:${len}`; const deep = m[1] === 'p' && range.low + mod(chords[i].chord.root - range.low, 12), notes = m[1] === 'c' ? l : m[1] === 'p' ? [deep, deep + 7, deep + 12] : m[1] === '8' ? [l[0] + 12] : [l[(+m[1] - 1) % l.length] + (+m[1] > l.length ? 12 : 0)]; return `${notes.map(named).join(',')}${m[2]}:${len}`; }).join(' ')).join(' | ');
}
/** a bass in a rhythm: `r` root (over a slash chord its lowest note, and `5` is then the root), `5` fifth, `8` octave, `3` third, `7` seventh, `n` a step that leads into the next root */
export function walk(rhythm, text, { low = 28, high = 43, scale } = {}) {
  const chords = timeline(text), bars = Math.max(...chords.map(c => c.at + c.len)) / 4, home = []; const place = (pc, near) => { const l = []; for (let n = low; n <= high; n++) if (mod(n, 12) === pc) l.push(n); return l.reduce((a, b) => Math.abs(b - near) < Math.abs(a - near) ? b : a); };
  chords.forEach((c, i) => home.push(place(c.chord.bass, i ? home[i - 1] : low + 5)));
  return Array.from({ length: Math.min(bars, BARS) }, (_, b) => events(rhythm[b % rhythm.length]).map(({ what, len, at }) => {
    const m = /^([r5837n-])(.*)$/.exec(what), i = under(chords, b * 4 + at), r = home[i], c = chords[i].chord; if (m[1] === '-') return `-:${len}`; const up = s => r + s <= high + 7 ? r + s : r + s - 12, next = home[(i + 1) % home.length];
    const n = { r: () => r, 8: () => r + 12, 5: () => up(c.bass !== c.root ? mod(c.root - c.bass, 12) : c.steps.includes(6) ? 6 : 7), 3: () => up(mod(third(c) - c.root, 12)), 7: () => up(c.steps[3] === 11 ? 11 : 10), n: () => { const fits = x => scale.has(mod(x, 12)) && !c.pcs.some(p => mod(p - x, 12) === 1), below = [-1, -2].map(d => next + d).find(fits), above = [1, 2].map(d => next + d).find(fits); return (r > next ? above ?? below : below ?? above) ?? r; } }[m[1]](); return `${named(n)}${m[2]}:${len}`;
  }).join(' ')).join(' | ');
}
/** the tune again with a voice under it, a third to a sixth lower on notes of the chord; it joins the long notes and keeps out of the way of the answer */
export function below(tune, text, answer) {
  const chords = timeline(text), free = answer.split(' | '); return tune.split(' | ').map((bar, b) => events(bar).map(({ what, len, at }) => {
    const m = /^([A-G][#b]?)(\d)(.*)$/.exec(what); if (!m || len < 1) return `-:${len}`; const n = NOTE_NAMES[m[1]] + 12 * (+m[2] + 1), c = chords[under(chords, b * 4 + at)].chord, low = [3, 4, 5, 6, 7, 8, 9].map(d => n - d).find(x => c.pcs.includes(mod(x, 12)) && !c.pcs.some(p => mod(x - p, 12) === 1)); if (!low || events(free[b]).some(e => e.what !== '-' && e.at < at + len - 0.01 && e.at + e.len > at + 0.01)) return `-:${len}`; return `${named(low)}':${len}`;
  }).join(' ')).join(' | ');
}
// a rhythm for the first four bars of a loop and one for the second four
export const bars = (...l) => l.join(' | '), four = (...l) => Array.from({ length: 4 }, (_, i) => l[i % l.length]), eight = (first, second = first) => [...four(...first), ...four(...second)], text = (first, second = first) => eight(first, second).join('|'), REST = ['-:4'], NONE = '-'.repeat(16);
