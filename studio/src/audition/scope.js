import { facts } from '../brain/facts.js';
import { index } from '../model.js';
import { sounding } from '../score.js';
import { heard } from '../takes/diff.js';

const BARS = 8, LEAST = 4, SECONDS = 15, EPS = 1e-3;
const keyOf = s => s.hook || s.kind === 'hook' ? 'hook' : s.kind === 'verse' ? 'verse' : 'part';
const cut = (p, s, from, n, key = keyOf(s)) => { const bar = Math.round(from / p.bar) + 1; return { key, i: s.i, name: s.name, from, to: from + n * p.bar, bars: [bar, bar + n - 1], whole: s.bars }; };
const most = p => Math.max(1, Math.min(BARS, Math.floor(SECONDS * p.bpm / 60 / p.bar)));
const setting = t => JSON.stringify([t.strip || 0, t.rack || 0, t.fx || 0, t.duck || 0, t.send || 0]);

/**
 * What to listen to: the bars where most is different, in the strongest section that was touched, and a verse when that section is a hook.
 * null when nothing that sounds is different.
 */
export function scope(before, after) {
  const what = heard(after, before); if (!what.spans.length) return null; const f = facts(after), g = facts(before), A = index(before), B = index(after), rate = s => (s.hook ? 1 : 0) + s.energy * 0.5, within = s => what.spans.reduce((sum, [a, z]) => sum + Math.max(0, Math.min(z, s.to) - Math.max(a, s.from)), 0);
  const touched = f.sections.filter(s => within(s) > EPS); if (!touched.length) return null; const [s] = [...touched].sort((a, b) => rate(b) + Math.min(within(b) / (4 * after.bar), 1) - rate(a) - Math.min(within(a) / (4 * after.bar), 1)), first = what.spans.find(([a, z]) => z > s.from + EPS && a < s.to - EPS), long = Math.round((s.to - s.from) / after.bar), n = Math.min(most(after), long);
  const start = Math.max(0, Math.min(Math.floor((Math.max(first[0], s.from) - s.from) / after.bar + EPS), long - Math.min(Math.max(n, LEAST), long))), main = cut(after, s, s.from + start * after.bar, Math.min(n, long - start)), twin = g.sections.find(x => x.id === s.id) || g.sections.find(x => x.i === s.i) || null, same = twin && Math.abs(twin.to - twin.from - (s.to - s.from)) < EPS ? cut(before, twin, twin.from + start * before.bar, main.bars[1] - main.bars[0] + 1, main.key) : null;
  const clips = new Set([...what.clips.keys()].map(id => B.pats.get(B.clips.get(id)?.p)?.track)), tracks = after.tracks.filter(t => clips.has(t.id) || what.tracks.includes(t.id) || !A.tracks.has(t.id)).map(t => { const was = A.tracks.get(t.id); return { id: t.id, fresh: !was, notes: clips.has(t.id), set: Boolean(was) && setting(was) !== setting(t), vol: Boolean(was) && (was.vol ?? 1) !== (t.vol ?? 1) }; });
  const verse = main.key === 'hook' && f.sections.filter(x => x.kind === 'verse' && x.plays.length).sort((a, b) => (b.i < s.i) - (a.i < s.i) || Math.abs(a.i - s.i) - Math.abs(b.i - s.i))[0], other = verse ? cut(after, verse, verse.from, Math.min(LEAST, most(after), Math.round((verse.to - verse.from) / after.bar))) : null;
  return { spans: what.spans, whole: what.whole, main, same, verse: other, tracks, gone: before.tracks.filter(t => !B.tracks.has(t.id)).map(t => t.id) };
}

/** Does this instrument play the tune along? Then it belongs a little below it. */
export function doubles(p, id, tune, s) {
  const a = sounding(p, id, s.from, s.to - EPS), b = sounding(p, tune, s.from, s.to - EPS); if (a.length < 4 || !b.length) return false; const near = a.filter(x => b.some(y => Math.abs(x.t - y.t) < 0.06 && Math.abs(Math.round(x.n - y.n)) % 12 === 0)).length; return near / a.length > 0.7;
}
export const density = (p, s) => { const solo = p.tracks.some(t => t.solo); let n = 0; for (const t of p.tracks) if (!t.mute && (!solo || t.solo)) n += new Set(sounding(p, t.id, s.from, s.to - EPS).map(h => Math.round(h.t * 24))).size; return n / (s.to - s.from); };
