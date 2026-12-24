import { addClip, addPattern, index, removeClips } from '../model.js';
import { apply, rework } from '../ops.js';
import { linesOf, sounding } from '../score.js';
import { chordsFor } from '../ghost/compose.js';
import { pitches } from '../ghost/melody.js';
import { dice, mod, pc } from '../ghost/context.js';
import { isCompound, parseKey } from '../theory.js';
import { twins, weight } from './fit.js';
import { spoken } from './sound.js';

const EPS = 1e-3, R = x => Math.round(x * 1e4) / 1e4, median = l => [...l].sort((a, b) => a - b)[l.length >> 1];
/** the first bars of a section in which this instrument rests: {from, len} in beats, or null. No instrument yet: the whole section */
export function roomIn(p, track, i) {
  const s = p.sections[i], n = Math.max(Math.round(s.len / p.bar), 1), hits = track && index(p).tracks.get(track) ? linesOf(p, s.t, s.t + s.len, { track, tune: true }).flatMap(l => l.notes.flatMap(e => e.all)) : [], clips = track ? index(p).lanes.get(track) || [] : [], busy = k => { const a = s.t + k * p.bar, z = a + p.bar; return hits.some(h => h.t < z - EPS && h.t + h.m.l > a + 0.3) || clips.some(c => !c.mute && c.t < z - EPS && c.t + c.len > a + EPS && hits.some(h => h.c.id === c.id)); };
  for (let k = 0; k < n; k++) if (!busy(k)) { let e = k + 1; while (e < n && !busy(e)) e++; return { from: R(s.t + k * p.bar), len: R((e - k) * p.bar) }; } return null;
}

// Three ways to say a line: straight on, waiting for the second beat and running, and leaning on the words that carry it
const WAYS = [{ title: 'Straight on', gap: 0.62, late: 0, lean: 0.4, shape: [0, 1, 3, 2, 4, 2, 0] }, { title: 'Waits, then runs', gap: 0.5, late: 0.5, lean: 0.2, shape: [4, 3, 4, 2, 1, 2, 0] }, { title: 'Leans on the strong words', gap: 0.7, late: 0, lean: 1.1, shape: [-1, 2, 1, 5, 4, 1, 2] }];
/** where the syllables fall, in beats of the line: strong ones on strong beats, the last one held. Found all at once, so that a word at the end can move one at the beginning */
export function rhythm(p, syl, len, way) {
  const spb = 60 / p.bpm, comp = isCompound(p), W = WAYS[way % 3], n = syl.length; let step = comp ? 1 / 3 : 0.5; if (len / step < n * 1.35 + 1) step /= 2; if (len / step < n + 1) step = len / (n + 1); const G = Math.floor(len / step + EPS), tail = Math.max(Math.round(Math.min(0.55 / spb, len / 4) / step), 1), want = Math.min(Math.max(W.gap / spb, step), len / (n + 1));
  const cost = Array.from({ length: n }, () => Array(G).fill(Infinity)), back = Array.from({ length: n }, () => Array(G).fill(-1)), place = (s, g) => { const w = weight(p, g * step); return s.heavy === 2 ? (1 - w) * 2.2 : s.heavy === 0 ? Math.max(w - 0.45, 0) * 1.8 : 0.2 * Math.abs(w - 0.5); };
  for (let g = 0; g < G; g++) cost[0][g] = place(syl[0], g) + Math.abs(g * step - W.late) * 1.3; for (let j = 1; j < n; j++) for (let g = j; g < G; g++) for (let f = j - 1; f < g; f++) {
    const d = (g - f) * step, good = want * (syl[j - 1].heavy === 2 ? 1 + W.lean : syl[j - 1].heavy === 0 ? 1 - W.lean * 0.35 : 1) * (syl[j - 1].join ? 0.85 : 1), c = cost[j - 1][f] + place(syl[j], g) + Math.abs(Math.log2(d / good)) * 0.9 + (d * spb < 0.13 ? 3 : 0) + (d * spb > 1.1 ? 1.5 : 0); if (c < cost[j][g]) { cost[j][g] = c; back[j][g] = f; }
  }
  let g = 0, least = Infinity; for (let k = 0; k < G; k++) { const c = cost[n - 1][k] + (G - k < tail ? (tail - G + k) * 1.5 : 0) + Math.max((G - k) * step * spb - 2.2, 0) * 0.5; if (c < least) { least = c; g = k; } } const at = [g]; for (let j = n - 1; j > 0; j--) at.unshift(g = back[j][g]); if (at.some(x => x < 0)) return syl.map((_, j) => ({ t: R(j * len / n), l: R(len / n * 0.95) }));
  return at.map((k, j) => { const next = at[j + 1] ?? Math.min(G, k + Math.round(1.4 / spb / step)), l = (next - k) * step; return { t: R(k * step), l: R(j === n - 1 ? Math.max(Math.min(l, len - k * step - 0.2), step * 0.9) : syl[j + 1].w && !syl[j].join && /[,.;!?]$/.test(syl[j].w) && l > step ? l - step * 0.5 : l * 0.97) }; });
}
function melodyFor(p, syl, { from, len, lo, hi, prev, home, spots = [] }, way, seed) {
  const key = parseKey(p.key), c = { key, bar: p.bar, phase: 0, compound: isCompound(p), kind: 'melody', notes: [], track: { role: 'lead' } }, chord = chordsFor(p, Math.floor(from / p.bar + EPS) * p.bar, Math.ceil((from + len) / p.bar - EPS) * p.bar), into = from - Math.floor(from / p.bar + EPS) * p.bar, W = WAYS[way % 3], mid = (lo + hi) / 2, slots = rhythm(p, syl, len, way), n = slots.length; let top = -1;
  syl.forEach((s, j) => { if (s.heavy === 2 && j >= n * 0.35 && j < n - 1 && (top < 0 || slots[j].l > slots[top].l + 0.05)) top = j; }); const others = p.tracks.filter(t => t.kind === 'notes' && !t.mute && t.id !== home).flatMap(t => [{ d: 0, up: 0 }, ...spots].flatMap(({ d, up }) => sounding(p, t.id, Math.max(from + d - p.bar, 0), from + d + len).map(h => ({ a: h.t - from - d, z: h.t - from - d + Math.min(h.m.l, h.c.t + h.c.len - h.t), n: h.n - up })))), clash = (a, z) => others.filter(o => o.a < z - 0.12 && o.z > a + 0.12);
  const row = slots.map((s, j) => { const x = n < 2 ? 0 : j / (n - 1) * (W.shape.length - 1), f = Math.floor(x), y = W.shape[f] + ((W.shape[f + 1] ?? W.shape[f]) - W.shape[f]) * (x - f); return { ...s, v: 1, want: mid + y * 1.3 + (j === top ? 3 : 0), end: j === n - 1 }; }), closing = chord(into + slots.at(-1).t), goal = closing ? [closing.root, ...closing.pcs] : [key.tonic, mod(key.tonic + 7, 12)];
  const ns = pitches(c, row, t => chord(t + into), clash, { from: prev, lo, hi, pull: 0.45, home: goal, leap: 1, roll: dice(seed + way * 31) }); if (top >= 0 && ns.every((x, j) => j === top || x < 99) && ns.some((x, j) => j !== top && x >= ns[top])) { const under = chord(into + slots[top].t), high = Math.max(...ns.filter((_, j) => j !== top)), up = [1, 2, 3, 4, 5].map(d => high + d).find(x => x <= hi + 3 && key.pcs.has(pc(x)) && (!under || under.pcs.has(pc(x)))); if (up && up - (ns[top - 1] ?? up) < 10) ns[top] = up; }
  return slots.map((s, j) => ({ t: R(from + s.t), l: s.l, n: ns[j] }));
}

/** three tunes for a line of words: {from, track, versions: [{title, note, project}]}, or null when there is no room. line: one that is there gets another tune in the same bars; otherwise the first free bars of the section are used */
export function tunesFor(p, text, { track, section, line = null }) {
  const syl = spoken(text).filter(s => s.w !== '~'); if (!syl.length) return null; let base = p, id = track; const spb = 60 / p.bpm;
  if (!id || !index(p).tracks.has(id)) { const r = apply(p, [{ op: 'add_track', name: 'Voice', sound: 'lead-voice' }]); if (r.failed.length) return null; base = r.project; id = base.tracks.find(t => !index(p).tracks.has(t.id)).id; }
  const room = line ? null : roomIn(base, id, section); if (!line && !room) return null; const needs = Math.max(syl.length * 0.26, 1.6) / spb + 0.5, bars = room && Math.min(room.len, Math.ceil(needs / p.bar) <= 1 && p.bar * spb > 2.6 ? p.bar : Math.max(2, Math.ceil(needs / p.bar)) * p.bar), lines = linesOf(base, 0, Infinity, { track: id, tune: true });
  const next = line && lines.find(l => l.from > line.from + EPS), start = line ? Math.floor(line.from / p.bar + 0.13) * p.bar : room.from, from = line && line.from < start - EPS ? line.from : start, z = line ? Math.min(Math.max(line.to, start + p.bar), next?.from ?? Infinity, line.c.t + line.c.len) : room.from + bars, len = z - from, sung = sounding(base, id).map(h => h.n), usual = sung.length ? median(sung) : 67, lo = Math.round(Math.max(usual - 7, 55)), hi = Math.round(Math.min(Math.max(usual + 7, lo + 10), 79)), before = lines.filter(l => l.to <= from + 0.3).at(-1), prev = before && from - before.to < p.bar ? before.syl.at(-1).n : null;
  const twin = line ? twins(base, line, lines).usual.map(l => ({ l, d: l.from - line.from, up: l.notes[0].all[0].n - line.notes[0].all[0].n })) : [];
  const versions = WAYS.map((W, way) => {
    const notes = melodyFor(base, syl, { from, len, lo, hi, prev, home: id, spots: twin.filter(o => o.d) }, way, syl.length * 7 + Math.round(from)).map((m, j) => ({ ...m, w: `${syl[j].w}${syl[j].join ? '-' : ''}` })); let q = base;
    if (line) { const patches = new Map(), more = new Map(); for (const { l, d, up } of twin) { const of = patches.get(l.c.id) || patches.set(l.c.id, new Map()).get(l.c.id), add = more.get(l.c.id) || more.set(l.c.id, []).get(l.c.id); for (const x of lines) if (x.c.id === l.c.id) { const h = x.notes[0].all[0], key = `${x.k} ${h.m.i}`; if (of.get(key) !== null) of.set(key, { br: h.m.br || 1 }); } for (const e of l.notes) for (const h of e.all) of.set(`${l.k} ${h.m.i}`, null); add.push(...notes.map((m, j) => ({ ...m, t: R(m.t + d), n: m.n + up, ...(j ? {} : { br: 1 }) }))); } q = rework(q, id, patches, more); if (!index(q).uses.get(line.q.id)?.length && !line.q.part) q = { ...q, patterns: q.patterns.filter(x => x.id !== line.q.id) }; }
    else { let pid, cid; const silent = (index(q).lanes.get(id) || []).filter(c => c.t >= room.from - EPS && c.t + c.len <= room.from + bars + EPS && !sounding(q, id, c.t, c.t + c.len).some(h => h.c.id === c.id)); if (silent.length) q = removeClips(q, silent.map(c => c.id)); [q, pid] = addPattern(q, id, R(bars), text.slice(0, 80)); [q, cid] = addClip(q, pid, room.from); q = rework(q, id, new Map(), new Map([[cid, notes]])); }
    return { title: W.title, note: '', project: q, key: notes.map(m => `${m.t} ${m.n}`).join() };
  }).filter((v, i, l) => l.findIndex(x => x.key === v.key) === i).map(({ key, ...v }) => v); return { from, track: id, versions };
}
