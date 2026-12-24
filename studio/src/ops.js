// What Claude can do to a song: operations with plain names and plain parameters. Each takes a project and gives the next one and a
// sentence about it for the person. An operation works as a whole or throws an Error whose words say what to write instead. Pure functions.
import * as M from './model.js';
import { LOUD, counts, fromText, likeIn, lineText, rowNamed, rowSaid, short, sounding, syllables, tail, unit, usual, len as written, level as loudness, wordsOf } from './score.js';
import { bent as bentBy, refit } from './bend.js';
import { carried, transposed } from './brain/corrections.js';
import { inKey, noteName, parseKey, stepInKey } from './theory.js';
import { heardAgain } from './sing/lines.js';
import { verse } from './words/fit.js';
import { renameRow, renameTrack, rowSettings, setRow } from './rack/steps.js';
import { rowOut } from './mixer/apart.js';

const EPS = 1e-4, NEAR = 0.03, { index, round } = M, say = text => { throw new Error(text); };
const n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`, clamp = (x, a, b) => Math.min(Math.max(x, a), b), signed = x => `${x > 0 ? '+' : ''}${short(x)}`;
const TOP = 1.6;   // the loudest that the faders of the page can show

// ---------------------------------------------------------------- places and instruments, as people name them
const low = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), bare = s => low(String(s).replace(/\([^)]*\)/g, ' '));
export const barsOf = p => Math.round(M.lengthOf(p) / p.bar);
const listed = l => l.join(', ');
/** the sections that are meant: by name ("Chorus 1"), without what stands in brackets ("Intro"), or all of a kind ("choruses") */
function sectionsNamed(p, name) {
  const w = low(name).replace(/^(the|all|every|each) (the )?/, ''), all = p.sections.map((s, i) => ({ i, full: low(s.name), base: bare(s.name) })), kind = w.replace(/^chorus$|^(.*chorus)es$|^(.*[^s])s$/, (m, a, b) => a || b || m);
  for (const fits of [s => s.full === w, s => s.base === w, s => s.base === kind || (s.base.startsWith(`${kind} `) && /^\d+( \d+)?$/.test(s.base.slice(kind.length + 1)))]) { const l = w && all.filter(fits); if (l && l.length) return l.map(s => s.i); }
  return [];
}
const apart = text => { const out = ['']; let deep = 0; for (const c of text) { if (c === '(') deep++; if (c === ')') deep--; if (c === ',' && deep <= 0) out.push(''); else out[out.length - 1] += c; } return out.flatMap(s => s.split(/\s(?:and|\+|&)\s/)).map(s => s.trim()).filter(Boolean); };
/** 'Chorus 1, bars 52-54' -> [{from, to, name?}] in beats; nothing or 'all': the whole song. A place with a name is a section with its upbeats, numbers mean exactly these bars */
export function places(p, text) {
  if (text === undefined || text === null || /^\s*(all( bars)?|everything|everywhere|(the )?((whole|entire|full) )?song)?\s*$/i.test(text)) return [{ from: 0, to: M.lengthOf(p), all: true }];
  const last = barsOf(p), section = i => { const s = p.sections[i]; return { from: s.t, to: round(s.t + s.len), name: s.name }; }, whole = sectionsNamed(p, text); if (whole.length) return whole.map(section);
  return apart(String(text)).flatMap(part => {
    const m = /^(?:bars?\s*)?(\d+)(?:\s*(?:-|–|—|to|until|through)\s*(\d+))?$/i.exec(part); if (!m) { const l = sectionsNamed(p, part); return l.length ? l.map(section) : say(`"${part.slice(0, 60)}" is neither bars ("35-38") nor a section. The sections are ${listed(p.sections.map(s => s.name))}`); }
    const a = +m[1], b = m[2] ? +m[2] : a; if (a < 1 || b < a || a > last) say(`There are no bars ${part}: the song has ${last} bars`); return [{ from: (a - 1) * p.bar, to: Math.min(b, Math.max(last, a)) * p.bar }];
  });
}
/** the instruments that are meant: by name or id, by a part of the name that only one has, or 'all' */
// an instrument may take another name in the middle of a list of operations, and the rest of the list still calls it by the old one
let before = null;
const onceCalled = (p, w) => { const t = before?.tracks.find(k => low(k.name) === w); return t && p.tracks.find(k => k.id === t.id); };
export function tracksNamed(p, names, one = false) {
  if (names === undefined || names === null || names === '' || (Array.isArray(names) && !names.length)) say(one ? 'Which instrument? Give "track"' : 'Which instruments? Give "tracks", or "all"');
  const list = (Array.isArray(names) ? names : p.tracks.some(t => low(t.name) === low(names)) ? [names] : String(names).split(/\s*,\s*/)).map(String), out = new Set();
  for (const name of list) {
    if (name[0] === '#') { const t = p.tracks.find(k => k.id === name.slice(1)); if (t) { out.add(t); continue; } }
    const w = low(name).replace(/^the /, ''); if (/^(all|everything|all (tracks|instruments))$/.test(w)) { p.tracks.forEach(t => out.add(t)); continue; }
    const lot = p.groups?.find(g => (low(g.name) === w && !p.tracks.some(t => low(t.name) === w)) || `group ${low(g.name)}` === w || `${low(g.name)} group` === w || `#${g.id}` === name); if (lot) { p.tracks.filter(t => t.group === lot.id).forEach(t => out.add(t)); continue; }
    const exact = p.tracks.find(t => t.id === name || low(t.name) === w || low(t.id) === w), part = p.tracks.filter(t => w && (` ${low(t.name)} `.includes(` ${w} `) || low(t.name).includes(w.replace(/s$/, ''))));
    const t = exact || onceCalled(p, w) || ownDrum(p, name) || (part.length === 1 ? part[0] : p.tracks.filter(k => k.role === w.replace(/s$/, '')).length === 1 ? p.tracks.find(k => k.role === w.replace(/s$/, '')) : null); if (!t && drumsNamed(p, [name])) say(`${name} is a single drum. level, mute and clear take it as it is, sound with "row"; for anything else give it a channel of its own first: {"op": "own_channel", "drum": "${name}"}, and use its new name`); if (!t) say(`${part.length > 1 ? 'More than one instrument could be' : 'There is no instrument'} "${name}". There are ${listed(p.tracks.map(k => k.name))}`);
    out.add(t);
  }
  if (one && out.size > 1) say('Only one instrument at a time here'); return [...out];
}
/** the same places in words */
export function where(p, spans) {
  if (spans.some(s => s.all)) return 'the whole song'; const bars = spans.filter(s => !s.name).map(s => { const a = Math.floor(s.from / p.bar + EPS) + 1, b = Math.max(Math.ceil(s.to / p.bar - EPS), a); return a === b ? `${a}` : `${a}–${b}`; });
  return [...spans.filter(s => s.name).map(s => s.name), ...(bars.length ? [`bar${bars.length > 1 || bars[0].includes('–') ? 's' : ''} ${listed(bars)}`] : [])].join(' and ');
}
const who = tracks => tracks.length > 3 ? n(tracks.length, 'instrument') : listed(tracks.map(t => t.name));
const heardIn = (p, l, spans) => { if (l.length < 2 || spans.some(s => s.all)) return l; const on = l.filter(t => (index(p).lanes.get(t.id) || []).some(c => spans.some(s => c.t < s.to - EPS && c.t + c.len > s.from + EPS))); return on.length ? on : l; };

/** the blocks of these instruments in a place, cut where they stick out: [project, their ids]. Muted blocks are not touched, unless they are asked for */
function inside(p, tracks, span, muted = false) {
  const own = new Set(tracks.map(t => t.id)), mine = q => q.clips.filter(c => own.has(index(q).pats.get(c.p).track) && (muted || !c.mute));
  if (span.all) return [p, mine(p).map(c => c.id)];
  if (span.name) { const q = M.cutAt(M.cutAt(p, span.from, own), span.to, own); return [q, mine(q).filter(c => M.within(c, span.from, span.to, p.bar)).map(c => c.id)]; }
  let q = p; for (const at of [span.from, span.to]) [q] = M.splitClips(q, mine(q).map(c => c.id), at); return [q, mine(q).filter(c => c.t >= span.from - EPS && c.t + c.len <= span.to + EPS).map(c => c.id)];
}

// ---------------------------------------------------------------- changing notes
const inOrder = l => [...l].sort((a, b) => a.t - b.t || a.n - b.n), nextId = q => q.notes.reduce((m, x) => Math.max(m, x.i), -1) + 1;
/** a block gets a loop of its own that holds just what the block plays, once: [project, 'round number' of a note -> its number now, length of its rounds or 0] */
function alone(p, id) {
  const x = index(p), c = x.clips.get(id), old = x.pats.get(c.p), off = c.off || 0, out = M.uniqueClips(p, [id]), at = new Map();
  if (!off && Math.abs(c.len - old.len) < EPS) { old.notes.forEach(m => at.set(`0 ${m.i}`, m.i)); return [out, at, 0]; }
  const q = index(out).pats.get(index(out).clips.get(id).p), goes = x.lanes.get(q.track).some(k => k.p === c.p && Math.abs(k.t - c.t - c.len) < EPS), end = !goes && Math.abs((off + c.len) / old.len - Math.round((off + c.len) / old.len)) * old.len > 1e-3;   // it ended inside its loop: what still sounded was cut there
  const notes = [], used = new Set(); let next = nextId(old);
  for (let k = Math.floor(off / old.len + EPS); k * old.len - off < c.len - EPS; k++) for (const m of old.notes) {
    const t = round(k * old.len - off + m.t); if (m.t > old.len - EPS || t < -EPS || t > c.len - EPS) continue; const i = used.has(m.i) ? next++ : m.i; used.add(i); at.set(`${k} ${m.i}`, i); notes.push({ ...m, i, t, l: end ? Math.max(Math.min(m.l, round(c.len - t)), 0.05) : m.l });
  }
  return [M.setClips(M.setPattern(out, q.id, { len: round(c.len), notes: inOrder(notes) }), id, k => ({ ...k, off: 0 })), at, old.len];
}
const sameNote = (m, t = m.t) => [Math.round(t * 1000), m.n, round(m.l), m.v ?? 1, m.x || 0, m.b || 0, m.w || '', m.s ? JSON.stringify(m.s) : '', m.p || 0, m.br || '', m.sp || ''].join();
/** a block whose rounds are all alike again plays a short loop several times, as before */
function reroll(p, id, len) {
  const c = index(p).clips.get(id), q = index(p).pats.get(c.p);
  for (let l = len; l < c.len - EPS; l *= 2) {
    const rounds = Array.from({ length: Math.ceil(c.len / l - EPS) }, () => []); for (const m of q.notes) { const k = Math.min(Math.floor(m.t / l + EPS), rounds.length - 1); rounds[k].push([m.t - k * l, sameNote(m, m.t - k * l)]); }
    if (rounds.every((r, k) => { const to = c.len - k * l, first = rounds[0].filter(([t]) => t < to - EPS).map(e => e[1]).sort(); return first.length === r.length && r.map(e => e[1]).sort().every((s, i) => s === first[i]); })) return M.setPattern(p, q.id, { len: round(l), notes: q.notes.filter(m => m.t < l - EPS) });
  }
  return p;
}
/** copies of loops that came to be the same are one loop again; copies that nobody plays go. `before`: the project that all this began with */
function share(p, id, before) {
  const was = index(before).pats, own = p.patterns.filter(q => q.track === id), text = q => JSON.stringify([q.len, inOrder(q.notes).map(m => sameNote(m))]), first = new Map(), to = new Map();
  if (own.every(q => was.has(q.id))) return p; for (const q of [...own].sort((a, b) => was.has(b.id) - was.has(a.id))) { const k = text(q); if (!first.has(k)) first.set(k, q.id); else if (!was.has(q.id)) to.set(q.id, first.get(k)); }
  const clips = to.size ? p.clips.map(c => to.has(c.p) ? { ...c, p: to.get(c.p) } : c) : p.clips, used = new Set(clips.map(c => c.p)); return { ...p, clips, patterns: p.patterns.filter(q => q.track !== id || was.has(q.id) || used.has(q.id)) };
}
/**
 * Change what blocks of one instrument play. `patches`: block id -> 'round number' of a note -> {dt?, n?, l?, v?, w?, s?, br?, sp?} (n: semitones to add; s: the pitch line of bend.js, null: none) or null (away);
 * `more`: block id -> new notes {t: beat of the song, n: as it sounds | row, l?, v?, w?, s?}; `wider`: block id -> [from, to] that it has to reach.
 * The same loop elsewhere stays as it is; places that end up the same share a loop. anew: blocks in which every bar was written: bars that are alike become a short loop.
 */
export function rework(p, id, patches, more = new Map(), wider = new Map(), anew = new Set()) {
  let out = p; const track = index(p).tracks.get(id), over = [];
  for (const cid of new Set([...patches.keys(), ...more.keys(), ...wider.keys()])) {
    const line = lineOf(p, cid); let at, round_; [out, at, round_] = alone(out, cid); const get = () => { const c = index(out).clips.get(cid); return [c, index(out).pats.get(c.p)]; }; let [c, q] = get();
    if (wider.has(cid)) {
      const [a, b] = wider.get(cid), d = round(Math.max(c.t - a, 0)), e = round(Math.max(b - c.t - c.len, 0)); round_ = 0;
      out = M.setClips(M.setPattern(out, q.id, { len: round(q.len + d + e), notes: q.notes.map(m => d ? { ...m, t: round(m.t + d) } : m) }), cid, k => ({ ...k, t: round(k.t - d), len: round(k.len + d + e), ...(k.w === undefined ? {} : { w: Math.max(round(k.w - d), 0) }), ...(k.e ? { e: k.e.map(o => ({ ...o, t: round(o.t + d) })) } : {}) })); [c, q] = get();
    }
    const up = (c.tr || 0) + (track.tr || 0), words = new Map(), lines = new Map();
    for (const e of more.get(cid) || []) { let i; [out, i] = M.addNote(out, q.id, { t: clamp(round(e.t - c.t), 0, q.len - 0.01), ...(e.row === undefined ? { n: e.n - up } : { row: e.row }), ...(e.l === undefined ? {} : { l: e.l }), ...(e.v === undefined ? {} : { v: e.v }) }); if (e.w || e.sp || e.br) words.set(i, { ...(e.w ? { w: e.w } : {}), ...(e.sp ? { sp: e.sp } : {}), ...(e.br ? { br: e.br } : {}) }); if (e.s) lines.set(i, e.s); }
    [c, q] = get(); const by = new Map([...(patches.get(cid) || [])].map(([k, d]) => [at.get(k), d]));
    out = M.setNotes(out, q.id, q.notes.flatMap(m => {
      const d = by.get(m.i), w = words.get(m.i); if (d === null) return []; if (!d) return [w || lines.has(m.i) ? bentBy({ ...m, ...w }, lines.get(m.i) ?? m.s) : m]; const r = { ...m };
      if (d.dt) r.t = clamp(round(m.t + d.dt), 0, round(q.len - 0.01)); if (d.n) r.n = round(m.n + d.n); if (d.l !== undefined) r.l = round(Math.max(d.l, 0.05)); if (d.v !== undefined) { r.v = round(clamp(d.v, 0.02, Math.max(2, m.v ?? 1))); if (r.v === 1) delete r.v; } if (d.w !== undefined) { if (d.w) r.w = d.w; else delete r.w; } for (const k of ['br', 'sp']) if (d[k] !== undefined) { if (d[k]) r[k] = d[k]; else delete r[k]; } return [d.s !== undefined ? bentBy(r, d.s) : d.l !== undefined ? bentBy(r, refit(r.s, m.l, r.l)) : r];
    }));
    if (round_) out = reroll(out, cid, round_); if (anew.has(cid) && index(out).clips.get(cid).len > p.bar + EPS && M.patternOf(out, cid).len > p.bar + EPS) out = reroll(out, cid, p.bar); over.push([cid, line]);
  }
  out = share(out, id, p); for (const [cid, line] of over) out = renamed(out, cid, line); return out;
}
/** the sung line that names the loop of this block, or null when the loop is called something else */
export function lineOf(p, cid) { const q = M.patternOf(p, cid), l = wordsOf(q.notes); return l && low(q.name).replace(/ /g, '') === low(l).replace(/ /g, '') ? l : null; }
/** a loop that was called after its words is called after its new words */
export function renamed(p, cid, line) { const q = line !== null && M.patternOf(p, cid), l = q && wordsOf(q.notes); return !l || l === line || low(q.name.replace(/ \(\d+\)$/, '')).replace(/ /g, '') !== low(line).replace(/ /g, '') ? p : M.setPattern(p, q.id, { name: l.slice(0, 80) }); }
/** change the notes of an instrument in these places, one by one: fn(note as sounding() gives it) -> patch, null (away) or undefined (as it is) */
function revise(p, id, spans, fn) {
  const patches = new Map(); let k = 0; for (const s of spans) for (const h of sounding(p, id, s.from, s.to)) { const d = fn(h, s); if (d === undefined) continue; if (!patches.has(h.c.id)) patches.set(h.c.id, new Map()); patches.get(h.c.id).set(`${h.k} ${h.m.i}`, d); k++; }
  return [patches.size ? rework(p, id, patches) : p, k];
}

const sign = (v, normal) => v >= normal * 1.18 ? LOUD.X : v <= normal * 0.72 ? LOUD.o : LOUD.x, middle = l => [...l].sort((a, b) => a - b)[l.length >> 1];
/**
 * These bars of an instrument get these notes: `bars` as fromText() gives it, Map bar number -> notes; an empty list is silence. add: besides what is there.
 * A note that is there already stays the one it is, with its sound and what was not said about it; a new one gets the sound of its neighbours. Notes where no
 * block is go to the block they lead into or come from, or make a new one. Returns [project, {same, changed, more, gone}].
 */
export function put(p, id, bars, { add = false } = {}) {
  const track = index(p).tracks.get(id), drums = track.kind === 'drums', over = drums ? 0 : tail(p, id), normal = drums && usual(p, id), numbers = [...bars.keys()].sort((a, b) => a - b), told = { same: 0, changed: 0, more: 0, gone: 0 };
  const patches = new Map(), more = new Map(), wider = new Map(), fresh = [], patch = (h, d) => { if (!patches.has(h.c.id)) patches.set(h.c.id, new Map()); patches.get(h.c.id).set(`${h.k} ${h.m.i}`, d); }, lane = [...(index(p).lanes.get(id) || [])].filter(c => !c.mute).sort((a, b) => a.t - b.t), runs = [];
  for (const b of numbers) { const r = runs.at(-1); if (r && r[1] === b) r[1] = b + 1; else runs.push([b, b + 1]); }
  for (const [first, end] of runs) {
    const a = (first - 1) * p.bar, z = (end - 1) * p.bar, want = numbers.filter(b => b >= first && b < end).flatMap(b => bars.get(b)).sort((x, y) => x.t - y.t), had = sounding(p, id, a, z), left = new Set(had), worded = want.some(e => e.w), told_ = s => s ? lineText(p, s, 60) : '', sung = (l, t, w) => l.filter(x => Math.abs(x.t - t) < NEAR && w(x)).map(w).join(' '), pairs = new Map(), what = e => drums ? e.row : e.n;
    const same = (h, e) => drums ? sign(h.m.v ?? 1, normal(e.row)) === sign(e.v ?? 1, 1) : (e.l === undefined || written(p, h.m.l, over) === written(p, e.l, over)) && loudness(h.m) === loudness({ v: e.v });   // of two notes at one spot the one that is wholly the same
    for (const close of [same, () => true]) for (const e of want) if (!pairs.has(e)) for (const h of left) if (Math.abs(h.t - e.t) < NEAR && what(h) === what(e) && close(h, e)) { pairs.set(e, h); left.delete(h); break; }
    if (!drums) for (const e of want) if (!pairs.has(e)) { const h = [...left].filter(k => Math.abs(k.t - e.t) < NEAR).sort((x, y) => Math.abs(x.n - e.n) - Math.abs(y.n - e.n))[0]; if (h && !add) { pairs.set(e, h); left.delete(h); } }
    const levels = had.map(h => h.m.v ?? 1), here = drums || !levels.length ? undefined : middle(levels), news = [];
    for (const e of want) {
      const h = pairs.get(e), v = drums ? round((e.v ?? 1) * normal(e.row)) : e.v; if (!h) { news.push({ ...e, v: v ?? here }); told.more++; continue; } const d = {};
      if (!drums && what(h) !== e.n) d.n = e.n - h.n; if (!drums && e.l !== undefined && written(p, h.m.l, over) !== written(p, e.l, over)) d.l = e.l;
      if (drums ? sign(h.m.v ?? 1, normal(e.row)) !== sign(e.v ?? 1, 1) : v !== undefined && loudness(h.m) !== loudness({ v })) d.v = v; if (worded && (e.w || '') !== (h.m.w || '') && sung(want, e.t, x => x.w) !== sung(had, h.t, x => x.m.w)) d.w = e.w || ''; if (e.s !== undefined && told_(e.s) !== told_(h.m.s)) d.s = e.s;   // a chord has one syllable, whichever note bears it
      if (Object.keys(d).length) { patch(h, d); told.changed++; } else told.same++;
    }
    if (!add) for (const h of left) { patch(h, null); told.gone++; }
    const gaps = new Map(); for (const e of news) {
      const c = lane.find(k => k.t <= e.t + EPS && k.t + k.len > e.t + EPS); if (c) { if (!more.has(c.id)) more.set(c.id, []); more.get(c.id).push(e); continue; }
      const next = lane.find(k => k.t > e.t + EPS), prev = lane.filter(k => k.t + k.len <= e.t + EPS).at(-1), key = `${prev?.id}|${next?.id}`; if (!gaps.has(key)) gaps.set(key, { prev, next, notes: [] }); gaps.get(key).notes.push(e);
    }
    for (const { prev, next, notes } of gaps.values()) {
      const lo = prev ? prev.t + prev.len : 0, hi = next ? next.t : Infinity, near = c => (more.has(c.id) || more.set(c.id, []), more.get(c.id)), reach = (c, x, y) => { const w = wider.get(c.id) || [c.t, c.t + c.len]; wider.set(c.id, [Math.min(w[0], x), Math.max(w[1], y)]); };
      const lead = next && next.t < z - EPS ? notes.filter(e => next.t - e.t < p.bar - EPS) : [], rest = notes.filter(e => !lead.includes(e)), after = prev && lo > a + EPS ? rest.filter(e => e.t - lo < p.bar - EPS) : [], own = rest.filter(e => !after.includes(e)), down = t => Math.floor(t / unit(p) + EPS) * unit(p);
      if (lead.length) { reach(next, Math.max(down(lead[0].t), lo, ...(after.length ? [after.at(-1).t + 0.01] : [])), next.t); near(next).push(...lead); }
      if (after.length) { reach(prev, prev.t, Math.min(Math.ceil((after.at(-1).t + 0.02) / p.bar) * p.bar, lead.length ? down(lead[0].t) : hi)); near(prev).push(...after); }
      if (own.length) fresh.push({ from: Math.max(Math.floor(own[0].t / p.bar + EPS) * p.bar, lo), to: Math.min(Math.ceil((own.at(-1).t + 0.02) / p.bar) * p.bar, hi, lead.length ? down(lead[0].t) : Infinity), notes: own });
    }
  }
  const given = c => { for (let b = Math.floor(c.t / p.bar + EPS) + 1; (b - 1) * p.bar < c.t + c.len - EPS; b++) if (!bars.has(b)) return false; return true; };
  let out = rework(p, id, patches, more, wider, new Set(lane.filter(given).map(c => c.id)));
  for (const f of fresh) {   // a block where there was none
    const s = p.sections.filter(k => k.t <= f.from + EPS).at(-1), line = wordsOf(f.notes); let pid, cid; [out, pid] = M.addPattern(out, id, round(f.to - f.from), M.freeName(out, id, line ? line.slice(0, 80) : s ? s.name.replace(/ \(.*\)$/, '') : 'New loop').replace(/ \(2\)$/, '')); [out, cid] = M.addClip(out, pid, f.from); out = rework(out, id, new Map(), new Map([[cid, f.notes]]), new Map(), new Set([cid]));
  }
  return [fresh.length ? share(out, id, p) : out, told];
}

// ---------------------------------------------------------------- the operations
/** the bars of a text, and the same ones in other places ("also"): sections of the same kind, counted from their beginning */
function repeated(p, bars, also) {
  if (!also || (Array.isArray(also) && !also.length)) return [bars, []]; const first = Math.min(...bars.keys()), home = p.sections.filter(s => s.t <= (first - 1) * p.bar + EPS).at(-1) || p.sections[0], out = new Map(bars), spots = (Array.isArray(also) ? also : [also]).flatMap(t => places(p, t)).filter(s => !s.name || Math.abs(s.from - home.t) > EPS);
  for (const s of spots) {
    if (s.all) say('"also" takes sections or the first bars of other places, not the whole song'); const d = Math.round((s.from - (s.name ? home.t : (first - 1) * p.bar)) / p.bar);
    for (const [b, l] of bars) { const to = b + d; if (s.name && (to - 1) * p.bar >= s.to - EPS) continue; if (to >= 1) out.set(to, l.map(e => ({ ...e, t: round(e.t + d * p.bar) }))); }
  }
  return [out, spots];
}
const runsOf = (p, numbers) => { const out = []; for (const b of [...numbers].sort((x, y) => x - y)) { const r = out.at(-1); if (r && Math.abs(r.to - (b - 1) * p.bar) < EPS) r.to = b * p.bar; else out.push({ from: (b - 1) * p.bar, to: b * p.bar }); } return out; };
const number = (o, key, lo, hi, what) => { const v = typeof o[key] === 'string' ? parseFloat(o[key]) : o[key]; return typeof v === 'number' && v >= lo && v <= hi ? v : say(`"${key}" has to be ${what}, ${lo} to ${hi}`); };
/** "Drums: Kick" still means the kick once it has a channel of its own */
function ownDrum(p, name) { const m = /^(.+?)\s*:\s*(.+)$/.exec(name), kit = m && p.tracks.find(t => t.kind === 'drums' && low(t.name) === low(m[1])); const row = kit ? rowNamed(kit, m[2]) : -1; return kit && (row < 0 || !p.patterns.some(q => q.track === kit.id && q.notes.some(n => kit.voices[n.x || 0]?.row === row))) ? p.tracks.find(t => t.kind === 'drums' && low(t.name) === low(m[2])) : undefined; }
/** an instrument without anything that keeps it silent: its switch, its blocks, its single drums */
export function awake(p, id) {
  let q = p; const t = index(p).tracks.get(id); if (t.mute) q = M.setTrack(q, id, { mute: false }); const muted = (index(q).lanes.get(id) || []).filter(c => c.mute).map(c => c.id); if (muted.length) q = M.setClips(q, muted, { mute: false });
  if (t.kind === 'drums') t.rows.forEach((_, row) => { if (rowSettings(index(q).tracks.get(id), row).mute) q = setRow(q, id, row, { mute: false }); }); return q;
}
const plays = (p, l, spans) => spans.some(s => s.all) || l.some(t => (index(p).lanes.get(t.id) || []).some(c => spans.some(s => c.t < s.to - 1e-3 && c.t + c.len > s.from + 1e-3)));
/** single drums: "Drums: Kick", or "kick" when it is the name of no instrument. [{t, row}], or null when instruments are meant */
export function drumsNamed(p, names) {
  const list = (Array.isArray(names) ? names : String(names ?? '').split(/\s*,\s*(?![^()]*\))/)).map(String).filter(Boolean), kits = p.tracks.filter(t => t.kind === 'drums'), found = list.map(name => {
    const exact = /^#([^#]+)#(.+)$/.exec(name); if (exact) { const t = kits.find(k => k.id === exact[1]), row = t ? t.rows.indexOf(exact[2]) : -1; return row < 0 ? null : { t, row }; }
    const m = /^(.+?)\s*[:/>]\s*(.+)$/.exec(name); if (m) { if (ownDrum(p, name)) return null; let t; try { [t] = tracksNamed(p, m[1], true); } catch { return null; } if (t.kind !== 'drums') return null; const row = rowNamed(t, m[2]); return row < 0 ? say(`${t.name} has no "${m[2]}". It has ${listed(t.rows)}`) : { t, row }; }
    if (/^(?:the )?(?:all|everything|everybody|all (?:tracks|instruments)|whole song|mix)$/.test(low(name)) || p.groups?.some(g => low(g.name) === low(name))) return null; if (p.tracks.some(t => t.id === name || t.role === low(name).replace(/s$/, '') || low(t.name) === low(name) || (t.kind !== 'drums' && ` ${low(t.name)} `.includes(` ${low(name)} `)))) return null; const own = kits.map(t => ({ t, row: rowSaid(t, name) })).filter(r => r.row >= 0), main = own.filter(r => r.t.role !== 'fx'); if ((main.length ? main : own).length === 1) return (main.length ? main : own)[0]; const kit = kits.find(t => t.role !== 'fx'), many = kit && /s$/.test(low(name)) ? kit.rows.map((r, row) => ({ t: kit, row })).filter(({ row }) => ` ${low(kit.rows[row])} `.includes(` ${low(name).replace(/s$/, '')} `)) : []; return many.length ? many : null;   // "hats": the closed and the open one
  });
  if (!found.some(Boolean)) return null; return found.every(Boolean) ? found.flat() : say('Single drums and whole instruments in one operation: use one for each');
}
const drums = l => listed(l.map(({ t, row }) => `${t.rows[row]} (${t.name})`));
/** The same bars also stand in other places, and were left there as they were: who mends a wrong note wants to know. For Claude only */
function elsewhere(p, q, t, list) {
  const text = (r, b) => sounding(r, t.id, (b - 1) * r.bar, b * r.bar).map(h => `${(h.t % r.bar).toFixed(2)} ${h.row ?? h.n} ${h.m.l}`).join(), changed = new Set(list), was = new Map(); for (const b of list) { const x = text(p, b); if (x && x !== text(q, b)) was.set(x, b); } if (!was.size || was.size > 2) return '';
  const l = []; for (let b = 1; b <= barsOf(p); b++) if (!changed.has(b) && was.has(text(p, b))) l.push(b); return l.length && l.length <= 12 ? `What stood there before still stands in ${l.length > 1 ? 'bars' : 'bar'} ${l.join(', ')}: change that too if it was a mistake` : '';
}
function lostRows(p, q, t, list) { const count = r => { const n = new Map(); for (const b of list) for (const h of sounding(r, t.id, (b - 1) * r.bar, b * r.bar)) { const row = t.rows[h.row]; n.set(row, (n.get(row) || 0) + 1); } return n; }, a = count(p), b = count(q), l = [...a].filter(([r, k]) => k > (b.get(r) || 0)).map(([r, k]) => `${r} ${k - (b.get(r) || 0)}`); return l.length ? ` (fewer: ${l.join(', ')})` : ''; }
/** a change to the hits of single drums in some bars */
function hitsOf(p, l, spans, fn) { let q = p, k = 0; for (const { t, row } of l) { let n_; [q, n_] = revise(q, t.id, spans, h => h.row === row ? fn(h) : undefined); k += n_; } if (!k) say(`${drums(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`); return q; }
const melodic = (p, names) => { const l = tracksNamed(p, names), k = l.filter(t => t.kind === 'notes'), sung = l.filter(t => t.kind === 'audio'); if (!k.length && sung.length) say(`${who(sung)} ${sung.length > 1 ? 'are recordings' : 'is a recording'}: no operation changes its pitch. "press" does: "move voice" for higher or lower, "fix voice" for in tune`); return k.length ? k : say(`${who(l)} ${l.length > 1 ? 'have' : 'has'} hits, not notes: change the hits with "write"`); };
const one = (p, name) => { const l = sectionsNamed(p, name ?? say('Which section? Give "section"')); return l.length === 1 ? l[0] : say(l.length ? `More than one section could be "${name}": ${listed(l.map(i => p.sections[i].name))}` : `There is no section "${name}". The sections are ${listed(p.sections.map(s => s.name))}`); };
export const bars = o => o.bars ?? o.section;
const times = (d, p) => `${short(Math.abs(d) / unit(p))} ${Math.abs(d) / unit(p) === 1 ? 'count' : 'counts'}`;
/** decibels for people: what a change of level feels like */
const louder = db => `${short(Math.abs(db))} dB ${db > 0 ? 'louder' : 'quieter'}`;
const noise = k => { const x = Math.sin(k * 12.9898 + 4.1414) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };   // the same every time
const KEYS = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] };

export const OPS = {
  write(p, o) {
    const [t] = tracksNamed(p, o.track ?? o.tracks, true); if (t.kind === 'audio') say(`${t.name} is a recording: it has no notes to write. Write them on another instrument`); if (typeof o.notes !== 'string') say('"notes" has to be text, one line per bar: "35: 1 E4 1, 2 G#4 .5"'); const { bars: own, wrong } = fromText(p, t.id, o.notes); if (t.kind === 'drums') { const mute_ = [...new Set([...own.values()].flat().map(e => e.row))].filter(r => r !== undefined && !t.voices.some(v => (v.row ?? 0) === r)); if (mute_.length) say(`${listed(mute_.map(r => t.rows[r]))} in ${t.name} ${mute_.length > 1 ? 'have' : 'has'} no sound yet. There ${t.rows.length - mute_.length > 1 ? 'are' : 'is'} ${listed(t.rows.filter((_, r) => t.voices.some(v => (v.row ?? 0) === r)))}; or make a new instrument with add_track`); }
    if (wrong.length) say(`Not written: ${wrong.join('; ')}. Every line begins with its bars: "35: 1 E4 1"`);
    if (bars(o) !== undefined) { const at = places(p, bars(o)), out = [...own.keys()].filter(b => !at.some(s => (b - 1) * p.bar < s.to - EPS && b * p.bar > s.from + EPS)); if (out.length) say(`"bars" says ${where(p, at)}, but the notes are for bar${out.length > 1 ? 's' : ''} ${out.slice(0, 8).join(', ')}. The bars at the beginning of each line of the notes count: leave "bars" out or make both the same`); }
    const last = barsOf(p) + 16; if (Math.max(...own.keys()) > last) say(`Bar ${Math.max(...own.keys())} lies far behind the end: the song has ${barsOf(p)} bars`); const [all, spots] = repeated(p, own, o.also), [q, k] = put(p, t.id, all, { add: Boolean(o.add) }), one_ = t.kind === 'drums' ? 'hit' : 'note';
    const left = elsewhere(p, q, t, [...all.keys()]);
    const parts = [k.changed && `${n(k.changed, one_)} changed`, k.more && `${k.more} new`, k.gone && `${k.gone} gone${t.kind === 'drums' ? lostRows(p, q, t, [...all.keys()]) : ''}`].filter(Boolean); return { p: q, text: `${t.name}, ${where(p, runsOf(p, own.keys()))}: ${parts.length ? parts.join(', ') : 'nothing changed'}${spots.length ? ` (also ${where(p, spots)})` : ''}`, more: t.kind === 'drums' ? '' : left, plain: `${t.name}, ${where(p, runsOf(p, own.keys()))}: ${!parts.length ? 'nothing changed' : !k.changed && !k.gone ? ([...own.keys()].some(b => sounding(p, t.id, (b - 1) * p.bar, b * p.bar).length) ? (t.kind === 'drums' ? 'more hits' : 'more notes') : 'plays here now') : !k.more && !k.changed ? ([...own.keys()].some(b => sounding(q, t.id, (b - 1) * p.bar, b * p.bar).length) ? (t.kind === 'drums' ? 'fewer hits' : 'fewer notes') : 'silent now') : k.changed + k.gone > 0.5 * (k.same + k.changed + k.gone) ? (t.kind === 'drums' ? 'another beat' : 'new notes') : (t.kind === 'drums' ? 'some hits different' : 'some notes different')}${t.kind === 'drums' && k.gone ? lostRows(p, q, t, [...all.keys()]) : ''}`, spans: runsOf(p, all.keys()) };
  },
  words(p, o) {
    const [t] = tracksNamed(p, o.track ?? o.tracks ?? p.tracks.find(k => k.role === 'vocal')?.name, true), spans = places(p, bars(o) ?? say('Which bars? Give "bars"')), syl = syllables(o.text ?? say('Give the new words as "text"')); if (t.kind === 'drums') say(`${t.name} has hits, not sung notes`);
    const own = spans.flatMap(s => sounding(p, t.id, s.from, s.to)), line = own.filter((h, i) => !i || h.t - own[i - 1].t > NEAR); if (!line.length) say(`${t.name} has no notes in ${where(p, spans)}. Write some first, or name the instrument that sings with "track"`); if (line.length !== syl.length) { const r = verse(p, t.id, spans, String(o.text)), more = (Array.isArray(o.also) ? o.also : o.also ? [o.also] : []).flatMap(x => places(p, x)); let q = r.project; for (const s of more) q = verse(q, t.id, [s], String(o.text)).project; return { p: q, text: `${t.name}, ${where(p, spans)}: ${r.text}${more.length ? ` (also ${where(p, more)})` : ''}`, spans: joined([...spans, ...more].map(s => ({ from: s.from, to: s.to }))) }; }
    const map = new Map(), barsAt = b => map.get(b) || map.set(b, []).get(b); for (const s of spans) for (let b = Math.floor(s.from / p.bar + EPS) + 1; (b - 1) * p.bar < s.to - EPS; b++) barsAt(b); line.forEach((h, i) => barsAt(Math.floor(h.t / p.bar + EPS) + 1).push({ t: h.t, n: h.n, w: syl[i] }));
    for (const [b, l] of map) for (const h of sounding(p, t.id, (b - 1) * p.bar, b * p.bar)) if (!l.some(e => Math.abs(e.t - h.t) < EPS && e.n === h.n)) l.push({ t: h.t, n: h.n, ...(line.includes(h) || !h.m.w ? {} : { w: h.m.w }) });   // what is sung around it stays
    const [all, spots] = repeated(p, map, o.also), [q] = put(p, t.id, all); return { p: q, text: `${t.name}, ${where(p, spans)}: new words "${/\n|\s\/\s/.test(String(o.text)) ? String(o.text).trim().split(/\s*(?:\n|\s\/\s)\s*/).map(l => wordsOf(syllables(l).map(w => ({ w })))).join(' / ') : wordsOf(syl.map(w => ({ w })))}"${spots.length ? ` (also ${where(p, spots)})` : ''}`, spans: runsOf(p, all.keys()) };
  },
  clear(p, o) {
    const single = drumsNamed(p, o.tracks ?? o.track); if (single) { const spans = places(p, bars(o) ?? say('Which bars? Give "bars"')); return { p: hitsOf(p, single, spans, () => null), text: `${drums(single)}: silent in ${where(p, spans)}`, spans }; }
    const l = tracksNamed(p, o.tracks ?? o.track), spans = places(p, bars(o) ?? say('Which bars? Give "bars"')); let q = p, k = 0; for (const s of spans) { let ids; [q, ids] = inside(q, l, s); k += ids.length; q = M.removeClips(q, ids); }
    if (!k) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`); return { p: q, text: `${who(l)}: silent in ${where(p, spans)}`, spans };
  },
  copy(p, o) {
    const l = tracksNamed(p, o.tracks ?? o.track), from = places(p, bars(o) ?? say('What? Give the "bars" to copy')); if (from.length !== 1) say('"copy" takes one stretch of bars or one section at a time');
    const to = (Array.isArray(o.to) ? o.to : [o.to ?? say('Where to? Give "to": the bar where the copy begins, or a section')]).flatMap(t => /^\s*(bar\s*)?\d+\s*$/i.test(t) ? [{ from: (parseInt(String(t).replace(/\D+/g, ''), 10) - 1) * p.bar }] : places(p, t)), [s] = from, len = s.to - s.from; if (to.some(t => t.from > M.lengthOf(p) + 16 * p.bar || t.from < 0)) say(`The song has ${barsOf(p)} bars`);
    const [src, ids] = inside(p, l, s); if (!ids.length) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, from)}`); let q = p; const spans = to.map(t => ({ from: t.from, to: round(t.from + len), ...(t.name && s.name ? { name: t.name } : {}) }));
    for (const t of spans) { if (!o.add) { let gone; [q, gone] = inside(q, l, t); q = M.removeClips(q, gone); } const [r, made] = M.duplicateClips(src, ids, t.from - s.from), set = new Set(made); q = { ...q, clips: inOrder([...q.clips, ...r.clips.filter(c => set.has(c.id))]) }; }
    return { p: q, text: `${who(l)}: ${where(p, from)} copied to ${where(p, spans)}`, spans };
  },
  move(p, o) {
    const l = tracksNamed(p, o.tracks ?? o.track), spans = places(p, bars(o)), by = number(o, 'by', -400, 400, 'a number of counts, below 0 for earlier') * unit(p); if (!by) say('"by" is 0: nothing would move'); let q = p; const ids = []; for (const s of spans) { let k; [q, k] = inside(q, l, s); ids.push(...k); } if (!ids.length) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`);
    return { p: M.moveClips(q, ids, by), text: `${who(l)}, ${where(p, spans)}: ${times(by, p)} ${by > 0 ? 'later' : 'earlier'}`, spans: spans.map(s => ({ from: Math.max(round(s.from + Math.min(by, 0)), 0), to: round(s.to + Math.max(by, 0)) })) };
  },
  transpose(p, o) {
    const l = melodic(p, o.tracks ?? o.track), spans = places(p, bars(o)), by = number(o, 'by', -36, 36, o.in_key ? 'a number of scale steps' : 'a number of semitones'); if (!by || !Number.isInteger(by)) say('"by" has to be a whole number that is not 0'); let q = p;
    if (o.in_key) { const key = parseKey(p.key); for (const t of l) [q] = revise(q, t.id, spans, h => ({ n: stepInKey(h.n, by, key) - h.n })); }
    else if (spans.some(s => s.all)) for (const t of l) q = M.setTrack(q, t.id, { tr: M.shift(t.tr, by) }); else for (const s of spans) { let ids; [q, ids] = inside(q, l, s); q = M.transposeClips(q, ids, by); }
    if (!plays(p, l, spans)) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`);
    return { p: q, text: `${who(heardIn(p, l, spans))}, ${where(p, spans)}: ${o.in_key ? `${n(Math.abs(by), 'step')} of the key ${by > 0 ? 'up' : 'down'}` : M.step(by)}`, spans };
  },
  level(p, o) {
    if (o.to !== undefined && !drumsNamed(p, o.tracks ?? o.track)) { const db = number(o, 'to', -40, 4, 'decibels: where the fader stands, 0 is as the song was made'), l = tracksNamed(p, o.tracks ?? o.track); let q = p; for (const t of l) q = M.setTrack(q, t.id, { vol: round(10 ** (db / 20)) }); return { p: q, text: `${who(l)}: fader at ${short(db)} dB`, spans: all(p) }; }
    const single = drumsNamed(p, o.tracks ?? o.track); if (single) {
      const db = number(o, 'db', -40, 20, 'decibels, below 0 for quieter'), f = 10 ** (db / 20), spans = places(p, bars(o)), got = []; const set = (v, top) => { const y = round(clamp(v * f, 0, Math.max(top, v))); if (v > 0) got.push(20 * Math.log10(Math.max(y, 1e-4) / v)); return y; }, told = q => { const least = Math.min(...got), short_ = db > 0 && least < db - 0.15; return { p: q, text: `${drums(single)}, ${where(p, spans)}: ${louder(db)}${short_ ? ` (only ${Math.round(least * 10) / 10} dB where there is no more room)` : ''}`, spans, top: short_ }; };
      for (const { t, row } of single) if (!p.patterns.some(q => q.track === t.id && q.notes.some(h => t.voices[h.x || 0]?.row === row))) say(`${t.rows[row]} (${t.name}) plays nowhere in the song`);
      if (spans.some(s => s.all)) return told(single.reduce((q, { t, row }) => setRow(q, t.id, row, { vol: set(rowSettings(index(q).tracks.get(t.id), row).vol, TOP) }), p));
      return told(hitsOf(p, single, spans, h => ({ v: Math.max(set(h.m.v ?? 1, 2), 0.02) })));
    }
    const l = tracksNamed(p, o.tracks ?? o.track), db = number(o, 'db', -40, 20, 'decibels, below 0 for quieter'), f = 10 ** (db / 20), spans = places(p, bars(o)); let q = p; const full = new Map(), set = (v, t) => { const x = v * f, y = round(clamp(x, 0, Math.max(TOP, v))); if (x > y + 1e-3) full.set(t.name, [...(full.get(t.name) || []), 20 * Math.log10(y / v)]); return y; };
    if (spans.some(s => s.all)) for (const t of l) q = M.setTrack(q, t.id, { vol: set(t.vol ?? 1, t) }); else for (const t of l) for (const s of spans) { let ids; [q, ids] = inside(q, [t], s); q = M.setClips(q, ids, c => ({ ...c, g: set(c.g ?? 1, t) })); } const top = full.size > 0;
    const got = r => { const [a, b] = [Math.min(...r), Math.max(...r)].map(v => String(Math.abs(Math.round(v * 10) / 10))); return `${a === b ? a : `${a} to ${b}`} dB`; };
    if (!plays(p, l, spans)) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`);
    return { p: q, text: `${who(heardIn(p, l, spans))}, ${where(p, spans)}: ${louder(db)}${top ? ` (${listed([...full].map(([name, r]) => `${l.length > 1 ? `${name} ` : ''}only ${got(r)} in places that have no more room`))}: the fader ends there)` : ''}`, spans, top };
  },
  fade(p, o) {
    const l = tracksNamed(p, o.tracks ?? o.track), spans = places(p, bars(o) ?? say('Which bars? Give "bars"')), a = number({ db: 0, ...o }, 'db', -40, 12, 'decibels at the beginning'), b = number({ to_db: 0, ...o }, 'to_db', -40, 12, 'decibels at the end'); if (a === b) say('"db" (at the beginning) and "to_db" (at the end) are the same: use "level"');
    let q = p, k = 0; for (const t of l) { let j; [q, j] = revise(q, t.id, spans, (h, s) => ({ v: (h.m.v ?? 1) * 10 ** ((a + (b - a) * (h.t - s.from) / (s.to - s.from)) / 20) })); k += j; } if (!k) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`); return { p: q, text: `${who(l)}, ${where(p, spans)}: ${b > a ? 'grows' : 'dies down'} from ${signed(a)} to ${signed(b)} dB`, spans };
  },
  mute(p, o) {
    const single = drumsNamed(p, o.tracks ?? o.track); if (single) { const spans = places(p, bars(o)), on = o.on !== false; if (spans.some(s => s.all)) return { p: single.reduce((q, { t, row }) => setRow(q, t.id, row, { mute: on }), p), text: `${drums(single)}: ${on ? 'muted' : 'no longer muted'}`, spans }; if (!on) say('A single drum is silent in some bars because its hits are gone there: write them again, or copy them from a place that has them'); return { p: hitsOf(p, single, spans, () => null), text: `${drums(single)}: silent in ${where(p, spans)}`, spans }; }
    const l = tracksNamed(p, o.tracks ?? o.track), spans = places(p, bars(o)), on = o.on !== false; let q = p, k = 0;
    if (!on) { const all_ = spans.some(s => s.all); for (const t of l) { if (all_) { q = awake(q, t.id); continue; } if (!t.mute) continue; const [r, ids] = spans.reduce(([r, had], s) => { const [r2, more] = inside(r, [t], s, true); return [r2, [...had, ...more]]; }, [M.setTrack(q, t.id, { mute: false }), []]), heard = new Set(ids); q = M.setClips(r, (index(r).lanes.get(t.id) || []).filter(c => !heard.has(c.id)).map(c => c.id), { mute: true }); } if (all_) return { p: q, text: q === p ? `${who(l)}: nothing was muted` : `${who(l)}, ${where(p, spans)}: no longer muted`, spans }; }
    if (spans.some(s => s.all)) for (const t of l) q = M.setTrack(q, t.id, { mute: on }); else for (const s of spans) { let ids; [q, ids] = inside(q, l, s, !on); k += ids.length; q = M.setClips(q, ids, { mute: on }); }
    if (!k && !spans.some(s => s.all)) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`); return { p: q, text: `${who(heardIn(p, l, spans))}, ${where(p, spans)}: ${on ? 'muted' : 'no longer muted'}`, spans };
  },
  groove(p, o) {
    const l = tracksNamed(p, o.tracks ?? o.track), spans = places(p, bars(o)), get = (k, lo, hi, what) => o[k] === undefined || o[k] === null ? 0 : number(o, k, lo, hi, what), swing = get('swing', 0, 100, 'per cent'), tight = get('tighten', 0, 100, 'per cent') / 100, push = get('push', -120, 120, 'milliseconds') * p.bpm / 60000, loose = get('loosen', 0, 60, 'milliseconds') * p.bpm / 60000;
    if (!swing && !tight && !push && !loose) say('Give at least one of "swing", "tighten", "push" and "loosen"'); const g = p.bar / counts(p) / (String(o.grid) === '8' ? 2 : 4), late = g * swing / 300; let q = p, i = 0;
    const sung = l.filter(t => t.kind === 'audio'), played = l.filter(t => t.kind !== 'audio'); if (sung.length && (swing || tight || loose)) say(`${listed(sung.map(t => t.name))} ${sung.length > 1 ? 'are recordings' : 'is a recording'}: only "push" works on it here. "press" with "fix voice" puts a voice in time`);
    if (sung.length) for (const s of spans) { let ids; [q, ids] = inside(q, sung, s); if (!ids.length && !played.length) say(`${who(sung)} ${sung.length > 1 ? 'do' : 'does'} not play in ${where(p, [s])}`); q = M.moveClips(q, ids, push); }
    for (const t of played) [q] = revise(q, t.id, spans, h => { let x = h.t; if (tight) x += (Math.round(x / g) * g - x) * tight; const k = Math.floor(x / (2 * g) + EPS), f = x - k * 2 * g; if (late) x = k * 2 * g + (f < g ? f * (g + late) / g : g + late + (f - g) * (g - late) / g); x += push + noise(i++) * loose; const dt = round(x - h.t); return dt ? { dt } : undefined; });
    if (!plays(p, l, spans)) say(`${who(l)} ${l.length > 1 ? 'do' : 'does'} not play in ${where(p, spans)}`);
    return { p: q, text: `${who(l)}, ${where(p, spans)}: ${[swing && `swing ${swing} %`, tight && `${Math.round(tight * 100)} % closer to the beat`, push && `${Math.abs(o.push)} ms ${push > 0 ? 'later, laid back' : 'earlier, pushing'}`, loose && `up to ${o.loosen} ms loose`].filter(Boolean).join(', ')}`, spans };
  },
  tempo(p, o) { const v = round(number(o, 'bpm', 40, 260, 'beats per minute')); return { p: M.setSong(p, { bpm: v }), text: `Tempo ${p.bpm} to ${v} BPM`, spans: [{ from: 0, to: M.lengthOf(p), all: true }] }; },
  key(p, o) {
    const by = number(o, 'by', -12, 12, 'a number of semitones'), k = parseKey(p.key), mode = p.key.trim().replace(/^\S+\s*/, '') || 'major'; if (!by || !Number.isInteger(by)) say('"by" has to be a whole number that is not 0'); let q = p; for (const t of p.tracks) if (t.kind === 'notes') q = M.setTrack(q, t.id, { tr: M.shift(t.tr, by) });
    const name = `${KEYS[/^(minor|dorian|phrygian|harmonic minor)$/i.test(mode) ? 'minor' : 'major'][((k.tonic + by) % 12 + 12) % 12]} ${mode}`; return { p: transposed(M.setSong(q, { key: name }), by), text: `The whole song ${M.step(by)}: now in ${name} (drums and effects stay${p.tracks.some(t => t.kind === 'audio') ? ', recordings stay as they were sung' : ''})`, spans: [{ from: 0, to: M.lengthOf(p), all: true }] };
  },
  repeat_section(p, o) { const i = one(p, o.section ?? o.bars), s = p.sections[i], q = M.repeatSection(p, i); return { p: q, text: `${s.name} plays once more right after it`, spans: [{ from: s.t + s.len, to: s.t + 2 * s.len }], moved: true }; },
  remove_section(p, o) { const i = one(p, o.section ?? o.bars), s = p.sections[i]; if (p.sections.length < 2) say('It is the only section'); const at = Math.max(s.t - 4 * p.bar, 0); return { p: M.removeSection(p, i), text: `${s.name} taken out`, spans: [{ from: at, to: s.t + 4 * p.bar }], moved: true }; },
  move_section(p, o) {
    const i = one(p, o.section ?? o.bars), before = o.before !== undefined && o.before !== null, j = one(p, before ? o.before : o.after ?? say('Give the section that it goes "before" or "after"')); if (i === j) say('That is the same section'); const to = i < j ? j - (before ? 1 : 0) : j + (before ? 0 : 1); if (to === i) say(`${p.sections[i].name} is there already`); let q = p; for (let k = i; k !== to; k += Math.sign(to - k)) q = M.moveSection(q, k, Math.sign(to - k));
    const s = q.sections[to]; return { p: q, text: `${p.sections[i].name} moved ${before ? 'before' : 'after'} ${p.sections[j].name}`, spans: [{ from: s.t, to: s.t + s.len }], moved: true };
  },
  rename_section(p, o) { const i = one(p, o.section ?? o.bars), name = String(o.name ?? say('Give the new "name"')).trim().slice(0, 60) || say('Give the new "name"'), s = p.sections[i]; return { p: M.renameSection(p, i, name), text: `${s.name} is now called ${name}`, spans: [{ from: s.t, to: s.t + s.len }] }; },
  insert_bars(p, o) {
    const at = (number(o, 'at', 1, barsOf(p) + 1, 'the number that the first new bar will have') - 1) * p.bar, len = number({ count: 1, ...o }, 'count', 1, 64, 'a number of bars') * p.bar, q = M.insertTime(p, at, len), name = o.name && String(o.name).trim().slice(0, 60);
    const home = p.sections.filter(s => s.t < at - EPS).at(-1), rest = home ? round(home.t + home.len - at) : 0, news = Math.max(...p.sections.map((s, i) => s.i ?? i)) + 1, { k, m, ...plain } = home || {};
    const sections = name ? [...q.sections.map(s => rest > EPS && Math.abs(s.t - home.t) < EPS ? { ...s, len: round(at - s.t) } : s), { name, t: at, len, i: news }, ...(rest > EPS ? [{ ...plain, name: `${home.name} (2)`, t: round(at + len), len: rest, i: news + 1 }] : [])].sort((a, b) => a.t - b.t) : q.sections.map(s => home && Math.abs(s.t - home.t) < EPS ? { ...s, len: round(s.len + len) } : s); return { p: carried(p, { ...q, sections }, b => (b - 1) * p.bar >= at - EPS ? b + Math.round(len / p.bar) : b), text: `${n(Math.round(len / p.bar), 'empty bar')} at bar ${Math.round(at / p.bar) + 1}${name ? `: ${name}` : ''}`, spans: [{ from: at, to: at + len }], moved: true };
  },
  remove_bars(p, o) {
    const spans = places(p, bars(o) ?? say('Which bars? Give "bars"')).sort((a, b) => b.from - a.from); let q = p; if (spans.reduce((s, x) => s + x.to - x.from, 0) > M.lengthOf(p) - p.bar) say('Nothing would be left');
    for (const { from, to } of spans) { const len = round(to - from), left = q.sections.flatMap(s => { const e = s.t + s.len, l = round(s.len - Math.max(Math.min(e, to) - Math.max(s.t, from), 0)); return l > EPS ? [{ ...s, len: l, t: s.t >= to - EPS ? round(s.t - len) : Math.min(s.t, from) }] : []; }); q = { ...M.heal(M.removeTime(q, from, len)), sections: left.length ? left : q.sections.slice(0, 1) }; }
    const at = Math.max(spans.at(-1).from - 2 * p.bar, 0); const gone = b => spans.some(s => (b - 0.5) * p.bar > s.from && (b - 0.5) * p.bar < s.to), to = b => gone(b) ? null : b - Array.from({ length: b }, (_, k) => gone(k + 1)).filter(Boolean).length;
    return { p: carried(p, q, to), text: `${where(p, [...spans].reverse())} taken out (counted before this cut)`.replace(/^b/, 'B'), spans: [{ from: at, to: at + 4 * p.bar }], moved: true };
  },
};

/** words for Claude about operations that tools bring along: name -> line of the manual */
export const HELP = {
  write: 'write {track, notes, also?, add?, bars?}: these bars of one instrument get exactly these notes, in the notation above, each line beginning with its bars (that is enough, "bars" may be left out); everything else in the song stays. Name every bar you mean and write it completely: what you leave out of a named bar is gone, "36: -" makes it silent. A note without a level keeps the level it had at that spot, a new one gets the usual level there; 100% sets it back. also: places that get the same ("Chorus 2", or first bars). add true: on top of what is there.',
  words: 'words {bars, text, track?, also?}: new words on the sung notes there, one syllable for each note: "Mon-day, I am run-ning"; "~" behind a syllable holds it one note more. A new line or " / " between sung lines. Too many syllables split notes, too few hold them; the answer says where.',
  clear: 'clear {tracks, bars}: silent there.',
  copy: 'copy {tracks, bars, to, add?}: a stretch or section goes to another place (first bar or section, or a list of them) and replaces what these instruments play there; sung words go along.',
  move: 'move {tracks, bars, by}: earlier (minus) or later, in counts.',
  transpose: 'transpose {tracks, bars, by, in_key?}: semitones, or steps of the key with in_key true.',
  level: 'level {tracks, bars, db}: louder or quieter. level {tracks, to: db}: puts the fader there for the whole song, 0 is where it was at first.',
  fade: 'fade {tracks, bars, db, to_db}: grows or dies down, from db to to_db (0 = as it is).',
  mute: 'mute {tracks, bars, on?}: on false brings muted parts back.',
  groove: 'groove {tracks, bars, swing?: 0..100, grid?: 8 | 16, tighten?: 0..100, push?: ms (minus: ahead of the beat), loosen?: ms (5-12 is human)}: timing only.',
  tempo: 'tempo {bpm}', key: 'key {by}: the whole song up or down in semitones.',
  repeat_section: 'repeat_section {section}: once more right after it.', remove_section: 'remove_section {section}: out of the song.', move_section: 'move_section {section, before | after}', rename_section: 'rename_section {section, name}',
  insert_bars: 'insert_bars {at, count, name?}: empty bars in all instruments; at: the number of the first new bar; name: makes them a section.', remove_bars: 'remove_bars {bars}: cut out of all instruments, the song gets shorter.',
};
/** a tool adds an operation: fn(project, input, tools) -> {p, text, spans, moved?}, or say(words that tell what to write instead). help: its line in the manual, 'name {inputs}: what it does' */
// The mixer has a "move" of its own, for knobs: notes go earlier or later under a name that nobody else takes.
OPS.shift = OPS.move; HELP.shift = 'shift {tracks, bars, by}: notes earlier (minus) or later, in counts.';
export function register(name, fn, help) { OPS[name] = (p, o) => fn(p, o, KIT); HELP[name] = help; }
const all = p => [{ from: 0, to: M.lengthOf(p), all: true }], KIT = { say, number, places, tracksNamed, where, who, put, rowNamed, bars, all, clamp, signed, n, revise };

const plain = o => { const out = {}; for (const k in o) if (o[k] !== undefined && o[k] !== null && !(k === 'strip' && !Object.keys(o[k]).length)) out[k] = o[k]; return out; };
const channel = (p, o, change, text) => { const l = new Set(tracksNamed(p, o.tracks ?? o.track)); return { p: { ...p, tracks: p.tracks.map(t => l.has(t) ? plain({ ...t, ...change(t) }) : t) }, text: `${who([...l])}: ${text()}`, spans: all(p) }; };
register('pan', (p, o) => { const v = number(o, 'to', -100, 100, 'per cent, minus is left'); return channel(p, o, () => ({ pan: v / 100 || undefined }), () => v ? `${Math.abs(v)} % ${v < 0 ? 'left' : 'right'}` : 'in the middle'); }, 'pan {tracks, to: -100 (left) .. 100 (right)}');
register('eq', (p, o) => {
  const kind = String(o.kind ?? 'bell').toLowerCase().replace(/[_-]/g, ' '), cuts = { 'low cut': 'hp', 'high cut': 'lp' }, shelves = { 'low shelf': 'low', 'high shelf': 'high' }; if (kind !== 'bell' && !cuts[kind] && !shelves[kind]) say('"kind" is one of bell, low shelf, high shelf, low cut, high cut');
  const hz = number(o, 'hz', 0, 20000, 'a frequency in Hz'); if (cuts[kind]) return channel(p, o, t => ({ strip: plain({ ...t.strip, [cuts[kind]]: hz >= 10 ? hz : undefined }) }), () => hz >= 10 ? `everything ${kind === 'low cut' ? 'below' : 'above'} ${hz} Hz taken away` : `${kind} off`);
  if (hz < 10) say('"hz" has to be at least 10'); const db = number(o, 'db', -24, 18, 'decibels'), q = number({ q: 1, ...o }, 'q', 0.1, 12, 'how narrow, 1 is about an octave and a half'), text = () => `${signed(db)} dB ${kind === 'bell' ? 'around' : kind === 'low shelf' ? 'below' : 'above'} ${hz} Hz`;
  if (shelves[kind]) return channel(p, o, t => ({ strip: plain({ ...t.strip, [shelves[kind]]: db ? [hz, db] : undefined }) }), text);
  return channel(p, o, t => { const s = t.strip || {}, near = x => s[x] && Math.abs(Math.log2(s[x][0] / hz)) < 0.34, slot = near('a') ? 'a' : near('b') ? 'b' : !s.a ? 'a' : !s.b ? 'b' : Math.abs(Math.log2(s.a[0] / hz)) < Math.abs(Math.log2(s.b[0] / hz)) ? 'a' : 'b'; return { strip: plain({ ...s, [slot]: db ? [hz, db, q] : undefined }) }; }, text);
}, 'eq {tracks, kind: bell | low shelf | high shelf | low cut | high cut, hz, db?, q?}: change the tone of an instrument. hz 0 takes a cut away, db 0 a bell or shelf. Two bells per instrument; one near the same frequency is replaced.');
register('duck', (p, o) => {
  const lone = !String(o.by ?? '').includes(':') && drumsNamed(p, o.by ? [String(o.by)] : []), words = (lone?.length === 1 ? `#${lone[0].t.id}:${lone[0].t.rows[lone[0].row]}` : String(o.by ?? '')).split(':').map(s => s.trim()), db = number({ db: 6, ...o }, 'db', 0, 30, 'decibels'), ms = number({ ms: 180, ...o }, 'ms', 20, 1500, 'milliseconds'); if (!db) return channel(p, o, () => ({ duck: undefined }), () => 'makes room for nothing any more');
  const [by] = tracksNamed(p, words[0] || say('Which instrument is it to make room for? Give "by", for example "Drums: Kick"'), true), row = words[1] && by.rows ? rowNamed(by, words[1]) : undefined; if (row < 0) say(`${by.name} has no "${words[1]}". It has ${by.rows.join(', ')}`); if (tracksNamed(p, o.tracks ?? o.track).some(t => t.id === by.id)) say('An instrument cannot make room for itself');
  return channel(p, o, () => ({ duck: plain({ by: by.id, row, db, ms }) }), () => `gets ${db} dB quieter for ${ms} ms at every ${row === undefined ? `note of ${by.name}` : by.rows[row].toLowerCase()}`);
}, 'duck {tracks, by: "Drums: Kick", db: 1..30, ms: 20..1500}: instruments step back for a moment at every hit of another one. db 0 ends it.');
register('compress', (p, o) => { const a = number(o, 'amount', 0, 100, 'per cent') / 100; return channel(p, o, t => ({ strip: plain({ ...t.strip, comp: a ? [Math.round(-6 - 18 * a), round(1.5 + 4.5 * a), 10, 120, Math.round(8 * a)] : undefined }) }), () => a ? `compressed ${Math.round(a * 100)} %` : 'compressor off'); }, 'compress {tracks, amount: 0..100}: evens out loud and soft; 0 switches it off.');
register('remove_track', (p, o) => { const [t] = tracksNamed(p, o.track ?? o.tracks, true); if (p.tracks.length < 2) say('It is the only instrument'); return { p: M.removeTrack(heardAgain(p, M.index(p).lanes.get(t.id).map(c => c.id)), t.id), text: `${t.name} taken out of the song`, spans: all(p) }; }, 'remove_track {track}: takes an instrument with all its notes out of the song. To silence it, use mute.');

/** ids of the blocks of `b` that are not in `a` as they are, or play other notes */
export function changedClips(a, b) { const A = index(a), B = index(b); return b.clips.filter(c => { const o = A.clips.get(c.id); return o !== c || A.pats.get(c.p) !== B.pats.get(c.p); }).map(c => c.id); }
/** stretches that touch or overlap are one */
export function joined(spans) { const out = []; for (const s of [...spans].sort((a, b) => a.from - b.from)) { const r = out.at(-1); if (r && s.from <= r.to + EPS) r.to = Math.max(r.to, s.to); else out.push({ from: s.from, to: s.to }); } return out; }

/**
 * Carry out a list of operations one after the other; bar numbers mean the song as the one before has left it. What does not work is left out and told.
 * Returns {project, done: [{n, op, text}], failed: [{n, op, why}], spans: [{from, to}] in beats, clips: ids of the changed blocks, moved: bars have other numbers now}
 */
const known = new Map();
/** what an operation takes, read from its own help, so that both cannot differ: the names in the first braces of each "name {...}" */
function fields(name) {
  if (known.has(name)) return known.get(name); const text = HELP[name] || '', out = new Set(['op']), all_ = Object.values(HELP).join('\n'); for (const m of all_.matchAll(new RegExp(`(?:^|[^\\w])${name} ?\\{`, 'gm'))) {   // another operation's help can show a form of this one: effect {group: ...}
    let deep = 1, part = ''; const parts = []; for (let i = m.index + m[0].length; i < all_.length && deep; i++) { const c = all_[i]; if (c === '"') { const end = all_.indexOf('"', i + 1); if (end > 0) { i = end; continue; } } if ('{[('.includes(c)) deep++; if ('}])'.includes(c)) deep--; if (deep === 1 && (c === ',' || c === ';')) { parts.push(part); part = ''; } else if (deep) part += c; } parts.push(part);
    for (const x of parts) for (const w of x.split(':')[0].split('|')) { const f = /^\s*(?:or )?([a-z_]+)/.exec(w.replace(/\([^)]*\)/g, '')); if (f) out.add(f[1]); }
  }
  for (const m of text.matchAll(/(?:^|[ .])([a-z_]+)\?: /g)) out.add(m[1]); if (out.has('track') || out.has('tracks')) { out.add('track'); out.add('tracks'); } if (out.has('bars') || out.has('section')) { out.add('bars'); out.add('section'); } known.set(name, out); return out;
}
const TEXTS = new Set(['op', 'text', 'name', 'to', 'title', 'notes']), IDLE = [
  ['eq', o => /cut/i.test(o.kind) && o.db, 'a cut has no "db": use a shelf or a bell'], ['eq', o => /cut|shelf/i.test(o.kind) && o.q !== undefined, 'only a bell has a "q"'], ['time_effect', o => o.kind === 'tape_stop' && (o.strength !== undefined || o.step !== undefined), 'tape_stop has no "strength" and no "step"'],
  ['slide', o => o.kind === 'next' && o.by !== undefined, 'a slide to the next note has no "by": it goes where that note is'], ['effect', o => o.fx === 'compressor' && o.set, 'the compressor has only "amount"'], ['effect', o => o.named && (o.amount !== undefined || o.set), 'a ready setting has no "amount" and no "set"'],
  ['move_section', o => o.before !== undefined && o.after !== undefined, 'give "before" or "after", not both'], ['arrange', o => o.shape && (o.form !== undefined || o.event !== undefined), 'give "shape" or "form", not both'],
  ['', o => o.tracks !== undefined && o.track !== undefined && String(o.tracks) !== String(o.track), 'give "tracks" or "track", not both'], ['', o => o.bars !== undefined && o.section !== undefined && String(o.bars) !== String(o.section), 'give "bars" or "section", not both'],
];
/** "false" in quotes is meant as false */
const meantAs = o => { const q = { ...o }; for (const k in q) if (!TEXTS.has(k) && /^(true|false)$/i.test(q[k])) q[k] = /true/i.test(q[k]); return q; };
/** A field that an operation does not know is said, never swallowed: "eq" with "bars" would change the whole song and report "done". */
function fieldsFit(name, o) {
  for (const [op, is, why] of IDLE) if ((!op || op === name) && is(o)) say(`Nothing done: ${why}`);
  const own = fields(name), odd = Object.keys(o).filter(k => !own.has(k) && o[k] !== undefined && o[k] !== null); if (own.size < 2 || !odd.length) return; const place = odd.includes('bars') || odd.includes('section');
  const other = place && { fade: ': the bars go into "from" and "to"', rename: ': a section gets its name with "rename_section"' }[name]; if (other) say(`"${name}" takes no ${listed(odd.map(k => `"${k}"`))}${other}`);
  say(`"${name}" takes no ${listed(odd.map(k => `"${k}"`))}${place ? ': it always counts for the whole song. For some bars only, use level, mute, clear, fade or time_effect, or put those bars on an instrument of their own' : ''}. It takes ${listed([...own].filter(k => k !== 'op'))}`);
}
export function apply(project, list, { most = 60 } = {}) {
  let p = project; const done = [], failed = [], spans = []; let moved = false; const outer = before; before ||= project;
  const all = Array.isArray(list) ? list : [list]; all.slice(0, most).forEach((o, k) => {
    const name = o && typeof o === 'object' ? String(o.op ?? '') : '';
    try {
      if (!Object.hasOwn(OPS, name)) say(`There is no operation "${name.slice(0, 40)}". There are ${listed(Object.keys(OPS))}`); const q = meantAs(o); fieldsFit(name, q); const r = OPS[name](p, q); M.checked(r.p); p = r.p === project ? p : likeIn(r.p, project); done.push({ n: k + 1, op: name, text: r.text, ...(r.more ? { more: r.more } : {}), ...(r.plain ? { plain: r.plain } : {}) }); if (r.moved) { moved = true; spans.length = 0; } spans.push(...r.spans);
    } catch (e) { failed.push({ n: k + 1, op: name, why: e.message }); }
  }); before = outer; if (all.length > most) failed.push({ n: most + 1, op: 'the rest', why: `${all.length - most} operations more than fit into one list of ${most}: send them, from number ${most + 1} on, in another change` });
  return { project: p, done, failed, spans: joined(spans), clips: p === project ? [] : changedClips(project, p), moved };
}

register('own_channel', (p, o) => { let q = p; const out = []; for (const d of drumsNamed(p, o.drum) || say('Which drum? Give "drum", for example "Drums: Kick"')) { const name = d.t.rows[d.row]; if (d.t.rows.length < 2) say(`${d.t.name} has only this one`); let id; [q, id] = rowOut(q, d.t.id, d.row); out.push(`${name} has a channel of its own now: ${index(q).tracks.get(id).name}`); } return { p: q, text: out.join('; '), spans: all(p) }; }, 'own_channel {drum}: makes one drum ("Drums: Kick") an instrument of its own, for eq, effect, compress, pan or groove on it alone. level, mute and clear take "Drums: Kick" as tracks without that.');
register('rename', (p, o) => {
  const to = String(o.to ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || say('"to" is the new name'), is = (a, b) => `${a} is called ${b} now`; if (o.song) return { p: { ...p, title: to }, text: is('The song', to), spans: all(p) };
  const d = drumsNamed(p, o.track ?? o.tracks); if (d) { const [{ t, row }] = d; if (d.length > 1) say('One drum at a time'); const q = renameRow(p, t.id, row, to); return { p: q, text: is(`${t.rows[row]} (${t.name})`, index(q).tracks.get(t.id).rows[row]), spans: all(p) }; } const [t] = tracksNamed(p, o.track ?? o.tracks ?? say('What? Give "track", or "song": true'), true), q = renameTrack(p, t.id, to); return { p: q, text: is(t.name, index(q).tracks.get(t.id).name), spans: all(p) };
}, 'rename {track | song: true, to}: a new name for it.');
