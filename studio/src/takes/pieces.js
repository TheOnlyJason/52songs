import { feelText } from '../players/feel.js';
import * as M from '../model.js';
import * as T from '../times.js';
import { endings } from '../compile.js';
import { KINDS, MIX, alikeUpTo, kindsOf, lineAt, lineOf, setLine, wholeLine, woven } from '../mixer/lines.js';
import { alongside, isMade, older } from '../sing/one.js';
import { get as soundOf } from '../sounds/index.js';
import { wordsOf } from '../score.js';
import { parseKey } from '../theory.js';

const EPS = 1e-4, MOST = 8, { index, round } = M, J = JSON.stringify, alike = (a, b) => a === b || J(a) === J(b);
const count = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`, dB = x => `${+Math.abs(x).toFixed(Math.abs(x) < 10 ? 1 : 0)} dB ${x < 0 ? 'quieter' : 'louder'}`, inOrder = l => [...l].sort((a, b) => a.t - b.t);
const listed = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`, mod = (a, n) => { const r = ((a % n) + n) % n; return n - r < EPS ? 0 : round(r); };
export const longId = s => { if (s.length <= 60) return s; let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return `${s.slice(0, 48)}~${h.toString(36)}`; };

function sectionsOf(p) { const n = new Map(); return inOrder(p.sections).map(s => { const k = `${s.i ?? s.name}/${s.k || 0}`, c = n.get(k) || 0; n.set(k, c + 1); return { s, key: c ? `${k}#${c}` : k }; }); }
function tiles(p) {
  const list = sectionsOf(p), out = [], at = t => { const b = t / p.bar, r = Math.round(b); return Math.abs(b - r) < 1e-3 ? r : NaN; }; if (list[0].s.t > EPS) out.push({ key: '', from: 0, to: at(list[0].s.t) });
  list.forEach(({ s, key }, k) => { const n = list[k + 1], to = n ? n.s.t : s.t + s.len; if (to > s.t + EPS) out.push({ key, from: at(s.t), to: at(to) }); }); return out.every(t => Number.isFinite(t.from) && Number.isFinite(t.to)) ? out : null;
}
function origin(c, clips) { let id = c.id, d = 0; for (;;) { const o = clips.get(id); if (o) return o.t + d; const m = /^(.*)~c([\d.]+)$/.exec(id); if (!m) return null; id = m[1]; d += +m[2]; } }
function frame(A, B) {
  const row = p => sectionsOf(p).map(({ s, key }) => [key, s.t, s.len]); if (A.bar === B.bar && alike(row(A), row(B))) return null; const a = tiles(A), b = tiles(B); if (A.bar !== B.bar || !a || !b) return 'other';
  const bar = A.bar, endA = a.at(-1).to, endB = b.at(-1).to, to = new Array(endB).fill(null), used = new Set(), had = new Map(a.map(t => [t.key, t])), free = new Set(); for (let k = 0; k < endA; k++) free.add(k);
  const open = []; for (const t of b) { const o = had.get(t.key); if (o && o.to - o.from === t.to - t.from) for (let k = t.from; k < t.to; k++) { to[k] = o.from + k - t.from; used.add(to[k]); } else for (let k = t.from; k < t.to; k++) open.push([k, o && k - t.from + o.from < o.to ? k - t.from + o.from : -1]); }
  const clips = index(A).clips, votes = []; for (const [k, near] of open) {
    const n = new Map(near >= 0 ? [[near, 0.5]] : []); for (const c of B.clips) if (c.t < (k + 0.5) * bar && c.t + c.len > (k + 0.5) * bar) { const o = origin(c, clips), x = o === null ? NaN : (o + k * bar - c.t) / bar, r = Math.round(x); if (Math.abs(x - r) < 0.01) n.set(r, (n.get(r) || 0) + (Math.abs(c.t - k * bar) < 0.01 ? 2.5 : 1)); }   // a block that begins here says more than one that goes on
    for (const [x, v] of n) if (free.has(x) && !used.has(x)) votes.push([v, k, x]);
  }
  votes.sort((x, y) => y[0] - x[0] || x[1] - y[1]); for (const [, k, x] of votes) if (to[k] === null && !used.has(x)) { to[k] = x; used.add(x); }
  const keyA = k => a.find(t => k >= t.from && k < t.to)?.key, keyB = k => b.find(t => k >= t.from && k < t.to)?.key, pair = (k, x) => { if (to[k] !== null || !free.has(x) || used.has(x) || keyA(x) !== keyB(k)) return; to[k] = x; used.add(x); };
  for (const [k] of open) if (k && to[k - 1] !== null) pair(k, to[k - 1] + 1); for (const [k] of [...open].reverse()) if (k + 1 < endB && to[k + 1] !== null) pair(k, to[k + 1] - 1);
  const row_ = [], starts = l => new Set(l.map(t => t.from)), sa = starts(a), sb = starts(b); for (let k = 0; k < endB; k++) { const e = row_.at(-1), x = to[k]; if (e && (x === null ? e.kind === 'new' && !sb.has(k) : e.kind === 'both' && e.a + e.len === x)) e.len++; else row_.push(x === null ? { kind: 'new', b: k, len: 1, id: `new:${k}` } : { kind: 'both', a: x, b: k, len: 1 }); }
  const gone = []; for (let k = 0; k < endA; k++) if (!used.has(k)) { const e = gone.at(-1); if (e && e.a + e.len === k && !sa.has(k)) e.len++; else gone.push({ kind: 'gone', a: k, len: 1, id: `gone:${k}` }); }
  const both = row_.filter(e => e.kind === 'both'), best = both.map(e => ({ e, n: e.len, before: null })); best.forEach((x, k) => { for (let j = 0; j < k; j++) if (best[j].e.a < x.e.a && best[j].n + x.e.len > x.n) { x.n = best[j].n + x.e.len; x.before = best[j]; } });
  const stay = new Set(); for (let x = best.reduce((m, k) => !m || k.n > m.n ? k : m, null); x; x = x.before) stay.add(x.e); for (const e of both) if (!stay.has(e)) { e.moved = true; e.id = `moved:${e.a}`; }
  if (row_.every(e => e.kind === 'both' && e.a === e.b) && !gone.length) return null; const tail = { kind: 'both', a: endA, b: endB, len: Infinity }; return { bar, was: [...both, ...gone, tail].sort((x, y) => x.a - y.a), now: [...row_, tail], tail };
}
function order(f, on) {
  const out = f.was.filter(e => e.kind === 'gone' ? !on(e) : !e.moved || !on(e)); let last = -1;
  for (const e of f.now) { if (e === f.tail) break; if (e.kind === 'both' && !e.moved) last = out.indexOf(e); else if (on(e)) out.splice(++last, 0, e); } return out.length > 1 ? out : [...f.was];
}
const placed = (els, bar) => { const at = new Map(); let t = 0; for (const e of els) { at.set(e, t * bar); t += e.len; } return at; };

function shifted([x, y], from, to, bar) {
  const own = [...from].filter(([e]) => e.len > 0).sort((a, b) => a[1] - b[1]), end = ([e, t]) => t + e.len * bar, span = { t: x, len: y - x }, k = own.find(o => M.within(span, o[1], end(o), bar)); if (k) { const t = to.get(k[0]); return t === undefined ? null : [Math.max(round(x - k[1] + t), 0), round(y - k[1] + t)]; }
  const i = own.findIndex(o => x < end(o) - EPS), j = own.findLastIndex(o => y > o[1] + EPS), first = own.slice(i, j + 1).find(o => to.has(o[0])), last = own.slice(i, j + 1).findLast(o => to.has(o[0])); if (i < 0 || !first) return null;
  const a = to.get(first[0]) + (first === own[i] ? x - first[1] : 0), b = to.get(last[0]) + (last === own[j] ? y - last[1] : last[0].len * bar); return b > a + EPS ? [round(Math.max(a, 0)), round(b)] : null;
}
function lay(p, f, side, at) {
  if (!f) return { clips: p.clips.map(c => ({ c })), on: u => u.on }; const own = f.was.concat(f.now.filter(e => e.kind === 'new')).filter(e => e[side] !== undefined).sort((a, b) => a[side] - b[side]), from = new Map(own.map(e => [e, e[side] * f.bar]));
  let q = p; for (const e of own) if (e[side]) q = M.cutAt(q, from.get(e)); return { clips: q.clips.map(c => { let e = own[0]; for (const o of own) if (o[side] && M.sideOf(q, c, from.get(o)) > 0) e = o; const t = round(c.t - from.get(e) + at.get(e)); return { c: t === c.t ? c : { ...c, t }, e }; }), on: u => u.on && u.on.map(w => shifted(w, from, at, f.bar)).filter(Boolean) };
}

const lasting = (track, x) => track.kind === 'audio' || track.voices[x]?.layers.some(la => la.m !== 'x') !== false;
const taped = (c, t, l) => c.e ? c.e.filter(e => c.t + e.t < t + l - EPS && c.t + e.t + e.len > t + EPS).map(e => J([round(c.t + e.t - (e.off || 0)), round(Math.min(c.t + e.t + e.len, t + l)), e.k, e.d, e.a, e.cy, e.p, e.v])).join() : '';
function played(p, track, list) {
  const pats = index(p).pats, ends = endings(list.map(x => x.c), pats), timed = track.fx.some(u => u.on);
  return list.map(x => {
    const { c } = x, q = pats.get(c.p), off = c.off || 0, stop = ends(c), notes = [], add = (m, t, l, pos = '') => { const n = { t, n: round(m.n + (c.tr || 0)), l: round(l), v: (m.v ?? 1) * (c.g ?? 1), x: m.x || 0, u: c.bus ? c.bus[m.b || 0] ?? -1 : -1, w: m.w || '', s: m.s ? J(m.s) : '', p: m.p || 0, fade: track.kind === 'audio' && (c.fi || c.fo) ? J([c.fi || 0, c.fa || 0, c.fo || 0, c.fz || 0].map(round)) : '', take: c.tk?.k ?? '', tape: taped(c, t, l), off: off, mute: Boolean(c.mute), g: c.g ?? 1, c }; n.key = [Math.round(t * 500 + 0.137), n.n, lasting(track, n.x) ? Math.round(l * 100) : '', Math.round(n.v * 1e4), n.x, n.u, n.w, n.s, n.p, n.fade, n.take, n.tape, n.mute, timed && c.w !== undefined ? Math.round((t - c.t + c.w) * 100) : '', pos].join('|'); notes.push(n); };
    if (track.kind === 'audio') { for (const m of q.notes) add(m, c.t, c.len, `${round(off - m.t)} ${m.l} ${q.len}`); return { ...x, notes }; }
    for (let k = 0; k * q.len - off < c.len - EPS; k++) for (const m of q.notes) { const rel = k * q.len - off + m.t, t = round(c.t + rel); if (m.t > q.len - EPS || rel < -EPS || rel > c.len - EPS) continue; add(m, t, t + m.l > stop + EPS ? Math.max(stop - t, 0.05) : m.l); } return { ...x, notes };
  });
}
function runs(p, list) {
  const out = [], len = c => index(p).pats.get(c.p).len, open = new Map(), key = (c, t, off) => J([c.p, round(t), mod(off, len(c)), c.g ?? 1, c.tr || 0, Boolean(c.mute), c.bus || 0]);
  for (const x of [...list].sort((a, b) => a.c.t - b.c.t)) { const { c } = x, k = key(c, c.t, c.off || 0); let r = open.get(k); if (r && (r.e === x.e || c.cut)) { open.delete(k); r.list.push(x); r.notes.push(...x.notes); r.to = c.t + c.len; } else out.push(r = { list: [x], notes: [...x.notes], from: c.t, to: c.t + c.len, e: x.e }); open.set(key(c, r.to, (c.off || 0) + c.len), r); } return out;
}
const plays = (p, same) => { const x = p.from * p.bar - 0.1, y = p.to * p.bar - 0.1, own = new Set(p.is); return [...new Set([...p.b, ...same].flatMap(k => k.notes || []))].filter(n => !own.has(n) && !n.mute && n.t >= x && n.t < y); };
const without = (a, b) => { const n = new Map(); for (const x of b) n.set(x.key, (n.get(x.key) || 0) + 1); return a.filter(x => { const k = n.get(x.key); if (k) n.set(x.key, k - 1); return !k; }); };
function parted(x, at, p) { const { c } = x, d = round(at - c.t); if (d < EPS || d > c.len - EPS) return d < EPS ? [null, x] : [x, null]; const len = index(p).pats.get(c.p).len, { off, ...rest } = c, o = mod((off || 0) + d, len); const [e1, e2] = T.halves(c.e, d); return [{ ...x, c: M.faded({ ...T.dress(c, e1), len: d, ...(c.fo ? { fz: (c.fz || 0) + c.len - d } : {}) }), notes: x.notes.filter(n => n.t < at - EPS) }, { ...x, c: M.faded({ ...T.dress(rest, e2), ...(c.fi ? { fa: (c.fa || 0) + d } : {}), id: longId(`${c.id}~c${d}`), t: round(at), len: round(c.len - d), ...(o ? { off: o } : {}), ...(c.w === undefined ? {} : { w: round(c.w + d) }), cut: 1 }), notes: x.notes.filter(n => n.t >= at - EPS) }]; }

// only how long notes ring is different, next to a place where bars came or went: that is part of those bars
function ringing(was, is, seams, bar) { const k = l => l.map(n => [n.t, n.n, n.x, n.u, n.v, n.w, n.s, n.p, n.mute].join()).sort().join(' '); return was.length === is.length && k(was) === k(is) && was.every(n => seams.some(t => n.t < t && t - n.t < 4 * bar)); }
function compared(A, B, track, a, b, bar, edges, seams) {
  const ra = runs(A, a), rb = runs(B, b), waiting = new Map(), same = [], odd = [], text = r => r.notes.map(n => n.key).sort().join(); for (const r of ra) { r.text = text(r); const l = waiting.get(r.text); if (l) l.push(r); else waiting.set(r.text, [r]); }
  for (const r of rb) { r.text = text(r); const l = r.text && waiting.get(r.text), o = l && l.pop(); if (o) { same.push(...r.list); o.done = true; } else odd.push({ ...r, b: r.list, a: [] }); } for (const r of ra) if (!r.done) odd.push({ ...r, a: r.list, b: [] });
  odd.sort((x, y) => x.from - y.from); const groups = [], rings = (n, at) => n.t < at - 0.01 && n.t + n.l > at + 0.05 && lasting(track, n.x);
  const cutShort = (l, at) => l.some(x => x.notes.some(n => rings(n, at - 0.06)));
  for (const r of odd) { const g = groups.at(-1); if (g && (r.from < g.to - EPS || (r.from < g.to + EPS && cutShort([...g.a, ...g.b], r.from)))) { g.a.push(...r.a); g.b.push(...r.b); g.to = Math.max(g.to, r.to); } else groups.push({ a: [...r.a], b: [...r.b], from: r.from, to: r.to }); }
  const parts = []; for (const g of groups) {
    const notes = l => l.flatMap(x => x.notes), na = notes(g.a), nb = notes(g.b), was = without(na, nb), is = without(nb, na); if ((!was.length && !is.length) || (seams.length && ringing(was, is, seams, bar))) { same.push(...g.b); continue; }
    const barOf = n => Math.floor((n.t + 0.1) / bar), bars = [...new Set([...was, ...is].map(barOf))].sort((x, y) => x - y), all = [...na, ...nb], quiet = at => !all.some(n => rings(n, at) || Math.abs(n.t - at) < 0.01 && n.t < at - EPS), cuts = [];
    bars.forEach((x, k) => { const next = bars[k + 1]; if (next === undefined) return; if (next - x > 1) { for (let m = x + 1; m <= next; m++) { const at = [0, 0.1, 0.25, 0.5].map(d => m * bar - d).find(quiet); if (at !== undefined) { cuts.push(at); break; } } } else if (edges.some(t => Math.abs(t - next * bar) < EPS)) { const at = [0, 0.1, 0.25].map(d => next * bar - d).find(quiet); if (at !== undefined) cuts.push(at); } });
    let rest = { a: g.a, b: g.b, was, is }; const cut = (l, at, p) => { const u = [], v = []; for (const x of l) { const [m, n] = parted(x, at, p); if (m) u.push(m); if (n) v.push(n); } return [u, v]; }, halves = (l, at) => [l.filter(n => n.t < at - EPS), l.filter(n => n.t >= at - EPS)], done = [];
    for (const at of cuts) { const [a1, a2] = cut(rest.a, at, A), [b1, b2] = cut(rest.b, at, B), [w1, w2] = halves(rest.was, at), [i1, i2] = halves(rest.is, at); done.push({ a: a1, b: b1, was: w1, is: i1 }); rest = { a: a2, b: b2, was: w2, is: i2 }; }
    for (const x of [...done, rest]) { const l = [...x.was, ...x.is].map(barOf); parts.push({ ...x, bar, from: Math.min(...l), to: Math.max(...l) + 1 }); }
  }
  return { same, parts };
}

// what plays on is said, too: "silent" is only what is silent
function byRow(track, was, is, still) {
  const rows = new Map(), row = n => track.voices[n.x]?.row ?? n.x, put = (l, k) => { for (const n of l) { const r = row(n), m = rows.get(r) || rows.set(r, { was: 0, is: 0, still: 0 }).get(r); m[k]++; } }; put(was, 'was'); put(is, 'is'); put(still, 'still');
  const l = [...rows].sort((a, b) => a[0] - b[0]).map(([r, m]) => ({ name: track.rows[r] || 'Hit', ...m })), other = l.filter(m => m.was || m.is), asBefore = l.filter(m => !m.was && !m.is).map(m => m.name);
  const words = other.map(m => `${m.name} ${oneRow(m)}`); return [...words.slice(0, 3), ...(words.length > 3 ? ['and more'] : []), ...(asBefore.length ? [asBefore.length < 4 ? `${listed(asBefore)} as before` : 'the rest as before'] : [])].join('; ');
}
const rowIn = (track, n) => track.voices[n.x || 0]?.row ?? (n.x || 0), touched = (track, parts) => [...new Set(parts.flatMap(p => [...p.was, ...p.is]).map(n => rowIn(track, n)))].sort((x, y) => x - y);
// one drum can only be switched alone where both versions have the same blocks with other hits in them
const matched = p => { const l = k => [...k].sort((x, y) => x.c.t - y.c.t), a = l(p.a), b = l(p.b), plain = ({ c }) => J({ ...c, id: 0, p: 0 }); return a.length && a.length === b.length && a.every((x, k) => plain(x) === plain(b[k])) ? b.map((x, k) => [a[k], x]) : null; };
// what a person hears, not how many: numbers are for machines
const fewer = (gone, still) => { const x = gone / (gone + still); return x < 0.25 ? 'a few' : x < 0.65 ? 'fewer' : 'far fewer'; };
const oneRow = ({ was, is, still }) => !is ? still ? { 'a few': 'plays a little less', fewer: 'plays less', 'far fewer': 'plays much less' }[fewer(was, still)] : 'rests' : !was ? still ? 'plays more' : 'comes in' : 'plays something else';
function apart(o, n, parts, always) { const rows = touched(n, parts); return rows.length > 1 && (always || rows.length < 7) && alike(o.voices, n.voices) && alike(o.rows, n.rows) && (always || parts.some(p => p.still.length)) && parts.every(matched) ? rows : null; }
function told(track, was, is, still = []) {
  const drums = track.kind === 'drums', one = track.kind === 'audio' ? 'recording' : drums ? 'hit' : 'note', row = n => drums ? `${n.n} ${track.voices[n.x]?.row ?? n.x}` : n.n, all = is.length, near = (x, y) => Math.abs(x - y) < 0.004; if (!was.length) return is.every(n => n.mute) ? { nature: 'notes', text: `${count(all, `muted ${one}`)} new` } : { nature: 'new', text: still.length ? `more ${one}s` : `new ${one}s` }; if (!all && still.length) return { nature: 'fewer', text: drums ? byRow(track, was, is, still) : `${fewer(was.length, still.length)} ${one}s${was.length / (was.length + still.length) < 0.25 ? ' less' : ''}` }; if (!all) return { nature: 'gone', text: was.every(n => n.mute) ? `${count(was.length, `muted ${one}`)} gone` : 'silent now' };
  // a chord moved up meets its own notes again: note by note it would look like another chord
  if (!drums && was.length === all) { const by = (p, q) => p.t - q.t || p.n - q.n, x = [...was].sort(by), y = [...is].sort(by), d = y[0].n - x[0].n; if (d && Number.isInteger(d) && x.every((o, k) => { const m = y[k]; return near(o.t, m.t) && m.n - o.n === d && near(o.l, m.l) && Math.abs(m.v / o.v - 1) < 1e-3 && o.x === m.x && o.u === m.u && o.mute === m.mute && o.w === m.w && alike(o.s, m.s); })) return { nature: `step ${d}`, text: M.step(d) }; }
  const pairs = [], left = new Set(was), take = (n, ok, by) => { let best = null; for (const o of left) if (ok(o) && (!best || by(o) < by(best))) best = o; if (best) { left.delete(best); pairs.push([best, n]); } return best; }, rest = is.filter(n => !take(n, o => near(o.t, n.t) && row(o) === row(n), () => 0)).filter(n => !take(n, o => near(o.t, n.t), o => Math.abs(o.n - n.n)));
  const lone = !left.size && !rest.length, every = fn => pairs.every(fn), steady = (fn, tol) => { const x = fn(pairs[0]); return every(p => Math.abs(fn(p) - x) < tol) ? x : null; }, only = (...but) => lone && every(([o, n]) => (but.includes('n') || row(o) === row(n)) && (but.includes('v') || Math.abs(n.v / o.v - 1) < 1e-3) && (but.includes('l') || Math.abs(o.l - n.l) < 0.011) && o.x === n.x && (but.includes('u') || o.u === n.u) && (but.includes('mute') || o.mute === n.mute) && (but.includes('w') || o.w === n.w) && (but.includes('s') || o.s === n.s) && (but.includes('p') || o.p === n.p) && (but.includes('fade') || o.fade === n.fade) && (but.includes('tape') || o.tape === n.tape) && (but.includes('take') || (o.take === n.take && (track.kind !== 'audio' || o.off === n.off))));
  if (only('mute')) { if (every(([o, n]) => !o.mute && n.mute)) return { nature: 'mute', text: 'muted' }; if (every(([o, n]) => o.mute && !n.mute)) return { nature: 'unmute', text: 'no longer muted' }; }
  if (only('v') && every(([o, n]) => o.v > 0 && n.v > 0)) { const f = steady(([o, n]) => 20 * Math.log10(n.v / o.v), 0.06); if (f) return { nature: `level ${f.toFixed(1)}`, text: dB(f) }; return { nature: 'levels', text: `some ${one}s ${every(([o, n]) => n.v < o.v * 1.001) ? 'softer' : every(([o, n]) => n.v > o.v * 0.999) ? 'louder' : 'louder, some softer'}` }; }
  if (!drums && only('n')) { const d = steady(([o, n]) => n.n - o.n, 1e-3); if (d) return { nature: `step ${d}`, text: M.step(d) }; } if (only('u')) return { nature: 'way', text: 'through other effects' }; if (only('w')) return { nature: 'words', text: `new words "${short(wordsOf(is.filter(n => n.w)))}"` };
  if (only('p')) return { nature: 'sides', text: `${count(pairs.length, one)} further left or right` };
  if (only('s')) return { nature: 'slides', text: every(([o]) => !o.s) ? count(pairs.length, 'pitch slide') : every(([, n]) => !n.s) ? 'pitch slides gone' : 'other pitch slides' }; if (only('tape', 'l')) return { nature: 'tape', text: every(([o]) => !o.tape) ? 'with a time effect' : every(([, n]) => !n.tape) ? 'no time effect any more' : 'another time effect' }; if (only('fade')) return { nature: 'fades', text: every(([, n]) => !n.fade) ? 'no fades any more' : 'other fades' }; if (only('take', 'l', 'fade') && every(([o, n]) => o.take !== n.take)) return { nature: 'take', text: 'another take' };
  if (was.length === all) { const x = [...was].sort((p, q) => p.t - q.t || p.n - q.n), y = [...is].sort((p, q) => p.t - q.t || p.n - q.n), d = y[0].t - x[0].t; if (Math.abs(d) > 0.09 && x.every((o, k) => Math.abs(y[k].t - o.t - d) < 0.004 && row(o) === row(y[k]) && Math.abs(o.v / y[k].v - 1) < 1e-3)) return { nature: `time ${d.toFixed(2)}`, text: `${count(+Math.abs(d).toFixed(2), 'beat')} ${d < 0 ? 'earlier' : 'later'}` }; }
  let moved = 0; for (const n of [...rest]) if (take(n, o => row(o) === row(n) && Math.abs(o.t - n.t) < 0.6, o => Math.abs(o.t - n.t))) { rest.splice(rest.indexOf(n), 1); moved++; } if (moved && !left.size && !rest.length && moved === pairs.length) return { nature: 'timing', text: `some ${one}s a little earlier or later` };
  const words = pairs.some(([o, n]) => n.w && o.w !== n.w), parts = [pairs.length && `${count(pairs.length, one)} changed`, rest.length && `${rest.length} new`, left.size && `${left.size} gone`, words && 'new words'].filter(Boolean); return { nature: 'notes', text: drums && still.length && (left.size || rest.length) ? byRow(track, was, is, still) : [parts.length === 1 && words && !rest.length && !left.size ? '' : lone || pairs.length + still.length > rest.length + left.size ? `some ${one}s are different` : `new ${one}s in place of the old ones`, words && 'new words'].filter(Boolean).join(', ') };
}
const short = s => s.length > 40 ? `${s.slice(0, 38)}…` : s;

const TONE = ['hp', 'lp', 'low', 'a', 'b', 'high'], KIND = { voices: 'sound', sound: 'sound', sounds: 'sound', rows: 'sound', hands: 'sound', color: 'look', role: 'look' }, pick = (o, keys) => { const out = {}; for (const k of keys) if (o?.[k] !== undefined) out[k] = o[k]; return out; };
const bare = u => { const { on, ...r } = u; return r; }, vol = (o, n) => { const x = o ?? 1, y = n ?? 1; return !y ? 'silent' : !x ? 'no longer silent' : dB(20 * Math.log10(y / x)); };
const side = v => v ? `${Math.round(Math.abs(v) * 100)} % ${v < 0 ? 'left' : 'right'}` : 'in the middle';
const placing = (was, is, row) => {
  const own = was.flatMap((v, k) => v.row === row ? [[v, is[k]]] : []), core = ({ vol, pan, ...v }) => v; if (!own.every(([a, b]) => alike(core(a), core(b)))) return ''; const [a, b] = own.find(([x, y]) => !alike(x, y));
  return [(a.vol ?? 1) !== (b.vol ?? 1) && vol(a.vol, b.vol), (a.pan || 0) !== (b.pan || 0) && side(b.pan)].filter(Boolean).join(', ');
};
function settings(o, t, B, d, ways, bent) {
  const out = [], add = (kind, text) => out.push({ kind, text }), other = k => !alike(o[k], t[k]), now = (a, b, name) => !b ? `${name} off` : a ? `${name} changed` : `${name} on`;
  if (o.name !== t.name) add('name', `now called ${t.name}`); if ((o.vol ?? 1) !== (t.vol ?? 1)) add('vol', vol(o.vol, t.vol)); if ((o.pan || 0) !== (t.pan || 0)) add('pan', side(t.pan)); if (Boolean(o.mute) !== Boolean(t.mute)) add('mute', t.mute ? 'muted' : 'no longer muted'); if (Boolean(o.solo) !== Boolean(t.solo)) add('solo', t.solo ? 'plays alone' : 'no longer alone');
  const tr = (t.tr || 0) - (o.tr || 0) - d; if (tr) add('tr', M.step(tr)); if (!alike(pick(o.strip, TONE), pick(t.strip, TONE))) add('tone', 'tone changed'); if (!alike(o.strip?.comp, t.strip?.comp)) add('comp', now(o.strip?.comp, t.strip?.comp, 'compressor')); if ((o.strip?.drive || 0) !== (t.strip?.drive || 0)) add('drive', now(o.strip?.drive, t.strip?.drive, 'warmth'));
  if (other('duck')) add('duck', t.duck ? `makes room for ${B.tracks.get(t.duck.by)?.name || 'another instrument'}` : 'makes room for nothing any more'); if (other('rack')) add('rack', now(o.rack?.length, t.rack?.length, 'effects')); if (bent.has(t.id)) { add('lines', drawn(bent.get(t.id), o.lines, t.lines)); out.at(-1).at = bent.get(t.id).at; } if (other('send')) add('send', `${Math.round((t.send || 0) * 100)} % into the shared reverb`); if (other('exact')) add('exact', t.exact ? 'exactly as written' : 'with the feel of the band'); if (other('moves')) add('moves', t.moves ? 'its knobs move by themselves' : 'no knob moves by itself any more'); if (other('group')) add('group', t.group ? 'now in a group' : 'in no group any more');
  const n = Math.min(o.voices.length, t.voices.length), rows = [...new Set(o.voices.slice(0, n).flatMap((v, k) => alike(v, t.voices[k]) ? [] : [v.row, t.voices[k].row]))], name = id => id && soundOf(id)?.name;
  if (rows.length && t.kind === 'drums' && alike(o.rows, t.rows) && rows.every(r => r !== undefined) && o.voices.slice(0, n).every((v, k) => v.row === t.voices[k].row)) for (const r of rows) add(`sound ${r}`, placing(o.voices.slice(0, n), t.voices, r) ? `${t.rows[r]} ${placing(o.voices.slice(0, n), t.voices, r)}` : `another sound for ${t.rows[r]}${name(t.sounds?.[r]) ? `: ${name(t.sounds[r])}` : ''}`); else if (rows.length || other('sound') || other('sounds') || other('rows')) add('sound', `another sound${name(t.sound) ? `: ${name(t.sound)}` : ''}`);
  const m = Math.min(o.fx.length, t.fx.length); if (!alike(o.fx.slice(0, m).map(bare), t.fx.slice(0, m).map(bare)) || !ways) add('fx', 'the effects of its loops changed'); const rest = [...new Set([...Object.keys(o), ...Object.keys(t)])].filter(k => (!KNOWN.has(k) || KIND[k] === 'look') && other(k)); if (rest.length) add('look', rest.every(k => k === 'color') ? 'another colour' : 'details changed'); return out;
}
const CURVES = { vol: ['volume curve', 'no volume curve any more', 'another volume curve'], pan: ['moves from side to side', 'no longer moves from side to side', 'moves from side to side in another way'], tone: ['filter moves', 'filter no longer moves', 'filter moves in another way'] };
const drawn = (c, a, b) => [...new Set(c.kinds.map(k => (CURVES[k] || ['a knob moves over the song', 'a knob no longer moves over the song', 'a knob moves in another way'])[!a?.[k]?.length ? 0 : !b?.[k]?.length ? 1 : 2]))].join(', ');
const wholeLineOf = (v, a, b, A) => v === A ? a : b;
const KNOWN = new Set(['id', 'kind', 'name', 'vol', 'pan', 'mute', 'solo', 'tr', 'strip', 'duck', 'rack', 'lines', 'moves', 'send', 'group', 'exact', 'fx', ...Object.keys(KIND)]);
// brain.finish says what Mix Doctor did to the whole mix (src/doctor/mark.js). It is no part of its own, but goes wherever that mix goes.
const noted = p => { const { finish, ...brain } = p.brain || {}; return brain; };
// which synths can play a recording grows with the instruments that use it, and is nothing to hear
const uncut = (a, b) => alike({ ...a, players: 0 }, { ...b, players: 0 });
const SONG = new Set(['groups', 'bpm', 'key', 'bar', 'length', 'sections', 'tracks', 'patterns', 'clips', 'samples', 'scale', 'mix', 'master', 'brain', 'week', 'swing', 'feel', 'times', 'format', 'src', 'packed']);

const groupIds = (...list) => [...new Set(list.flatMap(p => (p.groups || []).map(g => g.id)))], undrawn = l => l?.map(({ lines, ...g }) => g);
// a curve goes with its bars: it has changed only if it is another one over the same bars
export function curved(A, B, f = frame(A, B)) {
  const out = new Map(), end = B.length; for (const id of [MIX, ...groupIds(A, B), ...B.tracks.map(t => t.id)]) for (const k of kindsOf(id, A, B)) {
    if (lineOf(A, id, k) === lineOf(B, id, k) || (!lineOf(A, id, k).length && !lineOf(B, id, k).length)) continue; const a = wholeLine(A, id, k), b = wholeLine(B, id, k); const l = f && f !== 'other' ? woven(f.now.map(e => ({ l: e.kind === 'new' ? b : a, from: (e.kind === 'new' ? e.b : e.a) * B.bar, len: e.len * B.bar, to: e.b * B.bar })), k) : a;
    const marks = [...new Set([0, end, ...l.map(q => q[0]), ...b.map(q => q[0])])].filter(t => t <= end + EPS).sort((x, y) => x - y), apart = (t, side) => Math.abs(lineAt(l, t, side) - lineAt(b, t, side)) > 2e-3, odd = marks.slice(1).flatMap((t, n) => t - marks[n] > EPS && (apart(marks[n], 1) || apart(t, -1)) ? [marks[n], t] : []); if (!odd.length) continue;
    const c = out.get(id) || out.set(id, { kinds: [], at: [Infinity, 0] }).get(id); c.kinds.push(k); c.at = [Math.min(c.at[0], odd[0]), Math.max(c.at[1], odd.at(-1))];
  } return out;
}
const plans = new WeakMap();
function plan(A, B, edges = []) {
  if (edges.length) return make(A, B, edges); let m = plans.get(A); if (!m) plans.set(A, m = new WeakMap()); if (!m.has(B)) m.set(B, make(A, B, edges)); return m.get(B);
}
// recordings last longer in beats at a faster tempo and loops run at another speed: compared at one tempo, only real differences are left
function make(before, B, edges) {
  const A = before.bpm === B.bpm ? before : M.setSong(before, { bpm: B.bpm });
  const list = [], X = index(A), Y = index(B), f = M.same(A, B) && alike(A.sections, B.sections) ? null : frame(A, B); if (f === 'other') return whole(before, B, 'The song is put together differently');
  const bent = curved(A, B, f), bar = B.bar, row = f && withGone(f), at = f && placed(row, bar), la = lay(A, f, 'a', at), lb = lay(B, f, 'b', at), add = h => { let id = h.id, k = 2; while (list.some(o => o.id === id)) id = `${h.id}.${k++}`; h.id = id; list.push(h); return h; };
  const now = ([x, y]) => { if (!f) return [x, y]; const e = row.findLast(k => at.get(k) <= x + EPS) || row[0], next = row.slice(row.indexOf(e)).find(k => k.b !== undefined), t = e.b !== undefined ? e.b * bar + x - at.get(e) : next.b * bar; return [round(t), round(t + y - x)]; };
  const names = sectionsOf(B), place = l => {
    const near = B.bar + EPS, s = l.map(([x, y]) => names.find(k => Math.abs(k.s.t - x) <= near && Math.abs(k.s.t + k.s.len - y) <= near && (Math.min(y, k.s.t + k.s.len) - Math.max(x, k.s.t)) >= k.s.len * 0.8)?.s), kind = n => n.replace(/ \d+$/, ''), whole = s.every(Boolean) && new Set(s).size === s.length, like = whole && names.filter(k => kind(k.s.name) === kind(s[0].name)); if (whole && l.length > 1 && like.length === l.length && s.every(x => kind(x.name) === kind(s[0].name))) return `every ${kind(s[0].name)}`; if (whole && l.length < 4) return listed(s.map(x => x.name)); const home = l.length < 4 && names.find(k => l.every(([x, y]) => x >= k.s.t - EPS && y <= k.s.t + k.s.len + EPS)); if (l.length > 5) return `${l.length} places from bar ${Math.floor(l[0][0] / bar + EPS) + 1}`; const w = l.map(([x, y]) => { const m = Math.floor(x / bar + EPS) + 1, n = Math.max(Math.round(y / bar), m); return m === n ? `${m}` : `${m}–${n}`; }); return `${home && home.s.len < B.length - EPS ? `${home.s.name}, ` : ''}${w.length > 1 || w[0].includes('–') ? 'bars' : 'bar'} ${listed(w)}`; };

  const song = (kind, text) => add({ id: kind, kind, text }); if (before.bpm !== B.bpm) song('tempo', `Tempo ${before.bpm} to ${B.bpm} BPM`);
  let d = 0; const shared = B.tracks.filter(t => t.kind === 'notes' && X.tracks.get(t.id)?.kind === 'notes'), diff = t => (t.tr || 0) - (X.tracks.get(t.id).tr || 0); if (A.key !== B.key) { const n = (parseKey(B.key).tonic - parseKey(A.key).tonic + 12) % 12, by = new Map(); for (const t of shared) { const k = diff(t); if (k && ((k % 12) + 12) % 12 === n) by.set(k, (by.get(k) || 0) + 1); } d = [...by].sort((x, y) => y[1] - x[1])[0]?.[0] || 0; song('key', d ? `Key ${A.key} to ${B.key}, ${M.step(d)}` : `Key ${A.key} to ${B.key}`); }
  const mix = [...new Set([...Object.keys(A.mix || {}), ...Object.keys(B.mix || {})])].filter(k => k === 'lines' ? bent.has(MIX) : !alike(A.mix?.[k], B.mix?.[k])); for (const k of mix) add({ id: `mix:${k}`, kind: 'mix', key: k, ...(k === 'lines' ? { from: bent.get(MIX).at[0], to: bent.get(MIX).at[1] } : {}), text: `The whole mix: ${k === 'vol' ? vol(A.mix?.vol, B.mix?.vol) : k === 'strip' ? 'tone changed' : k === 'rack' ? 'effects changed' : k === 'lines' ? `${drawn(bent.get(MIX), A.mix?.lines, B.mix?.lines)}, ${place([bent.get(MIX).at])}` : k === 'room' ? 'another shared reverb' : k === 'moves' ? 'knobs that move by themselves' : 'changed'}` });
  if (!alike(A.master, B.master)) song('master', 'The effects over the whole song'); if (!alike(undrawn(A.groups), undrawn(B.groups)) || groupIds(A, B).some(id => bent.has(id))) song('groups', 'Groups of instruments'); if (!alike(noted(A), noted(B))) song('brain', 'What is noted about the song'); const more = [...new Set([...Object.keys(A), ...Object.keys(B)])].filter(k => !SONG.has(k) && !alike(A[k], B[k])); if (more.length) song('song', more.length === 1 && more[0] === 'title' ? `The song is called ${B.title}` : 'Details of the song');
  const both = Object.keys(B.samples).filter(k => A.samples[k] && !uncut(A.samples[k], B.samples[k])); if (both.length) song('samples', 'Recordings are cut differently');

  const sa = sectionsOf(A), sb = sectionsOf(B), oldS = new Map(sa.map(k => [k.key, k.s])), newS = new Map(sb.map(k => [k.key, k.s])), inside = (l, from, len) => l.filter(k => k.s.t >= from * bar - EPS && k.s.t < (from + len) * bar - EPS), aBars = (from, len) => len > 1 ? `Bars ${from + 1}–${from + len}` : `Bar ${from + 1}`;
  if (f) {
    for (const e of f.now) if (e.kind === 'new') { const [s] = inside(sb, e.b, e.len), like = s?.s.k ? sb.find(k => k.s.i === s.s.i && !k.s.k)?.s : null; e.h = add({ id: e.id, kind: 'section', sort: 'new', about: inside(sb, e.b, e.len).map(k => k.key).join() || e.len, from: e.b * bar, to: (e.b + e.len) * bar, text: s && Math.abs(s.s.t - e.b * bar) < EPS ? like ? `${like.name} plays once more` : `New section: ${s.s.name}` : `${count(e.len, 'new bar')} at bar ${e.b + 1}` }); }
    for (const e of f.was) if (e.kind === 'gone') { const [s] = inside(sa, e.a, e.len), full = s && Math.abs(s.s.t - e.a * bar) < EPS && s.s.len <= e.len * bar + EPS, [t] = now([at.get(e), at.get(e) + bar]); e.h = add({ id: e.id, kind: 'section', sort: 'gone', about: inside(sa, e.a, e.len).map(k => k.key).join() || e.len, from: Math.max(t - bar, 0), to: t + bar, text: full ? `${s.s.name} taken out` : `${aBars(e.a, e.len)} taken out` }); }
    for (const e of f.now) if (e.moved) { const l = inside(sb, e.b, e.len), before = sb.filter(k => k.s.t < e.b * bar - EPS).at(-1); e.h = add({ id: e.id, kind: 'section', sort: 'moved', from: e.b * bar, to: (e.b + e.len) * bar, text: `${l.length ? listed(l.map(k => k.s.name)) : aBars(e.a, e.len)} moved, now ${before ? `${before.s.t + before.s.len > e.b * bar + EPS ? 'inside' : 'after'} ${before.s.name}` : 'at the start'}` }); }
  }
  for (const { s, key } of sb) { const o = oldS.get(key); if (o && !alike({ ...o, t: 0, len: 0, m: 0 }, { ...s, t: 0, len: 0, m: 0 })) add({ id: `name:${key}`, kind: 'section', section: key, from: s.t, to: round(s.t + s.len), text: o.name !== s.name ? `${o.name} is now called ${s.name}` : `${s.name}: details changed` }); }
  const home = (l, t, k) => l.find(e => e[k] !== undefined && t >= e[k] * bar - EPS && t < (e[k] + e.len) * bar - EPS);
  const marks = !f ? !alike(sa.map(k => [k.key, k.s.t, k.s.len]), sb.map(k => [k.key, k.s.t, k.s.len])) : sb.some(k => !oldS.has(k.key) && home(f.now, k.s.t, 'b')?.kind === 'both') || sa.some(k => !newS.has(k.key) && home(f.was, k.s.t, 'a')?.kind === 'both') || sb.some(k => { const o = oldS.get(k.key), x = o && home(f.was, o.t, 'a'), y = o && home(f.now, k.s.t, 'b'); return x?.kind === 'both' && y?.kind === 'both' && (x !== y || Math.abs(o.t - x.a * bar - k.s.t + y.b * bar) > EPS); });
  if (marks) song('marks', 'Sections begin and end elsewhere');

  const seams = f ? row.flatMap((e, k) => k && (e.kind !== 'both' || row[k - 1].kind !== 'both' || e.moved || row[k - 1].moved || e.a !== row[k - 1].a + row[k - 1].len) ? [at.get(e)] : []) : [], tracks = new Map(), lanes = (l, x) => { const m = new Map(); for (const k of l.clips) { const id = x.pats.get(k.c.p).track; if (!m.has(id)) m.set(id, []); m.get(id).push(k); } return m; }, wa = lanes(la, X), wb = lanes(lb, Y), pieces = [];
  for (const t of [...B.tracks, ...A.tracks.filter(k => !Y.tracks.has(k.id))]) {
    const o = X.tracks.get(t.id), n = Y.tracks.get(t.id), a = wa.get(t.id) || [], b = wb.get(t.id) || [], tr = { o, n, a, b, set: new Map() }; tracks.set(t.id, tr);
    if (!o || !n || o.kind !== n.kind) { tr.h = add({ id: `track:${t.id}`, kind: 'track', track: t.id, text: !o ? `New instrument: ${n.name}` : !n ? `${o.name} taken out` : `${n.name}: another instrument` }); continue; }
    const m = Math.min(o.fx.length, n.fx.length), ways = Boolean(f) || o.fx.slice(0, m).every((u, k) => u.on === n.fx[k].on || alike(u.on, n.fx[k].on));   // with other bars the times go with those
    if (o !== n) for (const s of settings(o, n, Y, t.kind === 'notes' && diff(n) - d === 0 ? d : t.kind === 'notes' && d && diff(n) ? d : 0, ways, bent)) tr.set.set(s.kind, add({ id: `${s.kind}:${t.id}`, kind: s.kind.split(' ')[0], track: t.id, ...(s.at ? { from: s.at[0], to: s.at[1] } : {}), what: s.text, where: s.at ? place([s.at]) : '', text: `${n.name}${s.at ? `, ${place([s.at])}` : ''}: ${s.text}` })); tr.d = t.kind === 'notes' && d && diff(n) ? d : 0;
    if (!f && a.length === b.length && a.every((x, k) => x.c === b[k].c && X.pats.get(x.c.p) === Y.pats.get(b[k].c.p))) { tr.same = b; tr.parts = []; continue; }
    const tied = x => x.e && x.e.kind !== 'both', pa = played(A, o, a), pb = played(B, n, b), c = compared(A, B, n, pa.filter(x => !tied(x)), pb.filter(x => !tied(x)), bar, edges, seams); tr.same = c.same; tr.parts = c.parts; tr.tied = [...a.filter(tied).map(x => ({ ...x, from: 'a' })), ...b.filter(tied).map(x => ({ ...x, from: 'b' }))];
    // stretches that changed alike are one piece only when nothing unchanged plays between them
    const steady = c.same.flatMap(x => x.notes || []).map(n => n.t).sort((x, y) => x - y), still = (x, y) => y - x <= 8 && !steady.some(q => q >= x * bar - 0.1 && q < y * bar - 0.1); let g = []; for (const p of c.parts.sort((x, y) => x.from - y.from)) { p.still = plays(p, c.same); Object.assign(p, told(n, p.was, p.is, p.still), { track: t.id }); const l = g.find(k => k.nature === p.nature && ((k.to === p.from && !edges.some(t => Math.abs(t - p.from * bar) < EPS)) || (k.to < p.from && !edges.length && still(k.to, p.from)))); if (l) { l.parts.push(p); l.to = p.to; } else g.push({ nature: p.nature, from: p.from, to: p.to, parts: [p] }); }
    const loops = k => { const l = s => [...new Set(k.parts.flatMap(p => p[s].map(x => x.c.p)))].sort().join(), x = l('a'), y = l('b'); return x && y && (x !== y || k.parts.some(p => p.a.some(q => X.pats.get(q.c.p) !== Y.pats.get(q.c.p)))) ? `${k.nature}|${x}|${y}` : null; }, by = new Map(); g = g.filter(k => { k.spots = [[k.from, k.to]]; const l = !edges.length && loops(k); if (!l) return true; const o_ = by.get(l); if (!o_) { by.set(l, k); return true; } o_.parts.push(...k.parts); o_.spots.push([k.from, k.to]); return false; });
    while (g.length > MOST && !edges.length) { let best = 1; for (let k = 2; k < g.length; k++) if (g[k].from - g[k - 1].spots.at(-1)[1] < g[best].from - g[best - 1].spots.at(-1)[1]) best = k; const [x] = g.splice(best, 1), l = g[best - 1]; l.parts.push(...x.parts); l.spots = [...l.spots, ...x.spots].sort((p, q) => p[0] - q[0]); }
    pieces.push(...g.map(k => ({ ...k, track: t.id })));
  }
  // a block that now plays with another instrument is one piece, not one for each of the two
  const ids = new Map(); for (const g of pieces) for (const p of g.parts) for (const x of p.a) if (!ids.has(x.c.id)) ids.set(x.c.id, g); const root = g => { while (g.into) g = g.into; return g; };
  for (const g of pieces) for (const p of g.parts) for (const x of p.b) { const o = ids.get(x.c.id); if (!o || !x.c.h || root(o) === root(g) || o.track === g.track) continue; const r = root(o); root(g).into = r; r.by = [...(r.by || []), g.track]; }
  for (const g of pieces) if (g.into) { const r = root(g); r.parts.push(...g.parts); r.spots.push(...g.spots); }
  for (const g of pieces) {
    if (g.into) continue; const spots = [], t = Y.tracks.get(g.track); for (const s of g.spots.sort((x, y) => x[0] - y[0])) { const l = spots.at(-1); if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else spots.push([...s]); } const places = spots.map(([x, y]) => now([x * bar, y * bar])).sort((x, y) => x[0] - y[0]), alone = g.parts.length === 1 || g.nature !== 'notes', what = g.by ? `now played by ${listed([...new Set(g.by)].map(id => Y.tracks.get(id).name))}` : alone && g.parts.every(p => p.nature === g.nature) && !/^(new|fewer|words|levels|timing)$/.test(g.nature) ? g.parts[0].text : told(t, g.parts.flatMap(p => p.was), g.parts.flatMap(p => p.is), g.parts.flatMap(p => p.still)).text;
    // all that the instrument plays in a section: its name says enough
    const lane = tracks.get(g.track), played = [...lane.parts.flatMap(p => [...p.was, ...p.is, ...p.still]), ...lane.same.flatMap(x => x.notes || [])].map(n => now([n.t, n.t])[0]), where = place(places.map(([x, y]) => { const k = names.find(k => x >= k.s.t - EPS && y <= k.s.t + k.s.len + EPS), at = k && k.s.len < B.length - EPS && !played.some(q => q >= k.s.t - EPS && q < k.s.t + k.s.len - 0.1 && (q < x - 0.1 || q >= y - 0.1)); return at ? [k.s.t, k.s.t + k.s.len] : [x, y]; }));
    const single = t.kind === 'drums' && !g.by, rows = single && (edges.length || /^(fewer|notes|new|levels)$/.test(g.nature)) && (edges.length || pieces.filter(k => k.track === g.track && !k.into).length < 3) && apart(X.tracks.get(g.track), t, g.parts, edges.length), only = single && touched(t, g.parts);
    if (rows) { const own = new Map(rows.map(r => { const mine = s => g.parts.flatMap(p => p[s]).filter(n => rowIn(t, n) === r); return [r, add({ id: `notes:${g.track}:${spots[0][0] + 1}:${r}`, kind: 'notes', track: g.track, row: r, from: places[0][0], to: places.at(-1)[1], places, ...(g.nature === 'levels' ? { nature: 'levels', what, where } : {}), text: `${B.tracks.filter(k => k.kind === 'drums').length > 1 ? `${t.name}, ` : ''}${t.rows[r] || 'Hits'} ${g.nature === 'levels' ? told(t, mine('was'), mine('is')).text : oneRow({ was: mine('was').length, is: mine('is').length, still: mine('still').length })}, ${where}` })]; })); for (const p of g.parts) p.rows = own; continue; }
    const h = add({ id: `notes:${g.track}:${spots[0][0] + 1}`, kind: 'notes', track: g.track, ...(only && only.length === 1 ? { row: only[0] } : {}), ...(g.by ? { tracks: [g.track, ...new Set(g.by)] } : {}), from: places[0][0], to: places.at(-1)[1], places, nature: g.nature, what, where, text: `${t.name}, ${where}: ${what}` }); for (const p of g.parts) p.h = h;
  }
  // a time effect in bars that came, went or moved goes with those bars
  const swept = new Map(), sweep = (p, s) => { const own = f ? row.filter(e => e[s] !== undefined) : [null]; for (const e of own) for (const x of e ? T.taken(p.times || [], e[s] * bar, Math.min(e.len * bar, 1e5)) : p.times || []) { const lane = x.track || '', l = swept.get(lane) || swept.set(lane, { a: [], b: [] }).get(lane); l[s].push({ x: e ? { ...x, t: round(x.t - e[s] * bar + at.get(e)) } : x, e, tied: Boolean(e) && e.kind !== 'both' }); } }; sweep(A, 'a'); sweep(B, 'b');
  for (const [lane, l] of swept) {
    const plain = o => { const { id, ...x } = o.x; return J(x); }, free = s => l[s].filter(o => !o.tied), a = free('a'), b = free('b'), was = new Set(a.map(plain)), is = new Set(b.map(plain)), gone = a.filter(o => !is.has(plain(o))), come = b.filter(o => !was.has(plain(o))); if (tracks.get(lane)?.h || (!gone.length && !come.length)) continue;
    const all = come.length ? come : gone, places = all.map(({ x }) => now([x.t, x.t + x.len])), who = lane ? (Y.tracks.get(lane) || X.tracks.get(lane)).name : 'The whole song'; l.h = add({ id: `times:${lane || 'all'}`, kind: 'times', ...(lane ? { track: lane } : {}), from: places[0][0], to: places.at(-1)[1], text: `${who}, ${place(places)}: ${[...new Set(all.map(o => T.words(o.x)))].slice(0, 3).join('; ')}${come.length ? '' : ', taken away'}` });
  }
  if ((A.swing || 0) !== (B.swing || 0) && !list.some(h => h.kind === 'notes')) song('swing', `Swing ${Math.round((A.swing || 0) * 100)} to ${Math.round((B.swing || 0) * 100)} %`);
  if (!alike(A.feel || 0, B.feel || 0)) song('feel', feelText(A, B));
  const kept = B.tracks.filter(t => X.tracks.has(t.id)).map(t => t.id), first = A.tracks.filter(t => Y.tracks.has(t.id)).map(t => t.id); if (!alike(kept, first)) song('order', 'The instruments stand in another order');
  if (!list.length && !M.same(A, B)) return whole(before, B, B.patterns.some(q => X.pats.get(q.id) && X.pats.get(q.id).name !== q.name) ? 'Loops have other names' : 'Small details'); return { list, build: off => { const p = build(A, B, off, { f, row, at, la, lb, tracks, list, X, Y, bar, sa, sb, oldS, newS, home, swept, d }); return off.has('tempo') ? M.setSong(p, { bpm: before.bpm }) : p; } };
}
function withGone(f) { const out = f.now.filter(e => e !== f.tail); for (const e of f.was) if (e.kind === 'gone') { const k = f.was.indexOf(e), before = f.was[k - 1]; out.splice(before ? out.indexOf(before) + 1 : 0, 0, e); } return [...out, f.tail]; }
const whole = (A, B, text) => ({ list: [{ id: 'all', kind: 'all', text }], build: off => off.has('all') ? A : B });

function build(A, B, off, { f, row, at, la, lb, tracks, list, X, Y, bar, sa, sb, oldS, newS, home, swept }) {
  const on = h => !h || !off.has(h.id), has = id => !off.has(id), clips = [], use = (x, from) => clips.push({ ...x, from }), from = (k, a, b) => has(k) ? b : a;
  const els = f && order(f, e => on(e.h)), to = f && placed(els, bar), fits = x => !f || to.has(x.e), S = [];
  for (const { o, n, h, a, b, same, parts, tied, set, d } of tracks.values()) {
    if (h) { const s = on(h) ? n && 'b' : o && 'a'; if (s) { S.push({ t: s === 'b' ? n : o, from: s, n: s === 'b' ? n : null, o: s === 'a' ? o : null }); for (const x of s === 'b' ? b : a) use(x, s); } continue; }
    for (const x of same) use(x, 'b'); for (const x of tied || []) use(x, x.from); for (const p of parts) { const left = p.rows && [...p.rows].filter(([, k]) => !on(k)).map(([r]) => r); if (left?.length && left.length < p.rows.size) { for (const [x, y] of matched(p)) use({ ...y, blend: { p: x.c.p, left } }, 'b'); continue; } const s = p.rows ? left.length ? 'a' : 'b' : on(p.h) ? 'b' : 'a'; for (const x of p[s]) use(x, s); }
    const src = k => set.has(k) && !on(set.get(k)) ? o : n, t = { ...n }, put = (k, v) => { if (v === undefined) delete t[k]; else t[k] = v; }; for (const k of ['name', 'vol', 'pan', 'mute', 'solo', 'duck', 'rack', 'lines', 'moves', 'send', 'group', 'exact']) put(k, src(k)[k]);
    for (const k of new Set([...Object.keys(o), ...Object.keys(n)])) if (!KNOWN.has(k) || KIND[k] === 'look') put(k, src('look')[k]);
    const step = (o.tr || 0) + (d && has('key') ? d : 0) + (on(set.get('tr')) ? (n.tr || 0) - (o.tr || 0) - d : 0); if (step !== (n.tr || 0)) put('tr', step ? M.shift(0, step) : o.tr === undefined ? undefined : 0);
    const strip = { ...pick(src('tone').strip, TONE), ...pick(src('comp').strip, ['comp']), ...pick(src('drive').strip, ['drive']) }; if (o.strip || n.strip) put('strip', Object.keys(strip).length ? alike(strip, n.strip) ? n.strip : strip : undefined);
    const long = o.voices.length > n.voices.length ? o : n, s = src('sound'); put('sound', s.sound); t.voices = long.voices.map((v, k) => { const r = [...set.keys()].some(q => q.startsWith('sound ')) ? src(`sound ${v.row}`) : s; return r.voices[k] || v; }); if (t.kind === 'drums') { t.rows = s.rows.length < Math.max(...t.voices.map(v => (v.row ?? 0) + 1)) ? (o.rows.length > n.rows.length ? o : n).rows : s.rows; put('hands', (t.rows === o.rows ? o : n).hands); const sounds = {}; for (const r of new Set([...Object.keys(o.sounds || {}), ...Object.keys(n.sounds || {})])) { const v = (set.has(`sound ${r}`) ? src(`sound ${r}`) : s).sounds?.[r]; if (v !== undefined) sounds[r] = v; } put('sounds', Object.keys(sounds).length ? sounds : s.sounds); } else put('sounds', s.sounds);
    S.push({ t, o, n, from: src('fx') === n && !(f && !els.some(e => e.kind !== 'gone' && e.h) && row.every(e => e.kind !== 'gone' || els.includes(e))) ? 'b' : 'a', least: s.voices.length });
  }
  const both = new Map(), names = new Set(), out = []; let blocks = clips.filter(fits);
  if (f) blocks = blocks.map(x => { const t = Math.max(round(x.c.t - at.get(x.e) + to.get(x.e)), 0); return t === x.c.t ? x : { ...x, c: { ...x.c, t } }; });
  for (const x of blocks) { if (x.blend) continue; const m = both.get(x.c.p) || both.set(x.c.p, {}).get(x.c.p); m[x.from] = true; }
  const pats = new Map(), twin = id => { const u = both.get(id), p = X.pats.get(id), q = Y.pats.get(id); return u.a && u.b && p !== q && !alike(p, q); }, taken = new Set([...X.pats.keys(), ...Y.pats.keys()]), other = new Map(), blends = new Map(), fresh = id => { let n = longId(`${id}~b`), k = 2; while (taken.has(n)) n = longId(`${id}~b${k++}`); taken.add(n); return n; };
  const blended = ({ c, blend: { p, left } }) => { const key = J([c.p, p, left]); if (!blends.has(key)) { const y = Y.pats.get(c.p), t = Y.tracks.get(y.track), old = n => left.includes(rowIn(t, n)), notes = y.notes.filter(n => !old(n)), used = new Set(notes.map(n => n.i)); let i = Math.max(0, ...y.notes.map(n => n.i || 0)); for (const n of X.pats.get(p).notes.filter(old)) { const m = used.has(n.i) ? { ...n, i: ++i } : n; used.add(m.i); notes.push(m); } const id = fresh(c.p); blends.set(key, id); pats.set(id, { ...y, id, notes: notes.sort((a, b) => a.t - b.t || a.n - b.n) }); } return blends.get(key); };
  for (const x of blocks) { let { c } = x; const side_ = x.from === 'a' ? X : Y; let pid = x.blend ? blended(x) : c.p; if (x.from === 'a' && twin(c.p)) { if (!other.has(c.p)) { let id = longId(`${c.p}~b`), k = 2; while (taken.has(id)) id = longId(`${c.p}~b${k++}`); taken.add(id); other.set(c.p, id); } pid = other.get(c.p); } if (!pats.has(pid)) pats.set(pid, pid === c.p ? side_.pats.get(c.p) : { ...side_.pats.get(c.p), id: pid }); if (pid !== c.p) c = { ...c, p: pid }; let id = c.id, k = 1; while (names.has(id)) id = longId(`${c.id}~m${k++}`); names.add(id); out.push(id === c.id ? c : { ...c, id }); }
  const there = new Set(S.map(s => s.t.id)), patterns = []; for (const [x, l] of [[Y, B.patterns], [X, A.patterns]]) for (const q of l) { if (pats.has(q.id)) { patterns.push(pats.get(q.id)); pats.delete(q.id); } else if (!x.uses.get(q.id).length && there.has(q.track) && !patterns.some(o => o.id === q.id)) patterns.push(q); } patterns.push(...pats.values());
  const top = new Map(), P = new Map(patterns.map(q => [q.id, q])), most = (id, k, v) => { const m = top.get(id) || top.set(id, { x: -1, u: -1 }).get(id); m[k] = Math.max(m[k], v); }; for (const q of patterns) for (const n of q.notes) most(q.track, 'x', n.x || 0); for (const c of out) for (const u of c.bus || []) most(P.get(c.p).track, 'u', u);
  const move = l => f ? l.map(w => shifted(w, at, to, bar)).filter(Boolean) : l, lost = (w, s) => row.some(e => e.kind === (s === 'b' ? 'gone' : 'new') && M.within({ t: w[0], len: w[1] - w[0] }, at.get(e), at.get(e) + e.len * bar, bar));
  const kits = S.map(({ t, o, n, from: s, least }) => {
    const m = top.get(t.id) || { x: -1, u: -1 }, r = { ...t }; if (o && n && r.voices.length > least) r.voices = r.voices.slice(0, Math.max(least, m.x + 1)); const one = o && n ? (s === 'b' ? n : o) : t, two = o && n ? (s === 'b' ? o : n) : null, long = two && two.fx.length > one.fx.length ? two : one, len = Math.min(long.fx.length, Math.max(one.fx.length, m.u + 1));
    if (f || long !== one || one !== n) r.fx = long.fx.slice(0, len).map((u, k) => { const v = one.fx[k] || u, own = one.fx[k] ? s : s === 'b' ? 'a' : 'b', l = own === 'b' ? lb : la; if (!v.on || !f) return v; const w = l.on(v), extra = two?.fx[k]?.on && one.fx[k] ? (own === 'b' ? la : lb).on(two.fx[k]).filter(q => lost(q, own)) : []; return { ...v, on: [...new Map(move([...w, ...extra]).map(q => [J(q), q])).values()].sort((x, y) => x[0] - y[0]) }; }); if (r.duck && !there.has(r.duck.by)) { const d = [n, o].find(k => k?.duck && there.has(k.duck.by))?.duck; if (d) r.duck = d; else delete r.duck; } return r;
  });
  const own = new Map(kits.map(t => [t.id, t])), seq = (has('order') ? B : A).tracks.map(t => t.id).filter(id => own.has(id)); for (const src of [A, B]) src.tracks.forEach((t, k) => { if (!own.has(t.id) || seq.includes(t.id)) return; let j = k - 1; while (j >= 0 && !seq.includes(src.tracks[j].id)) j--; seq.splice(j < 0 ? 0 : seq.indexOf(src.tracks[j].id) + 1, 0, t.id); });
  let sections; const named = (key, s) => { const o = oldS.get(key); return o && newS.has(key) && !has(`name:${key}`) ? { ...o, t: s.t, len: s.len, ...(s.m ? { m: s.m } : {}) } : s; };
  if (!f) sections = (has('marks') ? sb : sa).map(({ s, key }) => named(key, has('marks') || !newS.has(key) ? s : { ...newS.get(key), t: s.t, len: s.len }));
  else {
    const spot = (l, s, k) => { const e = home(l, s.t, k); return e && to.has(e) ? round(to.get(e) + s.t - e[k] * bar) : null; }, all = [], after = l => new Map(l.map((k, i) => [k.key, { next: l[i + 1]?.key, len: k.s.len, gap: l[i + 1] ? l[i + 1].s.t - k.s.t : k.s.len }])), oldNext = after(sa), newNext = after(sb);
    for (const key of new Set([...sa, ...sb].map(k => k.key))) { const o = oldS.get(key), s = newS.get(key), x = o ? spot(f.was, o, 'a') : null, y = s ? spot(f.now, s, 'b') : null, bothBars = s && home(f.now, s.t, 'b')?.kind === 'both', oldBars = o && home(f.was, o.t, 'a')?.kind === 'both'; let t; if (o && s) t = x !== null && (!oldBars || !has('marks')) ? x : y ?? x; else if (s) t = bothBars && !has('marks') ? null : y; else t = oldBars && has('marks') ? null : x; if (t !== null && t !== undefined) all.push({ key, s: named(key, { ...(s || o), t }), t, only: s ? 1 : 0 }); }
    all.sort((x, y) => x.t - y.t || x.only - y.only); const end = to.get(f.tail); sections = all.flatMap((k, i) => { const next = all[i + 1]?.t ?? end, like = [newNext, oldNext].map(m => m.get(k.key)).filter(x => x && x.next === all[i + 1]?.key), own = like.find(x => Math.abs(x.gap - next + k.t) < EPS), len = round(own ? own.len : next - k.t);   // up to the next one, unless the songs themselves have it otherwise
      return len > EPS ? [{ ...k.s, len }] : []; }); if (!sections.length) sections = [{ ...(sa[0].s), t: 0, len: Math.max(end, bar) }];
  }
  const p = { ...B, tracks: seq.map(id => own.get(id)), patterns, clips: inOrder(out), sections, scale: { ...A.scale, ...B.scale } }, song = from; p.key = song('key', A.key, B.key); p.master = song('master', A.master, B.master);
  const field = (k, v) => { if (v === undefined) delete p[k]; else p[k] = v; }; field('brain', song('brain', A.brain, B.brain)); field('groups', song('groups', A.groups, B.groups));
  // the notes themselves were moved, this number only says by how much: it goes with them
  const swings = list.some(h => h.id === 'swing') ? has('swing') : list.some(h => h.kind === 'notes' && on(h)); field('swing', (swings ? B : A).swing); field('feel', (has('feel') ? B : A).feel); if (!has('song')) for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (!SONG.has(k)) field(k, A[k]);
  if (A.mix || B.mix) { const m = {}; for (const k of new Set([...Object.keys(A.mix || {}), ...Object.keys(B.mix || {})])) { const v = (has(`mix:${k}`) ? B : A).mix?.[k]; if (v !== undefined) m[k] = v; } field('mix', Object.keys(m).length || (B.mix && !Object.keys(B.mix).length) ? m : undefined); }
  if (A.brain?.finish || B.brain?.finish) { const finish = (alike(p.mix, A.mix) && !alike(A.mix, B.mix) ? A : B).brain?.finish, brain = { ...noted(p), ...(finish ? { finish } : {}) }; field('brain', Object.keys(brain).length ? brain : undefined); }
  const need = new Set(p.tracks.flatMap(t => t.voices.flatMap(v => v.layers.filter(l => l.y[0] === '*').map(l => l.y.slice(1))))), samples = {}; for (const k of new Set([...Object.keys(A.samples), ...Object.keys(B.samples)])) { const a = A.samples[k], b = B.samples[k]; if (a && b) samples[k] = has('samples') || uncut(a, b) ? b : a; else if (need.has(k)) samples[k] = a || b; } p.samples = samples;
  const last = p.clips.reduce((m, c) => Math.max(m, c.t + c.len), 0), cover = Math.ceil(last / bar - EPS) * bar; if (!f) p.length = A.length === B.length ? A.length : Math.max(Math.min(A.length, B.length), cover); else { const x = A.length - f.tail.a * bar, y = B.length - f.tail.b * bar, end = to.get(f.tail); p.length = Math.max(round(end + (Math.abs(x - y) < EPS ? x : Math.max(Math.min(x, y), 0))), bar, Math.abs(x - y) < EPS ? 0 : cover); }
  const times = [], used = new Set(); for (const [lane, l] of swept) {
    const own = S.find(k => k.t.id === lane), tr = tracks.get(lane); if (lane && !own) continue; const s = tr?.h ? own.from : on(l.h) ? 'b' : 'a', list = tr?.h ? l[s] : [...l[s].filter(o => !o.tied), ...l.a.filter(o => o.tied), ...l.b.filter(o => o.tied)];
    for (const { x, e } of list) { if (e && !to.has(e)) continue; let id = x.id, k = 2; while (used.has(id)) id = longId(`${x.id}~m${k++}`); used.add(id); times.push({ ...x, id, t: e ? Math.max(round(x.t - at.get(e) + to.get(e)), 0) : x.t }); }
  } field('times', times.length ? T.grown(times) : undefined);
  if (off.size && f) { let q = p; for (const id of [MIX, ...groupIds(p), ...p.tracks.map(t => t.id)]) for (const kind of kindsOf(id, A, B)) {
    const drawn = lineOf(A, id, kind).length || lineOf(B, id, kind).length, a = wholeLine(A, id, kind), b = wholeLine(B, id, kind), h = tracks.get(id)?.h, new_ = id === MIX ? has('mix:lines') : p.groups?.some(g => g.id === id) ? has('groups') : h ? on(h) : on(tracks.get(id)?.set?.get('lines')); if (!drawn) continue;
    const l = woven(els.map(e => { const after = e.a === undefined || (e.b !== undefined && new_); return { l: after ? b : a, from: (after ? e.b : e.a) * bar, len: e.len * bar, to: to.get(e) }; }), kind), one = [a, b].find(o => alikeUpTo(l, o, q.length)) || l; q = setLine(q, id, [A, B].some(v => !lineOf(v, id, kind).length && one === wholeLineOf(v, a, b, A)) ? [] : one, kind);
  } return M.heal(q); }
  return M.heal(p);
}

export const tracksOf = h => h.tracks || (h.track ? [h.track] : []);
// the blocks made of a voice follow from the voice (src/sing/one.js): switched off alone they would come back at once, so they are no parts, and every version put together here gets them anew
const follows = (a, b) => older(a) || older(b) ? () => false : h => (h.kind === 'notes' || h.kind === 'times') && tracksOf(h).length > 0 && tracksOf(h).every(isMade), whole_ = p => alongside(null, p);
const parts = (a, b) => { const { list } = plan(a, b), f = list.some(h => tracksOf(h).some(isMade)) ? follows(a, b) : null; return f ? list.filter(h => !f(h)) : list; };
export const hunks = (before, after) => before === after ? [] : [...parts(before, after)];
export function mixed(before, after, off) {
  const { build: make_ } = plan(before, after), list = parts(before, after), o = new Set([...off].filter(id => list.some(h => h.id === id))); return !o.size ? after : o.size === list.length ? before : whole_(make_(o));
}
export const assembled = (before, after, off) => plan(before, after).build(new Set(off));
// a loop that the change left alone, but the person has edited since: what comes back plays it as it is now
function current(into, is, like) {
  const X = index(is).pats, Y = index(like).pats, clips = index(like).clips, turned = new Set(is.clips.flatMap(c => { const o = clips.get(c.id); return o && o.p !== c.p ? [o.p, c.p] : []; })), now = new Map(into.patterns.filter(p => { const a = X.get(p.id), b = Y.get(p.id); return a && b && !turned.has(p.id) && a !== p && a.track === p.track && a.len === p.len && alike(a, b) && !alike(a, p); }).map(p => [p.id, p])); return now.size ? [is, like].map(q => ({ ...q, patterns: q.patterns.map(p => now.get(p.id) || p) })) : [is, like];
}
function carry(into, was_, will) {
  const [is, like] = current(into, was_, will);
  const own = parts(is, like).map(h => ({ h, spots: h.places || [], found: false })), p = plan(into, like, own.flatMap(o => o.spots.flat()));
  const fits = (k, { h, spots }) => k.kind === h.kind && (h.kind === 'notes' ? (h.row === undefined || k.row === undefined || h.row === k.row) && (h.tracks || [h.track]).some(t => (k.tracks || [k.track]).includes(t)) && k.places.some(([a, b]) => spots.some(([c, d]) => a < d - EPS && c < b - EPS)) : h.sort ? k.sort === h.sort && k.about === h.about : k.id === h.id);
  const off = p.list.filter(k => { let any = false; for (const o of own) if (fits(k, o)) any = o.found = true; return !any; }); return { project: off.length === p.list.length ? into : whole_(p.build(new Set(off.map(k => k.id)))), of: own.length, missed: own.filter(o => !o.found).length };
}
export function grafted(into, from, ids, { back = false, off } = {}) {
  const { list } = plan(from.before, from.after), hs = list.filter(k => ids.includes(k.id)); if (!hs.length) return { project: into, of: 0, missed: 0 }; const to = new Set(off || (back ? [] : list.map(k => k.id))), is = new Set(to); for (const h of hs) { (back ? to : is).add(h.id); (back ? is : to).delete(h.id); }
  return carry(into, mixed(from.before, from.after, is), mixed(from.before, from.after, to));
}
export const redone = (into, is, like) => carry(into, is, like);
export const graft = (into, from, hunk, how) => grafted(into, from, [hunk.id], how).project;

/** null when the songs cannot be compared bar by bar */
export function mingled(now, other, takes, edges = []) {
  const { list, build: make_ } = plan(now, other, edges); if (list.some(h => h.kind === 'all')) return null; const off = list.filter(h => !takes(h)); return off.length === list.length ? now : whole_(make_(new Set(off.map(h => h.id))));
}
