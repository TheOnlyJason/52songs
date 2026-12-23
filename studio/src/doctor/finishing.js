import { renderParts } from '../render.js';
import { lengthOf } from '../model.js';
import { MIX, addEffect, effectNamed } from '../mixer/effects.js';
import { again, helper } from './checkup.js';
import { AIM, distance, RECORD } from './finish.js';
import { unfinished } from './mark.js';
import { medley } from './survey.js';

// At this level the page's last limiter never has to work: what it would hide has to come out in the proof.
const QUIET = 0.2, RATE = 44100;
const withMix = (p, mix) => { const { mix: _, ...rest } = p; return mix && Object.keys(mix).length ? { ...rest, mix } : rest; };
function pieces(p) {
  const m = medley(p); if (!m.places.length) { const to = lengthOf(p); return { project: p, to, places: [{ from: 0, to, weight: 1, hook: true }] }; }
  return { project: m.project, to: m.places.at(-1).to, places: m.places.map(s => ({ from: s.from, to: s.to, weight: s.bars[1] - s.bars[0] + 1, hook: s.hook })) };
}
function dressed(base, { strip, width, push, top, less }, vol) {
  let p = base; if (width) [p] = addEffect(p, MIX, effectNamed('width'), { mix: width }); if (push > 0.2 || less > 0) [p] = addEffect(p, MIX, effectNamed('limiter'), { push, top });
  const mix = { ...p.mix, strip: { ...strip, ...base.mix?.strip }, ...(Math.abs(vol - (base.mix?.vol ?? 1)) > 0.002 ? { vol } : {}) }; if (!Object.keys(mix.strip).length) delete mix.strip; return withMix(p, mix);
}
export async function finish(project, { guide = null, signal, on = () => {}, render = renderParts } = {}) {
  if (project.tracks.some(t => t.solo && !t.mute)) throw new Error('solo'); if (!project.clips.length || project.tracks.every(t => t.mute)) throw new Error('empty'); const base = unfinished(project), w = helper(signal); let part = 0;
  const hear = async (p, whole) => { const m = pieces(p), h = await again(() => render(m.project, { from: 0, to: m.to, tracks: [], whole, tail: 0, signal, onProgress: x => on((part + x) / 2) }), signal), at = b => Math.round(b * 60 / p.bpm * RATE); part++; return { sound: h.mix, ...(whole ? { whole: h.whole } : {}), places: m.places.map(s => ({ ...s, from: at(s.from), to: at(s.to) })) }; };
  try {
    const vol = base.mix?.vol ?? 1, quiet = p => ({ ...p, mix: { ...p.mix, vol: (p.mix?.vol ?? 1) * QUIET } }), heard = await hear(base, true), plan = await w.ask('finish', { ...heard, level: 0.3 * vol, taken: base.mix?.strip || {}, guide }, [...heard.sound, ...heard.whole].map(c => c.buffer)); if (plan.was.loud < -60) throw new Error('empty');
    let made = dressed(base, plan, vol); const second = await hear(quiet(made)), now = await w.ask('verdict', { ...second, scale: 1 / QUIET }, second.sound.map(c => c.buffer));
    // the last bit is exact arithmetic: turning the whole mix down needs no third rendering
    const over = Math.max(now.peak - AIM.peak, now.loud - plan.goal); if (over > 0) { made = dressed(base, plan, vol * 10 ** (-over / 20)); now.peak -= over; now.loud -= over; }
    const far = v => distance(v.bands, guide?.bands || RECORD), told = v => Object.fromEntries(Object.entries({ loud: v.loud, peak: v.peak, range: v.range, wide: v.wide, far: far(v) }).map(([k, x]) => [k, Math.round(x * 1000) / 1000]));
    const mark = { made: made.mix || {}, ...(base.mix ? { before: base.mix } : {}), was: told(plan.was), now: told(now), goal: plan.goal, sections: heard.places.length, ...(guide ? { like: guide.name } : {}), did: { strip: plan.strip, width: plan.width, push: plan.push, held: plan.less > 0 } };
    w.end(); return { project: { ...made, brain: { ...base.brain, finish: mark } }, mark, plan, was: plan.was, now };
  } catch (e) { w.end(); throw e; }
}
