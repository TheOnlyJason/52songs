import { index } from '../model.js';
import { unpack } from '../tune/plan.js';
import { parseKey, simpleKey } from './keys.js';

const LEAST_NOTES = 8, LEAST_SECONDS = 4, mod = n => ((n % 12) + 12) % 12, SHARPS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'], FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Who sings alone may be a little flat all the way through: the semitones are counted from their own tuning. */
function pitches(notes) {
  let x = 0, y = 0; for (const { a, b, n } of notes) { x += (b - a) * Math.cos(2 * Math.PI * n); y += (b - a) * Math.sin(2 * Math.PI * n); } const off = Math.atan2(y, x) / (2 * Math.PI), out = new Float64Array(12); for (const { a, b, n } of notes) out[mod(Math.round(n - off))] += b - a; return out;
}
/** {key, by: semitones that would bring the song to the voice} when the voice is clearly in another key than the song, else null. notes: [{a, b: seconds, n: pitch}] */
export function sungApart(notes, name) {
  const seconds = notes.reduce((s, m) => s + m.b - m.a, 0); if (notes.length < LEAST_NOTES || seconds < LEAST_SECONDS) return null; const key = parseKey(name), had = pitches(notes), last = mod(Math.round(notes.at(-1).n)), fits = by => { let s = 0; for (let i = 0; i < 12; i++) if (key.pcs.has(mod(i - by))) s += had[i]; return s / seconds; };
  if (fits(0) > 0.8) return null; let best = null; for (let by = -5; by <= 6; by++) { const tonic = mod(key.tonic + by), score = fits(by) + 0.3 * had[tonic] / seconds + (last === tonic ? 0.1 : 0) - 0.005 * Math.abs(by); if (!best || score > best.score) best = { by, score, tonic }; }
  const mode = name.trim().replace(/^\S+\s*/, '') || 'major'; return fits(best.by) > 0.92 ? { by: best.by, key: simpleKey(`${(/^(minor|dorian|phrygian|harmonic minor)$/.test(mode) ? SHARPS : FLATS)[best.tonic]} ${mode}`) } : null;
}

export const recordings = p => { const x = index(p), out = new Map(); for (const c of p.clips) { const q = x.pats.get(c.p), t = q && x.tracks.get(q.track); if (t?.kind !== 'audio' || c.mute || t.mute) continue; const s = p.samples[t.voices[q.notes[0]?.x || 0]?.layers[0]?.y.slice(1)]; if (s?.src && !out.has(q.id)) out.set(q.id, { root: s.of?.src || s.src, tuned: s.of?.notes, name: q.name, track: t.id, at: c.t }); } return [...out.values()]; };

/** Finding the sung notes takes seconds, so it happens only while the panel is open, one recording at a time, and once. */
export class Voices {
  constructor(app, tell) { Object.assign(this, { app, tell, found: new Map(), busy: false }); setTimeout(() => { const { voice } = app.tune || {}; voice?.on?.(() => { if (['ready', 'empty'].includes(voice.state) && voice.root && !this.found.has(voice.root)) { this.found.set(voice.root, voice.found); tell(); } }); }); }
  async read() {
    const { voice } = this.app.tune || {}; if (this.busy || !voice?.prepare || !this.app.project) return; const next = recordings(this.app.project).find(r => !this.found.has(r.root)); if (!next) return; this.busy = true;
    try { const s = await voice.prepare(next.root); voice.quit(s); this.found.set(next.root, s.notes || []); } catch { this.found.set(next.root, []); } finally { this.busy = false; this.tell(); }
  }
  /** what stands out about the recordings of this version, in the form of insight.js */
  apart(p) {
    return recordings(p).flatMap(r => { const found = r.tuned ? unpack(r.tuned).map(n => ({ a: n.a, b: n.b, n: n.to ?? n.n })) : this.found.get(r.root), other = found?.length ? sungApart(found, p.key) : null; if (!other) return []; const bar = Math.floor(r.at / p.bar + 1e-3) + 1; return [{ id: `voice:${r.root}`, kind: 'look', weight: 0.92, text: `${r.name} is sung in ${other.key}, the song is in ${p.key}`, bars: [bar, bar], at: r.at, voice: other }]; });
  }
}
