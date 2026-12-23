// How loud the sections of a song are beside each other. To hear all of them in a few seconds, a short piece of each is put one after the other and rendered in one go. Pure, but for the sound that is handed in.
import { splitClips } from '../model.js';
import { apply } from '../ops.js';
import { facts } from '../brain/facts.js';
import { HOP, course, hear, loudness } from './ear.js';
import { plainly } from './examine.js';
import { called } from './remedy.js';

const PIECE = 6, GAP = 0.6, SPARE = 0.4;   // seconds of each section; seconds of silence between two of them; dB past the limit that a fix has to reach
/** apart: dB between sections of one kind; last: how much louder the last hook may be than the others, often meant that way; above: how far another section may be above the loudest hook */
export const JUMP = { apart: 2.5, last: 4.5, above: 1.2 };
/** {project, places: [{i, name, kind, hook, bars, from, to}]}: a piece from the middle of every section that plays, joined; from, to: beats in the new project */
export function medley(p, f = facts(p)) {
  const n = Math.max(1, Math.round(PIECE * p.bpm / 60 / p.bar)), places = [], clips = []; let at = 0;
  for (const s of f.sections) {
    const bars = s.bars[1] - s.bars[0] + 1; if (!s.plays.length || bars < 2) continue; const len = Math.min(n, bars) * p.bar, from = s.from + Math.floor((bars - Math.min(n, bars)) / 2) * p.bar, to = from + len; let q = p; for (const edge of [from, to]) [q] = splitClips(q, q.clips.filter(c => c.t < edge && c.t + c.len > edge).map(c => c.id), edge);
    for (const c of q.clips) if (c.t >= from - 1e-3 && c.t + c.len <= to + 1e-3) clips.push({ ...c, id: `${places.length}:${c.id}`, t: c.t - from + at }); places.push({ i: s.i, name: s.name, kind: s.kind, hook: Boolean(s.hook || s.kind === 'hook'), bars: s.bars, from: at, to: at + len }); at += len + Math.ceil(GAP * p.bpm / 60);
  }
  return { project: { ...p, clips: clips.sort((a, b) => a.t - b.t), sections: [] }, places };
}
/** the sound of the medley -> the loudness of every place (dB); the first moment of each belongs to what rings on from before */
export function louds(mix, places, p, rate) { const c = course(hear(mix, rate)), at = b => Math.round(b * 60 / p.bpm * rate / HOP); return places.map(s => loudness(c, at(s.from) + 5, Math.max(at(s.to) - 2, at(s.from) + 6))); }

const mid = l => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; }, one = x => String(Math.round(Math.abs(x) * 10) / 10);
/** how loud the blocks of a section are set, against as they were made: the one that was moved is the one to put back */
const moved = (p, s) => { const own = p.clips.filter(c => !c.mute && c.t >= (s.bars[0] - 1) * p.bar - 1e-3 && c.t < s.bars[1] * p.bar - 1e-3); return own.length ? Math.abs(own.reduce((a, c) => a + 20 * Math.log10(Math.max(c.g ?? 1, 0.01)), 0) / own.length) : 0; };
/** sections that fall out of line: [{id, kind: 'jump', i, by: dB, than, title, text, bars, score}] */
export function jumps(p, places, loud, spare = 0) {
  const out = [], hooks = places.map((s, k) => [s, k]).filter(([s]) => s.hook), top = hooks.length ? hooks.reduce((a, b) => loud[b[1]] > loud[a[1]] ? b : a) : null, add = (k, by, than, limit) => { const s = places[k], a = plainly(s.name), b = plainly(than.name); if (out.some(x => x.i === s.i)) return; out.push({ id: `jump:${s.i}`, kind: 'jump', key: 'song', i: s.i, by, above: limit === JUMP.above, tracks: [], value: by, weight: 0.5, score: Math.min((Math.abs(by) - limit + spare) / 3 + 0.02, 3), bars: s.bars, title: `${a} is ${one(by)} dB ${by > 0 ? 'louder' : 'quieter'} than ${b}`, text: `${than.hook && !s.hook ? 'The hook should be the loudest part.' : 'Two parts of the same kind should be about equally loud, or it sounds as if someone had turned the volume.'} Measured in ${s.bars[0] === s.bars[1] ? 'bar' : 'bars'} ${s.bars[0]}–${s.bars[1]} and ${than.bars[0]}–${than.bars[1]}.` }); };
  for (const kind of ['hook', 'verse', 'pre']) {
    const l = places.map((s, k) => k).filter(k => kind === 'hook' ? places[k].hook : places[k].kind === kind && !places[k].hook), rest = k => l.filter(x => x !== k); if (l.length < 2) continue;
    if (l.length === 2) { const [a, b] = l, d = loud[a] - loud[b]; const far = kind === 'hook' && d < 0 ? JUMP.last : JUMP.apart; if (Math.abs(d) <= far - spare) continue; const [ma, mb] = [a, b].map(k => moved(p, places[k])), k = Math.abs(ma - mb) > 1 ? (ma > mb ? a : b) : (kind === 'hook') === (d < 0) ? a : b, o = k === a ? b : a; add(k, loud[k] - loud[o], places[o], far); continue; }
    for (const k of l) { const m = mid(rest(k).map(x => loud[x])), d = loud[k] - m, others = rest(k).map(x => loud[x]), wide = Math.max(...others) - Math.min(...others), far = kind === 'hook' && d > 0 && k === l.at(-1) ? JUMP.last : JUMP.apart; if (Math.abs(d) > far - spare && wide < Math.abs(d)) add(k, d, places[rest(k).reduce((x, y) => Math.abs(loud[y] - m) < Math.abs(loud[x] - m) ? y : x)], far); }
  }
  if (top) places.forEach((s, k) => { const d = loud[k] - loud[top[1]]; if (!s.hook && d > JUMP.above - spare) add(k, d, top[0], JUMP.above); }); return out.sort((a, b) => b.score - a.score);
}
/** the change that puts a section (hooks: all hooks) back in line: {ops, title, project} or null */
export function settle(p, x) {
  const { bars, said } = called(p, x.hooks ? facts(p).sections.filter(s => s.hook || s.kind === 'hook') : [{ i: x.i, name: p.sections[x.i].name, bars: x.bars }]), aim = x.above ? x.by + 1.5 : x.by, d = -Math.round(aim * 2) / 2, ops = [{ op: 'level', tracks: ['all'], db: d, bars }], r = apply(p, ops); if (r.failed.length || r.project === p) return null;
  return { ops, project: r.project, title: `Turn everything ${d > 0 ? 'up' : 'down'} ${one(d)} dB in ${said.replace(/, ([^,]*)$/, ' and $1')}`, gone: true };
}
export { SPARE };
