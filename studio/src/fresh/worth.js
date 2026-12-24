const beats = (notes, from, to) => notes.filter(m => m.t >= from - 1e-6 && m.t < to - 1e-6), high = l => l.length ? Math.max(...l.map(m => m.n)) : 0, low = l => l.length ? Math.min(...l.map(m => m.n)) : 0, sum = l => l.reduce((a, b) => a + b, 0);
const figure = (notes, bar) => beats(notes, bar * 4, bar * 4 + 4).map(m => `${(m.t % 4).toFixed(2)} ${m.n}`).join(), jumps = notes => notes.slice(1).map((m, i) => m.n - notes[i].n);
const many = l => l.length - new Set(l).size, last = l => l.at(-1), stammer = notes => { const j = jumps(notes); return sum(j.map((d, i) => d ? 0 : j[i - 1] === 0 ? 1.5 : 0.5)) / notes.length; };
// how the phrases end: on other notes, and never by saying the last one twice
const endings = (notes, bars) => { const ends = Array.from({ length: bars / 2 }, (_, i) => beats(notes, i * 8, i * 8 + 8)).filter(l => l.length > 1); return many(ends.map(l => last(l).n)) * 1.2 + sum(ends.map(l => last(l).n === l.at(-2).n ? 1.3 : Math.abs(last(l).n - l.at(-2).n) > 5 ? 0.8 : 0)); };
const joins = notes => sum(notes.slice(1).map((m, i) => { const p = notes[i], d = Math.abs(m.n - p.n); return Math.floor(m.t / 4) !== Math.floor(p.t / 4) && m.t - p.t - p.l < 0.9 && d > 7 ? 1 : 0; }));

const LOOKS = {
  hook(l) { const top = high(l), at = l.find(m => m.n === top), before = high(beats(l, 0, 24)), wide = top - low(l); return (l.filter(m => m.n === top).length - 1) * 2 + (at.t < 20 ? 1.5 : 0) + (at.l < 1 ? 1 : 0) + Math.max(before - top + 2, 0) * 0.8 + endings(l, 8) + stammer(l) * 9 + joins(l) + (wide < 10 ? 1.5 : wide > 16 ? 1 : 0) + Math.max(many([0, 1, 2, 3, 4, 5, 6, 7].map(b => figure(l, b))) - 2, 0) * 1.2; },
  verse(l) { const first = high(beats(l, 0, 16)), then = high(beats(l, 16, 32)), wide = high(l) - low(l), turns = [0, 8, 16, 24].map(t => high(beats(l, t, t + 8)) - low(beats(l, t, t + 8))); return Math.max(9 - wide, 0) * 0.7 + (then <= first ? 1.5 : 0) + sum(turns.map(x => Math.max(6 - x, 0))) * 0.4 + endings(l, 8) * 1.2 + stammer(l) * 8 + joins(l) + many([0, 1, 2, 3, 4, 5, 6, 7].map(b => figure(l, b))) * 1.2; },
  pre(l) { const a = beats(l, 0, 8), b = beats(l, 8, 16); return Math.max(3 - high(b) + high(a), 0) + endings(l, 4) + stammer(l) * 8 + joins(l) + many([0, 1, 2, 3].map(x => figure(l, x))) * 1.5; },
  bridge(l) { return LOOKS.verse(l); },
  last(l) { const top = high(l), at = l.findIndex(m => m.n === top), end = l.filter(m => m.t >= 24), by = (a, b) => a && b ? Math.max(Math.abs(a.n - b.n) - 4, 0) : 0; return by(l[at - 1], l[at]) + by(l[at], l[at + 1]) + (l[at].l < 1 ? 1 : 0) + (last(l).n === l.at(-2).n ? 2 : 0) + by(l.at(-2), last(l)) + stammer(end) * 6 + joins(end) * 1.5; },
  answer(l) { return stammer(l) * 6 + Math.max(10 - l.length, 0) * 0.25; },
};
/** how much a reader would hold against a tune, 0 and up: what blind readers named most often in tunes made by rules */
export const against = (part, notes) => (LOOKS[part.replace('2', '')] || LOOKS.verse)(notes);
