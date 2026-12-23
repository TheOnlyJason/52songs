// The Project Brain: what every tool of the studio knows about the song and about the person, and where they write down what they learn.
// facts(project) reads the song itself (pure). Brain keeps what is not in the notes: aims, corrections, measurements, habits.
import { index, lengthOf, round } from '../model.js';
import { chordsOf } from './harmony.js';
import { sounding } from '../score.js';

const EPS = 1e-4, known = new WeakMap();
/** what kind of section a name means */
export const kindOf = name => { const s = name.toLowerCase(); return /pre[- ]?(chorus|hook)|build|lift/.test(s) ? 'pre' : /intro|count-?in/.test(s) ? 'intro' : /outro|ending|coda/.test(s) ? 'outro' : /chorus|hook|refrain|drop/.test(s) ? 'hook' : /verse|strophe/.test(s) ? 'verse' : /bridge|middle/.test(s) ? 'bridge' : /break|interlude|solo/.test(s) ? 'break' : 'other'; };
const PARTS = ['vocal', 'backing', 'lead', 'arp', 'keys', 'chords', 'pad', 'bass', 'drums', 'perc', 'fx'];
const drumRow = (t, re) => { const i = (t.rows || []).findIndex(r => re.test(r)); return i < 0 ? null : i; };

/**
 * What is in the song: {key, bpm, meter, bar, bars, seconds, sections, tracks, chords, drums}. Bars count from 1, `from`/`to` are beats.
 * sections: [{i, name, kind, from, to, bars: [first, last], hook, energy 0..1, plays: [track ids]}]
 * tracks: [{id, name, role, kind, part, low, high, perBar, poly, plays: [[first bar, last bar]], vol, pan, mute, solo, effects: [names], duck, sound}]
 * drums: {track, kick, snare, hat, open} (numbers of rows, or null) or null
 */
export function facts(p) {
  let f = known.get(p); if (f) return f; const x = index(p), bars = Math.round(lengthOf(p) / p.bar), solo = p.tracks.some(t => t.solo), load = new Float64Array(bars), use = new Map();
  const tracks = p.tracks.map(t => {
    const notes = sounding(p, t.id), on = new Uint8Array(bars), hits = new Uint16Array(bars), starts = new Set(); let low = Infinity, high = -Infinity, amp = 0;
    for (const s of notes) { const b = Math.min(Math.floor(s.t / p.bar + EPS), bars - 1), z = Math.min(s.t + Math.min(s.m.l, s.c.t + s.c.len - s.t), lengthOf(p)); for (let k = b; k < bars && k * p.bar < z - 0.05; k++) on[k] = 1; on[b] = 1; hits[b]++; starts.add(Math.round(s.t * 24)); if (t.kind === 'notes') { low = Math.min(low, s.n); high = Math.max(high, s.n); } amp += s.m.v ?? 1; }
    const plays = []; for (let b = 0; b < bars; b++) if (on[b]) { const l = plays.at(-1); if (l && l[1] === b) l[1] = b + 1; else plays.push([b + 1, b + 1]); }
    const playing = on.reduce((a, v) => a + v, 0), part = PARTS.includes(t.role) ? t.role : t.kind === 'drums' ? 'drums' : 'keys', weight = { drums: 2, bass: 1.6, vocal: 1.2, backing: 0.8, pad: 0.8, chords: 1.2, keys: 1, lead: 1, arp: 0.8, perc: 0.7, fx: 0.4 }[part], quiet = t.mute || (solo && !t.solo);
    if (!quiet) { const usual = playing ? notes.length / playing : 1; for (let b = 0; b < bars; b++) if (on[b]) load[b] += weight * Math.min(t.vol ?? 1, 1.5) * (0.6 + 0.4 * Math.min(hits[b] / Math.max(usual, 1), 2)); } use.set(t.id, on);
    return { id: t.id, name: t.name, role: t.role, kind: t.kind, part, low: notes.length && t.kind === 'notes' ? low : null, high: notes.length && t.kind === 'notes' ? high : null, perBar: playing ? round(notes.length / playing) : 0, poly: starts.size ? round(notes.length / starts.size) : 0, plays, vol: t.vol ?? 1, pan: t.pan ?? 0, mute: Boolean(t.mute), solo: Boolean(t.solo), effects: [...new Set([...t.fx.map(u => u.fx), ...(t.rack || []).filter(u => !u.off).map(u => u.fx)])], duck: t.duck || null, sound: t.sound || null };
  });
  const most = Math.max(...load, 1e-6), sections = p.sections.map((s, i) => {
    const a = Math.round(s.t / p.bar), z = Math.max(Math.round((s.t + s.len) / p.bar), a + 1), l = [...load.slice(a, z)], kind = kindOf(s.name);
    return { i, name: s.name, kind, from: s.t, to: round(s.t + s.len), bars: [a + 1, z], hook: Boolean(s.hook), energy: round(l.length ? l.reduce((m, v) => m + v, 0) / l.length / most : 0), plays: tracks.filter(t => use.get(t.id).slice(a, z).some(Boolean)).map(t => t.id) };
  });
  const kit = p.tracks.find(t => t.kind === 'drums' && drumRow(t, /kick|bass drum|\bbd\b/i) !== null) || null;
  f = { key: p.key, bpm: p.bpm, meter: p.meter, bar: p.bar, bars, seconds: round(lengthOf(p) * 60 / p.bpm), sections, tracks, chords: chordsOf(p), drums: kit && { track: kit.id, kick: drumRow(kit, /kick|bass drum|\bbd\b/i), snare: drumRow(kit, /snare|clap|\bsn\b/i), hat: drumRow(kit, /(closed|hi-?|^)\s*hat|hat/i), open: drumRow(kit, /open/i) } };
  known.set(p, f); return f;
}
