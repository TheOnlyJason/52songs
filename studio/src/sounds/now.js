import * as M from '../model.js';
import { isPitched } from '../compile.js';
import { BARE, dressed } from '../rack/steps.js';
import { features } from './measure.js';
import { DRUMS, REF, get, library, played, voiceAt } from './library.js';
import { bring } from '../arrive.js';

const midi = hz => 69 + 12 * Math.log2(hz / 440), LONG = { 808: 1, sub: 0.5, bass: 0.5, piano: 0.5, keys: 0.5, pluck: 0.25, bell: 0.5, lead: 0.5, brass: 0.5, guitar: 0.5, wind: 0.5, organ: 0.5, strings: 1, choir: 1, pad: 2, texture: 2 };
const ROWS = [[/kick|bass ?drum|\bbd\b/, 'kick'], [/snare|\bsn\b/, 'snare'], [/clap|snap/, 'clap'], [/open/, 'open hat'], [/hat|\bhh\b/, 'hat'], [/rim|stick/, 'rim'], [/tom\b|toms/, 'tom'], [/cowbell|agogo/, 'cowbell'], [/crash|ride|cymbal|splash|china/, 'cymbal'], [/shaker|tamb|maraca|cabasa|egg/, 'shaker'], [/808/, '808'], [/riser|sweep|whoosh|reverse|impact|noise|tape|laser/, 'fx']];
const NAMES = [[/808/, '808'], [/\bsub\b/, 'sub'], [/bass/, 'bass'], [/piano/, 'piano'], [/organ/, 'organ'], [/guitar/, 'guitar'], [/string|violin|cello/, 'strings'], [/pluck|harp|koto/, 'pluck'], [/bell|chime|kalimba|marimba|vibe|music box|glock|celesta/, 'bell'], [/choir|\booh|\baah/, 'choir'], [/brass|horn|trumpet/, 'brass'], [/flute|sax|clarinet/, 'wind'], [/pad/, 'pad'], [/keys|rhodes|electric/, 'keys'], [/lead/, 'lead']];
const ROLES = { bass: 'bass', pad: 'pad', chords: 'keys', keys: 'keys', arp: 'pluck', lead: 'lead', vocal: 'lead', backing: 'lead', perc: 'perc', drums: 'perc', fx: 'fx' };
export function kindAt(t, row) {
  const s = get(t.kind === 'drums' ? t.sounds?.[row] : t.sound); if (s) return s.kind; const name = (t.kind === 'drums' ? t.rows?.[row] || '' : t.name).toLowerCase(); return (t.kind === 'drums' ? ROWS : NAMES).find(([re]) => re.test(name))?.[1] || (t.kind === 'drums' ? (t.role === 'fx' ? 'fx' : 'perc') : ROLES[t.role] || 'keys');
}

const known = new Map(), asked = new Map();   // what was measured, by the voice itself
const print = o => JSON.stringify([o.voice.layers, o.voice.len, o.n, o.bpm, ...(knob(o.t) ? [knob(o.t).a] : [])]);
const knob = t => t.rack?.find(x => x.fx === 'studio_shape' && !x.off), plainSound = (t, row) => knob(t) || t.long ? null : get(t.kind === 'drums' ? t.sounds?.[row] : t.sound);
export function seen(p, track, row) {
  const t = typeof track === 'string' ? M.index(p).tracks.get(track) : track; if (!t || t.kind === 'audio' || (t.kind === 'drums' && row === undefined)) return null; const kind = kindAt(t, row), notes = played(p, t, t.kind === 'drums' ? row : undefined), uses = new Map(); for (const m of notes) uses.set(m.x, (uses.get(m.x) || 0) + 1);
  let x = -1; t.voices.forEach((v, i) => { if ((t.kind !== 'drums' || v.row === row) && (x < 0 || (uses.get(i) || 0) > (uses.get(x) || 0))) x = i; }); if (x < 0) return null; const voice = t.voices[x].raw ? dressed(t.voices[x], BARE) : t.voices[x], own = notes.filter(m => m.x === x).map(m => m.own).sort((a, b) => a - b), mid = own[own.length >> 1] ?? 60, tuned = voice.layers.some(isPitched);
  return { t, row, kind, voice, notes, bpm: p.bpm, n: t.kind === 'drums' || !tuned ? mid : REF[kind] || 60 };
}
function against(sound, voice, bpm) { const a = voiceAt(sound, bpm).layers[0], b = voice.layers[0]; return a && b && a.y === b.y && a.amp && b.amp ? 20 * Math.log10(b.amp / a.amp) : 0; }
export function now(p, track, row) {
  const o = seen(p, track, row); if (!o) return null; const s = get(o.t.kind === 'drums' ? o.t.sounds?.[row] : o.t.sound), base = { kind: o.kind, t: o.t, row, notes: o.notes, n: o.n };
  if (s && plainSound(o.t, row)) return { ...base, sound: s, f: { ...s.f, db: s.f.db + against(s, o.voice, p.bpm) } }; const f = known.get(print(o)); if (f) return { ...base, ...(s ? { sound: s } : {}), f }; if (s) return { ...base, sound: s, f: { ...s.f, db: s.f.db + against(s, o.voice, p.bpm) }, guess: true }; const l = library().filter(x => x.kind === o.kind).sort((a, b) => a.f.bright - b.f.bright); return { ...base, f: l.length ? l[l.length >> 1].f : null, guess: true };
}
/** the pitch the sound has when the song plays it, for the notes it plays most: a bass drum has one pitch, a bass one for every note */
export const pitchesOf = o => { const c = new Map(); for (const m of o.notes) { const n = Math.round(m.n); c.set(n, (c.get(n) || 0) + Math.max(m.l, 0.25)); } return [...c].sort((a, b) => b[1] - a[1]).map(([n, w]) => ({ n, w })); };
export { midi };

// a browser that cannot play faster than time goes on with guesses
export async function listen(p, which) {
  which ||= p.tracks.flatMap(t => t.kind === 'audio' ? [] : t.kind === 'drums' ? t.rows.map((_, i) => [t.id, i]) : [[t.id]]);
  const todo = new Map(); for (const [t, row] of which) { const o = seen(p, t, row); if (!o || plainSound(o.t, row)) continue; const k = print(o); if (!known.has(k) && !todo.has(k)) todo.set(k, o); }
  const wait = [...todo.keys()].filter(k => asked.has(k)).map(k => asked.get(k)), mine = [...todo].filter(([k]) => !asked.has(k)); if (mine.length) { const job = measure(p, mine).catch(e => { if (e?.name !== 'NotSupportedError') console.warn(e); return false; }); for (const [k] of mine) asked.set(k, job); wait.push(job); job.then(ok => { if (!ok) for (const [k] of mine) asked.delete(k); }); }
  return (await Promise.all(wait)).some(Boolean);
}
let worker = null, count = 0; const waits = new Map();
/** measured on the page itself, a whole song would hold it up for most of a second, and for several on a phone */
function beside(l, r, rate, how) {
  if (worker === null) try { worker = new Worker(new URL('./measure-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { waits.get(data.id)?.ok(data.f); waits.delete(data.id); }; worker.onerror = e => { e.preventDefault?.(); worker = false; for (const w of waits.values()) w.again(); waits.clear(); }; } catch { worker = false; }
  const here = () => new Promise(ok => setTimeout(() => ok(features(l, r, rate, how)))); if (!worker) return here(); return new Promise(ok => { const id = ++count; waits.set(id, { ok, again: () => here().then(ok) }); worker.postMessage({ id, l, r, rate, how }); });
}
async function measure(p, list) {
  const { renderParts } = await bring('render.js', { quiet: true }), beats = s => s * p.bpm / 60, tracks = [], patterns = [], clips = [], held = []; let to = 1;
  list.forEach(([, o], i) => { const l = o.t.kind === 'drums' ? o.voice.len : beats(LONG[o.kind] || 0.5), id = `m${i}`, { row, ...voice } = o.voice; held.push(l * 60 / p.bpm); to = Math.max(to, beats(0.1) + Math.min(l, beats(2)) + beats(1.4)); tracks.push({ id, name: id, role: 'keys', kind: 'notes', fx: [], voices: [voice], ...(knob(o.t) ? { rack: [knob(o.t)] } : {}) }); patterns.push({ id: `p${i}`, track: id, name: id, len: 1e3, notes: [{ t: 0, n: o.n, l, i: 0 }] }); clips.push({ id: `c${i}`, p: `p${i}`, t: beats(0.1), len: 1e3 }); });
  const scale = p.scale.fx_studio_shape ? { fx_studio_shape: p.scale.fx_studio_shape } : {}, samples = {}; for (const [, o] of list) for (const la of o.voice.layers) { const k = la.y[0] === '*' ? la.p : la.y; scale[k] = p.scale[k] || []; if (la.y[0] === '*') samples[la.y.slice(1)] = p.samples[la.y.slice(1)]; }
  const r = await renderParts({ ...p, master: [], mix: undefined, length: to, sections: [{ name: 'a', t: 0, len: to }], scale, samples, tracks, patterns, clips }, { from: 0, to, tail: 0.1 }), a = Math.round(0.08 * r.rate);
  for (const [i, [k, o]] of list.entries()) { const [l, q] = r.tracks[`m${i}`], f = await beside(l.slice(a), q.slice(a), r.rate, { held: held[i], ...(DRUMS.has(o.kind) ? {} : { note: o.n }) }); known.set(k, f || { db: -80, silent: true, hz: 0, clear: 0, bright: 500, top: 500, low: 0, attack: 5, decay: 0.1, len: 0.1, punch: 0, noise: 0, width: 0, bands: Array(28).fill(-60) }); } return true;
}
