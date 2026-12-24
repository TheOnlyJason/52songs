import { makerOf, signed } from '../maker.js';
import * as M from '../model.js';
import { isPitched } from '../compile.js';
import { following, follows } from '../loop/follow.js';
import { still } from '../mixer/effects.js';
import { rekey } from '../rack/styles.js';
import { played } from './library.js';
import { kindAt } from './now.js';
import { dressed, rowSettings } from '../rack/steps.js';

const r5 = x => Math.round(x * 1e5) / 1e5, LOOPS = 8, most = l => { const c = new Map(); let best; for (const v of l) { c.set(v, (c.get(v) || 0) + 1); if (best === undefined || c.get(v) > c.get(best)) best = v; } return best; };
const without = (o, ...ks) => { const out = { ...o }; for (const k of ks) delete out[k]; return out; };
const mainOf = (t, notes, row) => most(notes.map(n => n.x || 0).filter(x => row === undefined || (t.voices[x]?.row ?? 0) === row)) ?? Math.max(t.voices.findIndex(v => row === undefined || (v.row ?? 0) === row), 0);

/** times in a voice are beats, the sound is a matter of seconds: at another tempo it gets other beats. A loop keeps its beats and changes its speed */
function atTempo(v, k, scale) {
  if (Math.abs(k - 1) < 1e-9) return v; const times = la => new Set(scale[la.y[0] === '*' ? la.p : la.y] || []), args = (a, s) => Object.fromEntries(Object.entries(a).map(([q, x]) => [q, s.has(q) ? r5(x * k) : x]));
  const one = la => v.loop ? { ...la, a: { ...la.a, rate: r5((la.a.rate ?? 1) * k) } } : { ...la, a: args(la.a, times(la)), ...(la.dt ? { dt: r5(la.dt * k) } : {}), ...(la.c ? { c: la.c.map(c => ({ dt: r5(c.dt * k), a: args(c.a, times(la)) })) } : {}) };
  return { ...v, len: v.loop ? v.len : r5(v.len * k), layers: v.layers.map(one), ...(v.raw ? { raw: v.raw.map(one) } : {}) };
}
function needsOf(p, t) {
  const scale = {}, samples = {}; for (const v of t.voices) for (const la of [...v.layers, ...v.raw || []]) { const key = la.y[0] === '*' ? la.p : la.y; if (p.scale[key]) scale[key] = p.scale[key]; if (la.y[0] === '*' && p.samples[la.y.slice(1)]) samples[la.y.slice(1)] = p.samples[la.y.slice(1)]; }
  for (const u of [...t.fx || [], ...t.rack || []]) if (p.scale[`fx_${u.fx}`]) scale[`fx_${u.fx}`] = p.scale[`fx_${u.fx}`]; if (t.send) scale.fx_studio_reverb = p.scale.fx_studio_reverb || []; return { scale, samples };
}

/** of a song's own effects only the way that most blocks take: what comes after it depends on the place in that song */
function wayOut(t, clips) {
  const fx = t.fx || [], key = clips.length ? most(clips.map(c => JSON.stringify(c.bus || [-1]))) : fx.length ? '[0]' : '[-1]', bus = JSON.parse(key), keep = new Set(); for (const b of bus) for (let u = b; u >= 0 && fx[u]; u = fx[u].up ?? -1) keep.add(u); const order = [...keep].sort((a, b) => a - b), at = new Map(order.map((u, i) => [u, i]));
  return { key, bus: order.length ? bus.map(b => at.get(b) ?? -1) : undefined, fx: order.map(u => { const { on, auto, up, ...rest } = fx[u]; return { ...rest, ...(at.has(up) ? { up: at.get(up) } : {}) }; }) };
}
const through = (p, id, bus) => { const own = new Set(p.patterns.filter(q => q.track === id).map(q => q.id)); return { ...p, clips: p.clips.map(c => own.has(c.p) ? { ...without(c, 'bus', 'h'), ...(bus ? { bus } : {}) } : c), patterns: p.patterns.map(q => own.has(q.id) && q.notes.some(n => n.b) ? { ...q, notes: q.notes.map(n => without(n, 'b')) } : q) }; };

/** an instrument by itself: with everything another song needs to play it as this one does */
export function pieceOf(p, id) {
  const x = M.index(p), t = x.tracks.get(id); if (!t || t.kind === 'audio') return null; const g = p.groups?.find(g => g.id === t.group), by = t.duck && x.tracks.get(t.duck.by), seen = new Set(), loops = [], notes = [], out = wayOut(t, (x.lanes.get(id) || []).filter(c => !c.mute));
  for (const c of p.clips) { const q = x.pats.get(c.p); if (q?.track !== id || c.mute || seen.has(q.id) || !q.notes.length) continue; seen.add(q.id); notes.push(...q.notes); if (loops.length < LOOPS && q.notes.length < 1500) loops.push({ name: q.name, len: q.len, ...(makerOf(q) ? { who: makerOf(q).who } : {}), notes: q.notes.map(n => ({ ...n, ...(c.tr ? { n: n.n + c.tr } : {}) })).map(n => without(n, 'w', ...(JSON.stringify(c.bus || [-1]) === out.key ? [] : ['b']))) }); }
  const moves = Object.fromEntries(Object.entries(t.moves || {}).flatMap(([k, m]) => { if (!m.of) return [[k, m]]; const { of, row, also, ...rest } = m, by = x.tracks.get(of); return by ? [[k, { ...rest, after: { role: by.role, ...(row !== undefined ? { kind: kindAt(by, row) } : {}) } }]] : []; }));
  const track = without(t, 'mute', 'solo', 'group', 'lines', 'duck', 'moves'); track.fx = out.fx; if (t.kind === 'drums') track.voices = t.voices.map(v => { const set = rowSettings(t, v.row ?? 0); return set.mute ? dressed(v, { mute: false }) : v; }); if (g?.vol !== undefined && g.vol !== 1) track.vol = r5((t.vol ?? 1) * g.vol);
  return { v: 1, week: p.week, song: p.title, bpm: p.bpm, key: p.key, bar: p.bar, track, main: mainOf(t, notes), loops, ...(Object.keys(moves).length ? { moves } : {}), ...(out.bus ? { bus: out.bus } : {}), ...(by ? { duck: { ...without(t.duck, 'by', 'also'), role: by.role, ...(t.duck.row !== undefined ? { kind: kindAt(by, t.duck.row) } : {}) } } : {}), ...needsOf(p, t) };
}
export const kindOf = piece => piece.track.kind === 'drums' ? piece.track.rows.length > 1 ? 'kit' : kindAt(piece.track, 0) : kindAt(piece.track);

/** what an instrument of another song followed, told by its role and kind of drum, among the instruments of this one */
const movesIn = (p, id, moves) => { const out = Object.fromEntries(Object.entries(moves || {}).flatMap(([k, { after, ...m }]) => { if (!after) return [[k, m]]; const l = duckIn(p, id, after); return l ? [[k, { ...m, of: l.by, ...(l.row === undefined ? {} : { row: l.row }) }]] : []; })); return Object.keys(out).length ? out : undefined; };
function duckIn(p, id, d) {
  if (!d) return undefined; const { role, kind, row, ...rest } = d; for (const t of p.tracks) { if (t.id === id || t.kind === 'audio') continue; if (kind === undefined) { if (t.role === role) return { ...rest, by: t.id }; continue; } if (t.kind !== 'drums') continue; const at = t.rows.findIndex((_, i) => kindAt(t, i) === kind); if (at >= 0) return { ...rest, by: t.id, row: at }; } return undefined;
}
const carried = (p, piece) => { const samples = { ...p.samples }; for (const k in piece.samples) samples[k] = samples[k] ? { ...samples[k], players: [...new Set([...samples[k].players || [], ...piece.samples[k].players || []])] } : piece.samples[k]; return { ...p, scale: { ...piece.scale, ...p.scale }, samples }; };
const voicesIn = (p, piece) => piece.track.voices.map(v => atTempo(v, p.bpm / piece.bpm, piece.scale));
const SETTINGS = ['strip', 'rack', 'send', 'pan', 'vol'];
/** equalizer, compressor, effects, room, side and level, what moves by itself, and whom it makes room for. Curves of the settings that go would move the new ones; those of volume and balance belong to this song */
export function settings(p, id, piece) { const q = carried(p, { ...piece, samples: {} }), patch = Object.fromEntries(SETTINGS.map(k => [k, piece.track[k]])), r = still(q, id, k => k !== 'vol' && k !== 'pan'), old = M.index(r).tracks.get(id).moves, moves = { ...old, ...movesIn(p, id, piece.moves) }; return M.setTrack(r, id, { ...patch, duck: duckIn(p, id, piece.duck), moves: Object.keys(moves).length ? moves : undefined }); }

/** a new instrument, exactly as it was there. Returns [project, id] */
export function bring(p, piece, name) { const [q, id] = M.addTrack(carried(p, piece), { ...without(piece.track, 'id'), name: name || piece.track.name, voices: voicesIn(p, piece) }); return [M.setTrack(q, id, { duck: duckIn(q, id, piece.duck), moves: movesIn(q, id, piece.moves) }), id]; }
/** the notes that are there stay and get this sound, its effects and its settings */
export function wear(p, id, piece) {
  const t = M.index(p).tracks.get(id), voices = voicesIn(p, piece), strength = v => Math.sqrt(v.layers.reduce((n, la) => n + la.amp ** 2, 0)) || 1, usual = strength(t.voices[mainOf(t, played(p, t))]), one = voices[piece.main];
  const q = through(settings(p, id, piece), id, piece.bus); return M.setTrack(carried(q, piece), id, { voices: t.voices.map(v => { const g = Math.min(Math.max(strength(v) / usual, 0.05), 4), from = v.layers.find(la => la.c?.some(c => c.a.dn !== undefined)), steps = from?.c.filter(c => c.a.dn !== undefined).map(c => ({ dt: c.dt, a: Object.fromEntries(Object.entries(c.a).filter(([k]) => k === 'dn' || k === 'note_slide')) })), slides = la => steps && isPitched(la) ? { c: steps, a: { ...la.a, ...(from.a.note_slide ? { note_slide: from.a.note_slide } : {}) } } : {}; return Math.abs(g - 1) < 0.01 && !steps ? one : { ...one, layers: one.layers.map(la => ({ ...la, ...slides(la), amp: r5(la.amp * g) })) }; }), sound: piece.track.sound, long: piece.track.long, fx: piece.track.fx });
}
/** another kit under the beat that is there: each hit goes to the drum of the same kind; a drum the new kit does not have stays as it was */
export function wearKit(p, id, piece) {
  const x = M.index(p), t = x.tracks.get(id), from = piece.track, voices = voicesIn(p, piece), rows = [...from.rows], sounds = { ...from.sounds }, to = new Map(), taken = new Set(), strength = v => Math.sqrt(v.layers.reduce((n, la) => n + la.amp ** 2, 0)) || 1, used = new Set(p.patterns.filter(q => q.track === id).flatMap(q => q.notes.map(n => t.voices[n.x || 0]?.row ?? 0)));   // loops that lie ready count, too
  const names = r => r.toLowerCase().trim(), kinds = from.rows.map((_, i) => kindAt(from, i)); const seated = like => t.rows.forEach((r, i) => { const k = to.has(i) ? -1 : kinds.findIndex((n, j) => !taken.has(j) && n === kindAt(t, i) && like(from.rows[j], r)); if (k >= 0) { taken.add(k); to.set(i, k); } }); seated((a, b) => names(a) === names(b)); seated(() => true);
  t.rows.forEach((r, i) => { if (to.has(i) || !used.has(i)) return; let name = r; for (let k = 2; rows.includes(name); k++) name = `${r} ${k}`; to.set(i, rows.length); if (t.sounds?.[i]) sounds[rows.length] = t.sounds[i]; rows.push(name); });
  const voiceOf = new Map(), mainRow = i => Math.max(from.voices.findIndex(v => (v.row ?? 0) === i), 0), usual = t.rows.map((_, i) => strength(t.voices[mainOf(t, played(p, t, i), i)])); t.voices.forEach((v, i) => { const k = to.get(v.row ?? 0); if (k === undefined) return; if (k >= from.rows.length) { voiceOf.set(i, [voices.push({ ...v, row: k }) - 1, 1]); return; } voiceOf.set(i, [mainRow(k), Math.min(Math.max(strength(v) / usual[v.row ?? 0], 0.05), 4)]); });
  for (const [i, k] of to) { if (k >= from.rows.length) continue; const now = rowSettings(t, i), own = rowSettings({ ...from, voices }, k); if (now.vol === 1 && !now.pan && !now.mute && !now.up && !now.long) continue; const set = { ...own, ...now, vol: r5(own.vol * now.vol), pan: now.pan || own.pan }; voices.forEach((v, y) => { if ((v.row ?? 0) === k) voices[y] = dressed(v, set); }); }
  const q = through(settings(p, id, piece), id, piece.bus), out = M.setTrack(carried(q, piece), id, { rows, sounds, voices, long: from.long, fx: from.fx });
  return { ...out, patterns: out.patterns.map(k => k.track !== id ? k : { ...k, notes: k.notes.filter(n => voiceOf.has(n.x || 0)).map(n => { const [y, g] = voiceOf.get(n.x || 0), v = (n.v ?? 1) * g, m = without(n, 'x', 'v'); return { ...m, ...(y ? { x: y } : {}), ...(Math.abs(v - 1) > 0.004 ? { v: r5(v) } : {}) }; }) }) };
}

const LOW = new Set(['808', 'sub', 'bass']);
/** tr: by how much the instrument that will play them is moved itself; what counts is what was heard */
export const inKey = (piece, key, notes = piece.loops[0]?.notes || [], tr = piece.track.tr || 0) => { const own = piece.track.tr || 0; if (piece.track.kind === 'drums' || ((!key || key === piece.key) && own === tr)) return notes; const to = key && key !== piece.key ? rekey(piece.key, key) : n => n, low = piece.track.role === 'bass' || LOW.has(kindOf(piece)); return notes.map(n => ({ ...n, n: to(n.n + own, low) - tr })); };
/** its own part, round and round, in the key of this song */
export function ownPart(p, piece, len) { const l = piece.loops[0]; if (!l) return null; const out = [], notes = inKey(piece, p.key, l.notes); for (let t = 0; t < len - 1e-3; t += l.len) for (const n of notes) if (t + n.t < len - 1e-3) out.push({ ...without(n, 'i'), t: M.round(t + n.t), l: M.round(Math.min(n.l, len - t - n.t)) }); return out.map((n, i) => ({ ...n, i })); }

/** blocks as something another song can take: their instruments, loops and places */
export function parcel(p, clips) {
  const x = M.index(p), t0 = Math.floor(Math.min(...clips.map(c => c.t)) / p.bar + 1e-4) * p.bar, loops = {}, tracks = {}; for (const c of clips) { const q = x.pats.get(c.p); loops[q.id] ||= { track: q.track, name: q.name, len: q.len, ...(makerOf(q) ? { who: makerOf(q).who } : {}), notes: q.notes.map(n => without(n, 'b')) }; if (!tracks[q.track]) { const t = x.tracks.get(q.track); tracks[q.track] = t.kind === 'audio' ? { v: 1, bpm: p.bpm, key: p.key, track: without(t, 'mute', 'solo', 'group', 'lines', 'duck'), loops: [], ...needsOf(p, t) } : { ...pieceOf(p, q.track), loops: [] }; } }
  return { v: 1, week: p.week, bpm: p.bpm, key: p.key, bar: p.bar, loops, tracks, clips: clips.map(c => ({ ...without(c, 'id', 'bus', 'h', 'tk'), t: M.round(c.t - t0) })) };
}
/** the instrument of this song that a part from another one goes to: the same by name, or the only one that does the same */
export function counterpart(p, piece) {
  const { track: t } = piece, l = p.tracks.filter(k => k.kind === t.kind), alike = l.filter(k => k.role === t.role), named = l.find(k => k.name.toLowerCase() === t.name.toLowerCase()); if (t.kind === 'audio') return named || null; return named || (alike.length === 1 ? alike[0] : null);
}
/** drum hits find the drum of their name or kind; one that this kit lacks is added with its sound */
function hitsOn(p, id, piece, notes) {
  let q = p; const at = new Map(), from = piece.track, voices = voicesIn(p, piece); for (const x of new Set(notes.map(n => n.x || 0))) {
    const t = M.index(q).tracks.get(id), row = from.voices[x]?.row ?? 0, same = t.rows.findIndex(r => r.toLowerCase() === from.rows[row].toLowerCase()), k = same >= 0 ? same : t.rows.findIndex((_, i) => kindAt(t, i) === kindAt(from, row)); if (k >= 0) { at.set(x, mainOf(t, played(q, t, k), k)); continue; }
    const s = from.sounds?.[row], n = t.rows.length; q = M.setTrack(carried(q, piece), id, { rows: [...t.rows, from.rows[row]], voices: [...t.voices, { ...voices[x], row: n }], ...(s ? { sounds: { ...t.sounds, [n]: s } } : {}) }); at.set(x, t.voices.length);
  } return [q, notes.map(n => { const x = at.get(n.x || 0), m = without(n, 'x'); return x ? { ...m, x } : m; })];
}
/** notes from another song's instrument, for this one */
export function notesFor(p, id, piece, notes) { const t = M.index(p).tracks.get(id); if (t.kind === 'drums') return hitsOn(p, id, piece, notes); const x = mainOf(t, played(p, t)); return [p, inKey(piece, p.key, notes, t.tr || 0).map(n => { const m = without(n, 'x'); return x ? { ...m, x } : m; })]; }
/** Returns [project, ids of the blocks, names of the instruments that came along] */
export function unpackIn(p, parcel, at) {
  let q = p; const home = new Map(), made = new Map(), ids = [], came = []; for (const k in parcel.tracks) { const piece = parcel.tracks[k], there = counterpart(q, piece); const same = piece.track.kind === 'audio' && q.tracks.find(t => t.kind === 'audio' && JSON.stringify(t.voices) === JSON.stringify(piece.track.voices)); if (same) { home.set(k, [same.id, false]); continue; } if (there && there.kind !== 'audio') { home.set(k, [there.id, false]); continue; } let id; if (piece.track.kind === 'audio') [q, id] = M.addTrack(carried(q, piece), without(piece.track, 'id')); else [q, id] = bring(q, piece); home.set(k, [id, true]); came.push(M.index(q).tracks.get(id).name); }
  // a recording lasts as many seconds as it did; a loop that follows its song as many beats
  const speed = l => follows(p, Object.values(parcel.tracks[l.track].samples || {}).length && parcel.tracks[l.track].samples[parcel.tracks[l.track].track.voices[l.notes[0]?.x || 0]?.layers[0].y.slice(1)]) ? 1 : p.bpm / parcel.bpm; for (const [pid, l] of Object.entries(parcel.loops)) { const [id, own] = home.get(l.track), piece = parcel.tracks[l.track], audio = piece.track.kind === 'audio', k = audio ? speed(l) : 1; let notes = l.notes, len = l.len; if (audio) { len = r5(len * k); notes = notes.map(n => ({ ...n, l: r5(n.l * k), t: r5(n.t * k) })); } else if (own) notes = inKey(piece, p.key, notes); else [q, notes] = notesFor(q, id, piece, notes); let pat; [q, pat] = M.addPattern(q, id, len, l.name); q = M.setNotes(q, pat, notes.map((n, i) => ({ ...n, i }))); if (/^(me|studio|claude)$/.test(l.who)) q = { ...q, patterns: q.patterns.map(k => k.id === pat ? signed(k, l.who) : k) }; made.set(pid, [pat, audio]); }
  for (const c of parcel.clips) { const [pat, audio] = made.get(c.p), { p: _, t, ...more } = c; if (audio) { const k = speed(parcel.loops[c.p]); for (const f of ['len', 'off', 'fi', 'fo', 'fa', 'fz', 'w']) if (more[f]) more[f] = r5(more[f] * k); } let id; const piece = parcel.tracks[parcel.loops[c.p].track]; [q, id] = M.addClip(q, pat, at + t, { ...more, ...(home.get(parcel.loops[c.p].track)[1] && piece.bus ? { bus: piece.bus } : {}) }); ids.push(id); } return [M.reaching(following(q)), ids, came];
}

/** a new song that begins with the instruments, the mixer, the tempo and the key of this one. beat: with its drums, for eight bars */
export function likeSong(p, { week, title, beat = false, bars = 8 }) {
  const x = M.index(p), ways = new Map(), keep = p.tracks.filter(t => t.kind !== 'audio').map(t => { const w = wayOut(t, (x.lanes.get(t.id) || []).filter(c => !c.mute)); ways.set(t.id, w); return { ...without(t, 'mute', 'solo', 'lines'), fx: w.fx }; }), ids = new Set(keep.map(t => t.id)), len = bars * p.bar, mix = p.mix && without(p.mix, 'lines'), parts = { scale: { ...p.scale }, samples: {} };
  for (const t of keep) Object.assign(parts.samples, needsOf(p, t).samples); let q = { ...without(p, 'times', 'brain', 'groups'), week, src: week, title, length: len, sections: [{ name: 'Song', t: 0, len }], patterns: [], clips: [], tracks: keep.map(t => { const d = t.duck && !ids.has(t.duck.by) ? without(t, 'duck') : t; return d.duck?.also ? { ...d, duck: { ...d.duck, also: d.duck.also.filter(i => ids.has(i)) } } : d; }), ...parts, ...(mix ? { mix } : {}), master: (p.master || []).map(u => without(u, 'auto', 'on')), ...(p.groups ? { groups: p.groups.map(g => without(g, 'lines')) } : {}) }; q = M.refollow(q, m => ids.has(m.of) ? m : null);
  if (beat) for (const t of keep) { if (t.kind !== 'drums' || t.role === 'fx') continue; const size = new Map(); for (const c of p.clips) { const l = x.pats.get(c.p); if (l.track === t.id && l.notes.length && !c.mute) size.set(l.id, (size.get(l.id) || 0) + c.len); } const best = [...size].sort((a, b) => b[1] - a[1])[0]; if (!best) continue; const l = x.pats.get(best[0]); let pat; [q, pat] = M.addPattern(q, t.id, l.len, l.name); q = M.setNotes(q, pat, l.notes.map(n => without(n, 'w', 'b'))); for (let at = 0; at < len - 1e-3; at += l.len) [q] = M.addClip(q, pat, at, { len: Math.min(l.len, len - at), ...(ways.get(t.id).bus ? { bus: ways.get(t.id).bus } : {}) }); }
  return M.prepare(q);
}
