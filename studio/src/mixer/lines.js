import { fadeAt, fadeIn, fadeOut } from '../model.js';

const EPS = 1e-4, M4 = x => Math.round(x * 1e4) / 1e4, STEP = 0.05, CUT = 0.02;
export const MOST = 1.5, MIX = 'mix', KINDS = ['vol', 'pan', 'tone'];   // pan and tone are kept as 0..2 with 1 in the middle, so that everything here treats them like a volume

export function lineAt(l, b, side = 1) {
  if (!l?.length) return 1; let i = 0; while (i < l.length && (side < 0 ? l[i][0] < b - EPS : l[i][0] <= b + EPS)) i++;
  if (!i) return l[0][1]; if (i === l.length) return l[i - 1][1]; const [a, x] = l[i - 1], [c, y] = l[i]; return x + (y - x) * Math.min(Math.max((b - a) / Math.max(c - a, EPS), 0), 1);
}
export function trim(l) {
  const s = l.map(([b, v]) => [M4(Math.max(b, 0)), M4(Math.min(Math.max(v, 0), 2))]).map((p, i) => [p, i]).sort((x, y) => x[0][0] - y[0][0] || x[1] - y[1]).map(x => x[0]), out = [];
  for (const p of s) { const n = out.length; if (n > 1 && Math.abs(out[n - 1][0] - p[0]) < EPS && Math.abs(out[n - 2][0] - p[0]) < EPS) out.pop(); else if (n && Math.abs(out[n - 1][0] - p[0]) < EPS && out[n - 1][1] === p[1]) continue; out.push(p); } return out;
}
function lean(l) { const s = trim(l), out = s.filter((p, i) => { const a = s[i - 1], c = s[i + 1]; if (!a && !c) return p[1] !== 1; if (!a) return c[1] !== p[1]; if (!c) return a[1] !== p[1]; return a[0] === p[0] || c[0] === p[0] || Math.abs(a[1] + (c[1] - a[1]) * (p[0] - a[0]) / (c[0] - a[0]) - p[1]) > 1e-3; }); return out.length ? out : s.some(p => p[1] !== 1) ? [s[0]] : []; }

export const lineOf = (p, id, kind = 'vol') => (id === MIX ? p.mix : p.tracks.find(t => t.id === id))?.lines?.[kind] || [];
const put = (o, l, kind) => { const { lines, ...rest } = o, { [kind]: was, ...other } = lines || {}, now = l.length ? { ...other, [kind]: l } : other; return Object.keys(now).length ? { ...rest, lines: now } : rest; };
export function setLine(p, id, l, kind = 'vol') {
  const line = trim(kind === 'vol' ? l.map(([b, v]) => [b, Math.min(v, MOST)]) : l); if (JSON.stringify(line) === JSON.stringify(lineOf(p, id, kind))) return p; if (id !== MIX) return { ...p, tracks: p.tracks.map(t => t.id === id ? put(t, line, kind) : t) };
  const mix = put(p.mix || {}, line, kind), { mix: was, ...rest } = p; return Object.keys(mix).length ? { ...p, mix } : rest;
}
export const ramp = (l, a, b, x, y) => trim([...(l.length ? [...l.filter(q => q[0] < a - EPS), [a, lineAt(l, a, -1)]] : a > EPS ? [[a, 1]] : []), [a, x], [b, y], ...(l.length ? [[b, lineAt(l, b)], ...l.filter(q => q[0] > b + EPS)] : [[b, 1]])]);
const heard = v => v < 0.01 ? 1 : v, before = (l, a) => l.length ? [...l.filter(q => q[0] < a - EPS), [a, lineAt(l, a, -1)]] : a > EPS ? [[a, 1]] : [];
export function lineOut(l, a, b) { const rest = l.filter(q => q[0] >= b - EPS), up = rest.findIndex((q, i) => q[1] < EPS && rest[i + 1]?.[1] > EPS); return trim([...before(l, a), [a, heard(lineAt(l, a, -1))], [b, 0], ...(up < 0 ? [] : rest.slice(up))]); }
export const lineIn = (l, a, b) => trim([...before(l, a), [a, 0], [b, heard(lineAt(l, b))], ...l.filter(q => q[0] > b + EPS)]);

const every = (p, fn) => { const one = o => { if (!o?.lines) return o; const lines = Object.fromEntries(Object.entries(o.lines).map(([k, l]) => [k, fn(l)]).filter(([, l]) => l.length)), { lines: was, ...rest } = o; return Object.keys(lines).length ? { ...rest, lines } : rest; }; return p.tracks.some(t => t.lines) || p.mix?.lines ? { ...p, tracks: p.tracks.map(one), ...(p.mix ? { mix: one(p.mix) } : {}) } : p; };
export const linesIn = (p, at, len) => every(p, l => lean([...l.filter(q => q[0] < at - EPS), [at, lineAt(l, at, -1)], [at + len, lineAt(l, at)], ...l.filter(q => q[0] > at + EPS).map(([b, v]) => [b + len, v])]));
export const linesOut = (p, at, len) => every(p, l => lean([...l.filter(q => q[0] < at - EPS), [at, lineAt(l, at, -1)], ...(at + len >= p.length - EPS ? [] : [[at, lineAt(l, at + len)]]), ...l.filter(q => q[0] > at + len + EPS).map(([b, v]) => [b - len, v])]));
export function linesOver(p, from, at, len, to) {
  let q = p; for (const id of [MIX, ...p.tracks.map(t => t.id)]) for (const kind of KINDS) { const o = lineOf(from, id, kind), n = lineOf(q, id, kind); if (!o.length && !n.length) continue; const part = [[at, lineAt(o, at)], ...o.filter(x => x[0] > at + EPS && x[0] < at + len - EPS), [at + len, lineAt(o, at + len, -1)]].map(([b, v]) => [b - at + to, v]);
    q = setLine(q, id, lean([...n.filter(x => x[0] < to - EPS), [to, lineAt(n, to, -1)], ...part, ...(to + len >= p.length - EPS ? [] : [[to + len, lineAt(n, to + len)]]), ...n.filter(x => x[0] > to + len + EPS)]), kind); } return q;
}

/** one curve out of stretches of others: {l, from, len, to}, in the order of the song */
export const woven = parts => lean(parts.flatMap(({ l, from, len, to }) => [[to, lineAt(l, from)], ...l.filter(q => q[0] > from + EPS && q[0] < from + len - EPS).map(([b, v]) => [b - from + to, v]), ...(len < Infinity ? [[to + len, lineAt(l, from + len, -1)]] : [])]));
export const alikeUpTo = (l, m, end) => l === m || [...new Set([0, end, ...l.map(q => q[0]), ...m.map(q => q[0])])].filter(b => b <= end + EPS).every(b => (b < EPS || Math.abs(lineAt(l, b, -1) - lineAt(m, b, -1)) < 2e-3) && (b > end - EPS || Math.abs(lineAt(l, b) - lineAt(m, b)) < 2e-3));

function pieces(clips) {
  const out = []; for (const c of clips) {
    if (!c.fi && !c.fo) continue; const a = fadeIn(c), b = fadeOut(c), e = c.t + c.len, last = fadeAt(c, c.len); if (a > EPS) out.push([c.t, c.t + a, fadeAt(c, 0), fadeAt(c, a)]); if (b > EPS) out.push([e - b, e, fadeAt(c, c.len - b), last]);
    // what still rings would come back up behind a fade: its last level holds until the next block of the instrument begins
    if (last < 1 - EPS && !clips.some(k => k !== c && k.t < e - EPS && k.t + k.len > e + EPS)) out.push([e, clips.reduce((m, k) => k !== c && k.t > e - EPS ? Math.min(m, k.t) : m, Infinity), last, last]);
  } return out;
}
const inPieces = (l, b, side) => { let v = 1; for (const [a, e, x, y] of l) if (side < 0 ? b > a + EPS && b <= e + EPS : b >= a - EPS && b < e - EPS) v *= x === y ? x : x + (y - x) * (b - a) / (e - a); return v; };

export function curve(p, id, clips) {
  const line = lineOf(p, id), l = id === MIX ? [] : pieces(clips ?? clipsOf(p).get(id) ?? []); if (!line.length && !l.length) return null;
  return { at: (b, side = 1) => lineAt(line, b, side) * inPieces(l, b, side), marks: [...new Set([...line.map(q => q[0]), ...l.flatMap(q => [q[0], q[1]])].filter(b => b < Infinity).map(M4))].sort((a, b) => a - b) };
}
// the fades of recordings are in their envelopes (compile.js)
const clipsOf = p => { const deaf = new Set(p.tracks.filter(t => t.kind === 'audio').map(t => t.id)), by = new Map(p.patterns.filter(q => !deaf.has(q.track)).map(q => [q.id, q.track])), out = new Map(); for (const c of p.clips) if (!c.mute && by.has(c.p)) { const t = by.get(c.p); if (!out.has(t)) out.set(t, []); out.get(t).push(c); } return out; };
export function bentIn(p) { const out = new Set(p.tracks.filter(t => KINDS.some(k => t.lines?.[k]?.length)).map(t => t.id)); if (KINDS.some(k => p.mix?.lines?.[k]?.length)) out.add(MIX); if (p.clips.some(c => c.fi || c.fo)) for (const [id, cs] of clipsOf(p)) if (cs.some(c => c.fi || c.fo)) out.add(id); return out; }
const bend = l => l.length ? { at: (b, side = 1) => lineAt(l, b, side) - 1, marks: [...new Set(l.map(q => q[0]))] } : null;
/** many short glides instead of one long one: a fader moved, a version changed or playback begun in the middle of a fade then needs nothing special. The first comes before `from`, so that the first note meets the right level */
export function bends(p, from, to) {
  const out = [], spb = 60 / p.bpm, all = p.clips.some(c => c.fi || c.fo) ? clipsOf(p) : new Map();
  for (const id of [MIX, ...p.tracks.map(t => t.id)]) for (const kind of KINDS) {
    const c = kind === 'vol' ? curve(p, id, all.get(id) || []) : bend(lineOf(p, id, kind)), track = kind === 'vol' ? id : `${id}|${kind}`; if (!c) continue; out.push({ t: from - 0.012 / spb, track, v: M4(c.at(from)), d: 0.01, first: true });
    const marks = [from, ...c.marks.filter(b => b > from + EPS && b < to - EPS)], last = marks.at(-1); marks.forEach((a, i) => {
      if (i && Math.abs(c.at(a, -1) - c.at(a)) > EPS) out.push({ t: Math.max(a - CUT / spb, from), track, v: M4(c.at(a)), d: CUT * 0.7 }); const e = a === last ? to : marks[i + 1]; if (e === Infinity || e - a < EPS) return; const x = c.at(a), y = c.at(e, -1), m = c.at((a + e) / 2); if (Math.abs(x - y) < EPS && Math.abs(m - x) < EPS) return;
      const n = Math.max(Math.ceil((e - a) * spb / STEP), 1); for (let k = 0; k < n; k++) out.push({ t: a + (e - a) * k / n, track, v: M4(k === n - 1 ? y : c.at(a + (e - a) * (k + 1) / n)), d: (e - a) * spb / n });
    });
  } return out.sort((a, b) => a.t - b.t);
}
