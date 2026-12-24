import { index, setSong } from '../model.js';
import { foreign, unpack } from '../tune/plan.js';
import { hearKey, parseKey, simpleKey } from './keys.js';

const LEAST_NOTES = 8, LEAST_SECONDS = 4, OUTSIDE = 12, mod = n => ((n % 12) + 12) % 12, SHARPS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'], FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Who sings alone may be a little flat all the way through: the semitones are counted from their own tuning. */
function pitches(notes) {
  let x = 0, y = 0; for (const { a, b, n } of notes) { x += (b - a) * Math.cos(2 * Math.PI * n); y += (b - a) * Math.sin(2 * Math.PI * n); } const off = Math.atan2(y, x) / (2 * Math.PI), out = new Float64Array(12); for (const { a, b, n } of notes) out[mod(Math.round(n - off))] += b - a; return out;
}
const named = (tonic, mode) => simpleKey(`${(/^(minor|dorian|phrygian|harmonic minor)$/.test(mode) ? SHARPS : FLATS)[mod(tonic)]} ${mode}`);
/** {key, by: semitones the voice lies above the song} when it is clearly in another key, else null. The judgement is that of Pitch and time, so that both say the same. notes: [{a, b: seconds, n: pitch}] */
export function sungApart(notes, name) {
  const seconds = notes.reduce((s, m) => s + m.b - m.a, 0); if (notes.length < LEAST_NOTES || seconds < LEAST_SECONDS) return null; const key = parseKey(name), by = foreign(notes, key); return by ? { by, key: named(key.tonic + by, name.trim().replace(/^\S+\s*/, '') || 'major') } : null;
}
/** The key of a tune that is sung with nothing around it, or null when it could be several that differ in their notes. */
export function keyOfTune(notes) {
  const seconds = notes.reduce((s, m) => s + m.b - m.a, 0); if (notes.length < LEAST_NOTES || seconds < LEAST_SECONDS) return null; const had = pitches(notes), top = Math.max(...had), at = n => had.indexOf(Math.max(...[0, 1, -1].map(d => had[mod(Math.round(n) + d)]))), last = at(notes.at(-1).n), heard = hearKey(Array.from(had, x => x < top * 0.03 ? 0 : x), null, last, at(notes[0].n)); if (!heard) return null;
  const fits = k => { const { pcs } = parseKey(k.name); return had.reduce((a, x, i) => a + (pcs.has(i) ? x : 0), 0) / seconds; }; const [best] = heard.all.map(k => ({ name: k.name, fits: fits(k), score: k.score + OUTSIDE * fits(k) })).sort((x, y) => y.score - x.score); return best.fits > 0.9 ? simpleKey(best.name) : null;
}
/** Nothing but drums and voices, and nobody has said which key it is: then the key is only what the empty song came with. */
export const keyIsOpen = p => !p.brain?.key && /^o/.test(p.week) && !p.patterns.some(q => q.notes.length && index(p).tracks.get(q.track)?.kind === 'notes');

export const recordings = p => { const x = index(p), out = new Map(); for (const c of p.clips) { const q = x.pats.get(c.p), t = q && x.tracks.get(q.track); if (t?.kind !== 'audio' || c.mute || t.mute) continue; const s = p.samples[t.voices[q.notes[0]?.x || 0]?.layers[0]?.y.slice(1)]; if (s?.src && !out.has(q.id)) out.set(q.id, { root: s.of?.src || s.src, tuned: s.of?.notes, name: q.name, track: t.id, clip: c.id, at: c.t }); } return [...out.values()]; };

const SOON = 700;
/** Finding the sung notes takes seconds. A recording that was just made is read at once, because what follows builds on its key; older ones only while the panel is open. One at a time, and once. */
export class Voices {
  constructor(app, tell) {
    Object.assign(this, { app, tell, found: new Map(), old: new Set(), busy: false }); const known = () => { this.old = new Set(app.model?.project ? recordings(app.model.project).map(r => r.root) : []); }; known();
    app.model?.on(ch => { if (ch.kind === 'load' || ch.kind === 'replace') known(); else if (ch.kind === 'edit') { this.join(); clearTimeout(this.timer); this.timer = setTimeout(() => this.read(r => !this.old.has(r.root)), SOON); } });
  }
  /** Pitch and time starts after the Brain, so it is looked for with the first change. Who presses "Fix it to the key" at once is served as well: the key is settled before the tuning asks for it. */
  join() {
    const { voice } = this.app.tune || {}; if (!voice?.on || this.joined) return; this.joined = true; voice.on(() => { if (['ready', 'empty'].includes(voice.state) && voice.root && !this.found.has(voice.root)) this.heard(voice.root, voice.found); });
  }
  async read(which = () => true) {
    this.join(); const { voice } = this.app.tune || {}, p = this.app.model?.project; if (this.busy || !voice?.prepare || !p) return; const next = recordings(p).find(r => !this.found.has(r.root) && which(r)); if (!next) return; this.busy = true;
    let notes = []; try { const s = await voice.prepare(next.root); voice.quit(s); notes = s.notes || []; } catch { /* no voice, or not on this device: nothing to say about it */ } this.busy = false; if (!this.found.has(next.root)) this.heard(next.root, notes); this.read(which);
  }
  heard(root, notes) {
    this.found.set(root, notes); this.tell(); const { app } = this, p = app.model.project, r = !this.old.has(root) && recordings(p).find(x => x.root === root); if (!r || app.readOnly) return;
    if (keyIsOpen(p) && recordings(p).length === 1) {
      const key = keyOfTune(notes); if (!key || [...parseKey(key).pcs].every(x => parseKey(p.key).pcs.has(x))) return;
      app.model.edit(`key ${key}, as sung`, q => setSong(q, { key }), { quiet: true }); return app.say(`Your tune is in ${key}. The song goes by it now`, { label: 'Undo', run: () => app.undo() }, 9000);
    }
    if (r.tuned) return; const other = sungApart(notes, p.key), n = other && Math.abs(other.by); if (!other) return;
    // Pitch and time asks the same question by itself when its button was what made the notes known
    setTimeout(() => { if (document.querySelector('dialog[open]') || app.model.project !== p) return; app.say(`You sang this ${n} semitone${n > 1 ? 's' : ''} ${other.by > 0 ? 'higher' : 'lower'} than the song`, { label: other.by > 0 ? 'Bring it down' : 'Bring it up', run: async () => { if (await app.tune.move(r.clip, -other.by)) app.say(`The voice is in ${p.key} now`, { label: 'Make it sit in the song', run: () => app.tune.finish(r.clip) }, 9000); } }, 12000); }, 150);
  }
  /** what stands out about the recordings of this version, in the form of insight.js */
  apart(p) {
    return recordings(p).flatMap(r => { const found = r.tuned ? unpack(r.tuned).map(n => ({ a: n.a, b: n.b, n: n.to ?? n.n })) : this.found.get(r.root), other = found?.length ? sungApart(found, p.key) : null; if (!other) return []; const bar = Math.floor(r.at / p.bar + 1e-3) + 1; return [{ id: `voice:${r.root}`, kind: 'look', weight: 0.92, text: `${r.name} is sung in ${other.key}, the song is in ${p.key}`, bars: [bar, bar], at: r.at, voice: other }]; });
  }
}
