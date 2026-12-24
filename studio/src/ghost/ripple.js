import { facts } from '../brain/facts.js';
import { checks } from '../brain/checks.js';
import { chordsOf } from '../brain/harmony.js';
import { parseKey } from '../brain/keys.js';
import { index, lengthOf, prepare, round, setNotes, splitClips, removeClips } from '../model.js';
import { sounding } from '../score.js';
import { EPS, mod, pc, triad } from './context.js';
import { HARMONIC, TUNE, lay, moved } from './compose.js';
import { carried as setBy } from './words.js';

const near = (a, b) => Math.abs(a - b) < 0.011, MOST = 4;

// What counts is what sounds: an edit in one loop, in a copy of it, or in a block that was cut out all look the same here.
function figures(p, id, least = 0) {
  const bars = Array.from({ length: Math.max(Math.ceil(lengthOf(p) / p.bar - 0.004), least) }, () => []); for (const s of sounding(p, id)) { const b = Math.floor(s.t / p.bar + 0.004); if (bars[b]) bars[b].push({ t: round(s.t - b * p.bar), n: s.n, l: s.m.l, x: s.m.x || 0, s }); }
  return bars.map(l => { l.sort((a, b) => a.t - b.t || a.x - b.x || a.n - b.n); return { l, key: l.map(m => `${m.t.toFixed(2)}/${m.n}/${m.x}/${m.l.toFixed(2)}`).join(' ') }; });
}
export function touched(was, now) {
  if (was.bar !== now.bar || was.tracks.length !== now.tracks.length) return []; const a = index(was), b = index(now);
  return now.tracks.filter(t => { if (t.kind !== 'notes' && t.kind !== 'drums' || t.mute || !a.tracks.has(t.id)) return false; const l = a.lanes.get(t.id), k = b.lanes.get(t.id); return l.length !== k.length || (a.tracks.get(t.id).tr || 0) !== (t.tr || 0) || k.some((c, i) => c !== l[i] && JSON.stringify(c) !== JSON.stringify(l[i]) || a.pats.get(l[i].p)?.notes !== b.pats.get(c.p).notes); }).map(t => t.id);
}

// Notes are paired by what they still have in common, so a twin keeps its own loudness and words.
function difference(was, now) {
  const old = [...was], fresh = [], pairs = [], take = (m, same) => { const i = old.findIndex(o => same(o, m)); return i < 0 ? null : old.splice(i, 1)[0]; }, tests = [(o, m) => near(o.t, m.t) && o.n === m.n && o.x === m.x && near(o.l, m.l), (o, m) => near(o.t, m.t) && o.n === m.n && o.x === m.x, (o, m) => near(o.t, m.t) && o.x === m.x, (o, m) => o.n === m.n && o.x === m.x];
  let left = now; for (const same of tests) left = left.filter(m => { const o = take(m, same); if (o) pairs.push([o, m]); return !o; }); // dragged in time and pitch at once it has neither in common with itself, and is still the same note
  if (left.length === old.length) { left.forEach((m, i) => pairs.push([old[i], m])); old.length = 0; left = []; }
  fresh.push(...left); return { gone: old, pairs: pairs.filter(([o, m]) => !tests[0](o, m)), fresh };
}
const steps = (n, key) => { const scale = [...key.pcs].map(q => mod(q - key.tonic, 12)).sort((a, b) => a - b), k = scale.indexOf(mod(n - key.tonic, 12)); return k < 0 ? null : Math.floor((n - key.tonic) / 12) * scale.length + k; };
const pitchAt = (s, key) => { const scale = [...key.pcs].map(q => mod(q - key.tonic, 12)).sort((a, b) => a - b); return key.tonic + 12 * Math.floor(s / scale.length) + scale[mod(s, scale.length)]; };
// the same figure from another step of the key: how one pitch is carried over there, or null
function carried(a, b, key) {
  if (a.length < 3 || a.length !== b.length || new Set(a.map(m => m.n)).size < 2 || a.some((m, i) => !near(m.t, b[i].t) || !near(m.l, b[i].l) || m.x !== b[i].x)) return null; const by = new Set(a.map((m, i) => b[i].n - m.n)); if (by.size === 1) { const [d] = by; return n => n + d; }
  const deg = new Set(a.map((m, i) => { const x = steps(m.n, key), y = steps(b[i].n, key); return x === null || y === null ? NaN : y - x; })), [d] = deg; if (deg.size > 1 || Number.isNaN(d)) return null; return n => { const x = steps(n, key); return x === null ? n + b[0].n - a[0].n : pitchAt(x + d, key); };
}

// where one bar of the song lies in the loop that plays there, and which part of the bar its block covers
function spot(p, id, bar) {
  const x = index(p), at = bar * p.bar, on = x.lanes.get(id).filter(c => !c.mute && c.t < at + p.bar - EPS && c.t + c.len > at + EPS); if (on.length !== 1) return null; const [c] = on, q = x.pats.get(c.p), lo = round(Math.max(c.t - at, 0)), hi = round(Math.min(c.t + c.len - at, p.bar)), start = at - c.t + (c.off || 0), from = round(start < 0 ? start : mod(start, q.len));
  return from + hi > q.len + EPS ? null : { c, q, from, lo, hi, k: `${q.id}@${from.toFixed(2)}/${lo.toFixed(2)}/${hi.toFixed(2)}`, tr: (c.tr || 0) + (x.tracks.get(id).tr || 0) };
}
// `change(notes of the bar as they sound, bar)` in all these bars: in the loop itself where it sounds nowhere else, otherwise in a block of its own. A loop is changed as it sounds in the first of its bars; where it sounds higher or lower, the change goes along
function rewrite(p, id, bars, change) {
  let q = p; const groups = new Map(), all = Math.ceil(lengthOf(p) / p.bar - 0.004), drums = index(p).tracks.get(id).kind === 'drums'; for (const b of bars) { const s = spot(p, id, b), k = s ? s.k : `alone ${b}`; groups.set(k, [...(groups.get(k) || []), { b, s }]); }
  // a loop may be changed itself only where every place that plays these beats is meant
  const heard = Array.from({ length: all }, (_, b) => spot(p, id, b)), alone = (s, l) => heard.every((o, b) => !o || o.q !== s.q || Math.abs(o.from - s.from) > p.bar - EPS || l.some(k => k.b === b)) && !index(p).lanes.get(id).some(c => c.p === s.q.id && heard.every(o => o?.c !== c));
  for (const l of groups.values()) {
    const [{ b, s }] = l, own = s && alone(s, l) && index(q).pats.get(s.q.id), there = m => m.t >= s.from + s.lo - 0.016 && m.t < s.from + s.hi - 0.016, given = own && own.notes.filter(there).map(m => ({ ...m, t: round(m.t - s.from), n: drums ? m.n : m.n + s.tr, x: m.x || 0 })), made = own && change(given, b); if (own && made.every(m => m.t >= s.lo - 0.016 && m.t < s.hi - 0.016)) {
      let i = Math.max(-1, ...own.notes.map(m => m.i));
      q = setNotes(q, own.id, [...own.notes.filter(m => !there(m)), ...made.map(({ x, ...m }) => ({ ...m, ...(x ? { x } : {}), t: round(m.t + s.from), n: drums ? m.n : m.n - s.tr, i: m.i ?? ++i }))].sort((a, z) => a.t - z.t));
    } else for (const { b: at } of l) {
      const from = at * p.bar, tr = index(p).tracks.get(id).tr || 0, given = sounding(p, id, from, from + p.bar).filter(h => h.t >= from - 0.016).map(h => ({ ...h.m, t: round(h.t - from), n: h.n, x: h.m.x || 0 })), made = change(given, at).map(({ x, ...m }) => ({ ...m, ...(x ? { x } : {}), n: drums ? m.n : m.n - tr })), g = spot(p, id, at)?.c.g;
      for (const t of [from, from + p.bar]) q = splitClips(q, index(q).lanes.get(id).map(c => c.id), t)[0]; q = removeClips(q, index(q).lanes.get(id).filter(c => c.t >= from - EPS && c.t < from + p.bar - EPS).map(c => c.id)); if (made.length) { const [r, , clip] = lay(q, id, made, from, p.bar, index(p).pats.get(spot(p, id, at)?.q.id)?.name || 'Bar'); q = g === undefined ? r : { ...r, clips: r.clips.map(c => c.id === clip ? { ...c, g } : c) }; }
    }
  }
  return prepare(q);
}
const said = l => { const a = [...l].sort((x, y) => x - y).map(b => b + 1); return a.length === 1 ? `bar ${a[0]}` : a.length < 4 ? `bars ${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : `bar ${a[0]} and ${a.length - 1} more places`; };

/** what else would change after an edit: `was` is the song before it, `now` the one after it. Only what is certain: a bar that was exactly the same, or an instrument that still plays the chord which another one has left */
export function ripples(was, now, { track = null, refused = new Set() } = {}) {
  const l = touched(was, now), ids = track ? l.filter(id => id === track) : l; if (ids.length !== 1 || !track && l.length > 1) return []; const [id] = ids, most = Math.ceil(Math.max(lengthOf(was), lengthOf(now)) / now.bar - 0.004), old = figures(was, id, most), new_ = figures(now, id, most), changed = new_.map((_, b) => b).filter(b => (old[b]?.key ?? '') !== new_[b].key); if (!changed.length) return [];
  const kinds = new Map(); for (const b of changed) { const k = `${old[b]?.key ?? ''} > ${new_[b].key}`; kinds.set(k, [...(kinds.get(k) || []), b]); } if (kinds.size > MOST) return []; const out = [...chords(was, now, id, changed, l), ...twins(now, id, old, new_, [...kinds.values()])]; return out.filter(r => !refused.has(r.id));
}
function twins(p, id, old, new_, kinds) {
  const { bar } = p, F = facts(p), key = parseKey(p.key), t = index(p).tracks.get(id), place = b => { const s = F.sections.findLast(k => k.from <= b * bar + EPS); return s ? b - Math.round(s.from / bar) : b; }, gone = new Set(kinds.flat()), out = [], seen = new Set();
  // a note that went over a bar line belongs to both bars: they are repeated together or not at all
  const list = [...gone].sort((x, y) => x - y), pairs = list.filter(b => gone.has(b + 1) && !gone.has(b - 1) && !gone.has(b + 2)), across = pairs.filter(b => new_[b].l.length + new_[b + 1].l.length === old[b].l.length + old[b + 1].l.length && new_[b].l.length !== old[b].l.length), both = new Set(across.flatMap(b => [b, b + 1]));
  for (const b of across.filter((b, i, l) => l.findIndex(o => old[o].key === old[b].key && old[o + 1].key === old[b + 1].key) === i)) {
    const change = [0, 1].map(k => difference(old[b + k].l, new_[b + k].l)), groups = new Map(); new_.forEach((f, x) => { if (gone.has(x) || gone.has(x + 1) || !new_[x + 1] || !old[b].l.length || f.key !== old[b].key || new_[x + 1].key !== old[b + 1].key) return; const s = spot(p, id, x), k = s ? s.k : `bar ${x}`; groups.set(k, [...(groups.get(k) || []), x]); });
    for (const [k, bars] of [...groups].sort(([, x], [, y]) => mod(x[0] - b, 1e4) - mod(y[0] - b, 1e4))) out.push({ id: `twin:${id}:${k}+`, kind: 'twin', tracks: [id], bars: bars.flatMap(x => [x, x + 1]), from: bars[0] * bar, to: (bars[0] + 2) * bar, text: `Same in ${said(bars)}`, make: q => [0, 1].reduce((r, n) => rewrite(r, id, bars.map(x => x + n), (given, at) => applied(given, change[n], m => m, crossing(q, id, at + (n ? -1 : 1), change[1 - n].gone))), q) });
  }
  // a bar that is exact for one of the changes must not be taken for a mere likeness to another
  for (const exact of [true, false]) for (const all of kinds) {
    const from = all.filter(b => !both.has(b)); if (!from.length) continue; const b0 = from[0], a = old[b0]; if (!a?.l.length) continue; const change = difference(a.l, new_[b0].l), plain = [b0 - 1, b0 + 1].some(b => old[b]?.key === a.key), groups = new Map();
    new_.forEach((f, b) => { if (gone.has(b) || !f.l.length) return; const same = f.key === a.key, carry = same ? n => n : t.kind === 'drums' ? null : carried(a.l, f.l, key); if (!carry) return; const s = spot(p, id, b), k = s ? s.k : `bar ${b}`, rank = same ? Math.min(...from.map(o => mod(place(o) - place(b), 8) === 0 ? 0 : mod(place(o) - place(b), 4) === 0 ? 1 : 2)) : 3, g = groups.get(k) || { bars: [], rank: 9, carry: new Map() }; g.carry.set(b, carry); if (rank < g.rank) { g.rank = rank; g.bars.unshift(b); } else g.bars.push(b); groups.set(k, g); });
    const best = Math.min(9, ...[...groups.values()].map(g => g.rank)), later = g => Math.min(...g.bars.map(b => mod(b - b0, 1e4)));
    for (const [k, g] of [...groups].filter(([, g]) => !plain || g.rank === best).sort(([, x], [, y]) => (x.rank > 2) - (y.rank > 2) || later(x) - later(y))) { if (seen.has(k) || (g.rank > 2) === exact) continue; seen.add(k); const at = Math.min(...g.bars.filter(b => g.rank > 2 || new_[b].key === a.key));
      out.push({ id: `twin:${id}:${k}`, kind: g.rank > 2 ? 'figure' : 'twin', tracks: [id], bars: g.bars, from: at * bar, to: (at + 1) * bar, text: `${g.rank > 2 ? 'Same figure' : 'Same'} in ${said(g.bars)}`, make: q => rewrite(q, id, g.bars, (given, b) => applied(given, change, g.carry.get(b))) }); }
  }
  return out;
}
// what the person set on the note that leaves the other bar for this one
function crossing(p, id, bar, gone) { const l = sounding(p, id, bar * p.bar, (bar + 1) * p.bar); return gone.map(o => setBy(l.find(h => near(h.t - bar * p.bar, o.t) && h.n === o.n)?.m || {})); }
function applied(given, { gone, pairs, fresh }, carry, brought = []) {
  const l = given.map(m => ({ ...m })), find = o => l.find(m => near(m.t, o.t) && m.n === carry(o.n) && (m.x || 0) === o.x && near(m.l, o.l)) || l.find(m => near(m.t, o.t) && (m.x || 0) === o.x); const out = new Set(gone.map(find).filter(Boolean)); for (const [o, m] of pairs) { const k = find(o); if (k) Object.assign(k, { t: m.t, l: m.l, x: m.x, n: carry(m.n) }); }
  return [...l.filter(m => !out.has(m)), ...fresh.map((m, k) => { const { i, w, br, sp, ...own } = m.s.m; return { ...own, ...brought[k], t: m.t, n: carry(m.n), l: m.l, x: m.x }; })];
}

const share = (l, a, z, root) => { let all = 0, on = 0; for (const m of l) { const d = Math.min(m.t + m.l, z) - Math.max(m.t, a); if (d <= 0) continue; all += d; if (pc(m.n) === root) on += d; } return all ? on / all : 0; };
const spelled = (key, pcs) => [1, 2, 3, 4, 5, 6, 7].map(d => triad(key, d)).filter(c => [...c.pcs].every(q => pcs.has(q)));
function chords(was, now, id, changed, all) {
  const F = facts(now), part = F.tracks.find(t => t.id === id)?.part, key = parseKey(now.key), { bar } = now; if (part !== 'bass' && !HARMONIC.has(part)) return []; const before = figures(was, id, changed.at(-1) + 1), after = figures(now, id, changed.at(-1) + 1), old = chordsOf(was), jobs = new Map(), others = F.tracks.filter(t => t.id !== id && !t.mute && t.kind === 'notes' && (HARMONIC.has(t.part) || t.part === 'bass'));
  for (const b of changed) {
    const spans = old.filter(c => c.name && c.at < (b + 1) * bar - EPS && c.at + c.len > b * bar + EPS).map(c => ({ c, a: Math.max(c.at - b * bar, 0), z: Math.min(c.at + c.len - b * bar, bar) })), next = spans.map(({ c, a, z }) => {
      if (part === 'bass') { if (share(before[b].l, a, z, c.root) < 0.5) return null; const first = after[b].l.find(m => m.t >= a - EPS && m.t < z - EPS), of = k => share(after[b].l, a, z, k.root) + (first && pc(first.n) === k.root ? 0.01 : 0), to = [1, 2, 3, 4, 5, 6, 7].map(d => triad(key, d)).sort((x, y) => of(y) - of(x))[0]; return to.root !== c.root && of(to) > 0.5 ? to : null; }
      const set = f => new Set(f.l.filter(m => m.t < z - EPS && m.t + m.l > a + EPS).map(m => pc(m.n))), n = set(after[b]), k = spelled(key, n).filter(x => x.root !== c.root), stays = spelled(key, n).some(x => x.root === c.root); return n.size <= 4 && k.length === 1 && !stays && spelled(key, set(before[b])).some(x => x.root === c.root) ? k[0] : null; });
    if (!next.some(Boolean)) continue; const k = JSON.stringify([spans.map((s, i) => [s.a, s.z, s.c.root, next[i]?.root ?? null])]); jobs.set(k, [...(jobs.get(k) || []), { b, spans, next }]);
  }
  const out = []; for (const l of jobs.values()) {
    const [{ spans, next }] = l, at = f => t => f(spans.findLastIndex(s => s.a <= t + 0.02)) || null, from = at(i => spans[Math.max(i, 0)]?.c), to = at(i => next[Math.max(i, 0)] || spans[Math.max(i, 0)]?.c), i = next.findIndex(Boolean), goal = next[i];
    const stale = others.filter(t => !all.includes(t.id) || l.some(({ b }) => figures(was, t.id, b + 1)[b].key === figures(now, t.id, b + 1)[b].key)).filter(t => { const f = figures(now, t.id, changed.at(-1) + 1); return l.some(({ b }) => f[b].l.some(m => m.t >= spans[i].a - EPS && m.t < spans[i].z - EPS && !goal.pcs.has(pc(m.n)))); }); if (!stale.length) continue;
    const bars = l.map(o => o.b), name = triadName(goal); let made = null; const make = q => {
      let r = q; for (const t of stale) { const f = figures(q, t.id, bars.at(-1) + 1); r = rewrite(r, t.id, bars.filter(b => f[b].l.length), given => moved(given, t.part, from, to, key, bar)); }
      return tuned(r, bars, spans, next, F); };
    made = make(now); if (worse(was, made, bars) > 0 || !bars.every(b => chordsOf(made).every(c => c.at >= b * bar + spans[i].z - EPS || c.at + c.len <= b * bar + spans[i].a + EPS || c.root === goal.root))) continue; const names = stale.map(t => t.name);
    out.push({ id: `chord:${id}:${bars.join()}:${goal.root}`, kind: 'chord', tracks: stale.map(t => t.id), bars, from: bars[0] * bar, to: (bars[0] + 1) * bar, text: `${names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(' and ')} follow${names.length > 1 ? '' : 's'} to ${name} in ${said(bars)}`, make: q => q === now ? made : make(q) });
  }
  return out;
}
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const triadName = c => { const [r, t, f] = [...c.pcs], third = mod(t - r, 12), fifth = mod(f - r, 12); return `${NAMES[r]}${third === 3 ? fifth === 6 ? 'dim' : 'm' : ''}`; };
const spanOf = (p, bars) => bars.map(b => [b * p.bar, (b + 1) * p.bar]);
const worse = (was, q, bars) => checks(q, spanOf(q, bars)).length - checks(was, spanOf(was, bars)).length;
// a long note of the tune that belonged to the old chord and rubs against the new one goes to its nearest note
function tuned(p, bars, spans, next, F) {
  let q = p; for (const t of F.tracks.filter(k => (TUNE.has(k.part) || k.part === 'backing') && k.kind === 'notes' && !k.mute)) { const f = figures(q, t.id, bars.at(-1) + 1), hit = b => f[b].l.some(m => off(m)); const off = m => { const i = Math.max(spans.findLastIndex(s => s.a <= m.t + 0.02), 0), to = next[i]; return to && m.l >= 0.45 && !to.pcs.has(pc(m.n)) && [...to.pcs].some(k => [1, 11].includes(mod(m.n - k, 12))) ? to : null; };
    const l = bars.filter(hit); if (l.length) q = rewrite(q, t.id, l, given => given.map(m => { const to = off(m); return to ? { ...m, n: [1, -1, 2, -2].map(d => m.n + d).find(n => to.pcs.has(pc(n))) ?? m.n } : m; })); }
  return q;
}
