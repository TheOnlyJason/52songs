import { facts } from '../brain/facts.js';
import { index } from '../model.js';
import { sounding } from '../score.js';
import { all as effects } from '../times.js';
import { heard } from '../takes/diff.js';

const BARS = 8, LEAST = 4, SECONDS = 15, EPS = 1e-3;
const keyOf = s => s.hook || s.kind === 'hook' ? 'hook' : s.kind === 'verse' ? 'verse' : 'part';
const cut = (p, s, from, n, key = keyOf(s)) => { const bar = Math.round(from / p.bar) + 1; return { key, i: s.i, name: s.name, from, to: from + n * p.bar, bars: [bar, bar + n - 1], whole: s.bars }; };
const most = p => Math.max(1, Math.min(BARS, Math.floor(SECONDS * p.bpm / 60 / p.bar)));
const nearVerse = (f, s) => f.sections.filter(x => x.kind === 'verse' && x.plays.length).sort((a, b) => (b.i < s.i) - (a.i < s.i) || Math.abs(a.i - s.i) - Math.abs(b.i - s.i))[0];
const played = (p, id, s) => JSON.stringify(sounding(p, id, s.from, s.to - EPS).filter(h => h.t >= s.from - EPS).map(h => [Math.round((h.t - s.from) * 200), h.n, Math.round(h.m.l * 50), h.m.x || 0]));
/** What the faders and the blocks give an instrument in these bars: a level that somebody has chosen. */
export function given(p, id, s) {
  const x = index(p), t = x.tracks.get(id); if (!t) return 1; let w = 0, g = 0; for (const c of x.lanes.get(id) || []) { if (c.mute) continue; const d = Math.min(c.t + c.len, s.to) - Math.max(c.t, s.from); if (d > EPS) { w += d; g += d * (c.g ?? 1); } } return (t.vol ?? 1) * (p.groups?.find?.(k => k.id === t.group)?.vol ?? 1) * (w ? g / w : 1);
}
const setting = t => JSON.stringify([t.strip || 0, t.rack || 0, t.fx || 0, t.send || 0]);

const alone = p => p.tracks.filter(t => t.solo).map(t => t.id).sort().join(), same = (a, b) => JSON.stringify(a || 0) === JSON.stringify(b || 0);
/** What belongs to no single instrument: then every one of them has to be heard again. */
const wholeSong = (a, b) => alone(a) !== alone(b) || !same(a.groups, b.groups);
function touchedBy(before, after, what, main, twin) {
  const A = index(before), B = index(after), clips = new Set([...[...what.clips.keys()].map(id => B.pats.get(B.clips.get(id)?.p)?.track), ...what.gone.map(n => n.track), ...what.lost.map(n => n.track)]);
  return after.tracks.filter(t => clips.has(t.id) || what.tracks.includes(t.id) || !A.tracks.has(t.id)).map(t => { const was = A.tracks.get(t.id); return { id: t.id, fresh: !was, notes: !was || played(before, t.id, twin) !== played(after, t.id, main), set: Boolean(was) && setting(was) !== setting(t), sound: Boolean(was) && !same(was.voices, t.voices), ducked: Boolean(t.duck) && !same(was?.duck, t.duck) }; });
}
/** The section of the song before that a new one is held against: of its own kind and near it. */
const cousin = (f, g, s) => { const near = l => [...l].sort((a, b) => Math.abs(a.i - s.i) - Math.abs(b.i - s.i))[0], sings = g.sections.filter(x => x.plays.length); return near(sings.filter(x => keyOf(x) === keyOf(s))) || near(sings) || g.sections[0]; };

/**
 * What to listen to: the bars where most is different, in the strongest section that was touched, and a verse when that section is a hook.
 * null when nothing that sounds is different. `at`: the answer of an earlier call whose bars are kept.
 */
export function scope(before, after, at = null) {
  const found = heard(after, before), other = wholeSong(before, after), what = other ? { ...found, whole: true, spans: [[0, after.length]] } : found; if (!what.spans.length) return null;
  const broad = what.whole || !same(before.mix?.lines, after.mix?.lines) || effects(before).length + effects(after).length > 0 && !same(before.times, after.times), rest = (main, twin) => ({ spans: what.spans, whole: broad, tracks: touchedBy(before, after, what, main, twin), gone: before.tracks.filter(t => !index(after).tracks.has(t.id)).map(t => t.id), added: what.notes.size > 0, alone: alone(before) !== alone(after) }); if (at) return { ...at, ...rest(at.main, at.same) };
  const f = facts(after), g = facts(before), B = index(after), rate = s => (s.hook ? 1 : 0) + s.energy * 0.5, moved = [...what.clips.keys()].map(id => B.clips.get(id)).filter(Boolean).map(c => [c.t, c.t + c.len]).concat(what.gone.map(n => [n.t, n.end])), over = (l, s) => l.reduce((sum, [a, z]) => sum + Math.max(0, Math.min(z, s.to) - Math.max(a, s.from)), 0), within = s => what.spans.reduce((sum, [a, z]) => sum + Math.max(0, Math.min(z, s.to) - Math.max(a, s.from)), 0);
  const touched = f.sections.filter(s => within(s) > EPS); if (!touched.length) return null; const worth = s => rate(s) + Math.min(within(s) / (4 * after.bar), 1) + 1.5 * Math.min(over(moved, s) / (4 * after.bar), 1), [s] = [...touched].sort((a, b) => worth(b) - worth(a)), first = [...moved].sort((a, b) => a[0] - b[0]).find(([a, z]) => z > s.from + EPS && a < s.to - EPS) || what.spans.find(([a, z]) => z > s.from + EPS && a < s.to - EPS), long = Math.round((s.to - s.from) / after.bar), n = Math.min(most(after), long);
  const start = Math.max(0, Math.min(Math.floor((Math.max(first[0], s.from) - s.from) / after.bar + EPS), long - Math.min(Math.max(n, LEAST), long))), main = cut(after, s, s.from + start * after.bar, Math.min(n, long - start)), twin = g.sections.find(x => x.id === s.id), was = twin || cousin(f, g, s), had = Math.round((was.to - was.from) / before.bar), bars = main.bars[1] - main.bars[0] + 1, late = twin && had >= start + bars ? start : 0, old = cut(before, was, was.from + late * before.bar, Math.max(1, Math.min(bars, had - late)), main.key);
  const verse = main.key === 'hook' && nearVerse(f, s), calm = verse ? cut(after, verse, verse.from, Math.min(LEAST, most(after), Math.round((verse.to - verse.from) / after.bar))) : null;
  const sister = calm && g.sections.find(x => x.id === verse.id && Math.abs(x.from - verse.from) < EPS && x.to >= calm.to - EPS);
  return { ...rest(main, old), main, same: old, exact: Boolean(twin) && late === start && Math.abs(old.to - old.from - (main.to - main.from)) < EPS, isNew: !twin, verse: calm, verseWas: sister ? cut(before, sister, calm.from, calm.bars[1] - calm.bars[0] + 1) : null };
}

/** Does this instrument play the tune along? Then it belongs a little below it. */
export function doubles(p, id, tune, s) {
  const a = sounding(p, id, s.from, s.to - EPS), b = sounding(p, tune, s.from, s.to - EPS); if (a.length < 4 || !b.length) return false; const near = a.filter(x => b.some(y => Math.abs(x.t - y.t) < 0.06 && Math.abs(Math.round(x.n - y.n)) % 12 === 0)).length; return near / a.length > 0.7;
}
export const density = (p, s) => { const solo = p.tracks.some(t => t.solo); let n = 0; for (const t of p.tracks) if (!t.mute && (!solo || t.solo)) n += new Set(sounding(p, t.id, s.from, s.to - EPS).map(h => Math.round(h.t * 24))).size; return n / (s.to - s.from); };

/** What a wish will most likely be compared with, before there is a change: the bars it is about, else the hook, and a verse beside a hook. */
export function stand(p, about) {
  const f = facts(p), sings = f.sections.filter(s => s.plays.length), at = about && sings.find(s => about.from < s.to - EPS && about.to > s.from + EPS), s = at || sings.filter(x => x.hook).sort((a, b) => b.energy - a.energy)[0] || [...sings].sort((a, b) => b.energy - a.energy)[0]; if (!s) return []; const long = Math.round((s.to - s.from) / p.bar), start = at ? Math.max(0, Math.min(Math.floor((about.from - s.from) / p.bar + EPS), Math.max(long - LEAST, 0))) : 0, main = cut(p, s, s.from + start * p.bar, Math.min(most(p), long - start));
  const v = main.key === 'hook' && nearVerse(f, s); return [main, ...(v ? [cut(p, v, v.from, Math.min(LEAST, most(p), Math.round((v.to - v.from) / p.bar)))] : [])];
}
