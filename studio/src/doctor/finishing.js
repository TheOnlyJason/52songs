import { renderParts } from '../render.js';
import { lengthOf } from '../model.js';
import { FULL, MIX, addEffect, effectNamed, slotsOf } from '../mixer/effects.js';
import { helper, patient } from './checkup.js';
import { AIM, distance, RECORD } from './finish.js';
import { unfinished } from './mark.js';
import { medley } from './survey.js';

// At this level the page's last limiter never has to work: what it would hide has to come out in the proof.
const QUIET = 0.2, RATE = 44100;
const withMix = (p, mix) => { const { mix: _, ...rest } = p; return mix && Object.keys(mix).length ? { ...rest, mix } : rest; };
// Two limiters in a row press the same peaks twice. The person's own gives its place to the new one, which is set by what theirs did; mark.js puts it back.
const ownLimiter = p => { const e = effectNamed('limiter'), u = slotsOf(p, MIX).findLast(x => x.fx === e.fx && !x.off && (x.a?.mix ?? 1) > 0.99); return u ? { unit: u, push: u.a?.push ?? e.a.push, top: u.a?.top ?? e.a.top } : null; };
const without = (p, u) => { if (!u) return p; const { rack, ...rest } = p.mix, left = rack.filter(x => x !== u); return withMix(p, left.length ? { ...rest, rack: left } : rest); };
function pieces(p) {
  const m = medley(p); if (!m.places.length) { const to = lengthOf(p); return { project: p, to, places: [{ from: 0, to, weight: 1, hook: true }] }; }
  return { project: m.project, to: m.places.at(-1).to, places: m.places.map(s => ({ from: s.from, to: s.to, weight: s.bars[1] - s.bars[0] + 1, hook: s.hook })) };
}
function dressed(base, { strip, width, push, top, less }, vol) {
  let p = base; if (width) [p] = addEffect(p, MIX, effectNamed('width'), { mix: width }); if (push > 0.2 || less > 0) [p] = addEffect(p, MIX, effectNamed('limiter'), { push, top });
  const mix = { ...p.mix, strip: { ...strip, ...base.mix?.strip }, ...(Math.abs(vol - (base.mix?.vol ?? 1)) > 0.002 ? { vol } : {}) }; if (!Object.keys(mix.strip).length) delete mix.strip; return withMix(p, mix);
}
export async function finish(project, { guide = null, signal, on = () => {}, render: engine = renderParts } = {}) {
  if (project.tracks.some(t => t.solo && !t.mute)) throw new Error('solo'); if (!project.clips.length || project.tracks.every(t => t.mute)) throw new Error('empty'); const said = unfinished(project), own = ownLimiter(said), base = without(said, own?.unit), refined = said !== project, runs = 2 + Boolean(own) + refined; if (base.mix?.vol === 0) throw new Error('zero'); if (slotsOf(base, MIX).length > FULL - 2) throw new Error('full'); const w = helper(signal), render = patient(engine, signal); let part = 0;
  const hear = async (p, whole) => { const m = pieces(p), h = await render(m.project, { from: 0, to: m.to, tracks: [], whole, tail: 0, signal, onProgress: x => on((part + x) / runs) }), at = b => Math.round(b * 60 / p.bpm * RATE); part++; return { sound: h.mix, ...(whole ? { whole: h.whole } : {}), places: m.places.map(s => ({ ...s, from: at(s.from), to: at(s.to) })) }; };
  try {
    const vol = base.mix?.vol ?? 1, quiet = p => ({ ...p, mix: { ...p.mix, vol: (p.mix?.vol ?? 1) * QUIET } }), judged = async p => { const h = await hear(p); return w.ask('verdict', h, h.sound.map(c => c.buffer)); }, theirs = own ? await judged(said) : null, heard = await hear(base, true), plan = await w.ask('finish', { ...heard, level: 0.3 * vol, taken: base.mix?.strip || {}, ...(own ? { own: { push: own.push, top: own.top }, floor: theirs.loud } : {}), guide }, [...heard.sound, ...heard.whole].map(c => c.buffer)); if (plan.was.loud < -60) throw new Error('empty');
    let made = dressed(base, plan, vol); const second = await hear(quiet(made)), now = await w.ask('verdict', { ...second, scale: 1 / QUIET }, second.sound.map(c => c.buffer));
    // the last bit is exact arithmetic: turning the whole mix down needs no third rendering
    const over = Math.max(now.peak - AIM.peak, now.loud - plan.goal); if (over > 0) { made = dressed(base, plan, vol * 10 ** (-over / 20)); now.peak -= over; now.loud -= over; }
    // what the person heard until now may be an earlier finish: that is what the new one is compared with
    const came = refined ? await judged(project) : theirs || plan.was;
    const far = v => distance(v.bands, guide?.bands || RECORD), told = v => Object.fromEntries(Object.entries({ loud: v.loud, peak: v.peak, range: v.range, wide: v.wide, far: far(v) }).map(([k, x]) => [k, Math.round(x * 1000) / 1000]));
    const mark = { made: made.mix || {}, ...(said.mix ? { before: said.mix } : {}), was: told(came), now: told(now), goal: plan.goal, sections: heard.places.length, ...(guide ? { like: guide.name } : {}), did: { strip: plan.strip, width: plan.width, push: plan.push, held: plan.less > 0, ...(own ? { own: true } : {}) } };
    w.end(); return { project: { ...made, brain: { ...base.brain, finish: mark } }, mark, plan, was: came, now };
  } catch (e) { w.end(); throw e; }
}
