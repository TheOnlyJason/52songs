import { dice, pick, seedFor } from './dice.js';
import { parseKey } from '../theory.js';
import { SEEDS, partsOf } from '../rack/seeds.js';
import { STYLES, line } from '../rack/styles.js';

const mod = (a, n) => ((a % n) + n) % n, EPS = 1e-6;
const at = (chords, t) => chords.findLast(c => c.at <= t + EPS) || chords[0];
const moved = (n, k, key) => { let m = n; for (let i = 0; i < Math.abs(k); i++) do m += Math.sign(k); while (!key.pcs.has(mod(m, 12))); return m; };

// All notes are found together. A step that was written as a leap up stays one, whatever the chord underneath; what is held or falls on a heavy beat belongs to the chord.
export function sing(slots, { key, chords, low, high, roll, before = null }) {
  const spots = slots.map(s => {
    const c = at(chords, s.t), own = c.pcs.filter(p => !key.pcs.has(p)), next = chords.find(x => x.at > s.t + EPS && x.at < s.t + s.l - 0.4), strong = mod(s.t, 2) < 0.01 || s.l >= 1, out = []; for (let n = low; n <= (s.top ? high : high - 1); n++) {
      const pc = mod(n, 12), inside = c.pcs.includes(pc); if (!inside && (!key.pcs.has(pc) || own.some(p => [1, 11].includes(mod(p - pc, 12))))) continue; let cost = Math.abs(n - s.want) * 0.32 + roll() * 0.12; if (!inside) cost += s.l >= 1.5 ? 6 : strong ? 2.8 : 0.2; else if (s.l >= 1.5 && !c.pcs.slice(0, 3).includes(pc)) cost += 1.4; if (!inside && s.l > 0.5 && c.pcs.some(p => mod(pc - p, 12) === 1)) cost += 5;
      if (next && !next.pcs.includes(pc)) cost += next.pcs.some(p => mod(pc - p, 12) === 1) ? 4 : 0.8; if (s.home) cost += s.home.includes(pc) ? s.home.indexOf(pc) * 0.6 : 8; if (s.top) cost += (high - n) * 0.5; out.push({ n, cost, inside });
    } return out.sort((a, b) => a.cost - b.cost).slice(0, 8);
  });
  let row = spots[0].map(x => ({ ...x, sum: x.cost + (before === null ? 0 : Math.abs(x.n - before) * 0.1), from: null })); const near = d => d <= 2 ? 0 : d <= 4 ? 0.2 : d === 6 || d === 11 || d === 10 ? 4 : d <= 7 ? 0.6 : d <= 9 ? 1.4 : d === 12 ? 1.8 : 6;
  for (let i = 1; i < slots.length; i++) {
    const s = slots[i], p = slots[i - 1], wish = s.want - p.want, gap = s.t - p.t - p.l >= 0.9; row = spots[i].map(x => { let best = null; for (const y of row) { const d = x.n - y.n; let c = near(Math.abs(d)) * (gap ? 0.6 : 1) + Math.abs(d - wish) * 0.3; if (Math.abs(wish) > 0.9 && !d) c += 2.2; if (Math.abs(wish) < 0.1 && d) c += 2; if (d && Math.abs(wish) > 0.9 && Math.sign(d) !== Math.sign(wish)) c += 2.4; if (!y.inside && Math.abs(d) > 2) c += 2.6; if (!x.inside && Math.abs(d) > 4) c += 1.4; if ((s.home || p.top) && Math.abs(d) > 5) c += 1.6; if (s.home && !d) c += 3; const sum = y.sum + x.cost + c; if (!best || sum < best.sum) best = { sum, y }; } return { ...x, sum: best.sum, from: best.y }; });
  }
  let e = row.reduce((a, b) => b.sum < a.sum ? b : a); const out = []; for (; e; e = e.from) out.unshift(e.n); return out;
}
const scaled = (base, steps, key) => { const whole = Math.trunc(steps), n = moved(base, whole, key) - base, rest = steps - whole; return n + rest * 1.7; };
const finish = (slots, pitchesOf, end) => slots.map((s, i) => ({ t: s.t, l: Math.min(s.l, (slots[i + 1]?.t ?? end) - s.t), n: pitchesOf[i], top: s.top }));
const centre = (low, high, share, key) => { let n = Math.round(low + (high - low) * share); while (!key.pcs.has(mod(n, 12))) n--; return n; };
const PARTS = { hook: 'line', verse: 'verse', verse2: 'verse2', pre: 'pre', pre2: 'pre2', bridge: 'bridge', last: 'last' };
// a pitch as a step of its scale, so that an arc can move into another key
const stepOf = (n, key) => { const scale = [...key.pcs].map(p => mod(p - key.tonic, 12)).sort((a, b) => a - b), d = mod(n - key.tonic, 12), k = scale.findLastIndex(x => x <= d); return Math.floor((n - key.tonic) / 12) * 7 + k + (scale[k] === d ? 0 : 0.5); };
const pitchOf = (step, key) => { const scale = [...key.pcs].map(p => mod(p - key.tonic, 12)).sort((a, b) => a - b), low = Math.floor(step), n = k => key.tonic + 12 * Math.floor(k / 7) + scale[mod(k, 7)]; return n(low) + (n(low + 1) - n(low)) * (step - low); };
// `returns`: the rhythm of the first bar comes back in the third and the fifth, which readers liked best
let written = null; const sources = () => written ||= STYLES.filter(s => SEEDS[s.id]).flatMap(s => SEEDS[s.id].turns.map((_, turn) => { const p = partsOf(SEEDS[s.id], turn, s.key).find(x => x.role === 'lead'), key = parseKey(s.key); const bar = i => line(p.line).notes.filter(m => Math.floor(m.t / 4 + EPS) === i).map(m => m.t % 4).sort((a, b) => a - b).join(); return { style: s.id, bpm: s.bpm, returns: bar(0) === bar(2) && bar(0) === bar(4), parts: Object.fromEntries(Object.entries(PARTS).map(([part, k]) => [part, line(p[k]).notes.sort((a, b) => a.t - b.t).map(m => ({ t: m.t, l: m.l, s: stepOf(m.n, key) }))])) }; }));
// where an arc is at a moment: on its notes, and between two of them on the way
function arcAt(arc, t) { const i = Math.max(arc.findLastIndex(m => m.t <= t + EPS), 0), a = arc[i], b = arc[i + 1]; return b && t > a.t + EPS && b.t - a.t <= 2 ? a.s + (b.s - a.s) * 0.8 * (t - a.t) / (b.t - a.t) : a.s; }

// where the words stay on one note is part of the timing; everywhere else the line moves on, the way the arc is going
function stepped(timing, arc) {
  const out = []; timing.forEach((m, i) => { const now = arcAt(arc, m.t), was = out[i - 1], p = timing[i - 1]; if (!i) { out.push(Math.round(now)); return; } if (m.s === p.s && m.t - p.t - p.l < 0.9) { out.push(was); return; } const n = Math.round(now); if (n !== was) { out.push(n); return; } const next = timing[i + 1] ? arcAt(arc, timing[i + 1].t) : now, way = Math.sign(next - was) || Math.sign(m.s - p.s) || 1; out.push(was + way); }); return out;
}
/** the timing of one written tune with the arc of another, sung anew over other chords */
function sung(part, { key, chords, low, high, hook, bpm, style, figure }, roll) {
  const from = dice(seedFor(figure, 'timing')), all = sources(), close = all.filter(x => x.bpm / bpm < 1.3 && bpm / x.bpm < 1.3), other = close.filter(x => x.style !== style), learned = l => { const back = l.filter(x => x.returns); return back.length > 3 ? back : l; }, timing = pick(from, learned(from() < 0.75 && other.length > 3 ? other : close)), arcs = all.filter(x => x !== timing), arc = arcs[Math.floor(dice(seedFor(figure, 'arc'))() * arcs.length + Math.floor(roll() * 7)) % arcs.length];
  const whole = part === 'last' ? timing.parts.last.filter(m => m.t >= 24 - EPS) : timing.parts[part], turn_ = part === 'last' ? 24 : part.startsWith('pre') ? 8 : 24, tail = whole.filter(m => m.t >= turn_ - EPS), lead = whole.filter(m => m.t < turn_ - EPS), highest = l => l.length ? Math.max(...l.map(m => m.s)) : -99, top = highest(whole), summit = whole.findIndex(m => m.s === top), roof = Math.floor(stepOf(high, key));
  // how a tune arrives, its highest note and its last two bars, was made for its timing: that stays, up to there the arc is the other tune's
  const shape = arc.parts[part].filter(m => m.t < turn_ - EPS), arcSteps = lead.length ? stepped(lead, shape) : [], down = highest(lead) - top - (arcSteps.length ? Math.max(...arcSteps) : 0), steps = [...arcSteps.map(x => x + down), ...tail.map(m => m.s - top)], end = whole.length - 1, before = part === 'last' ? hook.filter(m => m.t < 24 - EPS) : [];
  const slots = whole.map((m, i) => ({ t: m.t, l: m.l, want: pitchOf(roof + (i === summit ? 0 : Math.min(steps[i], -1)), key), top: i === summit })), final = at(chords, slots[end].t); slots[end].home = part === 'last' ? [key.tonic] : final.pcs.slice(0, 3).filter(p => key.pcs.has(p));
  return [...before, ...finish(slots, sing(slots, { key, chords, low, high, roll, before: before.at(-1)?.n ?? null }), part.startsWith('pre') ? 16 : 32)];
}
const near = (pc, n) => { const d = mod(pc - n, 12); return n + (d > 6 ? d - 12 : d); };

/** A tune over given chords, in beats from the beginning; the same seed gives the same tune; `figure` settles where its timing comes from, for all parts of a song together. */
export function writeTune({ part, seed, ...o }) {
  const roll = dice(seedFor(seed, part)); if (part === 'answer') return answer(roll, o); return PARTS[part] ? sung(part, o, roll) : null;
}
const REPLIES = [[0, 2, 4], [4, 2, 0], [0, 1, 3, 2], [3, 2, 0], [0, 3, 2], [2, 0, 1], [0, 2, 1, 4], [4, 3, 1, 0]];
// one figure that fills the pauses of the tune and the ends of its long notes
function answer(roll, { key, chords, hook, low, high }) {
  const figure = pick(roll, REPLIES), slots = [], base = centre(low, high, 0.4, key), way = Math.floor(roll() * 2); let turn = 0; hook.forEach((m, i) => {
    const from = Math.ceil((m.t + Math.min(m.l, 1)) * 2 - 0.01) / 2, to = hook[i + 1]?.t ?? 32, room = Math.floor((to - from) * 2); if (room < 2 || turn++ % 3 === 2 - way) return; const f = figure.slice(0, room), start = room > f.length + 1 ? from + 0.5 : from; f.forEach((s, k) => slots.push({ t: start + k / 2, l: k === f.length - 1 ? Math.min(1, to - start - k / 2) : 0.5, want: base + scaled(base, s - 1, key) }));
  }); if (slots.length < 4) return null; const n = sing(slots, { key, chords, low, high, roll }); return slots.map((s, i) => ({ t: s.t, l: s.l, n: n[i], v: 0.7 }));
}
