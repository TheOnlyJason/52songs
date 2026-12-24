import { STOPS } from '../engine.js';
import { gather } from './gather.js';
import { joined, lean, withKick } from './pieces.js';
import { scope, stand } from './scope.js';
import { bring } from '../arrive.js';

const marks = new WeakMap(), ready = new Map(); let count = 0, worker = null, asked = 0; const open = new Map(), markOf = p => { if (!marks.has(p)) marks.set(p, ++count); return marks.get(p); };
/** One ear for all: it remembers the song before, which the next idea is compared with, too. */
function ask(what, more, give = []) {
  if (!worker) { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onerror = e => { const w = worker; worker = null; w.terminate(); ready.clear(); for (const [, no] of open.values()) no(new Error(e.message || 'the listening did not start')); open.clear(); }; worker.onmessage = ({ data }) => { const o = open.get(data.n); if (!o) return; open.delete(data.n); data.bad ? o[1](new Error(data.bad)) : o[0](data.ok); }; }
  return new Promise((ok, no) => { open.set(++asked, [ok, no]); worker.postMessage({ n: asked, do: what, ...more }, give); });
}
const buffers = parts => [...(parts.mix ? parts.mix : []), ...Object.values(parts.tracks).flat()].map(x => x.buffer);

/** Several stretches of a song with these instruments apart, in one go where that is possible. */
async function play(render, p, list, { tracks, aside = [], signal }) {
  const one = list.length > 1 && joined(p, list), opts = { tracks, aside, tail: 0, signal }; if (!one) return Promise.all(list.map(s => render(p, { ...opts, from: s.from, to: s.to })));
  const h = await render(one.project, { ...opts, from: 0, to: one.places.at(-1).to }), at = b => Math.round(b * 60 / p.bpm * h.rate); return one.places.map(({ from, to }) => { const cut = x => x.slice(at(from), at(to)); return { rate: h.rate, mix: h.mix.map(cut), tracks: Object.fromEntries(Object.entries(h.tracks).map(([id, c]) => [id, c.map(cut)])) }; });
}
const nameOf = (p, s) => `${markOf(p)} ${s.from} ${s.to}`;
/** These stretches of a song, heard and remembered. What is known is not played again. keep: with their sound, because others will be compared with them. */
async function known(render, p, list, signal, keep = false) {
  const names = list.map(s => nameOf(p, s)), settled = names.filter(n => ready.get(n)?.done); if (settled.length) for (const n of await ask('missing', { ids: settled, keep })) ready.delete(n);
  const need = list.filter((s, k) => !ready.has(names[k]) || keep && !ready.get(names[k]).keep);
  if (need.length) { const [q, aside] = withKick(p), work = play(render, q, need, { aside, signal }); need.forEach((s, k) => { const n = nameOf(p, s), job = { keep, done: false }; job.work = work.then(l => ask('sound', { id: n, p, s, keep, parts: l[k] }, buffers(l[k]))).then(() => { job.done = true; }); job.work.catch(() => { if (ready.get(n) === job) ready.delete(n); }); ready.set(n, job); }); }
  const jobs = names.map(n => ready.get(n)); try { await Promise.all(jobs.map(j => j.work)); } catch (e) {
    // somebody else had started this and has gone away
    if (e.name !== 'AbortError' || signal?.aborted) throw e; jobs.forEach((j, k) => { if (!j.done && ready.get(names[k]) === j) ready.delete(names[k]); }); return known(render, p, list, signal, keep);
  }
  return names;
}
const engine = async render => { if (!STOPS && !render) throw new DOMException('this browser cannot listen in the background', 'NotSupportedError'); return render || (await bring('render.js', { quiet: true })).renderParts; };

/** While the person writes or Claude thinks: hears the song as it is, so that only what is new has to be heard afterwards. about: {from, to} in beats, the bars the wish is about. */
export async function prime(project, { about, signal, render } = {}) { const l = stand(project, about); if (l.length) await known(await engine(render), project, l, signal, true); }

/**
 * Hears a change before the person does. README.md has the answer in full; null when nothing that sounds is different.
 * wish: what was asked for, in the person's words.
 */
export async function audition(before, after, { wish = '', notes = [], repair = true, signal, render } = {}) {
  const t0 = performance.now(), what = scope(before, after); if (!what) return null; render = await engine(render); let quit; const gone = signal && new Promise((_, no) => { quit = () => no(new DOMException('cancelled', 'AbortError')); if (signal.aborted) quit(); signal.addEventListener('abort', quit, { once: true }); }); gone?.catch(() => {});
  // What a filter or a ducking will do is only foretold: when a repair used one, the instruments it changed are played once more, and what is left is put right by that.
  const proved = async r => {
    const next = scope(before, r.project, what), part = next && (!next.verse || next.verseWas) ? lean(before, r.project, next) : null; if (!part) return r; const list = [next.main, ...(next.verse ? [next.verse] : [])], was = await known(render, before, [next.same, ...(next.verseWas ? [next.verseWas] : [])], signal, true), fresh = await play(render, part.project, list, { tracks: part.tracks, aside: part.aside, signal });
    const more = await ask('judge', { before, after: r.project, scope: next, wish, notes, repair, a: was[0], verse: was[1], fresh, last: true }, fresh.flatMap(buffers)); return { ...more, found: r.found, done: [...r.done, ...more.done], steps: [...r.steps, ...more.steps], numbers: { ...more.numbers, after: r.numbers.after } };
  };
  const listen = async () => {
    const { main, same, verse, verseWas } = what, some = !verse || verseWas ? lean(before, after, what) : null, old = [same, ...(verseWas ? [verseWas] : [])], fresh = [main, ...(verse ? [verse] : [])];
    const [was, now] = await Promise.all([known(render, before, old, signal, Boolean(some)), some ? play(render, some.project, fresh, { tracks: some.tracks, aside: some.aside, signal }) : known(render, after, fresh, signal)]), t1 = performance.now(), how = { before, after, scope: what, wish, notes, repair, a: was[0], verse: was[1] };
    const first = await ask('judge', some ? { ...how, fresh: now } : { ...how, b: now[0], now: now[1] }, some ? now.flatMap(buffers) : []), r = repair && first.unsure ? await proved(first).catch(e => { if (signal?.aborted || e.name === 'AbortError') throw e; return first; }) : first, full = { ...r, project: r.done.length ? r.project : after, ...gather(after, r) }; return { ...full, ...told(full), listened: Math.round(t1 - t0), took: Math.round(performance.now() - t0) };
  };
  // the worker keeps only so much: what it has let go in between is played once more
  const again = () => listen().catch(e => { if (e.message !== 'forgotten') throw e; ready.clear(); return listen(); });
  try { return await (gone ? Promise.race([again(), gone]) : again()); } finally { if (quit) signal.removeEventListener('abort', quit); }
}

/** said: one line for the person. closing: something measured to end an answer with. forClaude: only what the page could not solve. */
export function told(r) {
  const n = r.done.length, name = r.where.name; if (r.silent) return { said: `Nothing plays in ${name} now.`, closing: `Nothing plays in ${name} now.`, forClaude: '' };
  const { lift } = r.numbers, d = r.numbers.now.loud - r.numbers.before.loud, put = n ? `${n} thing${n > 1 ? 's' : ''} put right (${r.done.map(x => x.title).join('; ')})` : '', left = r.left.length ? `${n ? 'Still open' : 'Open'}: ${r.left.map(x => x.text).join('; ')}` : '';
  const said = put || left ? `Checked in ${name}: ${[put, left && (put ? left : left[0].toLowerCase() + left.slice(1))].filter(Boolean).join('. ')}.` : `Checked in ${name}: ${r.where.isNew ? 'nothing is wrong' : 'nothing got worse'}.`;
  const closing = lift !== null && lift >= 1 ? `${name} is now ${Math.round(lift * 10) / 10} dB above the verse.` : r.where.isNew ? `${name} is new in the song.` : Math.abs(d) >= 0.7 ? `${name} is ${Math.abs(d).toFixed(1)} dB ${d > 0 ? 'louder' : 'softer'} than before.` : `${name} is as loud as before.`;
  const forClaude = r.left.length ? `Measured in ${name}, bars ${r.where.bars.join('-')}, after the page's own repairs${n ? ` (${r.done.map(x => x.title).join('; ')})` : ''}:\n${r.left.map(x => `- ${x.text}`).join('\n')}` : ''; return { said, closing, forClaude };
}
