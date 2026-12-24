import { apply } from '../ops.js';
import { check as checkup } from './checkup.js';
import { finish as finishing } from './finishing.js';
import { voicesOf } from './kin.js';
import { formOf, unfinished } from './mark.js';
import { against, inFull, sentence, told } from './say.js';

const LEFT = 0.4;   // of a trouble: below that it is not worth a word
const halves = n => n > 1 ? [n, Math.ceil(n / 2), 1].filter((x, i, l) => l.indexOf(x) === i) : [n];
/** nothing that was not there before, and nothing worse */
const clean = (was, now) => !now.some(x => x.score > 0.15 && !(was.find(o => o.id === x.id)?.score >= x.score - 0.05));
const run = (p, steps) => { for (const s of steps) { const r = apply(p, s.ops); if (r.failed.length) return null; p = r.project; } return p; };

/**
 * The whole mix with one press: what gets in the way is mended on the instruments, heard again, and then the song is finished. Only what has been measured to help goes in; where all of it together gets in its own way, half of it, then the first step.
 * hand: what the person has turned themselves (say.js); against that nothing is done.
 * -> {project, said: one sentence about what one hears now, steps: [{id, title, ops}], left: [title], mark, check}
 */
export async function mix(project, { notes = [], hand = new Map(), signal, on = () => {}, check = checkup, finish = finishing } = {}) {
  const base = unfinished(project), first = await check(base, { notes, signal, glance: false, on: (what, d) => { if (what === 'listen') on('Listening to every instrument', d.at * 0.25); if (what === 'found') on('Trying out what helps', 0.28); if (what === 'sections') on('Trying out what helps', 0.35 + d.at * 0.1); } });
  let steps = [], p = base, after = null; try {
    const skip = first.found.filter(x => against(x, hand)).map(x => x.id); if (first.found.some(x => !skip.includes(x.id))) {
      const all = await first.mend({ signal, skip, on: (what, d) => { if (what === 'listen') on('Listening once more', 0.48 + d.at * 0.12); } });
      for (const n of halves(all.steps.length)) { const some = all.steps.slice(0, n), q = some.length && (n === all.steps.length ? all.project : run(base, some)); if (!q) continue; const heard = n === all.steps.length ? all.after : await check(q, { notes, signal, fixes: false, sections: some.some(s => s.ops.some(o => o.bars)), on: (what, d) => { if (what === 'listen') on('Listening once more', 0.6 + d.at * 0.05); } }); if (!clean(first.found, heard.found)) continue; steps = some; p = q; after = heard; break; }
    }
    const done = await finish(p, { signal, on: at => on('Making it as loud and even as other songs', 0.65 + at * 0.35) }), now = after?.found || first.found, left = now.filter(x => x.score > LEFT && !against(x, hand));
    return { project: done.project, mark: done.mark, steps: steps.map(s => ({ ...s, title: inFull(s.title) })), left: left.map(x => x.title), list: told(project, steps, done.mark), check: first, said: sentence(project, { before: first, after, steps, left, was: done.mark.was, now: done.mark.now }) };
  } finally { first.close?.(); }
}
/** the same mix on a song that has been changed while it was worked out; null when that cannot be done */
export function carried(made, project) {
  const p = run(unfinished(project), made.steps); if (!p || voicesOf(p).join() !== voicesOf(made.project).join()) return null;
  return { ...p, scale: { ...made.project.scale, ...p.scale }, mix: made.project.mix, brain: { ...p.brain, finish: { ...made.mark, form: formOf(p) } } };
}
