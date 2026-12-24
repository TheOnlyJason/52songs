import { index } from '../model.js';
import { read } from './cast.js';
import { FORMS, formOf, plan, suits, sungAs } from './forms.js';
import { RESHAPES, reshape } from './again.js';
import { build, isOwn, sourceOf } from './build.js';
import { waysOf } from './moves.js';

const CONTRAST = { pop: ['club', 'ballad'], hiphop: ['festival', 'loop'], club: ['pop', 'ballad'], festival: ['hiphop', 'ballad'], ballad: ['pop', 'club'], loop: ['pop', 'festival'], clip: ['festival', 'hiphop'], guide: ['pop', 'club'] };

/** [{title, note, plan, project}]; each version keeps the plan it was built from, so that the panel can go on from the one that is heard */
// nobody has said whether it is the verse or the hook that was sung: one of the three takes it the other way, to be heard
export function threeShapes(p, { take, form, extras, guide, voice }) {
  const first = form || suits(p, read(p, take)), id = first.id || first, short = id === 'clip', forms = [first, ...CONTRAST[id]], shapes = guide && id !== 'guide' ? [first, guide, forms[1]] : forms;
  const as = sungAs(p, take), other = as === 'hook' ? 'verse' : 'hook'; return shapes.map((f, i) => { const shape = f.id ? f : formOf(f), pl = plan(p, { take, form: i || form?.id ? shape : first, seconds: short ? 30 : undefined, extras, ...(as ? { voice: voice || (i === 1 ? other : as) } : {}) }); return { title: shape.name, note: as ? `Your voice is the ${pl.voice}` : shape.about, plan: pl, project: build(p, pl) }; });
}
export const threeReshapes = p => ['short', 'first', 'long'].map(id => { const r = RESHAPES.find(k => k.id === id), pl = reshape(p, id); return { title: r.name, note: r.about, plan: pl, project: build(p, pl) }; });

const FEELS = [
  { title: 'More air', note: 'Fewer notes, more room', drums: ['light', 'hats'], perc: ['quiet'], bass: ['held', 'simple'], chords: ['thin', 'held'], pad: ['soft'], melody: ['sparse'], counter: null, backing: null },
  { title: 'Fuller', note: 'Wider and with more on top', drums: ['open', 'crash'], bass: ['octaves'], chords: ['wide'], pad: ['wide'], melody: ['double', 'high'], counter: ['double'], backing: [] },
  { title: 'Half time', note: 'The beat takes it slower, chords one note at a time', drums: ['half'], bass: ['held'], chords: ['broken'], pad: ['held'], melody: ['verse', 'low'], counter: ['answer'] },
  { title: 'Builds up', note: 'Begins small and gathers speed', drums: ['lift', 'build'], bass: ['held'], chords: ['fadein'], pad: ['fadein'], melody: ['climb', 'fadein'], counter: ['late'], backing: ['late'] },
  { title: 'Without the kick', note: 'The kick waits', drums: ['nokick'], bass: ['simple', 'held'], chords: ['drive'], melody: ['other', 'low'] },
  { title: 'Bare', note: 'Only what carries it', drums: ['quiet'], perc: null, chords: null, counter: null, backing: null, pad: ['quiet'], bass: [], melody: ['soft'] },
  { title: 'Muffled, then clear', note: 'Opens slowly', drums: ['late'], perc: ['late'], bass: ['simple'], chords: ['muffled'], pad: ['muffled'], melody: ['soft'] },
];
const KEEPS_WORDS = new Set(['double', 'high', 'soft', 'quiet', 'fadein']);

export function threeTakes(p, pl, i) {
  const S = pl.sections[i], M = sourceOf(p, pl, S), at = pl.sections.slice(0, i).reduce((n, s) => n + s.bars, 0) * p.bar, len = S.bars * p.bar, print = q => { const x = index(q); return q.tracks.filter(t => !isOwn(t)).map(t => x.lanes.get(t.id).filter(c => !c.mute && c.t < at + len - 0.01 && c.t + c.len > at + 0.01).map(c => `${c.t - at} ${c.len} ${c.off || 0} ${c.g ?? 1} ${c.tr || 0} ${c.bus?.length || 0} ${x.pats.get(c.p).notes.map(m => `${m.t},${m.n},${m.l},${m.v ?? 1}`).join(' ')}`).join('/')).join('|'); };
  const known = new Set([print(build(p, pl))]), out = [];
  for (const f of FEELS) {
    if (out.length === 3) break; if (f.title === 'Without the kick' && !M.has('kick')) continue; const all = f.title === 'Fuller' && !S.same ? [...new Set([...S.play, ...M.own.filter(t => !isOwn(t.track)).map(t => t.id)])] : S.play, ways = {}, play = [];
    for (const id of all) {
      const T = M.tracks.get(id), wish = f[T?.part]; if (!T?.notes.length) continue; if (isOwn(T.track) || T.part === 'fx' || wish === undefined) { play.push(id); if (S.with?.[id]) ways[id] = S.with[id]; continue; }
      if (wish === null) continue; const can = waysOf(T), sung = T.notes.some(m => m.w), w = wish.find(k => can.includes(k) && (!sung || KEEPS_WORDS.has(k))); play.push(id); if (w) ways[id] = [w];
    }
    if (!play.length) continue; const { with: _, level, ...own } = S, next = { ...own, play, ...(Object.keys(ways).length ? { with: ways } : {}), ...(level === undefined ? {} : { level: f.title === 'Fuller' ? 1 : level }) }, plan_ = { ...pl, sections: pl.sections.map((s, k) => k === i ? next : s) }, project = build(p, plan_), mark = print(project); if (known.has(mark)) continue; known.add(mark); const beat = play.some(id => ['drums', 'perc'].includes(M.tracks.get(id)?.part)), other = f.title === 'Half time' && !beat; out.push({ title: other ? 'Another feel' : f.title, note: other ? 'Broken chords, a calmer tune' : f.note, plan: plan_, project });
  }
  return out;
}

const NAMES = { intro: 'Intro', verse: 'Verse', pre: 'Pre-Chorus', hook: 'Chorus', bridge: 'Bridge', break: 'Breakdown', outro: 'Outro' };
export function guideForm(guide) {
  if (!guide?.sections?.length) return null; const all = [], top = guide.sections.reduce((a, b) => b.energy > a.energy ? b : a), any = guide.sections.some(s => s.kind === 'hook');
  guide.sections.forEach((s, i, l) => { const kind = !any && s === top ? 'hook' : NAMES[s.kind] ? s.kind : i === 0 ? 'intro' : i === l.length - 1 ? 'outro' : s.energy < 0.45 ? 'break' : 'verse', secs = Math.max(s.to - s.from, 1), last = all.at(-1); if (last?.kind === kind && last.secs + secs < 45) { last.energy = (last.energy * last.secs + s.energy * secs) / (last.secs + secs); last.secs += secs; } else all.push({ kind, secs, energy: s.energy }); });
  if (all.length < 2) return null; const seen = {}, parts = all.slice(0, 24).map(s => ({ ...s, opt: 0, name: `${NAMES[s.kind]} ${seen[s.kind] = (seen[s.kind] || 0) + 1}` }));
  return { id: 'guide', name: `Like ${String(guide.name || 'your guide song').slice(0, 40)}`, about: 'The sections and the energy of your guide song, with your own music', seconds: Math.round(Math.min(Math.max(parts.reduce((s, k) => s + k.secs, 0), 30), 360)), parts };
}
export const formsFor = guide => { const g = guideForm(guide); return g ? [g, ...FORMS] : FORMS; };
