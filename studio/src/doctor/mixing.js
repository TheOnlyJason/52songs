import { apply } from '../ops.js';
import { check as checkup } from './checkup.js';
import { finish as finishing } from './finishing.js';
import { formOf, unfinished } from './mark.js';
import { YOURS } from '../sing/one.js';
import { against, inFull, sentence, told } from './say.js';
import { stretches } from './stretch.js';

const LEFT = 0.4;   // of a trouble: below that it is not worth a word
const halves = n => n > 1 ? [n, Math.ceil(n / 2), 1].filter((x, i, l) => l.indexOf(x) === i) : [n];
/** nothing that was not there before, and nothing worse */
const clean = (was, now) => !now.some(x => x.score > 0.15 && !(was.find(o => o.id === x.id)?.score >= x.score - 0.05));
const run = (p, steps) => { for (const s of steps) { const r = apply(p, s.ops); if (r.failed.length) return null; p = r.project; } return p; };

/** where the person hears it happen: the hook, the one they have sung if there is one */
export const hookOf = p => stretches(p)[0];
/**
 * What gets in the way is mended on the instruments, heard again, and the song is finished. Only what has been measured to help goes in: all of it, half of it, the first step, or nothing.
 * hand: byHand() of say.js. on(text, 0..1), heard(project): a version that can be played already.
 * -> {project, said, steps: [{id, title, ops}], left: [{title, kind, tracks}], list, mark, check}
 */
export async function mix(project, { notes = [], hand = new Map(), signal, on = () => {}, heard = () => {}, check = checkup, finish = finishing } = {}) {
  const base = unfinished(project), kept = found => found.filter(x => against(x, hand)).map(x => x.id), listen = 'Listening to every instrument';
  // played on the mix the song has now: without an earlier finish it would drop by 6 dB just when it is called right
  const play = q => { const p = base === project ? q : onFader(project, { ...q, scale: { ...project.scale, ...q.scale }, mix: project.mix }); right = heard(p) ? 'The instruments are right, you hear them already. Now it gets as loud as other songs' : 'The instruments are right. Now it gets as loud as other songs'; };
  let right = ''; const first = await check(base, { notes, signal, glance: false, prove: false, skip: kept, on: (what, d) => { if (what === 'listen') on(listen, d.at * 0.3); if (what === 'steps' && d.steps.length) { play(d.project); on(right, 0.35); } if (what === 'sections') on(right || listen, 0.35 + d.at * 0.1); } });
  let steps = [], p = base, after = null, early = null; const ending = new AbortController(), over = () => ending.abort(); signal?.addEventListener('abort', over, { once: true }); const finishOf = (q, from) => finish(q, { signal: ending.signal, on: at => on(right || 'Now it gets as loud as other songs', from + at * (1 - from)) });
  try {
    const skip = kept(first.found); if (first.found.some(x => !skip.includes(x.id))) {
      // the finish is worked out beside the proof: nearly always the steps stand
      const all = await first.mend({ signal, skip, on: (what, d) => { if (what === 'steps' && d.steps.length) { play(d.project); early = finishOf(d.project, 0.5); early.catch(() => {}); } } });
      for (const n of halves(all.steps.length)) { const some = all.steps.slice(0, n), whole = n === all.steps.length, q = some.length && (whole ? all.project : run(base, some)); if (!q) continue; const now = whole ? all.after : await check(q, { notes, signal, fixes: false, sections: some.some(s => s.ops.some(o => o.bars)) }); if (!clean(first.found, now.found)) continue; steps = some; p = q; after = now; if (!whole) early = null; break; }
      if (!steps.length) early = null;
    }
    const done = await (early || finishOf(p, 0.6)), now = after?.found || first.found, left = now.filter(x => x.score > LEFT && !against(x, hand));
    const own = steps.map(s => ({ ...s, title: inFull(s.title) })), about = some => ({ steps: some, list: told(project, some, done.mark), said: sentence(project, { before: { found: first.found.filter(x => some.length === own.length || some.some(s => s.id === x.id)) }, after, steps: some, left, was: done.mark.was, now: done.mark.now }) });
    return { project: onFader(project, done.project), mark: done.mark, onto: done.onto, about, left: left.map(({ title, kind, tracks }) => ({ title, kind, tracks })), check: first, ...about(own) };
  } finally { signal?.removeEventListener('abort', over); first.close?.(); }
}
/** The voice is one row with one fader, that of its group: what moves all of it moves that fader, or it would show another level than one hears */
export function onFader(was, now) {
  const g = now.groups?.find(g => g.id === YOURS), l = now.tracks.filter(t => t.group === YOURS), old = new Map(was.tracks.map(t => [t.id, t.vol ?? 1])); if (!g || l.length < 2) return now; const by = l.map(t => (t.vol ?? 1) / (old.get(t.id) || NaN)); if (!by.every(k => Math.abs(k - by[0]) < 0.01) || Math.abs(by[0] - 1) < 0.01) return now;
  return { ...now, tracks: now.tracks.map(t => t.group === YOURS ? { ...t, vol: old.get(t.id) } : t), groups: now.groups.map(o => o === g ? { ...g, vol: Math.round((g.vol ?? 1) * by[0] * 1000) / 1000 } : o) };
}
const SET = ['vol', 'pan', 'mute', 'solo', 'strip', 'duck', 'rack', 'fx', 'voices', 'send', 'sound', 'sounds', 'group', 'lines', 'moves'], look = (t, p) => JSON.stringify([...SET.map(k => t[k]), p.groups?.find(g => g.id === t.group)]);
/**
 * The same mix on a song that has been changed since the press: {project, steps, list, said}, or null when its parts are others now.
 * What somebody has turned meanwhile stays as they turned it, and the whole mix keeps everything that was done to it.
 */
export function carried(made, project, from) {
  if (formOf(project) !== formOf(from)) return null; const old = new Map(from.tracks.map(t => [t.id, look(t, from)])), same = new Set(project.tracks.filter(t => old.get(t.id) === look(t, project)).map(t => t.id)), gains = p => p.clips.map(c => `${c.t} ${c.p} ${c.g ?? 1} ${c.mute || ''}`).sort().join(), blocks = gains(project) === gains(from);
  const steps = made.steps.map(s => ({ ...s, ops: s.ops.flatMap(o => o.bars && !blocks ? [] : o.tracks?.[0] === 'all' ? [o.bars || same.size === project.tracks.length ? o : { ...o, tracks: [...same] }] : o.tracks?.some(id => !same.has(id)) ? o.tracks.some(id => same.has(id)) && o.op !== 'level' ? [{ ...o, tracks: o.tracks.filter(id => same.has(id)) }] : [] : [o]) })).filter(s => s.ops.length);
  const base = unfinished(project), p = run(base, steps), done = p && made.onto(onFader(base, p)); return done ? { project: done, ...made.about(steps) } : null;
}
