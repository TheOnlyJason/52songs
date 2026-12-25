import { parseKey } from '../brain/keys.js';
import { chordsOf } from '../brain/harmony.js';
import { facts } from '../brain/facts.js';
import { addClip, addPattern, addTrack, index, removeClips, round, setNotes } from '../model.js';
import { signed } from '../maker.js';
import { standing, spotOf } from '../mixer/places.js';
import { STYLES, build } from '../rack/styles.js';
import { kindOf } from '../rack/groove.js';
import { addRow } from '../rack/steps.js';
import { sounding } from '../score.js';
import { isCompound } from '../theory.js';
import { harmonic } from '../loop/follow.js';
import { EPS, clamp, dice, isMinor, mod, near, pc, triad, weight } from './context.js';
import { carried } from './words.js';
import { alike, land, pitches, sentence } from './melody.js';
import { carry, lead } from './parts.js';

export const HARMONIC = new Set(['chords', 'pad', 'keys', 'arp', 'bass']), TUNE = new Set(['vocal', 'lead']);
const hash = s => [...String(s)].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381);

const meterOf = p => isCompound(p) ? '6/8' : p.bar === 3 ? '3/4' : p.bar === 4 ? '4/4' : null, built = new Map();
export function piece(p, style) {
  const meter = meterOf(p), turn = hash(`${p.week} turn`) % 3, key = `${style} ${turn} ${p.bpm} ${p.key} ${meter}`; if (!built.has(key)) { if (built.size > 40) built.clear(); built.set(key, build({ style, turn, bpm: p.bpm, key: p.key, meter: meter || '4/4', week: 'o000000' })); } return built.get(key);
}
const kicks = p => { const d = facts(p).drums; if (!d || d.kick === null) return []; const t = index(p).tracks.get(d.track); return sounding(p, d.track, 0, p.bar * 2).filter(s => t.voices[s.m.x || 0]?.row === d.kick).map(s => ({ t: s.t })); };
export function stylesFor(p, part) {
  const own = kicks(p), minor = isMinor(parseKey(p.key)), genre = (p.genre || '').toLowerCase(), words = genre.split(/[^a-z&]+/).filter(w => w.length > 2);
  return STYLES.filter(s => s.id !== 'empty' && meterOf(p)).map(s => {
    const far = Math.min(...[1, 2, 0.5].map(k => Math.abs(Math.log2(p.bpm * k / s.bpm)) + (k === 1 ? 0 : 0.18))), called = (s.genre || '').toLowerCase(), same = genre && called === genre ? -3 : words.some(w => called.includes(w)) ? -1 : 0, mood = /minor/.test(s.key) === minor ? 0 : 0.12; let cost = far + same + mood;
    if (own.length && part !== 'drums') cost += (1 - alike(own, kicks(piece(p, s.id)))) * 0.35; if ((isCompound(p) || p.bar === 3) && !/ballad|folk|lo-?fi|r&b/.test(s.genre || '')) cost += 0.6; cost += hash(`${p.week} ${s.id}`) % 100 / 100 * 0.12; return { id: s.id, name: s.name, genre: s.genre, cost };
  }).sort((a, b) => a.cost - b.cost);
}

// A new song says C minor before anybody has played a note, so the notes decide when they do not fit.
export function keyFor(p) {
  const F = facts(p), h = Array(12).fill(0), said = parseKey(p.key); let all = 0, first = null, last = null, low = Infinity; for (const t of F.tracks) if (!t.mute && t.kind === 'notes' && (TUNE.has(t.part) || HARMONIC.has(t.part))) for (const s of sounding(p, t.id)) { const w = Math.min(s.m.l, 2) + 0.2; h[pc(s.n)] += w; all += w; if (!first || s.t < first.t || s.t === first.t && s.n < first.n) first = s; if (!last || s.t > last.t || s.t === last.t && s.n < last.n) last = s; low = Math.min(low, s.n); }
  const out = k => h.reduce((a, w, q) => a + (k.pcs.has(q) ? 0 : w), 0) / all; if (!all || out(said) <= 0.1) return null; let top = null; for (const mode of ['major', 'minor']) for (const n of mode === 'major' ? ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] : ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']) { const k = parseKey(`${n} ${mode}`), fifth = mod(k.tonic + 7, 12), s = -out(k) * 4 + h[k.tonic] / all * 1.2 + h[fifth] / all * 0.5 + (pc(last.n) === k.tonic ? 0.5 : 0) + (pc(first.n) === k.tonic ? 0.35 : pc(first.n) === fifth ? 0.1 : 0) + (h[mod(k.tonic + (mode === 'major' ? 4 : 3), 12)] ? 0.1 : 0); if (!top || s > top.s) top = { s, name: `${n} ${mode}`, k }; }
  return out(top.k) < out(said) * 0.6 ? top.name : null;
}
const START = { major: [1, 6, 4], minor: [1, 6, 4] }, ROWS = { major: [[1, 5, 6, 4], [6, 4, 1, 5], [1, 6, 4, 5]], minor: [[1, 6, 3, 7], [1, 4, 6, 7], [6, 7, 1, 1]] };
const MOVE = { major: { 1: [4, 5, 6, 2, 3], 2: [5, 4, 1], 3: [6, 4], 4: [5, 1, 2, 6], 5: [1, 6, 4], 6: [4, 2, 5, 3, 1], 7: [1] }, minor: { 1: [6, 4, 7, 3, 5], 2: [5], 3: [7, 6, 4], 4: [7, 1, 5, 6], 5: [1, 6], 6: [7, 3, 4, 1], 7: [1, 3, 6] } };
// a tune for eighty lines asks a thousand times, always about the same song
const named = new WeakMap(), sure = p => { if (!named.has(p)) named.set(p, sureOf(p)); return named.get(p); };
function sureOf(p) {
  const own = p.tracks.filter(t => (harmonic(p, t) || t.kind === 'notes' && HARMONIC.has(facts(p).tracks.find(f => f.id === t.id)?.part)) && !t.mute), ids = new Set(own.map(t => t.id)); if (!own.length) return []; const clips = p.clips.filter(c => ids.has(index(p).pats.get(c.p).track)), pats = new Set(clips.map(c => c.p));
  return chordsOf({ ...p, tracks: own, clips, patterns: p.patterns.filter(q => pats.has(q.id)) }).filter(c => c.name && c.sure >= 0.4);
}
function told(p, from, to) { const l = sure(p).filter(c => c.at + c.len > from + EPS && c.at < to - EPS); return l.length ? l : null; }
export function harmonize(p, from, to, way = 0, end = 'open') {
  const key = parseKey(p.key), mode = isMinor(key) ? 'minor' : 'major', n = Math.round((to - from) / p.bar), F = facts(p), c = { bar: p.bar, compound: isCompound(p) }, evidence = Array.from({ length: n }, () => []);
  for (const t of p.tracks) { const part = F.tracks.find(f => f.id === t.id)?.part, w = TUNE.has(part) ? 1 : part === 'bass' ? 0.8 : HARMONIC.has(part) ? 1.2 : 0; if (!w || t.mute || t.kind !== 'notes') continue; for (const s of sounding(p, t.id, from, to)) { const b = Math.floor((s.t - from) / p.bar + 0.004); if (b >= 0 && b < n) evidence[b].push({ tune: TUNE.has(part), l: s.m.l, n: pc(s.n), w: w * Math.min(s.m.l, p.bar) * (0.35 + weight(c, s.t - from)), root: part === 'bass' && (s.t - from) % p.bar < 0.05 }); } }
  // a phrase is heard by the note it stops on: that one has to belong to its chord
  for (const i of [n - 1, (n >> 1) - 1]) { const l = evidence[i]?.filter(m => m.tune), end = l?.at(-1); if (end && end.l >= p.bar / 4) end.w *= 2.5; }
  const goal = evidence[n - 1]?.filter(m => m.tune).at(-1); if (n > 3 && goal && goal.n === key.tonic && goal.l >= p.bar / 4) end = 'home';
  if (!evidence.some(e => e.length)) return Array.from({ length: n }, (_, i) => triad(key, ROWS[mode][way % 3][i % 4]));
  const first = way ? harmonize(p, from, to, 0, end).map(k => k.degree) : [], raised = mode === 'minor' && evidence.some(e => e.some(m => m.n === mod(key.tonic + 11, 12))), five = mod(key.tonic + 7, 12), cand = [...[1, 2, 3, 4, 5, 6, 7].map(d => triad(key, d)), ...(raised ? [{ ...triad(key, 5), pcs: new Set([five, mod(five + 4, 12), mod(five + 7, 12)]) }] : [])], dim = k => mod([...k.pcs][2] - k.root, 12) === 6;
  const fits = (k, i) => { const e = evidence[i], all = e.reduce((a, m) => a + m.w, 0); let s = all ? e.reduce((a, m) => a + (k.pcs.has(m.n) ? m.w : [...k.pcs].some(q => mod(m.n - q, 12) === 1) ? -m.w * 1.5 : -m.w * 0.6), 0) / all : 0; if (e.some(m => m.root && m.n === k.root)) s += 0.9; if (dim(k)) s -= 1.2; if (!i && k.degree === START[mode][way % 3]) s += way ? 0.7 : 0.55; if (first[i] === k.degree) s -= 0.3; if (i === n - 1) s += end === 'home' ? (k.degree === 1 ? 1.2 : 0) : k.degree === 5 ? 0.45 : k.degree === (mode === 'minor' ? 7 : 4) ? 0.25 : k.degree === 1 ? -0.3 : 0; if (end === 'home' && i === n - 2) s += k.degree === 5 ? 0.35 : k.degree === 4 ? 0.2 : k.degree === 1 ? -0.3 : 0; return s; };
  const step = (a, b) => a.degree === b.degree ? -0.35 : [0.25, 0.18, 0.1, 0.02, 0][MOVE[mode][a.degree].indexOf(b.degree)] ?? -0.25; let row = cand.map(k => ({ k, s: fits(k, 0), back: null })); for (let i = 1; i < n; i++) row = cand.map(k => { const top = row.reduce((m, r) => { const s = r.s + step(r.k, k); return !m || s > m.s ? { s, r } : m; }, null); return { k, s: top.s + fits(k, i), back: top.r }; });
  let e = row.reduce((a, b) => b.s > a.s ? b : a); const out = []; while (e) { out.unshift(e.k); e = e.back; } return out;
}
export function chordsFor(p, from, to, way = 0) {
  const l = told(p, from, to), row = harmonize(p, from, to, l ? 0 : way), at = t => { const b = from + t + 0.02, c = l?.findLast(k => k.at <= b && k.at + k.len > b); return c ? { ...c, pcs: c.full || c.pcs } : row[clamp(Math.floor(t / p.bar + 0.004), 0, row.length - 1)]; }; at.told = Boolean(l); return at;
}

const ROLE = { bass: ['bass'], chords: ['chords', 'keys', 'pad'], pad: ['pad'], melody: ['lead'], drums: ['drums'] };
const used = (S, t) => { const y = new Set([...t.voices.flatMap(v => v.layers.map(la => la.y)), ...[...t.fx, ...(t.rack || [])].map(u => `fx_${u.fx}`), 'fx_studio_reverb', 'fx_studio_wide']), samples = {}; for (const k of [...y]) if (k[0] === '*') { const s = S.samples[k.slice(1)]; samples[k.slice(1)] = s; for (const x of s.players) y.add(x); } return { samples, scale: Object.fromEntries([...y].filter(k => S.scale[k]).map(k => [k, S.scale[k]])) }; };
// It comes with its place in the style's desk, but on the side that is free in this song.
function borrow(p, S, t, part = t.role) { const { id, name, role, kind, color, voices, fx, rows, send, rack, strip } = t, { pan, width, send: wet } = spotOf(part, { taken: standing(p) }), own = part === role ? rack : [...(rack || []).filter(u => u.fx !== 'studio_wide'), { i: 1 + Math.max(-1, ...(rack || []).map(u => u.i)), fx: 'studio_wide', a: { mix: width } }]; return addTrack(p, { id, name, role, kind, color, voices, fx, ...(rows ? { rows } : {}), ...(send ? { send: part === role ? send : wet } : {}), ...(own ? { rack: own } : {}), ...(strip ? { strip } : {}), ...(pan ? { pan } : {}), ...used(S, t) }); }
const strokes = l => { const out = []; for (const m of l) { const g = out.at(-1); if (g && m.t - g[0].t < 0.09) g.push(m); else out.push([m]); } return out; };

// a picked chord is one chord: moved note by note it would come out with the wrong ones
function figure(notes, was, now, lo, hi, bar) {
  const spans = new Map(); for (const m of notes) { const c = now(m.t), k = `${Math.floor(m.t / bar + 0.004)} ${c?.at ?? c?.root}`; if (!spans.has(k)) spans.set(k, []); spans.get(k).push(m); }
  return [...spans.values()].flatMap(l => { const c = now(l[0].t), v = [...new Set(l.map(m => m.n))].sort((a, b) => a - b).slice(0, 6), high = lead(v, was(l[0].t), c, lo - 2, hi + 2), to = high[0] < 43 ? high.map(n => n + 12) : high; return l.map(m => ({ ...m, n: to[v.indexOf(m.n)] ?? near(m.n, c?.root ?? m.n) })); });
}
// what a bass plays first under a chord tells the ear which chord it is
function rooted(source, now, notes) {
  let last, from, to; return notes.map((m, i) => { const c = now(m.t), k = c?.at ?? c; if (k !== last) { last = k; from = pc(source[i].n); to = c && pc(m.n) !== c.root ? near(m.n, c.root) - m.n : 0; if (c && m.n + to < 26) to += 12; } return to && pc(source[i].n) === from ? { ...m, n: m.n + to } : m; });
}
export function moved(notes, part, was, now, key, bar = 4) {
  const l = notes.map(m => m.n), lo = Math.min(...l), hi = Math.max(...l); if (part === 'bass') return rooted(notes, now, notes.map(m => { const a = was(m.t), b = now(m.t); let n = carry(m.n, a, b, key, Math.max(lo - 3, 26), Math.max(hi, 40)); if (a && b && m.l >= 0.95 && !b.pcs.has(pc(n))) n = near(n, b.root); while (n < 26) n += 12; return { ...m, n }; }).map((m, i, all) => ({ ...m, low: Math.min(...all.filter(o => Math.floor(o.t / bar + 0.004) === Math.floor(m.t / bar + 0.004)).map(o => o.n)) })).map(({ low, ...m }) => low > 45 ? { ...m, n: m.n - 12 } : m));
  const g = strokes(notes); if (g.filter(x => x.length < 2).length > g.length * 0.6) return figure(notes, was, now, lo, hi, bar); return g.flatMap(g => { const a = was(g[0].t), b = now(g[0].t); if (!b) return g; if (g.length < 2) return g.map(m => ({ ...m, n: carry(m.n, a, b, key, lo - 2, hi + 2) })); const v = [...new Set(g.map(m => m.n))].sort((x, y) => x - y), to = lead(v, a, b, lo - 2, hi + 2), seen = new Set(); return g.map(m => ({ ...m, n: to[v.indexOf(m.n)] ?? m.n })).filter(m => !seen.has(m.n) && seen.add(m.n)); });
}
const kept = m => ({ t: round(m.t), n: m.n, l: round(m.l), ...(Math.abs((m.v ?? 1) - 1) > 1e-3 ? { v: round(m.v) } : {}), ...(m.x ? { x: m.x } : {}), ...carried(m) });
export function lay(p, track, notes, from, len, name) { let id; [p, id] = addPattern(p, track, round(len), name); p = setNotes(p, id, notes.map((m, i) => ({ ...kept(m), i }))); const [q, clip] = addClip(p, id, from); return [q, id, clip]; }

export function addPart(p, part, { from, to, way = 0, look = null }) {
  const list = stylesFor(p, part).sort((a, b) => (b.id === look) - (a.id === look)), has = s => piece(p, s.id).tracks.find(t => ROLE[part].includes(t.role)), able = list.filter(has); if (!able.length) return null; const style = able[look ? 0 : Math.min(way, able.length - 1)], S = piece(p, style.id), t = has(style), len = to - from, bars = Math.round(len / p.bar), key = parseKey(p.key); let q, id;
  const waiting = p.tracks.find(k => ROLE[part].includes(k.role) && !k.mute && !p.patterns.some(o => o.track === k.id && o.notes.length)); [q, id] = waiting ? [removeClips(p, index(p).lanes.get(waiting.id).map(c => c.id)), waiting.id] : borrow(p, S, t); if (!q.genre) q = { ...q, genre: style.genre || '' };
  if (part === 'drums') { let to = new Map(t.rows.map((_, r) => [r, r])); if (waiting) [q, to] = seated(q, id, S, t); return { project: beat(q, id, S, from, len, to), track: id, style }; }
  const total = S.length, was = (l => b => l.findLast(c => c.at <= b + 0.02 && c.name) || null)(chordsOf(S)), now = chordsFor(p, from, to, way), src = sounding(S, t.id, 0, total); let notes = [];
  if (part === 'melody') notes = tune({ p, key, bars, chord: now, rhythm: Array.from({ length: bars }, (_, i) => src.filter(s => Math.floor(s.t / p.bar + 0.004) === i % Math.round(total / p.bar)).map(s => ({ t: s.t - Math.floor(s.t / p.bar + 0.004) * p.bar, l: s.m.l, v: s.m.v ?? 1 }))), centre: 71, seed: hash(p.week) + way * 101, clash: held(p, null, from) });
  else for (let k = 0; k * total < len - EPS; k++) notes.push(...moved(src.filter(s => k * total + s.t < len - EPS).map(s => ({ t: s.t, n: s.n, l: Math.min(s.m.l, len - k * total - s.t), v: s.m.v ?? 1, x: s.m.x || 0 })), part, was, b => now(k * total + b), key, p.bar).map(m => ({ ...m, t: m.t + k * total })));
  if (part !== 'melody') notes = apart(notes, p, from, len, part); const tr = index(q).tracks.get(id).tr || 0; const [laid, loop] = lay(q, id, waiting ? notes.map(({ x, ...m }) => ({ ...m, n: m.n - tr })) : notes, from, len, t.name);
  // chords that the page wrote may come home at the end of a song (arrange/build.js), those of the person may not
  return { project: part === 'melody' ? laid : { ...laid, patterns: laid.patterns.map(k => k.id === loop ? signed(k, 'studio') : k) }, track: id, style };
}
export function openings(p, tuneId, s) {
  const u = isCompound(p) ? 1 / 3 : 0.5, l = sounding(p, tuneId, s.t, s.t + s.len).filter(m => m.t >= s.t - EPS); return l.map((m, i) => { const from = Math.ceil((m.t - s.t + Math.min(m.m.l, 1)) / u - 0.01) * u, to = Math.min((l[i + 1]?.t ?? s.t + s.len) - s.t, s.len); return { from, to, room: Math.floor((to - from) / u + 0.01), u }; }).filter(o => o.room >= 2);
}
export function addAnswer(p, { sections, tuneId, way = 0 }) {
  const list = stylesFor(p, 'melody'), names = new Set(p.tracks.map(t => t.name)), able = list.filter(s => { const t = piece(p, s.id).tracks.find(t => t.role === 'lead'); return t && !names.has(t.name); }), style = able[Math.min(way, able.length - 1)]; if (!style) return null; const S = piece(p, style.id); let [q, id] = borrow(p, S, S.tracks.find(t => t.role === 'lead'), 'backing'), any = false;
  q = { ...q, tracks: q.tracks.map(t => t.id === id ? { ...t, name: names.has('Second tune') ? t.name : 'Second tune', role: 'backing', vol: round((t.vol ?? 1) * 0.7) } : t) };
  const F = facts(p); for (const s of sections) {
    const key = parseKey(F.sections.find(k => Math.abs(k.from - s.t) < EPS)?.key || p.key), l = sounding(p, tuneId, s.t, s.t + s.len).filter(m => m.t >= s.t - EPS).map(m => ({ t: m.t - s.t, l: m.m.l, n: m.n })), mean = l.reduce((a, m) => a + m.n, 0) / Math.max(l.length, 1), at = chordsFor(p, s.t, s.t + s.len), slots = [], centre = mean + (mean < 71 ? 7 : -7), c = { key, bar: p.bar, phase: 0, compound: isCompound(p), kind: 'melody', notes: [], track: { role: 'lead' } }; let turn = 0;
    // every second opening only: filled all the way it would talk over the tune instead of answering it
    openings(p, tuneId, s).forEach(({ from, to, room, u }) => { if (turn++ % 2 === way % 2) return; const n = Math.min(room, 3); for (let k = 0; k < n; k++) slots.push({ t: round(from + k * u), l: k === n - 1 ? round(Math.min(Math.max(to - from - k * u - 0.1, u * 0.8), 1.5)) : u * 0.9, want: centre + [[3, 0, -2], [-3, 0, 4], [0, 3, 0]][way % 3][k] }); });
    if (slots.length < 2) continue; const n = pitches(c, slots, at, held(p, null, s.t), { lo: Math.round(centre - 8), hi: Math.round(centre + 8), pull: 0.3, roll: dice(hash(p.week) + way) }); any = true; [q] = lay(q, id, slots.map((x, i) => ({ t: x.t, l: x.l, v: 0.9, n: n[i] })), s.t, s.len, 'Answer');
  }
  return any ? { project: q, style } : null;
}
const held = (p, skip, from) => { const l = p.tracks.filter(t => t.kind === 'notes' && t.id !== skip && !t.mute && t.role !== 'fx').flatMap(t => sounding(p, t.id).map(s => ({ a: s.t - from, z: s.t - from + s.m.l, n: s.n }))); return (a, z) => l.filter(s => s.a < z - 0.12 && s.z > a + 0.12); };
// a voice that holds a semitone against the tune would spoil it, so it is left out
function apart(notes, p, from, len, part) {
  const F = facts(p), l = p.tracks.filter(t => t.kind === 'notes' && TUNE.has(F.tracks.find(f => f.id === t.id)?.part) && !t.mute).flatMap(t => sounding(p, t.id, from, from + len)).map(s => ({ a: s.t - from, z: s.t - from + s.m.l, n: s.n })); if (!l.length || part === 'bass') return notes;
  return notes.filter(m => !l.some(s => Math.abs(mod(s.n - m.n + 6, 12) - 6) === 1 && Math.abs(s.n - m.n) < 14 && Math.min(s.z, m.t + m.l) - Math.max(s.a, m.t) > 0.45));
}
// a kit that is there keeps its own sounds; only drums it lacks are added
function seated(p, id, S, t) {
  let q = p; const to = new Map(), own = index(p).tracks.get(id).rows.map(kindOf), taken = new Set(), { samples, scale } = used(S, t); t.rows.forEach((name, r) => { let row = own.findIndex((k, i) => k === kindOf(name) && k !== 'perc' && !taken.has(i)); if (row < 0) [q, row] = addRow(q, id, { name, voice: t.voices.find(v => (v.row ?? 0) === r), samples, scale }); taken.add(row); to.set(r, row); }); return [q, to];
}
function beat(p, id, S, from, len, to) {
  const T = index(p).tracks.get(id), source = S.tracks.find(k => k.id === 'drums'), seat = l => l.map(m => { const x = T.voices.findIndex(v => (v.row ?? 0) === to.get(source.voices[m.x || 0].row ?? 0)); const { x: _, ...rest } = m; return x ? { ...rest, x } : rest; });
  const lane = index(S).lanes.get(source.id), main = index(S).pats.get(lane[0].p), end = index(S).pats.get(lane.at(-1).p), last = end === main ? null : end, body = last && len > last.len + EPS ? len - last.len : len; let q = p, a; [q, a] = addPattern(q, id, main.len, 'Beat'); q = setNotes(q, a, seat(main.notes)); [q] = addClip(q, a, from, { len: round(body) });
  if (body < len) { [q, a] = addPattern(q, id, last.len, 'Last bar'); q = setNotes(q, a, seat(last.notes)); [q] = addClip(q, a, from + body); } return q;
}

export function tune({ key, p, bars, chord, rhythm, centre, seed, clash = () => [], span = 7, home = true }) {
  const roll = dice(seed), c = { key, bar: p.bar, phase: 0, compound: isCompound(p), kind: 'melody', notes: [], track: { role: 'lead' } }, lo = Math.round(centre - span), hi = Math.round(centre + span + 1), shapes = [[-3, 0, 2, 4, 2, 0], [2, 0, -2, 0, 3, 2], [0, 4, 3, 1, -1, 0], [-2, 2, 0, 4, 1, -2]], a = shapes[Math.floor(roll() * 4)], b = shapes[Math.floor(roll() * 4)], slots = [];
  for (let i = 0; i < bars; i++) { let r = rhythm[i % rhythm.length]; if (!r.length) continue; const last = i === bars - 1; if (last || i === (bars >> 1) - 1) r = land(c, r, last); const shape = i % 2 ? b : a, lift = i === bars - 2 ? 3 : i >= bars / 2 ? 1 : 0; r.forEach((m, k) => { const at = m.t / p.bar * (shape.length - 1), f = Math.floor(at), x = shape[f] + (shape[Math.min(f + 1, shape.length - 1)] - shape[f]) * (at - f); slots.push({ t: round(i * p.bar + m.t), l: m.l, v: m.v, want: centre + x + lift, end: last && k === r.length - 1 }); }); }
  const two = slots.filter(s => s.t < 2 * p.bar - EPS), bar = i => two.filter(s => Math.floor(s.t / p.bar + 0.004) === i); if (home && bars === 8 && bar(0).length > 1 && bar(1).length) {
    const shaped = two.map((s, i) => ({ ...s, want: centre - 4 + (s.want - centre) * 1.5 + (i === 1 ? 3 : 0) })), m = pitches(c, shaped, chord, clash, { lo: lo - 2, hi: hi - 5, pull: 0.6, roll }), first = two.map((s, i) => ({ t: s.t, l: round(Math.min(s.l, (two[i + 1]?.t ?? 2 * p.bar) - s.t)), v: s.v, n: m[i] })), part = i => first.filter(s => Math.floor(s.t / p.bar + 0.004) === i).map(s => ({ ...s, t: round(s.t - i * p.bar) })), ch = chord(7.5 * p.bar); return [...first, ...sentence(c, part(0), part(1), chord, clash, { roll, home: ch && !ch.pcs.has(key.tonic) ? [ch.root, ...ch.pcs] : [key.tonic] })];
  }
  if (!slots.length) return []; const ch = chord(slots.at(-1).t), n = pitches(c, slots, chord, clash, { lo, hi, pull: 0.3, home: !home ? null : ch && !ch.pcs.has(key.tonic) ? [ch.root, ...ch.pcs] : [key.tonic], roll }); return slots.map((s, i) => ({ t: s.t, l: s.l, v: s.v, n: n[i] })).map((m, i, l) => l[i + 1] && m.t + m.l > l[i + 1].t ? { ...m, l: round(l[i + 1].t - m.t) } : m);
}
