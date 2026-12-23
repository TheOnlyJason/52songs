// What an instrument or a drum row sounds like now, so that others can be compared with it ("darker") or fitted to it ("fits this kick"). Pure, except listen(), which plays the sounds unheard and measures them.
import * as M from '../model.js';
import { isPitched } from '../compile.js';
import { dressed } from '../rack/steps.js';
import { features } from './measure.js';
import { DRUMS, REF, get, library, played, voiceAt } from './library.js';

const midi = hz => 69 + 12 * Math.log2(hz / 440), LONG = { 808: 1, sub: 0.5, bass: 0.5, piano: 0.5, keys: 0.5, pluck: 0.25, bell: 0.5, lead: 0.5, brass: 0.5, guitar: 0.5, wind: 0.5, organ: 0.5, strings: 1, choir: 1, pad: 2, texture: 2 };
const ROWS = [[/kick|bass ?drum|\bbd\b/, 'kick'], [/snare|\bsn\b/, 'snare'], [/clap|snap/, 'clap'], [/open/, 'open hat'], [/hat|\bhh\b/, 'hat'], [/rim|stick/, 'rim'], [/tom\b|toms/, 'tom'], [/cowbell|agogo/, 'cowbell'], [/crash|ride|cymbal|splash|china/, 'cymbal'], [/shaker|tamb|maraca|cabasa|egg/, 'shaker'], [/808/, '808'], [/riser|sweep|whoosh|reverse|impact|noise|tape|laser/, 'fx']];
const NAMES = [[/808/, '808'], [/\bsub\b/, 'sub'], [/bass/, 'bass'], [/piano/, 'piano'], [/organ/, 'organ'], [/guitar/, 'guitar'], [/string|violin|cello/, 'strings'], [/pluck|harp|koto/, 'pluck'], [/bell|chime|kalimba|marimba|vibe|music box|glock|celesta/, 'bell'], [/choir|\booh|\baah/, 'choir'], [/brass|horn|trumpet/, 'brass'], [/flute|sax|clarinet/, 'wind'], [/pad/, 'pad'], [/keys|rhodes|electric/, 'keys'], [/lead/, 'lead']];
const ROLES = { bass: 'bass', pad: 'pad', chords: 'keys', keys: 'keys', arp: 'pluck', lead: 'lead', vocal: 'lead', backing: 'lead', perc: 'perc', drums: 'perc', fx: 'fx' };
/** the kind of sound an instrument, or a row of a kit, has: by its sound from the library, its name or its part */
export function kindAt(t, row) {
  const s = get(t.kind === 'drums' ? t.sounds?.[row] : t.sound); if (s) return s.kind; const name = (t.kind === 'drums' ? t.rows?.[row] || '' : t.name).toLowerCase(); return (t.kind === 'drums' ? ROWS : NAMES).find(([re]) => re.test(name))?.[1] || (t.kind === 'drums' ? (t.role === 'fx' ? 'fx' : 'perc') : ROLES[t.role] || 'keys');
}

const known = new Map(), asked = new Map();   // what was measured, by the voice itself
const print = o => JSON.stringify([o.voice.layers, o.voice.len, o.n, o.bpm]);
/** {t, row, kind, voice, notes, n: pitch to measure at} of the sound that plays most in an instrument or row; null for recordings and empty places */
export function seen(p, track, row) {
  const t = typeof track === 'string' ? M.index(p).tracks.get(track) : track; if (!t || t.kind === 'audio' || (t.kind === 'drums' && row === undefined)) return null; const kind = kindAt(t, row), notes = played(p, t, t.kind === 'drums' ? row : undefined), uses = new Map(); for (const m of notes) uses.set(m.x, (uses.get(m.x) || 0) + 1);
  let x = -1; t.voices.forEach((v, i) => { if ((t.kind !== 'drums' || v.row === row) && (x < 0 || (uses.get(i) || 0) > (uses.get(x) || 0))) x = i; }); if (x < 0) return null; const voice = t.voices[x].raw ? dressed(t.voices[x], { vol: 1, pan: 0, mute: false }) : t.voices[x], own = notes.filter(m => m.x === x).map(m => m.own).sort((a, b) => a - b), mid = own[own.length >> 1] ?? 60, tuned = voice.layers.some(isPitched);
  return { t, row, kind, voice, notes, bpm: p.bpm, n: t.kind === 'drums' || !tuned ? mid : REF[kind] || 60 };
}
/** how loud a voice of the library is here against the library's own level, in dB */
function against(sound, voice, bpm) { const a = voiceAt(sound, bpm).layers[0], b = voice.layers[0]; return a && b && a.y === b.y && a.amp && b.amp ? 20 * Math.log10(b.amp / a.amp) : 0; }
/** what the instrument sounds like: the numbers of measure.js. From the library, or measured by listen(); before that a guess (`guess: true`): the middle of its kind */
export function now(p, track, row) {
  const o = seen(p, track, row); if (!o) return null; const s = get(o.t.kind === 'drums' ? o.t.sounds?.[row] : o.t.sound), base = { kind: o.kind, t: o.t, row, notes: o.notes, n: o.n };
  if (s) return { ...base, sound: s, f: { ...s.f, db: s.f.db + against(s, o.voice, p.bpm) } }; const f = known.get(print(o)); if (f) return { ...base, f }; const l = library().filter(x => x.kind === o.kind).sort((a, b) => a.f.bright - b.f.bright); return { ...base, f: l.length ? l[l.length >> 1].f : null, guess: true };
}
/** the pitch the sound has when the song plays it, for the notes it plays most: a bass drum has one pitch, a bass one for every note */
export const pitchesOf = o => { const c = new Map(); for (const m of o.notes) { const n = Math.round(m.n); c.set(n, (c.get(n) || 0) + Math.max(m.l, 0.25)); } return [...c].sort((a, b) => b[1] - a[1]).map(([n, w]) => ({ n, w })); };
export { midi };

/**
 * Measure what the library does not know: listen(project, [[track, row], ...] or nothing for all). The sounds are played one by one, unheard, faster than time; about a second for a song.
 * A browser that cannot do that goes on with guesses. Resolves with true when something new is known.
 */
export async function listen(p, which) {
  which ||= p.tracks.flatMap(t => t.kind === 'audio' ? [] : t.kind === 'drums' ? t.rows.map((_, i) => [t.id, i]) : [[t.id]]);
  const todo = new Map(); for (const [t, row] of which) { const o = seen(p, t, row); if (!o || get(o.t.kind === 'drums' ? o.t.sounds?.[row] : o.t.sound)) continue; const k = print(o); if (!known.has(k) && !todo.has(k)) todo.set(k, o); }
  const wait = [...todo.keys()].filter(k => asked.has(k)).map(k => asked.get(k)), mine = [...todo].filter(([k]) => !asked.has(k)); if (mine.length) { const job = measure(p, mine).catch(e => { if (e?.name !== 'NotSupportedError') console.warn(e); return false; }); for (const [k] of mine) asked.set(k, job); wait.push(job); job.then(ok => { if (!ok) for (const [k] of mine) asked.delete(k); }); }
  return (await Promise.all(wait)).some(Boolean);
}
async function measure(p, list) {
  const { renderParts } = await import('../render.js'), beats = s => s * p.bpm / 60, tracks = [], patterns = [], clips = [], held = []; let to = 1;
  list.forEach(([, o], i) => { const l = o.t.kind === 'drums' ? o.voice.len : beats(LONG[o.kind] || 0.5), id = `m${i}`, { row, ...voice } = o.voice; held.push(l * 60 / p.bpm); to = Math.max(to, beats(0.1) + Math.min(l, beats(2)) + beats(1.4)); tracks.push({ id, name: id, role: 'keys', kind: 'notes', fx: [], voices: [voice] }); patterns.push({ id: `p${i}`, track: id, name: id, len: 1e3, notes: [{ t: 0, n: o.n, l, i: 0 }] }); clips.push({ id: `c${i}`, p: `p${i}`, t: beats(0.1), len: 1e3 }); });
  const scale = {}, samples = {}; for (const [, o] of list) for (const la of o.voice.layers) { const k = la.y[0] === '*' ? la.p : la.y; scale[k] = p.scale[k] || []; if (la.y[0] === '*') samples[la.y.slice(1)] = p.samples[la.y.slice(1)]; }
  const r = await renderParts({ ...p, master: [], mix: undefined, length: to, sections: [{ name: 'a', t: 0, len: to }], scale, samples, tracks, patterns, clips }, { from: 0, to, tail: 0.1 }), a = Math.round(0.08 * r.rate);
  list.forEach(([k, o], i) => { const [l, q] = r.tracks[`m${i}`], f = features(l.subarray(a), q.subarray(a), r.rate, { held: held[i], ...(DRUMS.has(o.kind) ? {} : { note: o.n }) }); known.set(k, f || { db: -80, silent: true, hz: 0, clear: 0, bright: 500, top: 500, low: 0, attack: 5, decay: 0.1, len: 0.1, punch: 0, noise: 0, width: 0, bands: Array(28).fill(-60) }); }); return true;
}
