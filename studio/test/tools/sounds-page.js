// Plays sounds of the library through the page's own engine and measures them; used by tools/studio_measure.cjs and the tests of the Sound Finder. Runs in the browser.
import { renderParts, MOST } from '/render.js';
import { features, centsOff } from '/sounds/measure.js';
/**
 * list: [{id, voice, notes: [[pitch, beats, seconds of room], ...], sample?}], lib: {scale, samples}. Every sound plays its notes one after the other, 15 sounds at a time, at 120 beats a minute.
 * Returns {id: [what fn makes of each note]}; fn(left, right, rate, note, held)
 */
export async function play(list, lib, fn) {
  const out = {}; for (let i = 0; i < list.length; i += MOST) {
    const set = list.slice(i, i + MOST), tracks = [], patterns = [], clips = [], starts = new Map(); let length = 0;
    for (const s of set) { let t = 0.5; const notes = [], at = []; for (const [n, l, room] of s.notes) { notes.push({ t, n, l, i: notes.length, ...(s.v ? { v: s.v } : {}) }); at.push(t); t += room * 2 + 0.1; } starts.set(s.id, at); length = Math.max(length, t); tracks.push({ id: s.id, name: s.id, role: 'keys', kind: 'notes', fx: [], voices: [s.voice] }); patterns.push({ id: `p-${s.id}`, track: s.id, name: s.id, len: t, notes }); clips.push({ id: `c-${s.id}`, p: `p-${s.id}`, t: 0, len: t }); }
    const scale = {}, samples = {}; for (const s of set) for (const la of s.voice.layers) { const k = la.y[0] === '*' ? la.p : la.y; scale[k] = lib.scale[k]; if (la.y[0] === '*') samples[la.y.slice(1)] = lib.samples[la.y.slice(1)]; }
    const p = { format: 1, week: '99', title: '', genre: '', bpm: 120, key: 'C major', meter: '4/4', bar: 4, length, src: '', master: [], sections: [{ name: 'a', t: 0, len: length }], samples, scale, tracks, patterns, clips };
    const r = await renderParts(p, { from: 0, to: length, tail: 0.1 }); for (const s of set) { const [l, q] = r.tracks[s.id]; out[s.id] = s.notes.map(([n, len, room], k) => { const a = Math.round((starts.get(s.id)[k] / 2 - 0.02) * r.rate), b = Math.min(a + Math.round((room + 0.02) * r.rate), l.length); return fn(l.subarray(a, b), q.subarray(a, b), r.rate, n, len / 2); }); }
  }
  return out;
}
export { features, centsOff };
