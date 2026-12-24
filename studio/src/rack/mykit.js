import * as M from '../model.js';
import * as R from './steps.js';
import { kindOf } from './groove.js';

const { index, round } = M, keyOf = la => la.y[0] === '*' ? la.p : la.y, unique = (used, name) => { let n = name; for (let k = 2; used.has(n); k++) n = `${name} ${k}`; used.add(n); return n; };
/** a voice for another tempo: a drum lasts as many seconds as before */
function retimed(v, scale, k) {
  if (Math.abs(k - 1) < 1e-9) return v; const layers = l => l.map(la => { const own = new Set(scale[keyOf(la)] || []), timed = a => Object.fromEntries(Object.entries(a).map(([n, x]) => [n, own.has(n) ? round(x * k) : x])); return { ...la, a: timed(la.a), ...(la.dt ? { dt: round(la.dt * k) } : {}), ...(la.c ? { c: la.c.map(c => ({ dt: round(c.dt * k), a: timed(c.a) })) } : {}) }; });
  return { ...v, len: round(v.len * k), layers: layers(v.layers), ...(v.raw ? { raw: layers(v.raw) } : {}) };
}
/** the sounds of a drum instrument with all that was set on them, without a single note: to keep and to take along into other songs */
export function kitFrom(p, id) {
  const t = index(p).tracks.get(id), names = new Set(t.voices.flatMap(v => [...v.layers, ...v.raw || []])), samples = {}, scale = {}; for (const la of names) { scale[keyOf(la)] = p.scale[keyOf(la)] || []; if (la.y[0] === '*') samples[la.y.slice(1)] = p.samples[la.y.slice(1)]; }
  const channel = Object.fromEntries(['vol', 'pan', 'strip', 'long'].filter(k => t[k] !== undefined).map(k => [k, t[k]]));
  return structuredClone({ v: 1, name: t.name, bpm: p.bpm, rows: t.rows.map((name, r) => ({ name, ...(t.sounds?.[r] ? { sound: t.sounds[r] } : {}), voices: t.voices.filter(v => (v.row ?? 0) === r).map(({ row: _, ...v }) => v) })), samples, scale, channel });
}
/** what a sample is called in this song: the same name can mean another recording here */
function fitted(p, kit) {
  const as = new Map(), samples = { ...p.samples }; for (const [name, s] of Object.entries(kit.samples)) { let own = name; for (let i = 2; samples[own] && (samples[own].src || '') !== (s.src || ''); i++) own = `${name}_${i}`; as.set(name, own); samples[own] = samples[own] ? { ...samples[own], players: [...new Set([...(samples[own].players || []), ...(s.players || [])])] } : s; }
  const scale = { ...kit.scale, ...p.scale }, k = p.bpm / kit.bpm, named = l => l.map(la => la.y[0] === '*' ? { ...la, y: `*${as.get(la.y.slice(1))}` } : la); return { samples, scale, voice: v => { const w = retimed(v, kit.scale, k); return { ...w, layers: named(w.layers), ...(w.raw ? { raw: named(w.raw) } : {}) }; } };
}
/** the kit in this song: a new drum instrument, or its sounds for `track`, whose loops then play with them: a row takes the sound of the same name, or else the first free one of its kind. What the kit has more comes as new rows. -> [project, track] */
export function kitInto(p, kit, { track } = {}) {
  const { samples, scale, voice } = fitted(p, kit), q = { ...p, samples, scale };
  if (!track) { const sounds = Object.fromEntries(kit.rows.flatMap((r, i) => r.sound ? [[i, r.sound]] : [])), [made, id] = M.addTrack(q, { name: kit.name, role: 'drums', kind: 'drums', rows: kit.rows.map(r => r.name), voices: kit.rows.flatMap((r, row) => r.voices.map(v => ({ ...voice(v), row }))), fx: [], scale: {}, samples: {} }); return [M.setTrack(made, id, { ...kit.channel, ...(Object.keys(sounds).length ? { sounds } : {}) }), id]; }
  const t = index(q).tracks.get(track), free = new Set(kit.rows.keys()), of = new Map(), take = (r, k) => { of.set(r, k); free.delete(k); }; t.rows.forEach((n, r) => { const k = [...free].find(i => kit.rows[i].name.toLowerCase() === n.toLowerCase()); if (k !== undefined) take(r, k); }); t.rows.forEach((n, r) => { if (of.has(r)) return; const k = [...free].find(i => kindOf(kit.rows[i].name) === kindOf(n) && kindOf(n) !== 'perc'); if (k !== undefined) take(r, k); });
  const used = new Set(t.rows), more = [...free], sounds = { ...t.sounds }; for (const [r, k] of of) { if (kit.rows[k].sound) sounds[r] = kit.rows[k].sound; else delete sounds[r]; }
  const voices = t.voices.map(v => { const k = of.get(v.row ?? 0); return k === undefined ? v : { ...voice(kit.rows[k].voices[0]), row: v.row ?? 0 }; }); more.forEach((k, i) => { for (const v of kit.rows[k].voices) voices.push({ ...voice(v), row: t.rows.length + i }); if (kit.rows[k].sound) sounds[t.rows.length + i] = kit.rows[k].sound; });
  return [M.setTrack(q, track, { rows: [...t.rows, ...more.map(k => unique(used, kit.rows[k].name))], voices, sounds }), track];
}
