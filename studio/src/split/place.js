import { addAudio, addClip, addPattern, emptySong, index, setClips, setNotes } from '../model.js';
import { DRUMS } from './beats.js';

export const PARTS = {
  vocals: { name: 'Vocals', role: 'vocal' }, drums: { name: 'Drums', role: 'perc' }, bass: { name: 'Bass', role: 'bass' }, other: { name: 'Rest', role: 'chords' }, backing: { name: 'Without vocals', role: 'chords' },
};
// The files are quieter than the song by `scale`; the level of the blocks undoes that.
export function placed(p, { parts, dur, title, scale = 1, at = 0, under = null }) {
  const clips = [], tracks = [], from = under && index(p).clips.get(under), g = Math.round(1e4 / scale * (from?.g ?? 1)) / 1e4; let q = p;
  for (const { part, src } of parts) {
    const { name, role } = PARTS[part]; let track, clip; [q, track, clip] = addAudio(q, { src, dur, name: `${name}: ${title}`.slice(0, 80), t: from ? from.t : Math.max(at, 0), role });
    q = setClips(q, clip, c => ({ ...c, g, ...(from ? { len: Math.min(from.len, c.len - (from.off || 0)), off: from.off || 0 } : at < 0 ? { off: -at, len: c.len + at } : {}) })); clips.push(clip); tracks.push(track);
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

export function remix({ parts, dur, title, scale, found, bpm = found?.tempo?.bpm || 120, first = found?.bar || 0, per = 4, week, name }) {
  const at = onGrid({ bar: 1, bpm, per, first, start: found?.start || 0 }), end = Math.max(Math.ceil((at + dur * bpm / 60) / per - 0.05), 1) * per, bare = emptySong({ week, title: name, bpm, key: found?.key?.key || 'C major', bar: per, bars: end / per });
  const marks = [...new Map((found?.sections || []).map(s => [Math.max(Math.round((at + s.at * bpm / 60) / per) * per, 0), s])).entries()].filter(([t]) => t < end).sort((a, b) => a[0] - b[0]); if (marks[0]?.[0] > 0) marks.unshift([0, { name: 'Intro' }]);
  const names = marks[0]?.[1].name === 'Intro' && marks[1]?.[1].name === 'Intro' ? marks.filter((_, i) => i !== 1) : marks, sections = names.map(([t, s], i) => ({ ...bare.sections[0], name: s.name, t, len: (names[i + 1]?.[0] ?? end) - t, i, ...(s.kind === 'hook' ? { hook: true } : {}) }));
  const [p] = placed({ ...bare, ...(sections.length > 1 ? { sections } : {}) }, { parts, dur, title, scale, at }); return { ...p, length: end, clips: p.clips.map(c => ({ ...c, len: Math.min(c.len, end - c.t) })) };
}
