import { apply } from '../ops.js';
import { check as checkup } from './checkup.js';
import { finish as finishing } from './finishing.js';
import { voicesOf } from './kin.js';
import { formOf, unfinished } from './mark.js';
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
  const base = unfinished(project), kept = found => found.filter(x => against(x, hand)).map(x => x.id), listen = 'Listening to every instrument. You hear the song as it was', last = 'The instruments are right, you hear them already. Now it gets as loud as other songs';
  let right = false; const first = await check(base, { notes, signal, glance: false, prove: false, skip: kept, on: (what, d) => { if (what === 'listen') on(listen, d.at * 0.3); if (what === 'steps' && d.steps.length) { right = true; heard(d.project); on(last, 0.35); } if (what === 'sections') on(right ? last : listen, 0.35 + d.at * 0.1); } });
  let steps = [], p = base, after = null, early = null; const ending = new AbortController(), over = () => ending.abort(); signal?.addEventListener('abort', over, { once: true }); const finishOf = (q, from) => finish(q, { signal: ending.signal, on: at => on(last, from + at * (1 - from)) });
  try {
    const skip = kept(first.found); if (first.found.some(x => !skip.includes(x.id))) {
      // the finish is worked out beside the proof: nearly always the steps stand
      const all = await first.mend({ signal, skip, on: (what, d) => { if (what === 'steps' && d.steps.length) { heard(d.project); early = finishOf(d.project, 0.5); early.catch(() => {}); } } });
      for (const n of halves(all.steps.length)) { const some = all.steps.slice(0, n), whole = n === all.steps.length, q = some.length && (whole ? all.project : run(base, some)); if (!q) continue; const now = whole ? all.after : await check(q, { notes, signal, fixes: false, sections: some.some(s => s.ops.some(o => o.bars)) }); if (!clean(first.found, now.found)) continue; steps = some; p = q; after = now; if (!whole) early = null; break; }
      if (!steps.length) early = null;
    }
    const done = await (early || finishOf(p, 0.6)), now = after?.found || first.found, left = now.filter(x => x.score > LEFT && !against(x, hand));
    return { project: done.project, mark: done.mark, steps: steps.map(s => ({ ...s, title: inFull(s.title) })), left: left.map(({ title, kind, tracks }) => ({ title, kind, tracks })), list: told(project, steps, done.mark), check: first, said: sentence(project, { before: first, after, steps, left, was: done.mark.was, now: done.mark.now }) };
  } finally { signal?.removeEventListener('abort', over); first.close?.(); }
}
/** the same mix on a song that has been changed while it was worked out; null when that cannot be done */
export function carried(made, project) {
  const p = run(unfinished(project), made.steps); if (!p || voicesOf(p).join() !== voicesOf(made.project).join()) return null;
  return { ...p, scale: { ...made.project.scale, ...p.scale }, mix: made.project.mix, brain: { ...p.brain, finish: { ...made.mark, form: formOf(p) } } };
}
