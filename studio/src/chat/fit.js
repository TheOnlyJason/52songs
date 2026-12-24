import { blobs } from '../blobs.js';
import { addTrack, index, prepare, removeTrack } from '../model.js';
import { parseKey } from '../theory.js';
import { sounding } from '../score.js';
import { facts } from '../brain/facts.js';
import { HARMONIC, addPart, harmonize, keyFor, lay, moved } from '../ghost/compose.js';
import { emptied, heardAt, inside } from '../ghost/next.js';
import { bring } from '../arrive.js';

const EPS = 1e-3, GOOD = 0.6, pc = n => ((Math.round(n) % 12) + 12) % 12, VOICE = { len: 1, layers: [{ y: 'beep', m: 's', amp: 1, a: { sustain: 1 } }] };

const sungOver = (line, from, to) => line.map(m => ({ n: m.n, l: Math.min(m.t + m.l, to) - Math.max(m.t, from) })).filter(m => m.l > 0.05);
/** 0..1: how much of what is sung in a bar belongs to a chord; null: nothing is sung there */
function fitting(line, chord, from, to) { const l = sungOver(line, from, to), all = l.reduce((a, m) => a + m.l, 0); return !all ? null : !chord ? 0 : l.reduce((a, m) => a + ((chord.full || chord.pcs).has(pc(m.n)) ? m.l : 0), 0) / all; }

/**
 * New chords under a sung line [{t, l, n}] (beats of the song): {project, text, from}, or {project: null, said}.
 * Bars whose chord fits stay as they are: somebody chose them.
 */
export function chordsUnder(p, line) {
  if (line.length < 3) return { project: null, said: 'There is too little to hear for finding chords' }; const { bar } = p, from = Math.floor(Math.min(...line.map(m => m.t)) / bar + EPS) * bar, to = Math.ceil(Math.max(...line.map(m => m.t + m.l)) / bar - 0.1) * bar, count = Math.max(Math.round((to - from) / bar), 1), S = { t: from, len: count * bar };
  const [empty, id] = addTrack({ ...p, tracks: [], patterns: [], clips: [] }, { name: 'Sung', role: 'vocal', kind: 'notes', voices: [VOICE] }), under = q => prepare(lay(q, id, line.map(m => ({ ...m, t: m.t - from })), from, S.len, 'Sung')[0]); let alone = under(empty); const other = keyFor(alone); if (other) alone = { ...alone, key: other };
  const backing = facts(p).tracks.filter(t => HARMONIC.has(t.part) && t.kind === 'notes' && !t.mute && inside(p, t.id, S).length), found = harmonize(alone, from, to), was = heardAt(p, from), where = `bars ${Math.round(from / bar) + 1}-${Math.round(from / bar) + count}`, aside = other ? `. You sing in ${other}, the song is in ${p.key}` : '';
  if (!backing.length) { const [with_, tune] = addTrack(p, { name: 'Sung', role: 'vocal', kind: 'notes', voices: [VOICE] }), r = addPart({ ...prepare(lay(with_, tune, line.map(m => ({ ...m, t: m.t - from })), from, S.len, 'Sung')[0]), key: other || p.key }, 'chords', { from, to: from + S.len }); return r ? { project: { ...removeTrack(r.project, tune), key: p.key }, text: `Chords under what you sang, ${where}${aside}`, from } : null; }
  const bars = found.map((chord, i) => { const a = from + i * bar, old = was(i * bar), now = fitting(line, old, a, a + bar), then = fitting(line, chord, a, a + bar); return now === null || now >= GOOD || then <= now + 0.25 ? null : chord; }), changed = bars.filter(Boolean).length; if (!changed) return { project: null, said: `The chords fit what you sang already${aside}` };
  let q = p; for (const t of backing) { const own = index(p).tracks.get(t.id), notes = inside(p, t.id, S), at = m => Math.min(Math.floor(m.t / bar + 0.004), count - 1), to_ = b => bars[Math.min(Math.floor(b / bar + 0.004), count - 1)] || was(b), turned = moved(notes.filter(m => bars[at(m)]), t.part, was, to_, parseKey(other || p.key), bar); if (!notes.some(m => bars[at(m)])) continue; q = lay(emptied(q, t.id, S), t.id, [...notes.filter(m => !bars[at(m)]), ...turned].sort((a, b) => a.t - b.t).map(m => ({ ...m, n: m.n - (own.tr || 0) })), from, S.len, 'Chords for the voice')[0]; }
  return { project: prepare(q), text: `New chords under what you sang: ${changed} of ${count} bars, ${where}${aside}`, from, changed: bars.map((c, i) => c && Math.round(from / bar) + i + 1).filter(Boolean) };
}

const recordingOf = (p, c) => { const x = index(p), q = x.pats.get(c.p), t = x.tracks.get(q.track), key = t.voices[q.notes[0]?.x || 0]?.layers[0].y.slice(1); return p.samples[key]?.src; };
/** a loop that was dropped in and follows the song's tempo and key: nobody sang it */
const fitted = (p, c) => { const x = index(p), q = x.pats.get(c.p), t = x.tracks.get(q.track); return Boolean(p.samples[t.voices[q.notes[0]?.x || 0]?.layers[0].y.slice(1)]?.of?.loop); };
/** which recording or melody is meant: the selected one, or else what was sung last; for "the melody" what is written comes first */
export function sungIn(p, { ids = [], of }) {
  const x = index(p), track = c => x.tracks.get(x.pats.get(c.p).track), voices = p.clips.filter(c => !c.mute && track(c).kind === 'audio' && !['drums', 'bass', 'perc'].includes(track(c).role) && recordingOf(p, c)?.startsWith('own:') && !fitted(p, c)), chosen = voices.filter(c => ids.includes(c.id)), tune = p.tracks.find(t => t.kind === 'notes' && !t.mute && t.role === 'vocal' && x.lanes.get(t.id)?.length) || p.tracks.find(t => t.kind === 'notes' && !t.mute && t.role === 'lead' && x.lanes.get(t.id)?.length);
  if (chosen.length) return { clips: chosen.slice(0, 1) }; if (of === 'melody' && tune) return { tune }; if (voices.length) { const own = voices.filter(c => /vocal|backing/.test(track(c).role)), last = track((own.length ? own : voices).at(-1)); return { clips: voices.filter(c => track(c).id === last.id) }; } return tune ? { tune } : null;
}

/** listens to what was sung and proposes chords for it; resolves with what to tell the person */
export async function fitChords(app, { ids, of }) {
  const p = app.project, week = app.state.week, sung = sungIn(p, { ids, of }); if (!sung) return 'There is nothing sung in this song yet. Record your voice, then say it again.'; let line = [];
  if (sung.tune) line = sounding(p, sung.tune.id).map(h => ({ t: h.t, l: h.m.l, n: h.n })); else {
    const [{ decode }, { toNotes }] = await Promise.all([bring('split/run.js'), bring('split/to-notes.js')]), heard = new Map(); for (const c of sung.clips) {
      const src = recordingOf(p, c); if (!heard.has(src)) { const bytes = await blobs.get(src); if (!bytes) return 'This recording is not on this device.'; const { left, right } = await decode(bytes.slice(0)); heard.set(src, (await toNotes({ left, right }, { kind: 'tune' })).notes); }
      const start = c.t - (c.off || 0); for (const m of heard.get(src)) { const a = Math.max(start + m.at * p.bpm / 60, c.t), z = Math.min(start + (m.at + m.len) * p.bpm / 60, c.t + c.len); if (z - a > 0.05) line.push({ t: a, l: z - a, n: m.n }); }
    }
  }
  if (app.state.week !== week) return ''; if (app.model.project !== p) return 'The song was changed while the page listened, so nothing was done. Say it again.'; const r = chordsUnder(p, line); if (!r) return 'No fitting chords were found.'; if (!r.project) return `${r.said}.`;
  await app.sounds?.ready; return app.takes.propose({ tool: 'chat', title: 'Chords that fit what you sang', versions: [{ title: r.text, project: r.project }] }) ? `${r.text}. Compare it, keep it or take it back in the green bar.` : 'The chords are like that already.';
}
