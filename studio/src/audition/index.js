import { facts } from '../brain/facts.js';
import { KICK, beside } from '../doctor/stretch.js';
import { index } from '../model.js';
import { STOPS } from '../engine.js';
import { scope } from './scope.js';

const heardBefore = new WeakMap();
const withKick = p => { const d = facts(p).drums; return d?.kick != null && !index(p).tracks.get(d.track).mute ? [beside(p, p, d.track, KICK, d.kick), [KICK]] : [p, []]; };
const listen = async (render, p, s, signal) => { const [q, aside] = withKick(p); return render(q, { from: s.from, to: s.to, tail: 0, aside, signal }); };
/** The song before is often asked for again, with the next idea: its last stretch is kept. Copies go to the worker, for that reason. */
const kept = (render, p, s, signal) => { const mark = `${s.from}-${s.to}`, was = heardBefore.get(p); if (was?.mark === mark) return was.sound; const sound = listen(render, p, s, signal); heardBefore.set(p, { mark, sound }); sound.catch(() => { if (heardBefore.get(p)?.sound === sound) heardBefore.delete(p); }); return sound; };

/**
 * Hears a change before the person does. README.md has the answer in full; null when nothing that sounds is different.
 * wish: what was asked for, in the person's words. ops: how it was made, so that a level that was meant is not taken for an accident.
 */
export async function audition(before, after, { wish = '', ops = [], notes = [], repair = true, signal, render } = {}) {
  if (!STOPS && !render) throw new DOMException('this browser cannot listen in the background', 'NotSupportedError'); const t0 = performance.now(), what = scope(before, after); if (!what) return null; render ||= (await import('../render.js')).renderParts;
  const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), open = new Map(); let n = 0; const fail = e => { for (const [, no] of open.values()) no(e); open.clear(); }, stop = () => { fail(new DOMException('cancelled', 'AbortError')); w.terminate(); };
  w.onerror = e => fail(new Error(e.message || 'the listening did not start')); w.onmessage = ({ data }) => { const o = open.get(data.n); if (!o) return; open.delete(data.n); data.bad ? o[1](new Error(data.bad)) : o[0](data.ok); }; if (signal?.aborted) { stop(); throw new DOMException('cancelled', 'AbortError'); } signal?.addEventListener('abort', stop, { once: true });
  const ask = (what, more, give = []) => new Promise((ok, no) => { open.set(++n, [ok, no]); w.postMessage({ n, do: what, ...more }, give); }), buffers = parts => [parts.mix, ...Object.values(parts.tracks)].flat().map(x => x.buffer);
  try {
    const { main, same, verse } = what, old = same || { ...main, to: Math.min(main.to, before.length) }, jobs = [kept(render, before, old, signal).then(parts => ask('sound', { side: 'a', p: before, s: old, parts })), listen(render, after, main, signal).then(parts => ask('sound', { side: 'b', p: after, s: main, parts }, buffers(parts))), ...(verse ? [listen(render, after, verse, signal).then(parts => ask('sound', { side: 'verse', p: after, s: verse, parts }, buffers(parts)))] : [])];
    await Promise.all(jobs); const t1 = performance.now(), r = await ask('judge', { before, after, scope: what, wish, ops, notes, repair }); return { ...r, ...told(r), listened: Math.round(t1 - t0), took: Math.round(performance.now() - t0) };
  } finally { signal?.removeEventListener('abort', stop); w.terminate(); }
}

/** said: one line for the person. closing: something measured to end an answer with. forClaude: only what the page could not solve. */
export function told(r) {
  const n = r.done.length, name = r.where.name, lift = r.numbers.lift, d = r.numbers.now.loud - r.numbers.before.loud, said = !r.found.length ? `Checked in ${name}: nothing got worse.` : `Checked in ${name}: ${n ? `${n} thing${n > 1 ? 's' : ''} put right (${r.done.map(x => x.title).join('; ')})` : ''}${n && r.left.length ? '. ' : ''}${r.left.length ? `${r.left.length === 1 ? 'one thing is' : `${r.left.length} things are`} left: ${r.left.map(x => x.text).join('; ')}` : ''}.`;
  const closing = lift !== null && lift >= 1 ? `${name} is now ${Math.round(lift * 10) / 10} dB above the verse.` : Math.abs(d) >= 0.7 ? `${name} is ${Math.abs(d).toFixed(1)} dB ${d > 0 ? 'louder' : 'softer'} than before.` : `${name} is as loud as before.`;
  const forClaude = r.left.length ? `Measured in ${name}, bars ${r.where.bars.join('-')}, after the page's own repairs${n ? ` (${r.done.map(x => x.title).join('; ')})` : ''}:\n${r.left.map(x => `- ${x.text}`).join('\n')}` : ''; return { said, closing, forClaude };
}
