// The list of sounds (library.json, written by tools/studio_sounds.py) and how one of them gets into a song. Pure: works without a page once load() has the file.
import * as M from '../model.js';
import { isPitched } from '../compile.js';
import { isSampler } from '../zones.js';
import { dressed, rowSettings } from '../rack/steps.js';

let lib = { v: 0, bpm: 120, scale: {}, samples: {}, sounds: [] }, byId = new Map(), all = []; const mine = new Map();
export const load = data => { lib = { bpm: 120, ...data }; byId = new Map(lib.sounds.map(s => [s.id, s])); all = [...mine.values(), ...lib.sounds]; return lib; };
/** one of the person's own sounds (mine.js) joins the list; its id alone takes it out again */
export const keep = s => { if (typeof s === 'string') mine.delete(s); else mine.set(s.id, s); all = [...mine.values(), ...lib.sounds]; };
export const library = () => all;
export const get = id => mine.get(id) || byId.get(id) || null;
export const raw = () => lib;
/** sounds that stand on their own as one hit of a drum kit */
export const DRUMS = new Set(['kick', 'snare', 'clap', 'hat', 'open hat', 'rim', 'tom', 'perc', 'cymbal', 'shaker', 'cowbell']);
/** and those that are one event, too, though no drum: at pitch 60 they sound as they are */
export const EVENTS = new Set([...DRUMS, 'fx', 'loop']);
const ROLE = { 808: 'bass', sub: 'bass', bass: 'bass', keys: 'keys', piano: 'chords', pad: 'pad', strings: 'pad', organ: 'keys', pluck: 'keys', bell: 'keys', lead: 'lead', brass: 'lead', wind: 'lead', guitar: 'chords', choir: 'pad', fx: 'fx', texture: 'fx', loop: 'fx' };
export const roleOf = s => DRUMS.has(s.kind) ? 'drums' : ROLE[s.kind] || 'keys';
/** the pitch at which the sounds of a kind are measured (KINDS in tools/studio_sounds.py) */
export const REF = { 808: 33, sub: 33, bass: 36, bell: 72, lead: 72, wind: 72, choir: 62, guitar: 52, texture: 60 };

const isSample = la => la.y[0] === '*', keyOf = la => isSample(la) ? la.p : la.y, r5 = x => Math.round(x * 1e5) / 1e5, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
/** the parts of `scale` and `samples` that a sound's layers need in a project */
export function needs(sound) {
  const scale = {}, samples = {}; for (const la of sound.voice.layers) { const key = keyOf(la); scale[key] = sound.scale?.[key] || lib.scale[key]; if (isSample(la)) { const k = la.y.slice(1); samples[k] = sound.samples?.[k] || lib.samples[k]; } } return { scale, samples };
}
const with_ = (p, sound) => { const n = needs(sound), samples = { ...p.samples }; for (const k in n.samples) samples[k] = p.samples[k] ? { ...p.samples[k], players: [...new Set([...(p.samples[k].players || []), ...(n.samples[k].players || [])])] } : n.samples[k]; return { ...p, scale: { ...n.scale, ...p.scale }, samples }; };

/** a sound's voice for a song at this tempo: it is written at 120 beats a minute and keeps its seconds */
export function voiceAt(sound, bpm) {
  const k = bpm / (sound.bpm || lib.bpm), { scale, samples } = needs(sound); if (sound.beats) return looped(sound, bpm, samples); if (Math.abs(k - 1) < 1e-9) return sound.voice;
  return { ...sound.voice, len: r5(sound.voice.len * k), layers: sound.voice.layers.map(la => { const s = new Set(scale[keyOf(la)]), a = {}; for (const q in la.a) a[q] = s.has(q) ? r5(la.a[q] * k) : la.a[q]; return { ...la, a, ...(la.dt ? { dt: r5(la.dt * k) } : {}) }; }) };
}

/** a loop that is so many beats long plays a little faster or slower, and so higher or lower, to go along with the song; at half or double time where that is nearer */
function looped(sound, bpm, samples) { const la = sound.voice.layers[0], { dur } = samples[la.y.slice(1)]; let n = sound.beats; const rate = () => dur * bpm / 60 / n; while (rate() > 1.42) n *= 2; while (rate() < 0.71) n /= 2; return { ...sound.voice, len: r5(n), layers: [{ ...la, a: { ...la.a, rate: r5(rate()) } }] }; }

const weight = la => la.amp * (la.dn > 24 ? 0.3 : 1), lead = v => v.layers.reduce((a, la) => isPitched(la) === isPitched(a) ? weight(la) > weight(a) ? la : a : isPitched(la) ? la : a);
/** semitones by which a voice sounds away from its note: the loudest tuned layer, of two as loud the one nearer to the note */
const offset = v => { const l = v.layers.filter(isPitched); if (!l.length) return 0; const most = Math.max(...l.map(x => x.amp)); return Math.round(l.filter(x => x.amp > most * 0.7).reduce((a, x) => Math.abs(x.dn || 0) < Math.abs(a.dn || 0) ? x : a).dn || 0); };
const strength = v => Math.sqrt(v.layers.reduce((n, la) => n + la.amp ** 2, 0)), made = v => v.layers.map(la => la.y).join(), panOf = v => { let n = 0, w = 0; for (const la of v.layers) { n += (la.a.pan || 0) * la.amp; w += la.amp; } return w ? n / w : 0; };
const midi = hz => 69 + 12 * Math.log2(hz / 440);

/** which notes a voice (or all voices of a track, or of one row) plays in the song: [{n, l, v, x}] with every repeat of a block counted once per block */
export function played(p, t, row) {
  const x = M.index(p), out = []; for (const c of p.clips) { const q = x.pats.get(c.p); if (!q || q.track !== t.id || c.mute) continue; for (const m of q.notes) if (row === undefined || (t.voices[m.x || 0]?.row ?? 0) === row) out.push({ n: m.n + (c.tr || 0) + (t.tr || 0), l: m.l, v: m.v ?? 1, x: m.x || 0, t: c.t + m.t, own: m.n }); } return out;
}
const usual = l => { if (!l.length) return null; const s = l.map(m => m.own).sort((a, b) => a - b); const c = new Map(); let best = s[0]; for (const n of s) { c.set(n, (c.get(n) || 0) + 1); if (c.get(n) > (c.get(best) || 0)) best = n; } return best; };

/**
 * Give an instrument this sound: put(project, track id, sound id) for a melodic one, {row} for one row of a drum kit (row 'new': one more row). track null: a new instrument {name}.
 * Notes, words, volume, effects and mixer settings stay, and so do the accents, the place left or right, slides within a note and the octave in which the part was written.
 * level: dB louder or softer than the library's own level (how loud the sound before it was: now.js). Returns [project, track id]
 */
export function put(p, track, id, { row, name, level = 0 } = {}) {
  const s = typeof id === 'object' ? id : get(id); if (!s) throw new Error(`there is no sound "${id}"`); const drum = DRUMS.has(s.kind), t = track && M.index(p).tracks.get(track), voice = voiceAt(s, p.bpm), g = 10 ** (level / 20);
  const plain = { ...voice, layers: voice.layers.map(la => ({ ...la, amp: r5(la.amp * g) })) };
  if (!t) { const n = needs(s); return M.addTrack(p, { name: name || s.name, role: roleOf(s), kind: drum ? 'drums' : 'notes', voices: [{ ...plain, ...(drum ? { row: 0 } : {}) }], fx: [], ...(drum ? { rows: [s.name], sounds: { 0: s.id } } : { sound: s.id }), ...n }); }
  if (t.kind === 'audio') throw new Error(`${t.name} is a recording: it has no sound to change`); const q = with_(p, s);
  if (row === 'new') { if (t.kind !== 'drums') throw new Error(`${t.name} is no drum kit`); const k = t.rows.length, names = new Set(t.rows); let own = name || s.name; for (let i = 2; names.has(own); i++) own = `${name || s.name} ${i}`; return [M.setTrack(q, t.id, { rows: [...t.rows, own], voices: [...t.voices, { ...plain, row: k }], sounds: { ...t.sounds, [k]: s.id } }), t.id]; }
  if (t.kind === 'drums' && row === undefined) throw new Error(`${t.name} is a drum kit: say which row gets the sound`);
  // a row that is muted, moved or turned down in the Channel Rack: worked out from its sound as it was, and set the same way again
  const set = t.kind === 'drums' && rowSettings(t, row), bare = t.kind === 'drums' ? t.voices.map(v => v.raw ? dressed(v, { vol: 1, pan: 0, mute: false }) : v) : t.voices, mine = t.kind === 'drums' ? bare.filter(v => v.row === row) : bare, notes = played(p, t, t.kind === 'drums' ? row : undefined), uses = new Map(); for (const m of notes) uses.set(m.x, (uses.get(m.x) || 0) + 1);
  // accents: how strong each old voice is against the usual one made of the same layers
  const usualOf = new Map(); bare.forEach((v, i) => { if (!mine.includes(v)) return; const k = made(v), n = uses.get(i) || 0, l = usualOf.get(k); if (!l || n > l.n) usualOf.set(k, { n, s: strength(v) }); });
  // pitch: a melodic part keeps its notes and the octave they were written for; a hit sounds as it is at the pitch this row is usually played at
  const old = mine.reduce((a, v) => (uses.get(bare.indexOf(v)) || 0) > (uses.get(bare.indexOf(a)) || 0) ? v : a, mine[0]), hit = EVENTS.has(s.kind), at = usual(notes) ?? 60, wasLib = get(t.kind === 'drums' ? t.sounds?.[row] : t.sound);
  const tuned = old && old.layers.some(isPitched), before = !old || !tuned ? 0 : offset(old) - (wasLib ? offset(wasLib.voice) : 0);
  let up = 0; if (t.kind === 'drums') up = tuned && !wasLib && isPitched(lead(old)) ? 60 - at : before; else if (hit) up = s.f?.hz > 30 && s.f.clear > 0.7 ? Math.round(60 - midi(s.f.hz)) : 60 - at; else if (!wasLib || !EVENTS.has(wasLib.kind)) up = Math.abs(before) <= 24 ? before : 0;
  const own = v => {
    const l = usualOf.get(made(v)), acc = l?.s ? clamp(strength(v) / l.s, 0.05, 4) : 1, pan = r5(panOf(v)), steps = !hit && lead(v).c?.filter(c => c.a.dn !== undefined).map(c => ({ dt: c.dt, a: Object.fromEntries(Object.entries(c.a).filter(([k]) => k === 'dn' || k === 'note_slide')) })), glide = steps?.length && lead(v).a.note_slide;
    return { ...plain, layers: plain.layers.map(la => { const a = { ...la.a }; if (Math.abs(pan) > 0.01) a.pan = r5(clamp((a.pan || 0) + pan, -1, 1)); if (glide && isPitched(la)) a.note_slide = glide; const real = isSampler(la); if (real && Math.abs(acc - 1) > 0.01) a.hit = r5(acc); if (up && isSample(la) && !real) a.rate = r5((a.rate ?? 1) * 2 ** (up / 12)); const dn = r5((la.dn || 0) + up); return { ...la, a, amp: r5(la.amp * acc), ...((real || isPitched(la)) && dn !== (la.dn || 0) ? { dn } : {}), ...(steps?.length && isPitched(la) ? { c: steps } : {}) }; }), ...(v.row === undefined ? {} : { row: v.row }) };
  };
  if (t.kind === 'drums') return [M.setTrack(q, t.id, { voices: t.voices.map((v, i) => v.row === row ? dressed(own(bare[i]), set) : v), sounds: { ...t.sounds, [row]: s.id } }), t.id];
  return [M.setTrack(q, t.id, { voices: t.voices.map(own), sound: s.id }), t.id];
}
