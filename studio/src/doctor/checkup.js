// One check-up of the mix: renders the hook and a verse with every instrument apart, lets the worker find and mend, and has every fix rendered by the engine
// and measured again before it is offered. No page in here: the panel shows what comes out.
import { MOST, renderParts } from '../render.js';
import { index } from '../model.js';
import { facts } from '../brain/facts.js';
import { KICK, beside, stretches } from './stretch.js';

/** a worker as a set of functions; it ends with the signal */
function helper(signal) {
  const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), open = new Map(); let n = 0, dead = null; const fail = e => { dead = e; for (const [, bad] of open.values()) bad(e); open.clear(); w.terminate(); };
  w.onerror = e => fail(new Error(e.message || 'the measuring did not start')); w.onmessage = ({ data }) => { const o = open.get(data.n); if (!o) return; open.delete(data.n); data.bad ? o[1](new Error(data.bad)) : o[0](data.ok); };
  const stop = () => fail(new DOMException('cancelled', 'AbortError')); if (signal?.aborted) stop(); signal?.addEventListener('abort', stop, { once: true });
  return { ask: (what, more = {}, give = []) => new Promise((ok, bad) => { if (dead) return bad(dead); open.set(++n, [ok, bad]); w.postMessage({ n, do: what, ...more }, give); }), end: () => { signal?.removeEventListener('abort', stop); dead = new Error('over'); w.terminate(); } };
}
const buffers = parts => [parts.mix, ...Object.values(parts.tracks)].flat().map(x => x.buffer);
/** the engine is made anew for every rendering; now and then it does not get its memory at the first go */
const again = async (go, signal) => { try { return await go(); } catch (e) { if (signal?.aborted || e.name === 'AbortError' || e.name === 'NotSupportedError') throw e; return go(); } };

/**
 * check(project, {notes, signal, on}) -> {found, vitals, heard, project, stretches, mend(), close()}. on(what, data): 'listen' {at: 0..1, name}, 'found' (the findings, fixes still open), 'fix' (one finding has its fix, or none), all as they come.
 * finding.fix: undefined while it is worked out, null when nothing helps, else {title, ops, project, gone, proof: {before, after, now}}
 * mend({signal, on}) -> {project, steps: [{id, ops, title}], left, after}: one trouble after the other, each on top of the last; `after` is what check() finds in the result. close() when it is no longer needed.
 */
export async function check(project, { notes = [], signal, on = () => {}, render = renderParts, fixes = true } = {}) {
  const f = facts(project), parts = stretches(project, f); if (!parts.length) throw new Error('empty'); const w = helper(signal), whole = parts.reduce((s, x) => s + x.to - x.from, 0); let done = 0;
  try {
    await w.ask('start', { p: project, notes }); const work = [], q = f.drums?.kick != null ? beside(project, project, f.drums.track, KICK, f.drums.kick) : project;
    for (const s of parts) {
      on('listen', { at: done / whole, name: s.name, key: s.key }); const h = await again(() => render(q, { from: s.from, to: s.to, tail: 0, aside: [KICK], signal, onProgress: x => on('listen', { at: (done + x * (s.to - s.from)) / whole, name: s.name, key: s.key }) }), signal);
      done += s.to - s.from; const job = w.ask('sound', { s, parts: h }, buffers(h)); job.catch(() => {}); work.push(job);   // it measures while the next stretch is rendered
    }
    await Promise.all(work); const r = await w.ask('examine'), out = { ...r, project, stretches: parts, at: Date.now(), close: w.end }; on('found', out); if (!fixes) { w.end(); return out; }
    for (const x of out.found) x.fix = await w.ask('fix', { id: x.id }); await prove(project, out.found, parts, w, { signal, render, on });
    out.mend = async ({ signal, on = () => {} } = {}) => { on('think'); const r = await w.ask('all'); if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); if (!r.steps.length) return { ...r, after: null }; on('again'); return { ...r, after: await check(r.project, { notes, signal, render, fixes: false, on }) }; };
    return out;
  } catch (e) { w.end(); throw e; }
}
/** the changed instruments of all fixes in one rendering beside each other, then each fix is judged by what the engine really makes of it */
async function prove(project, found, parts, w, { signal, render, on }) {
  const jobs = [], x = index(project); for (const a of found) if (a.fix) for (const t of a.fix.project.tracks) { const was = x.tracks.get(t.id), same = was && JSON.stringify([was.strip, was.duck]) === JSON.stringify([t.strip, t.duck]); if (!same) jobs.push({ find: a, id: t.id, name: `~${jobs.length}` }); }   // level and balance alone are exact sums: nothing to render
  const proofs = new Map(); if (jobs.length) for (const s of parts) {
    for (let k = 0; k < jobs.length; k += MOST) {   // a copy ducks for the instrument itself, so all of the song goes along, unheard and unmeasured
      const some = jobs.slice(k, k + MOST); let q = project; for (const j of some) q = beside(q, j.find.fix.project, j.id, j.name); const need = new Set(some.flatMap(j => [j.name, index(q).tracks.get(j.name).duck?.by])), keep = q.tracks.filter(t => need.has(t.id)).map(t => t.id), lean = { ...q, tracks: q.tracks.filter(t => need.has(t.id)), patterns: q.patterns.filter(p => need.has(p.track)) }, own = new Set(lean.patterns.map(p => p.id)); lean.clips = q.clips.filter(c => own.has(c.p));
      const h = await again(() => render(lean, { from: s.from, to: s.to, tracks: some.map(j => j.name).filter(n => keep.includes(n)), aside: some.map(j => j.name), tail: 0, signal }), signal); for (const j of some) { if (!proofs.has(j.find)) proofs.set(j.find, []); proofs.get(j.find).push({ key: s.key, id: j.id, sound: h.tracks[j.name] }); }
    }
  }
  for (const a of found) { if (a.fix) { const p = await w.ask('proof', { id: a.id, copies: proofs.get(a) || [] }); a.fix = p?.ok ? { ...a.fix, proof: p } : null; } on('fix', a); }
}
