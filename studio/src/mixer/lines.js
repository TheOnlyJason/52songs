// Volume curves: `lines.vol` of an instrument or of the whole mix, and the fades of single blocks (`clip.fade`). Pure; compile.js, model.js, the timeline and the tests use it.
//
// A line is [[beat, factor], ...] in the order of time, straight between the points; before the first and after the last it stays level. Two points at the same beat: it jumps.
// It works on top of the fader. A block's fade is [beats in, beats out] and goes along with the block.
const EPS = 1e-4, M4 = x => Math.round(x * 1e4) / 1e4, STEP = 0.05, CUT = 0.02;
export const MOST = 1.5, MIX = 'mix';

/** the factor at beat b; at a jump: before it (side < 0) or after it */
export function lineAt(l, b, side = 1) {
  if (!l?.length) return 1; let i = 0; while (i < l.length && (side < 0 ? l[i][0] < b - EPS : l[i][0] <= b + EPS)) i++;   // l[i]: the first point that is still to come
  if (!i) return l[0][1]; if (i === l.length) return l[i - 1][1]; const [a, x] = l[i - 1], [c, y] = l[i]; return x + (y - x) * Math.min(Math.max((b - a) / Math.max(c - a, EPS), 0), 1);
}
/** in order, within bounds, without points that change nothing */
export function trim(l) {
  const s = l.map(([b, v]) => [M4(Math.max(b, 0)), M4(Math.min(Math.max(v, 0), MOST))]).map((p, i) => [p, i]).sort((x, y) => x[0][0] - y[0][0] || x[1] - y[1]).map(x => x[0]), out = [];
  for (const p of s) { const n = out.length; if (n > 1 && Math.abs(out[n - 1][0] - p[0]) < EPS && Math.abs(out[n - 2][0] - p[0]) < EPS) out.pop(); else if (n && Math.abs(out[n - 1][0] - p[0]) < EPS && out[n - 1][1] === p[1]) continue; out.push(p); } return out;
}
/** the same without points that lie on the way between their neighbours: after bars were moved, not while someone draws */
function lean(l) { const s = trim(l), out = s.filter((p, i) => { const a = s[i - 1], c = s[i + 1]; if (!a && !c) return p[1] !== 1; if (!a) return c[1] !== p[1]; if (!c) return a[1] !== p[1]; return a[0] === p[0] || c[0] === p[0] || Math.abs(a[1] + (c[1] - a[1]) * (p[0] - a[0]) / (c[0] - a[0]) - p[1]) > 1e-3; }); return out.length ? out : s.some(p => p[1] !== 1) ? [s[0]] : []; }

/** the line of a channel (a track's name in the format, or 'mix'), and the project with another one; an empty one leaves nothing behind */
export const lineOf = (p, id) => (id === MIX ? p.mix : p.tracks.find(t => t.id === id))?.lines?.vol || [];
const put = (o, l) => { const { lines, ...rest } = o, { vol, ...other } = lines || {}, now = l.length ? { ...other, vol: l } : other; return Object.keys(now).length ? { ...rest, lines: now } : rest; };
export function setLine(p, id, l) {
  const line = trim(l); if (JSON.stringify(line) === JSON.stringify(lineOf(p, id))) return p; if (id !== MIX) return { ...p, tracks: p.tracks.map(t => t.id === id ? put(t, line) : t) };
  const mix = put(p.mix || {}, line), { mix: was, ...rest } = p; return Object.keys(mix).length ? { ...p, mix } : rest;
}
/** straight from x to y between beats a and b; what lies around it stays as it was */
export const ramp = (l, a, b, x, y) => trim([...(l.length ? [...l.filter(q => q[0] < a - EPS), [a, lineAt(l, a, -1)]] : a > EPS ? [[a, 1]] : []), [a, x], [b, y], ...(l.length ? [[b, lineAt(l, b)], ...l.filter(q => q[0] > b + EPS)] : [[b, 1]])]);
/** down to silence between a and b, and silent from there on; or up out of a silence that lasts until a */
export const fadeOut = (l, a, b) => trim([...(l.length ? l.filter(q => q[0] < a - EPS) : []), [a, lineAt(l, a, -1)], [b, 0]]);
export const fadeIn = (l, a, b) => trim([[a, 0], [b, lineAt(l, b)], ...l.filter(q => q[0] > b + EPS)]);

// ---------------------------------------------------------------- bars come in, go away, are copied: the lines go with them
const every = (p, fn) => { const one = o => { if (!o?.lines) return o; const lines = Object.fromEntries(Object.entries(o.lines).map(([k, l]) => [k, fn(l)]).filter(([, l]) => l.length)), { lines: was, ...rest } = o; return Object.keys(lines).length ? { ...rest, lines } : rest; }; return p.tracks.some(t => t.lines) || p.mix?.lines ? { ...p, tracks: p.tracks.map(one), ...(p.mix ? { mix: one(p.mix) } : {}) } : p; };
export const linesIn = (p, at, len) => every(p, l => lean([...l.filter(q => q[0] < at - EPS), [at, lineAt(l, at, -1)], [at + len, lineAt(l, at)], ...l.filter(q => q[0] > at + EPS).map(([b, v]) => [b + len, v])]));
export const linesOut = (p, at, len) => every(p, l => lean([...l.filter(q => q[0] < at - EPS), [at, lineAt(l, at, -1)], [at, lineAt(l, at + len)], ...l.filter(q => q[0] > at + len + EPS).map(([b, v]) => [b - len, v])]));
/** the lines of project `from` between two beats laid over those of p at beat `to` */
export function linesOver(p, from, at, len, to) {
  let q = p; for (const id of [MIX, ...p.tracks.map(t => t.id)]) { const o = lineOf(from, id), n = lineOf(q, id); if (!o.length && !n.length) continue; const part = [[at, lineAt(o, at)], ...o.filter(x => x[0] > at + EPS && x[0] < at + len - EPS), [at + len, lineAt(o, at + len, -1)]].map(([b, v]) => [b - at + to, v]);
    q = setLine(q, id, lean([...n.filter(x => x[0] < to - EPS), [to, lineAt(n, to, -1)], ...part, [to + len, lineAt(n, to + len)], ...n.filter(x => x[0] > to + len + EPS)])); } return q;
}

// ---------------------------------------------------------------- fades of blocks
/** how long a block fades in and out: never longer than it is */
export function fadeOf(c) { const [a = 0, b = 0] = c.fade || [], k = Math.min(1, c.len / Math.max(a + b, EPS)); return [a * k, b * k]; }
export function setFade(p, ids, side, beats) {
  const s = new Set(ids); let any = false; const clips = p.clips.map(c => { if (!s.has(c.id)) return c; const f = [...fadeOf(c)]; f[side] = M4(Math.min(beats, c.len)); if (f[1 - side] > c.len - f[side]) f[1 - side] = M4(c.len - f[side]); if (`${f}` === `${c.fade || [0, 0]}`) return c; any = true; const { fade, ...rest } = c; return f[0] || f[1] ? { ...rest, fade: f } : rest; }); return any ? { ...p, clips } : p;
}
/** the fades of one instrument as pieces [from, to, value there, value here]: a block that has faded out leaves silence until the next one begins, and what still rings goes with it */
function pieces(clips) {
  const out = []; for (const c of clips) {
    if (!c.fade) continue; const [a, b] = fadeOf(c), e = c.t + c.len; if (a > EPS) out.push([c.t, c.t + a, 0, 1]); if (b > EPS) { out.push([e - b, e, 1, 0]); const on = clips.some(k => k !== c && k.t < e - EPS && k.t + k.len > e + EPS); if (!on) out.push([e, clips.reduce((m, k) => k !== c && k.t > e - EPS ? Math.min(m, k.t) : m, Infinity), 0, 0]); }
  } return out;
}
const inPieces = (l, b, side) => { let v = 1; for (const [a, e, x, y] of l) if (side < 0 ? b > a + EPS && b <= e + EPS : b >= a - EPS && b < e - EPS) v *= x === y ? x : x + (y - x) * (b - a) / (e - a); return v; };

/** the volume of a channel over the song: {at(beat, side), marks: the beats at which it bends or jumps}, or null when it never changes */
export function curve(p, id, clips) {
  const line = lineOf(p, id), l = id === MIX ? [] : pieces(clips ?? clipsOf(p).get(id) ?? []); if (!line.length && !l.length) return null;
  return { at: (b, side = 1) => lineAt(line, b, side) * inPieces(l, b, side), marks: [...new Set([...line.map(q => q[0]), ...l.flatMap(q => [q[0], q[1]])].filter(b => b < Infinity).map(M4))].sort((a, b) => a - b) };
}
const clipsOf = p => { const by = new Map(p.patterns.map(q => [q.id, q.track])), out = new Map(); for (const c of p.clips) if (!c.mute && by.has(c.p)) { const t = by.get(c.p); if (!out.has(t)) out.set(t, []); out.get(t).push(c); } return out; };
/** for compile.js: what the channels are told, [{t, track, v, d}]: at beat t glide to v within d seconds. The first of each channel comes a moment before `from` */
export function bends(p, from, to) {
  const out = [], spb = 60 / p.bpm, all = p.clips.some(c => c.fade) ? clipsOf(p) : new Map();
  for (const track of [MIX, ...p.tracks.map(t => t.id)]) {
    const c = curve(p, track, all.get(track) || []); if (!c) continue; out.push({ t: from - 0.012 / spb, track, v: M4(c.at(from)), d: 0.01, first: true });
    const marks = [from, ...c.marks.filter(b => b > from + EPS && b < to - EPS)], last = marks.at(-1); marks.forEach((a, i) => {
      if (i && Math.abs(c.at(a, -1) - c.at(a)) > EPS) out.push({ t: Math.max(a - CUT / spb, from), track, v: M4(c.at(a)), d: CUT * 0.7 }); const e = a === last ? to : marks[i + 1]; if (e === Infinity || e - a < EPS) return; const x = c.at(a), y = c.at(e, -1), m = c.at((a + e) / 2); if (Math.abs(x - y) < EPS && Math.abs(m - x) < EPS) return;
      const n = Math.max(Math.ceil((e - a) * spb / STEP), 1); for (let k = 0; k < n; k++) out.push({ t: a + (e - a) * k / n, track, v: M4(k === n - 1 ? y : c.at(a + (e - a) * (k + 1) / n)), d: (e - a) * spb / n });
    });
  } return out.sort((a, b) => a.t - b.t);
}
