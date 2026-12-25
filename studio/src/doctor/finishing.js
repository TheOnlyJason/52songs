import { renderParts } from '../render.js';
import { lengthOf } from '../model.js';
import { facts } from '../brain/facts.js';
import { setLine } from '../mixer/lines.js';
import { FULL, MIX, addEffect, effectNamed, share, slotsOf } from '../mixer/effects.js';
import { helper, patient } from './checkup.js';
import { AIM, distance, RECORD } from './finish.js';
import { formOf, unfinished } from './mark.js';
import { medley } from './survey.js';

const RATE = 44100;
const withMix = (p, mix) => { const { mix: _, ...rest } = p; return mix && Object.keys(mix).length ? { ...rest, mix } : rest; };
// Two limiters in a row press the same peaks twice. The person's own gives its place to the new one, which is set by what theirs did; mark.js puts it back.
const ownLimiter = p => { const kinds = [effectNamed('final'), effectNamed('limiter')], u = slotsOf(p, MIX).findLast(x => kinds.some(e => e.fx === x.fx) && !x.off && (x.a?.mix ?? 1) > 0.99), e = kinds.find(k => k.fx === u?.fx); return u ? { unit: u, last: e === kinds[0], push: u.a?.push ?? e.a.push, top: u.a?.top ?? e.a.top } : null; };
const without = (p, u) => { if (!u) return p; const { rack, ...rest } = p.mix, left = rack.filter(x => x !== u); return withMix(p, left.length ? { ...rest, rack: left } : rest); };
function pieces(p) {
  const m = medley(p); if (!m.places.length) { const to = lengthOf(p); return { project: p, to, places: [{ from: 0, to, weight: 1, hook: true }] }; }
  return { project: m.project, to: m.places.at(-1).to, places: m.places.map(s => ({ from: s.from, to: s.to, i: s.i, weight: s.bars[1] - s.bars[0] + 1, hook: s.hook })) };
}
/** The step into the hook, as a curve of the limiter's own Push: the limiter takes most from the hook, so everywhere else it is pushed less. There it follows every change of the song's form, a fade of the person's stays theirs, and an instrument saved by itself does not have it. */
function riding(p, places, back, push) {
  const S = facts(p).sections, all = back.filter(d => d < 0), usual = all.reduce((a, d) => a + d, 0) / all.length, knob = effectNamed('final').knobs[0];
  return S.flatMap((s, i) => { const k = places.findIndex(x => x.i === i), at = share(knob, push + (s.hook || s.kind === 'hook' ? 0 : k < 0 ? usual : back[k])); return [[s.from, at], [s.to, at]]; });
}
function dressed(base, { strip, width, push, top, back }, places) {
  let p = base, i; if (width) [p] = addEffect(p, MIX, effectNamed('width'), { mix: width }); push = Math.round(push * 100) / 100; [p, i] = addEffect(p, MIX, effectNamed('final'), { push, top: Math.round(top * 100) / 100 });
  const mix = { ...p.mix, strip: { ...strip, ...base.mix?.strip } }; if (!Object.keys(mix.strip).length) delete mix.strip; p = withMix(p, mix); return back ? setLine(p, MIX, riding(base, places, back, push), `fx${i}.push`) : p;
}
export async function finish(project, { guide = null, signal, on = () => {}, render: engine = renderParts } = {}) {
  if (project.tracks.some(t => t.solo && !t.mute)) throw new Error('solo'); if (!project.clips.length || project.tracks.every(t => t.mute)) throw new Error('empty'); const said = unfinished(project), own = ownLimiter(said), base = without(said, own?.unit), refined = said !== project, runs = 2 + Boolean(own) + refined; if (base.mix?.vol === 0) throw new Error('zero'); if (slotsOf(base, MIX).length > FULL - 2) throw new Error('full'); const w = helper(signal), render = patient(engine, signal); const done = [];
  const hear = async (p, whole) => { const k = done.push(0) - 1, m = pieces(p), h = await render(m.project, { from: 0, to: m.to, tracks: [], whole, tail: 0, signal, onProgress: x => { done[k] = x; on(done.reduce((a, b) => a + b) / runs); } }), at = b => Math.round(b * 60 / p.bpm * RATE); return { sound: h.mix, ...(whole ? { whole: h.whole } : {}), places: m.places.map(s => ({ ...s, from: at(s.from), to: at(s.to) })) }; };
  try {
    const vol = base.mix?.vol ?? 1, judged = async p => { const h = await hear(p); return w.ask('verdict', h, h.sound.map(c => c.buffer)); }, before = refined ? judged(project) : null; before?.catch(() => {}); const [heard, theirs] = await Promise.all([hear(base, true), own ? judged(said) : null]), plan = await w.ask('finish', { ...heard, level: 0.3 * vol, taken: base.mix?.strip || {}, ...(own ? { own: { push: own.push, top: own.top, last: own.last }, floor: theirs.loud } : {}), guide }, [...heard.sound, ...heard.whole].map(c => c.buffer)); if (plan.was.loud < -60) throw new Error('empty');
    let made = dressed(base, plan, heard.places); const second = await hear(made), now = await w.ask('verdict', second, second.sound.map(c => c.buffer));
    // push and ceiling lowered by the same amount: the limiter does exactly the same, only softer, and that needs no third rendering
    const over = Math.max(now.peak - AIM.peak, now.loud - plan.goal); if (over > 0) { made = dressed(base, { ...plan, push: plan.push - over, top: plan.top - over }, heard.places); now.peak -= over; now.loud -= over; }
    // what the person heard until now may be an earlier finish: that is what the new one is compared with
    const came = await before || theirs || plan.was;
    const far = v => distance(v.bands, guide?.bands || RECORD), told = v => Object.fromEntries(Object.entries({ loud: v.loud, peak: v.peak, range: v.range, wide: v.wide, far: far(v) }).map(([k, x]) => [k, Math.round(x * 1000) / 1000]));
    const mark = { made: made.mix || {}, ...(said.mix ? { before: said.mix } : {}), was: told(came), now: told(now), goal: plan.goal, sections: heard.places.length, form: formOf(project), ...(guide ? { like: guide.name } : {}), did: { strip: plan.strip, width: plan.width, push: plan.push, back: Boolean(plan.back), held: plan.less > 0, ...(own ? { own: true } : {}) } };
    const last = { ...plan, push: plan.push - Math.max(over, 0), top: plan.top - Math.max(over, 0) };
    /** the same finish on a song of the same form whose whole mix has been changed meanwhile: only what the finish adds is laid on it */
    const onto = q => { const now = unfinished(q), theirs = ownLimiter(now), bare = without(now, theirs?.unit); if (slotsOf(bare, MIX).length > FULL - 2) return null; const p = dressed(bare, last, heard.places), { before: _, ...rest } = mark; return { ...p, brain: { ...bare.brain, finish: { ...rest, made: p.mix || {}, ...(now.mix ? { before: now.mix } : {}), form: formOf(q) } } }; };
    w.end(); return { project: { ...made, brain: { ...base.brain, finish: mark } }, mark, plan, was: came, now, onto };
  } catch (e) { w.end(); throw e; }
}
