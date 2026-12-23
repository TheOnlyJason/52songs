// Time effects: stutters, half speed, tape stops, scratches, playing backwards, gates and pumps, on one instrument or on the whole song, or on a block and moving with it.
// An effect is a stretch {t, len, k, d?, a?, cy?, p?, v?}: from beat t on, kind k, d: its step in beats, a: its strength 0..1. What it does is a pair of curves that repeat every `cy` beats:
//   p: [[x, y, bow?], ...]  at beat x of the cycle the sound of beat y of the cycle is heard. y = x is the song as it runs; below 0 is what came before. Never later than x: what has not been played yet cannot be heard
//   v: [[x, level, bow?], ...]
// A bow bends the way to its point: 1 fast first and slower to a stop, -1 the other way round, 0 straight. Two points at the same x are a jump. Points left out: the song as it runs, level 1.
// Drawn curves are kept in the effect (p, v, cy); without them they follow from kind, step, strength and length. Data: `project.times` (with id, and track: which instrument, none: the whole song), and `e` of a block (t from its start). Pure.

const EPS = 1e-4, r5 = x => Math.round(x * 1e5) / 1e5 || 0;
const steps = (n, fn) => Array.from({ length: Math.max(Math.round(n), 1) }, (_, i) => fn(i));
const gate = (d, row, a) => ({ cy: r5(d * row.length), v: [...row].flatMap((c, i) => { const g = c === 'x' ? 1 : r5(1 - a); return [[r5(i * d), g], [r5((i + 1) * d), g]]; }) });
/** the ready-made ones. d: the steps it offers in beats, the first is the usual one; a: its usual strength, where it has one; name of that strength; one: once over the whole stretch instead of again and again; far: beats it looks back from its start */
export const KINDS = {
  stutter: { name: 'Stutter', does: 'The first moment again and again', d: [0.25, 1, 0.5, 1 / 3, 1 / 6, 0.125, 0.0625], fit: 1, make: ({ d }, len) => ({ cy: r5(Math.max(len, d)), p: steps(Math.ceil(len / d - EPS), i => [[r5(i * d), 0], [r5((i + 1) * d), r5(d)]]).flat() }) },
  roll: { name: 'Faster and faster', does: 'A stutter whose steps get shorter towards the end', d: [0.5, 1, 0.25], fit: 1, make: ({ d }, len) => {
    const p = []; let x = 0; while (x < len - EPS) { const s = d / 2 ** Math.min(Math.floor(x / len * 4 + EPS), 3), e = Math.min(x + s, len); p.push([r5(x), 0], [r5(e), r5(e - x)]); x = e; } return { cy: r5(len), p }; } },
  half: { name: 'Half speed', does: 'Half as fast and an octave lower', d: [4, 1, 2, 8], make: ({ d }) => ({ cy: d, p: [[0, 0], [d, r5(d / 2)]] }) },
  stop: { name: 'Tape stop', does: 'Slows down until it stands still', fit: 1, make: (_, len) => ({ cy: r5(len), p: [[0, 0], [r5(len), r5(len / 2), 1]], v: [[0, 1], [r5(len * 0.8), 1], [r5(len), 0]] }) },
  start: { name: 'Tape start', does: 'Comes up to speed from standing still', fit: 1, make: (_, len) => ({ cy: r5(len), p: [[0, 0], [r5(len), r5(len / 2), -1]], v: [[0, 0], [r5(len * 0.15), 1], [r5(len), 1]] }) },
  back: { name: 'Backwards', does: 'What was just played, backwards', d: [1, 0.5, 2, 4, 0.25], make: ({ d }) => ({ cy: d, p: [[0, 0], [d, -d]] }) },
  turn: { name: 'There and back', does: 'A step forwards, then the same step backwards', d: [1, 0.5, 2, 0.25], make: ({ d }) => ({ cy: 2 * d, p: [[0, 0], [d, d], [2 * d, 0]] }) },
  scratch: { name: 'Scratch', does: 'The record pushed and pulled by hand', d: [1, 0.5, 2], make: ({ d }) => ({ cy: d, p: [[0, -d], [d * 0.25, -d * 0.55, 0.6], [d * 0.5, -d, 0.6], [d * 0.625, -d * 0.7, 0.6], [d * 0.75, -d, 0.6], [d, -d * 0.55, 0.6]].map(q => q.map(r5)) }) },
  cuts: { name: 'Scratch with cuts', does: 'Quick scratches, cut into pieces by the fader', d: [1, 0.5, 2], make: ({ d }) => ({ cy: d, p: [[0, -d], [d * 0.5, -d * 0.4, 0.5], [d, -d, 0.5]].map(q => q.map(r5)), v: [0, 1, 2, 3].flatMap(i => [[i / 4, 1], [(i + 0.6) / 4, 1], [(i + 0.6) / 4, 0], [(i + 1) / 4, 0]]).map(([x, g]) => [r5(x * d), g]) }) },
  gate: { name: 'Gate', does: 'Chopped into even pieces', d: [0.25, 0.5, 1 / 3, 1 / 6, 0.125], a: 1, make: ({ d, a }) => gate(d / 2, 'x.', a) },
  trance: { name: 'Gate in a pattern', does: 'Chopped in a rhythm that comes round every bar', d: [0.25, 0.5, 0.125], a: 1, make: ({ d, a }) => gate(d, 'x.xx.xx.x.xx.xx.', a) },
  pump: { name: 'Pump', does: 'Ducks on every beat and swells back', d: [1, 0.5, 2], a: 0.85, make: ({ d, a }) => ({ cy: d, v: [[0, r5(1 - a)], [r5(d * 0.7), 1, 0.4], [d, 1]] }) },
  hole: { name: 'Silence', does: 'Everything stops for a moment', fit: 1, make: (_, len) => ({ cy: r5(len), v: [[0, 0], [r5(len), 0]] }) },
  own: { name: 'Drawn by hand', does: 'Your own curve', d: [1, 0.5, 2, 4], hidden: 1, make: ({ d }) => ({ cy: d }) },
};
const kind = e => KINDS[e.k] || KINDS.own;
/** step and strength of an effect, with what is usual for its kind */
export const settings = e => ({ d: e.d ?? kind(e).d?.[0] ?? 1, a: e.a ?? kind(e).a ?? 1 });
/** the curves of an effect: {cy, p, v}; p or v undefined: nothing happens there */
const made = new WeakMap();   // effects are never changed in place
export const curves = e => { let c = made.get(e); if (!c) made.set(e, c = e.p || e.v ? { cy: e.cy || whole(e), p: e.p, v: e.v } : kind(e).make(settings(e), whole(e))); return c; };
/** A piece cut out of an effect knows which one: `full`, how long that is, and `off`, where in it the piece begins. So cutting changes nothing that is heard */
const whole = e => e.full ?? e.len, entire = ({ off, full, ...e }) => e;
/** the piece from beat a to b (from its own start) */
const piece = (e, a, b) => { const off = r5((e.off || 0) + a), full = whole(e), len = r5(b - a); return { ...entire(e), t: r5(e.t + a), len, ...(off < EPS && Math.abs(len - full) < EPS ? {} : { off, full }) }; };
const alike = e => JSON.stringify([e.track, e.k, e.d, e.a, e.cy, e.p, e.v, e.full]), follows = (a, b) => b.full !== undefined && Math.abs(a.t + a.len - b.t) < EPS && Math.abs((a.off || 0) + a.len - (b.off || 0)) < EPS && alike(a) === alike(b);
/** pieces of one effect that meet again are one again */
export function grown(list) { const out = []; for (const e of [...list].sort((a, b) => a.t - b.t)) { const k = out.findIndex(o => follows(o, e)); if (k < 0) out.push(e); else out[k] = piece(out[k], 0, out[k].len + e.len); } return out; }

/** a way from a to b, at s = 0..1 */
const way = (a, b, bow, s) => a + (b - a) * (s + (bow || 0) * s * (1 - s));
/** a curve at beat x; at a jump the value after it (left: before it). none: what it is where there are no points */
export function at(points, x, none, left) {
  if (!points?.length) return none(x); let k = 0, h = points.length; while (k < h) { const m = (k + h) >> 1; if (left ? points[m][0] >= x - EPS / 10 : points[m][0] > x + EPS / 10) h = m; else k = m + 1; } if (k === points.length) k = -1;
  if (k === 0) return points[0][1] + none(x) - none(points[0][0]); if (k < 0) { const q = points.at(-1); return q[1] + none(x) - none(q[0]); }
  const a = points[k - 1], b = points[k]; return b[0] - a[0] < EPS / 10 ? b[1] : way(a[1], b[1], b[2], Math.min(Math.max((x - a[0]) / (b[0] - a[0]), 0), 1));
}
const run = x => x, full = () => 1;
/** where the tape is and how loud, at beat x of the effect (from its start) */
export function heard(e, x, left) { const c = curves(e), off = e.off || 0; x += off; let k = Math.floor((x + EPS / 10) / c.cy); if (left && x - k * c.cy < EPS && k) k--; const u = x - k * c.cy; return { beat: k * c.cy - off + Math.min(at(c.p, u, run, left), u), level: at(c.v, u, full, left) }; }

/** the effect in pieces for the engine, in beats: [{x, len, d0, d1, dq, g0, g1, gq}]: how far back it reads at the beginning and end of the piece, its level there, and 4 times how far the middle is off the straight line */
export function pieces(e) {
  const c = curves(e), off = e.off || 0, end = off + e.len, xs = [...new Set([0, c.cy, ...(c.p || []).map(q => q[0]), ...(c.v || []).map(q => q[0])].map(r5))].filter(x => x >= 0 && x <= c.cy + EPS).sort((a, b) => a - b), out = [];
  const back = (x, left) => Math.max(x - at(c.p, x, run, left), 0), level = (x, left) => Math.max(at(c.v, x, full, left), 0), first = Math.floor(off / c.cy + EPS), n = Math.min(Math.ceil(end / c.cy - EPS), first + 4000);
  for (let k = first; k < n; k++) for (let i = 1; i < xs.length; i++) {
    const a = Math.max(xs[i - 1], off - k * c.cy), b = Math.min(xs[i], end - k * c.cy); if (b - a < 0.002) continue; const m = (a + b) / 2, [d0, d1, dm] = [back(a), back(b, true), back(m)], [g0, g1, gm] = [level(a), level(b, true), level(m)];
    out.push({ x: k * c.cy + a - off, len: b - a, d0, d1, dq: 4 * (dm - (d0 + d1) / 2), g0, g1, gq: 4 * (gm - (g0 + g1) / 2) });
  }
  return out;
}
/** beats an effect needs to remember */
export const reach = e => pieces(e).reduce((m, q) => Math.max(m, q.d0, q.d1, (q.d0 + q.d1) / 2 + q.dq / 4), 0);

/** the longest an effect can look back, in seconds: what the engine keeps for it */
export const LONGEST = 16;
export const WHOLE = '*';
/** every effect of the song at its place: {lane: [{t, len, e, clip?}]}, lane: a track or WHOLE. Where two of a lane meet, the later one is heard and the other one goes on after it; one put on the instrument itself wins against that of a block */
export function lanes(project) {
  const out = new Map(), add = (lane, x) => { const l = out.get(lane) || []; out.set(lane, [...l.flatMap(o => { const a = x.t - o.t, b = a + x.len; return a >= o.len - EPS || b <= EPS ? [o] : [...(a > EPS ? [{ ...o, len: a }] : []), ...(b < o.len - EPS ? [{ ...o, t: x.t + x.len, len: o.len - b, e: piece(o.e, b, o.e.len) }] : [])]; }), x].sort((a, b) => a.t - b.t)); };
  const track = new Map(project.patterns.map(q => [q.id, q.track]));
  for (const c of [...project.clips].sort((a, b) => a.t - b.t)) if (c.e && !c.mute) for (const e of c.e) if (e.t < c.len - EPS) add(track.get(c.p), { t: c.t + e.t, len: Math.min(e.len, c.len - e.t), e, clip: c.id });
  for (const e of [...project.times || []].sort((a, b) => a.t - b.t)) add(e.track || WHOLE, { t: e.t, len: e.len, e }); return out;
}
/** seconds each lane has to remember: {lane: seconds} */
export function keeps(project) {
  const out = {}; if (project.times?.length || project.clips.some(c => c.e)) for (const [lane, l] of lanes(project)) { const n = Math.max(...l.map(w => reach(w.e))) * 60 / project.bpm + 0.2; out[lane] = [4, 8].find(k => k >= n) || LONGEST; } return out;
}
/**
 * What the engine is told: [{t, lane, text, at, first?, last?, set}], in time order: at beat t the piece that begins at beat `at` is announced. set: the arguments of studio_time for it. first: with it the effect begins, or goes on where playing begins in the middle.
 * past: what was played before this beat is not known: where an effect would play it, the song runs on as it is.
 */
export function timed(project, from = 0, to = Infinity, past = from) {
  const spb = 60 / project.bpm, list = [], s = v => Math.min(Math.max(v * spb, -LONGEST), LONGEST); if (!project.times?.length && !project.clips.some(c => c.e)) return list;
  for (const [lane, effects] of lanes(project)) { let on = null; for (const [k, w] of effects.entries()) {   // on: when the one right before this one is done
    const end = w.t + w.len; if (end <= from + EPS || w.t >= to - EPS) continue; const go = pieces(w.e).filter(q => q.x < w.len - EPS && w.t + q.x + q.len > from + EPS), text = JSON.stringify([w.t, w.len, w.e.k, w.e.d, w.e.a, w.e.cy, w.e.p, w.e.v, w.e.len, w.e.off, w.e.full, spb]), x = { lane, text }, next = effects[k + 1]; let t = on ?? Math.max(w.t - LEAD / spb, from);
    go.forEach((q, i) => { const at = w.t + q.x, lost = Math.min(at - q.d0, at + q.len - q.d1) < past - EPS; list.push({ ...x, t, at, ...(i ? {} : { first: true }), set: { dur: q.len * spb, ...(lost ? { d0: 0, d1: 0, dq: 0 } : { d0: s(q.d0), d1: s(q.d1), dq: s(q.dq) }), g0: q.g0, g1: q.g1, gq: q.gq } }); t = Math.max(at + SET / spb, t); });
    if (next && (next.t - end) * spb < 0.03 && next.t < to - EPS) on = t; else { on = null; list.push({ ...x, t, at: end, last: true, set: DRY }); }
  } }
  return list.sort((a, b) => a.t - b.t || a.at - b.at);
}
/** the song as it runs */
export const DRY = { dur: 1, d0: 0, d1: 0, dq: 0, g0: 1, g1: 1, gq: 0 };
/** an effect is announced this many seconds before it begins, and each piece this long after the one before has begun */
export const LEAD = 0.012, SET = 0.004;

const num = (x, lo, hi) => typeof x === 'number' && x >= lo && x <= hi, points = (l, lo, hi) => l === undefined || (Array.isArray(l) && l.length > 0 && l.length <= 400 && l.every((q, i) => Array.isArray(q) && (q.length === 2 || q.length === 3) && num(q[0], 0, 1e4) && num(q[1], lo, hi) && (q[2] === undefined || num(q[2], -1, 1)) && (!i || q[0] >= l[i - 1][0])));
/** can the page rely on it? */
export const valid = e => e !== null && typeof e === 'object' && num(e.t, 0, 1e5) && num(e.len, 0.01, 1e5) && typeof e.k === 'string' && Object.hasOwn(KINDS, e.k) && (e.d === undefined || num(e.d, 0.03, 64)) && (e.a === undefined || num(e.a, 0, 1)) && (e.cy === undefined || num(e.cy, 0.03, 1e4)) && (e.off === undefined || num(e.off, 0, 1e5)) && (e.full === undefined || num(e.full, 0.01, 1e5)) && points(e.p, -1e4, 1e4) && points(e.v, 0, 1);

/** a song from outside: an effect that makes no sense is left out, the song itself is not refused for it */
export function mended(p) {
  const ok = l => Array.isArray(l) && l.every(valid); if (!p || typeof p !== 'object' || ((p.times === undefined || ok(p.times)) && !(Array.isArray(p.clips) && p.clips.some(c => c?.e !== undefined && !ok(c.e))))) return p; const good = l => Array.isArray(l) ? l.filter(valid) : [], q = p.times === undefined ? p : some(p, good(p.times));
  return Array.isArray(p.clips) ? { ...q, clips: p.clips.map(c => c?.e === undefined || ok(c.e) ? c : dress(c, good(c.e))) } : q;
}

// ---- edits
let serial = 0; export const newId = () => `e-${Date.now().toString(36)}${(serial++).toString(36)}`;
/** effects without what lies in [a, b): shortened, cut in two, or gone. What is left is heard as before; crumbs that nobody hears are swept away */
const CRUMB = 0.02;
export const clear = (list, a, b) => list.flatMap(e => { const end = e.t + e.len; if (end <= a + EPS || e.t >= b - EPS) return [e]; return [...(e.t < a - CRUMB ? [piece(e, 0, a - e.t)] : []), ...(end > b + CRUMB ? [{ ...piece(e, b - e.t, e.len), ...(e.id ? { id: e.t < a - CRUMB ? newId() : e.id } : {}) }] : [])]; });
export const put = (project, e) => { const same = o => (o.track || WHOLE) === (e.track || WHOLE), x = { ...e, id: e.id || newId() }, all = (project.times || []).filter(o => o.id !== x.id); return [{ ...project, times: [...all.filter(o => !same(o)), ...clear(all.filter(same), x.t, x.t + x.len), x].sort((a, b) => a.t - b.t) }, x.id]; };
const some = (p, times) => { if (times.length) return { ...p, times }; const { times: _, ...q } = p; return q; };
export const remove = (project, id) => some(project, (project.times || []).filter(e => e.id !== id));
export const drop = (project, track) => project.times ? some(project, project.times.filter(e => e.track !== track)) : project;
/** the block with these effects on it */
export const dress = (c, e) => { const { e: _, ...o } = c; return e?.length ? { ...o, e: e.map(x => x.id ? x : { ...x, id: newId() }).sort((a, b) => a.t - b.t) } : o; };
/** a block whose edge moved. What went up to its end goes up to the new one: a tape stop stays at the end, an effect of the whole block fills it */
export function resized(c, was) {
  if (!was.e) return c; const cut = c.t - was.t, grow = c.t + c.len - was.t - was.len;
  return dress(c, was.e.flatMap(e => { const whole = e.t < EPS && e.len > was.len - EPS; if (whole) return [sized(e, r5(c.len))]; const end = Math.abs(e.t + e.len - was.len) < 0.01; const t = e.t - cut + (end ? grow : 0), len = e.len; const a = Math.max(-t, 0), b = Math.min(len, c.len - t); return b - a > CRUMB ? [piece({ ...e, t }, a, b)] : []; }));
}
/** the two halves of a block cut `d` beats after its start */
export const halves = (list, d) => !list ? [undefined, undefined] : [clear(list, d, 1e9), clear(list, -1, d).map(e => ({ ...e, t: r5(e.t - d) }))];
/** beats put in at `at` (len > 0): what is under way there is cut, like the blocks */
export const open = (list, at, len) => clear(list, at, at).map(e => e.t >= at - EPS ? { ...e, t: r5(e.t + len) } : e);
export const close = (list, at, len) => grown(clear(list, at, at + len).map(e => e.t >= at + len - EPS ? { ...e, t: r5(e.t - len) } : e));
export const words = e => { const k = kind(e), { d } = settings(e), f = [[1, '1 beat'], [0.5, '1/2 beat'], [0.25, '1/4 beat'], [1 / 3, '1/3 beat'], [1 / 6, '1/6 beat'], [0.125, '1/8 beat'], [0.0625, '1/16 beat']].find(([x]) => Math.abs(x - d) < 1e-3)?.[1] || `${r5(d)} beats`; return `${k.name.toLowerCase()}${e.p || e.v ? ', drawn' : k.d ? `, ${f}` : ''}`; };
/** the effects of two blocks that grow together again, the second of which began at `len` */
export function joined(a, b, len) {
  const out = [...a || []], like = e => JSON.stringify([e.k, e.d, e.a, e.cy, e.p, e.v]); for (const e of b || []) { const x = { ...e, t: r5(e.t + len) }, k = out.findIndex(o => o.full === undefined && Math.abs(o.t + o.len - x.t) < EPS && like(o) === like(x)); if (e.t < EPS && k >= 0 && e.full === undefined) out[k] = { ...out[k], len: r5(out[k].len + x.len) }; else out.push(out.some(o => o.id === x.id) ? { ...x, id: newId() } : x); } return grown(out);
}
export const taken = (list, at, len) => clear(clear(list, -1, at), at + len, 1e9);

/** a drawn curve that comes round every `cy` beats: pulled wider or narrower; how fast the sound runs in it stays */
export const paced = (e, cy) => { const k = cy / (e.cy || whole(e)), wide = (l, y) => l?.map(([x, v, ...b]) => [r5(x * k), y ? r5(v * k) : v, ...b]); return { ...e, cy: r5(cy), ...(e.p ? { p: wide(e.p, true) } : {}), ...(e.v ? { v: wide(e.v) } : {}) }; };
/** another length: a piece becomes an effect of its own. A drawn curve that fills its stretch once goes on filling it */
export const sized = (e, len) => (e = entire(e), { ...((e.p || e.v) && Math.abs((e.cy || e.len) - e.len) < EPS ? paced(e, len) : e), len: r5(len) });
/** where an effect is: its key is its id, for one of a block the id of the block and its own. -> {e, key, clip?, t: beat of the song, len} */
export function find(project, key) {
  const [a, b] = String(key).split('/'); if (b === undefined) { const e = (project.times || []).find(o => o.id === a); return e ? { e, key, t: e.t, len: e.len } : null; }
  const clip = project.clips.find(c => c.id === a), e = clip?.e?.find(o => o.id === b); return e ? { e, key, clip, t: clip.t + e.t, len: Math.min(e.len, clip.len - e.t) } : null;
}
/** every effect of the song, with its key */
export const all = project => [...(project.times || []).map(e => find(project, e.id)), ...project.clips.flatMap(c => (c.e || []).map(e => find(project, `${c.id}/${e.id}`)))].sort((a, b) => a.t - b.t);
/** an effect on a block, t from its start; what lies there makes room -> [project, key] */
export function putOn(project, id, e) { const x = { ...e, id: e.id || newId() }; return [{ ...project, clips: project.clips.map(c => c.id === id ? dress(c, [...clear((c.e || []).filter(o => o.id !== x.id), x.t, x.t + x.len), x]) : c) }, `${id}/${x.id}`]; }
const same = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => a[k] === b[k] || JSON.stringify(a[k]) === JSON.stringify(b[k]));
/** the effect with this key becomes fn(effect), or goes when that is null */
export function change(project, key, fn) {
  const f = find(project, key); if (!f) return project; const e = fn(f.e); if (e === f.e) return project;
  if (e && same(e, f.e)) return project; if (!e) return f.clip ? { ...project, clips: project.clips.map(c => c === f.clip ? dress(c, c.e.filter(o => o !== f.e)) : c) } : remove(project, f.e.id); return (f.clip ? putOn(project, f.clip.id, e) : put(project, e))[0];
}
