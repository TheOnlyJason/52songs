import { MOST, renderParts } from '../render.js';
import { index } from '../model.js';
import { facts } from '../brain/facts.js';
import { KICK, beside, stretches } from './stretch.js';
import { LIMIT } from './examine.js';
import { medley, settle } from './survey.js';

export function helper(signal) {
  const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), open = new Map(); let n = 0, dead = null; const fail = e => { dead = e; for (const [, bad] of open.values()) bad(e); open.clear(); w.terminate(); };
  w.onerror = e => fail(new Error(e.message || 'the measuring did not start')); w.onmessage = ({ data }) => { const o = open.get(data.n); if (!o) return; open.delete(data.n); data.bad ? o[1](new Error(data.bad)) : o[0](data.ok); };
  const stop = () => fail(new DOMException('cancelled', 'AbortError')); if (signal?.aborted) stop(); signal?.addEventListener('abort', stop, { once: true });
  return { ask: (what, more = {}, give = []) => new Promise((ok, bad) => { if (dead) return bad(dead); open.set(++n, [ok, bad]); w.postMessage({ n, do: what, ...more }, give); }), end: () => { signal?.removeEventListener('abort', stop); dead = new Error('over'); w.terminate(); } };
}
const PEEK = 4;
const buffers = parts => [parts.mix, ...Object.values(parts.tracks)].flat().map(x => x.buffer);
// The engine now and then does not get its memory at the first go; a second one has always worked.
const again = async (go, signal) => { try { return await go(); } catch (e) { if (signal?.aborted || e.name === 'AbortError' || e.name === 'NotSupportedError') throw e; return go(); } };

const STILL = 20000, QUEUE = 90000;
/** nobody should wait for an engine that has stopped; before its first sound, while it says 0, a call may be waiting for a free core or for its turn */
export const patient = (render, signal, still = STILL) => (p, o = {}) => again(() => new Promise((ok, bad) => {
  const c = new AbortController(); let timer; const over = () => { clearTimeout(timer); signal?.removeEventListener('abort', stop); }, stop = () => { over(); c.abort(); bad(new DOMException('cancelled', 'AbortError')); }, beat = x => { const most = !x && still === STILL ? QUEUE : still; clearTimeout(timer); timer = setTimeout(() => { over(); c.abort(); bad(new Error('the engine stood still')); }, most); };
  if (signal?.aborted) return stop(); signal?.addEventListener('abort', stop); beat(0); render(p, { ...o, signal: c.signal, onProgress: x => { if (c.signal.aborted) return; beat(x); o.onProgress?.(x); } }).then(v => { over(); ok(v); }, e => { over(); bad(e); });
}), signal);

/** What somebody has drawn as a volume curve is meant: a fade is no part that is too quiet */
const undrawn = p => { const flat = o => { if (!o?.lines?.vol) return o; const { vol, ...lines } = o.lines, { lines: _, ...rest } = o; return Object.keys(lines).length ? { ...rest, lines } : rest; }; return { ...p, tracks: p.tracks.map(flat), ...(p.groups ? { groups: p.groups.map(flat) } : {}), ...(p.mix ? { mix: flat(p.mix) } : {}) }; };
export async function check(project, { notes = [], signal, on = () => {}, render: engine = renderParts, still, fixes = true, sections = fixes, glance = true, prove: proofs = true, skip = () => [] } = {}) {
  const heard = patient(engine, signal, still), render = (p, o) => heard(undrawn(p), o); if (project.tracks.some(t => t.solo && !t.mute)) throw new Error('solo'); const f = facts(project), parts = stretches(project, f); if (!parts.length || !f.tracks.some(t => t.plays !== 0 && !t.mute)) throw new Error('empty'); const w = helper(signal), whole = parts.reduce((s, x) => s + x.to - x.from, 0); let out = null;
  try {
    await w.ask('start', { p: project, notes }); const q = f.drums?.kick != null && !index(project).tracks.get(f.drums.track).mute ? beside(project, project, f.drums.track, KICK, f.drums.kick) : project;
    if (glance && fixes) peek(project, q, parts[0], w, { signal, render, on }).catch(() => {});
    // all at once: they share the cores among themselves
    const got = parts.map(() => 0), listen = (s, k, x) => { got[k] = x * (s.to - s.from); on('listen', { at: got.reduce((a, b) => a + b) / whole, name: s.name, key: s.key }); }, work = parts.map(async (s, k) => { listen(s, k, 0); const h = await render(q, { from: s.from, to: s.to, tail: 0, aside: q === project ? [] : [KICK], signal, onProgress: x => listen(s, k, x) }); return w.ask('sound', { s, parts: h }, buffers(h)); }), all = sections ? surveyed(project, project, w, { signal, render, on: (what, d) => { if (out) on(what, d); } }) : null; all?.catch(() => {});
    await Promise.all(work); const r = await w.ask('examine'); out = { ...r, project, stretches: parts, at: Date.now(), close: w.end }; on('found', out); if (!fixes) { if (sections) await survey(project, out, w, { signal, render, on, fixes, first: all }); w.end(); return out; }
    if (proofs) { for (const x of out.found) x.fix = await w.ask('fix', { id: x.id }); await prove(project, out.found, parts, w, { signal, render, on }); } else if (out.found.length) on('steps', await w.ask('all', { skip: skip(out.found) })); if (sections) await survey(project, out, w, { signal, render, on, fixes, first: all });
    out.mend = async ({ signal, skip = [], on = () => {} } = {}) => { on('think'); const first = out.found.filter(x => !skip.includes(x.id) && (x.kind === 'jump' || x.whole) && x.fix).map(x => ({ id: x.id, ops: x.fix.ops, title: x.fix.title })), r = await w.ask('all', { first, skip }); on('steps', r); if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); if (!r.steps.length) return { ...r, after: null }; on('again'); return { ...r, after: await check(r.project, { notes, signal, render: engine, still, fixes: false, sections: r.steps.some(s => s.ops.some(o => o.bars)), on }) }; };
    return out;
  } catch (e) { w.end(); throw e; }
}
// Beside the long stretches: the engine needs a second to start, whatever it plays, and nobody should wait for the end of twenty.
async function peek(project, q, hook, w, { signal, render, on }) {
  const bars = Math.max(1, Math.min(Math.round(PEEK * project.bpm / 60 / project.bar), hook.bars[1] - hook.bars[0] + 1)), s = { ...hook, to: hook.from + bars * project.bar, bars: [hook.bars[0], hook.bars[0] + bars - 1] }; if (s.to >= hook.to) return;
  const h = await render(q, { from: s.from, to: s.to, tail: 0, aside: q === project ? [] : [KICK], signal }); on('glance', { ...await w.ask('glance', { s, parts: h }, buffers(h)), name: s.name, bars: s.bars });
}
async function surveyed(project, p, w, { signal, render, on }) { const m = medley(p); if (m.places.length < 3) return []; const h = await render(m.project, { from: 0, to: m.places.at(-1).to, tracks: [], tail: 0, signal, onProgress: at => on('sections', { at }) }); return w.ask('survey', { first: p === project, p, places: m.places, mix: h.mix, rate: h.rate }, h.mix.map(x => x.buffer)); }
async function survey(project, out, w, { signal, render, on, fixes, first }) {
  const hear = p => surveyed(project, p, w, { signal, render, on });
  let l = await first; if (l.length || fixes) out.vitals = await w.ask('vitals'); if (!l.length) return on('more', out);
  if (fixes) {
    // a hook that is too soft makes other sections look too loud, so it is raised instead of lowering them all
    const soft = out.found.find(x => x.kind === 'lift'), above = l.filter(x => x.above); let p = project; if (soft && above.length) { const fix = settle(project, { ...soft, by: -Math.max(LIMIT.lift + 0.8 - soft.value, ...above.map(x => x.by)), hooks: true }); if (fix) { soft.fix = fix; soft.whole = true; p = fix.project; l = l.filter(x => !x.above); } }
    out.found = [...out.found, ...l]; on('fix', out); for (const x of l) { x.fix = settle(project, x); const next = x.fix && settle(p, x); if (next) p = next.project; } const now = p === project ? l : await hear(p); if (soft?.whole) { if (now.some(q => q.above)) soft.fix = null; else soft.fix.proof = { ok: true, was: soft.value }; } for (const x of l) { const left = now.find(q => q.id === x.id); if (x.fix && left) x.fix = null; else if (x.fix) x.fix.proof = { ok: true, was: x.value }; } if (now.some(q => !l.some(x => x.id === q.id))) for (const x of l) x.fix = null;
    // when only this one hook or verse was moved, the hook that does not rise above the verse is the same trouble told twice
    const lift = out.found.find(x => x.kind === 'lift'), heard = lift && out.stretches.map(s => l.find(x => x.i === s.i)), d = lift && (heard[1]?.by || 0) - (heard[0]?.by || 0); if (lift && lift.value + d >= LIMIT.lift && heard.some(x => x?.fix)) out.found = out.found.filter(x => x !== lift);
  }
  if (!fixes) out.found = [...out.found, ...l]; on('more', out);
}
async function prove(project, found, parts, w, { signal, render, on }) {
  const jobs = [], x = index(project); for (const a of found) if (a.fix) for (const t of a.fix.project.tracks) { const was = x.tracks.get(t.id), same = was && JSON.stringify([was.strip, was.duck]) === JSON.stringify([t.strip, t.duck]); if (!same) jobs.push({ find: a, id: t.id, name: `~${jobs.length}` }); }   // level and balance are exact sums: rendering them again would prove nothing
  const proofs = new Map(); if (jobs.length) for (const s of parts) {
    for (let k = 0; k < jobs.length; k += MOST) {   // a copy ducks for the instrument itself, so that has to play along, unheard and unmeasured
      const some = jobs.slice(k, k + MOST); let q = project; for (const j of some) q = beside(q, j.find.fix.project, j.id, j.name); const need = new Set(some.flatMap(j => [j.name, index(q).tracks.get(j.name).duck?.by])), keep = q.tracks.filter(t => need.has(t.id)).map(t => t.id), lean = { ...q, tracks: q.tracks.filter(t => need.has(t.id)), patterns: q.patterns.filter(p => need.has(p.track)) }, own = new Set(lean.patterns.map(p => p.id)); lean.clips = q.clips.filter(c => own.has(c.p));
      const h = await render(lean, { from: s.from, to: s.to, tracks: some.map(j => j.name).filter(n => keep.includes(n)), aside: some.map(j => j.name), tail: 0, signal }); for (const j of some) { if (!proofs.has(j.find)) proofs.set(j.find, []); proofs.get(j.find).push({ key: s.key, id: j.id, sound: h.tracks[j.name] }); }
    }
  }
  for (const a of found) { if (a.fix) { const p = await w.ask('proof', { id: a.id, copies: proofs.get(a) || [] }); a.fix = p?.ok ? { ...a.fix, proof: p } : null; } on('fix', a); }
}
