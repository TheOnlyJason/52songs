import { STOPS } from '../engine.js';
import { facts } from '../brain/facts.js';
import { FULL, addEffect, effectNamed, slotsOf } from '../mixer/effects.js';
import { renderParts } from '../render.js';
import { helper, patient } from './checkup.js';
import { LOST } from './small.js';
import { beside, stretches } from './stretch.js';

const BARS = 4, COPY = '~over', EFFECT = effectNamed('overtones');
const placed = (p, id, a) => addEffect(p, id, EFFECT, a)[0];
const buffers = h => [h.mix, ...Object.values(h.tracks)].flat().map(c => c.buffer);
/**
 * What of the hook is lost on a small loudspeaker, and how to get it back:
 * {place, lost: [{id, name, loss, behind}], falls, fix: {id, title, project, proof: {loss, low, loud}, lost} | null, full, from, to}
 * loss: by how many dB an instrument falls back against the whole mix there; lost: those that lose LOST or more. Only the bass gets a fix: overtones, never louder lows.
 */
export async function elsewhere(project, { place = 'phone', signal, render: engine = renderParts, on = () => {} } = {}) {
  if (!STOPS) throw new DOMException('this browser cannot compute instruments apart', 'NotSupportedError'); if (project.tracks.some(t => t.solo && !t.mute)) throw new Error('solo');
  const f = facts(project), hook = stretches(project, f)[0]; if (!hook || !f.tracks.some(t => t.plays !== 0 && !t.mute)) throw new Error('empty'); const from = hook.from, to = Math.min(hook.to, from + BARS * project.bar), w = helper(signal), render = patient(engine, signal), names = new Map(f.tracks.map(t => [t.id, t.name]));
  const bass = f.tracks.filter(t => t.part === 'bass' && t.plays !== 0 && !t.mute && project.tracks.find(x => x.id === t.id).kind === 'notes').map(t => t.id);
  try {
    const room = bass.filter(id => slotsOf(project, id).length < FULL); let q = project; room.forEach((id, k) => { q = beside(q, placed(project, id, { mix: 1, dry: 0 }), id, `${COPY}${k}`); });
    const h = await render(q, { from, to, tail: 0, aside: room.map((_, k) => `${COPY}${k}`), onProgress: x => on(x * 0.6) }), r = await w.ask('elsewhere', { place, parts: h, bass: room.map((id, k) => ({ id, copy: `${COPY}${k}` })) }, buffers(h)), lost = r.lost.map(x => ({ ...x, name: names.get(x.id) }));
    const out = { place, lost, falls: r.falls, fix: null, full: lost.some(x => bass.includes(x.id) && !room.includes(x.id)), from, to }, worst = lost.find(x => x.mix); if (!worst) { w.end(); return out; }
    const next = placed(project, worst.id, { mix: worst.mix }), again = await render(next, { from, to, tail: 0, onProgress: x => on(0.6 + x * 0.4) }), proof = await w.ask('elsewhere', { place, parts: again, bass: [], was: true, id: worst.id }, buffers(again)); w.end();
    const gain = worst.loss - proof.loss; if ((gain > 3 || gain > 1 && proof.loss < LOST) && Math.abs(proof.low) <= 1 && Math.abs(proof.loud) <= 0.5) out.fix = { id: worst.id, title: `Give ${worst.name} overtones`, project: next, proof, lost: proof.lost.map(x => ({ ...x, name: names.get(x.id) })) }; return out;
  } catch (e) { w.end(); throw e; }
}
