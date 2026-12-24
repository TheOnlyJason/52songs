import { addAudio, addClip, addPattern, emptySong, index, setClips, setNotes, setTrack, splitClips } from '../model.js';
import { DRUMS } from './beats.js';

export const PARTS = {
  vocals: { name: 'Vocals', role: 'vocal' }, drums: { name: 'Drums', role: 'perc' }, bass: { name: 'Bass', role: 'bass' }, other: { name: 'Rest', role: 'chords' }, backing: { name: 'Without vocals', role: 'chords' },
};
const ROW = ['vol', 'tr', 'pan', 'strip', 'rack', 'duck', 'lines', 'send', 'group', 'moves'];
function heardAs(p, clip) {
  const pattern = index(p).pats.get(clip.p), track = index(p).tracks.get(pattern.track), note = pattern.notes[0], voice = track.voices[note?.x || 0];
  return { amp: voice.layers[0].amp / 1.4142 * (voice.vol ?? 1) * (note?.v ?? 1), row: Object.fromEntries(ROW.filter(k => track[k] !== undefined).map(k => [k, track[k]])) };
}
// Only seven minutes are split. `skip`: the seconds of the recording before them, when its block begins too late for the first seven.
export const skipFor = (p, clip, most) => { const k = 60 / p.bpm, off = (clip.off || 0) * k; return off + clip.len * k > most ? off : 0; };
export function placed(p, { parts, dur, title, scale = 1, at = 0, under = null, skip = 0 }) {
  const clips = [], tracks = [], block = under && index(p).clips.get(under), beats = dur * p.bpm / 60, off = block ? (block.off || 0) - skip * p.bpm / 60 : 0; if (block && (off < -1e-3 || beats - off < 0.01)) return [p, [], []];
  // what was not split goes on sounding from the recording itself
  let [q] = block && block.len > beats - off + 0.01 ? splitClips(p, [under], block.t + beats - off) : [p]; const from = block && index(q).clips.get(under), len = from && Math.min(from.len, beats - off);
  // The files are quieter than the song by `scale`; the level of the blocks undoes that.
  const { id: _id, p: _pattern, mute: _mute, tk: _takes, bus: _bus, ...look } = from || {}, g = Math.round(1e4 / scale * (from?.g ?? 1)) / 1e4, { amp = 1, row = {} } = from ? heardAs(q, from) : {};
  for (const { part, src } of parts) {
    const { name, role } = PARTS[part]; let track, clip; [q, track, clip] = addAudio(q, { src, dur, name: `${name}: ${title}`.slice(0, 80), t: from ? from.t : Math.max(at, 0), role, amp }); if (from) q = setTrack(q, track, row);
    q = setClips(q, clip, c => ({ ...c, ...look, g, ...(from ? { len, off: Math.max(off, 0) } : at < 0 ? { off: -at, len: c.len + at } : {}) })); clips.push(clip); tracks.push(track);
  }
  if (from) q = setClips(q, under, c => ({ ...c, mute: true })); return [{ ...q, length: from ? p.length : q.length }, clips, tracks];
}
// Sound before the first bar is kept by moving everything on by whole bars; silence may be cut off.
export function onGrid({ bar, bpm, per, first = 0, start = 0 }) { let at = (bar - 1) * per - first * bpm / 60; while (at < -1e-9 && -at * 60 / bpm > start + 0.02) at += per; return at; }
export function recorded(p) { const used = new Set(p.tracks.flatMap(t => t.voices.flatMap(v => v.layers.map(l => l.y)))); return Object.entries(p.samples).reduce((n, [k, x]) => n + (x.src?.startsWith('own:') && used.has(`*${k}`) ? x.dur : 0), 0); }
// The loop begins on a bar line, so that its grid is the song's.
export function noted(p, { notes = [], hits = [], name, from = 0, to = Infinity, sound }) {
  const inside = l => l.filter(o => o.t > from - 0.05 && o.t < to - 0.02), all = [...inside(notes), ...inside(hits)].sort((a, b) => a.t - b.t); if (!all.length) return [p, null, 0];
  const start = Math.max(Math.floor(all[0].t / p.bar + 0.03) * p.bar, 0), tidy = v => Math.round(v * 1e4) / 1e4, list = all.map(({ t, l = 0.25, n = 60, v = 1, drum }, i) => { const a = Math.max(t, from, start), x = DRUMS.indexOf(drum); return { t: tidy(a - start), l: tidy(Math.min(l, to - a)), n, ...(tidy(v) === 1 ? {} : { v: Math.round(v * 100) / 100 }), ...(x > 0 ? { x } : {}), i }; });
  const end = Math.max(...list.map(o => o.t + (hits.length ? 0.01 : o.l))), len = Math.ceil(end / p.bar - 1e-3) * p.bar; let [q, track] = sound(p), pat, clip; [q, pat] = addPattern(q, track, len, name); q = setNotes(q, pat, list); [q, clip] = addClip(q, pat, start); return [{ ...q, length: Math.max(q.length, start + len) }, clip, list.length];
}

export function remix({ parts, dur, title, scale, found, bpm = found?.tempo?.bpm || 120, first = found?.bar || 0, per = 4, meter, week, name }) {
  const at = onGrid({ bar: 1, bpm, per, first, start: found?.start || 0 }), end = Math.max(Math.ceil((at + dur * bpm / 60) / per - 0.05), 1) * per, bare = emptySong({ week, title: name, bpm, key: found?.key?.key || 'C major', bar: per, bars: end / per, ...(meter ? { meter: `${meter} (bar = ${per} beats)` } : {}) });
  const marks = []; for (const s of found?.sections || []) { const t = Math.max(Math.round((at + s.at * bpm / 60) / per) * per, 0); if (!marks.length || (t - marks.at(-1).t >= 4 * per && end - t >= 4 * per)) marks.push({ t: marks.length ? t : 0, s }); }
  const sections = marks.map(({ t, s }, i) => ({ ...bare.sections[0], name: s.name, t, len: (marks[i + 1]?.t ?? end) - t, i, ...(s.kind === 'hook' ? { hook: true } : {}) }));
  const song = { ...bare, ...(sections.length > 1 ? { sections } : {}) }, [p] = placed(song, { parts, dur, title, scale, at }); return { ...p, length: end, sections: song.sections, clips: p.clips.map(c => ({ ...c, len: Math.min(c.len, end - c.t) })) };
}
