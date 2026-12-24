import { STOPS } from '../engine.js';
import { many } from '../doctor/examine.js';
import { index } from '../model.js';
import { gather } from './gather.js';
import { joined, lean, withKick } from './pieces.js';
import { low, the } from './repair.js';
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
 * wish: what was asked for, in the person's words. answered: Claude made the change and has heard it.
 */
export async function audition(before, after, { wish = '', notes = [], repair = true, answered = false, signal, render } = {}) {
  const t0 = performance.now(), what = scope(before, after); if (!what) return null; render = await engine(render); let quit; const gone = signal && new Promise((_, no) => { quit = () => no(new DOMException('cancelled', 'AbortError')); if (signal.aborted) quit(); signal.addEventListener('abort', quit, { once: true }); }); gone?.catch(() => {});
  const listen = async () => {
    const { main, same, verse, verseWas } = what, some = !verse || verseWas ? lean(before, after, what) : null, old = [same, ...(verseWas ? [verseWas] : [])], fresh = [main, ...(verse ? [verse] : [])];
    const [was, now] = await Promise.all([known(render, before, old, signal, Boolean(some)), some ? play(render, some.project, fresh, { tracks: some.tracks, aside: some.aside, signal }) : known(render, after, fresh, signal)]), t1 = performance.now(), how = { before, after, scope: what, wish, notes, repair, answered, a: was[0], verse: was[1] };
    const r = await ask('judge', some ? { ...how, fresh: now } : { ...how, b: now[0], now: now[1] }, some ? now.flatMap(buffers) : []), full = { ...r, project: r.done.length ? r.project : after, ...gather(after, r) }; full.late = question(full, after); return { ...full, ...told(full), listened: Math.round(t1 - t0), took: Math.round(performance.now() - t0) };
  };
  // the worker keeps only so much: what it has let go in between is played once more
  const again = () => listen().catch(e => { if (e.message !== 'forgotten') throw e; ready.clear(); return listen(); });
  try { return await (gone ? Promise.race([again(), gone]) : again()); } finally { if (quit) signal.removeEventListener('abort', quit); }
}

/** The repairs as a question, for when nothing may move by itself any more. */
export function question({ done, steps, where }, from) {
  if (!done.length) return null; const one = done.length === 1, say = (done[0].say || done[0].for.split('; ')[0]).replace(/[.\s]+$/, ''), name = index(from).tracks.get(done[0].tracks?.[0])?.name, asks = done.map(d => d.ask), known = one && name && say.startsWith(name) && !from.tracks.some(t => t.name !== name && say.toLowerCase().includes(t.name.toLowerCase())) ? asks[0].replace(the(name), many(name) ? 'them' : 'it') : asks.map((t, i) => i ? low(t) : t).join(done.length > 2 ? ', ' : ' and ');
  return { id: 'repairs', text: `${say}. ${known}?`, label: done.map(d => d.title).join('; '), project: steps.at(-1), from, done, bars: where.bars };
}

/** What Claude has to know of all this. off: repairs that were switched off; taken: whether the offer was pressed; late: the repairs were only offered. */
export function report(r, { off = new Set(), taken = false, late = false } = {}) {
  if (r.silent) return `Nothing plays in ${r.where.name} now.`; const on = r.done.filter((_, j) => !off.has(j)), out = r.done.filter((_, j) => off.has(j)), list = l => l.map(d => `${d.title} (${d.for})`).join('; '), said = [`After this change the page listened to ${r.where.name}, bars ${r.where.bars.join('-')}.`];
  const did = on.length && (!late || taken); said.push(did ? `${late ? 'The person let it put right' : 'By itself it put right'}: ${list(on)}.` : 'It changed nothing by itself.'); if (late && on.length && !taken) said.push(`It only offered, and the person has not taken it: ${list(on)}.`); if (out.length) said.push(`Switched off again by the person: ${out.map(d => d.title).join('; ')}.`);
  if (r.offer && !late) said.push(`${taken ? 'It offered, and the person took it' : 'It only offered, and the song does not have it'}: ${r.offer.text}`); if (r.left.length) said.push(`Measured, not changed: ${r.left.slice(0, 4).map(x => x.text).join('; ')}.`); said.push('It never touches instruments that the change did not touch.'); return said.join(' ');
}

/** said: one line for the person. closing: something measured to end an answer with. forClaude: what the page did, what it only offered, what it measured. */
export function told(r) {
  const n = r.done.length, name = r.where.name, forClaude = report(r); if (r.silent) return { said: `Nothing plays in ${name} now.`, closing: `Nothing plays in ${name} now.`, forClaude };
  const { lift } = r.numbers, d = r.numbers.now.loud - r.numbers.before.loud, said = `Checked in ${name}: ${n ? `${n} thing${n > 1 ? 's' : ''} put right (${r.done.map(x => x.title).join('; ')})` : r.left.length ? 'nothing changed by itself' : r.where.isNew ? 'nothing is wrong' : 'nothing got worse'}.`;
  const closing = lift !== null && lift >= 1 ? `${name} is now ${Math.round(lift * 10) / 10} dB above the verse.` : r.where.isNew ? `${name} is new in the song.` : Math.abs(d) >= 0.7 ? `${name} is ${Math.abs(d).toFixed(1)} dB ${d > 0 ? 'louder' : 'softer'} than before.` : `${name} is as loud as before.`; return { said, closing, forClaude };
}

/** For Claude, before it speaks: what is worse than before and is not among what the chat measures itself (levels, the tune, the low end, rubs). [{key, in, text, plain, heavy}], as weigh() in src/chat has them */
export function forAnswer(r) {
  if (!r || r.silent) return []; const own = /^(low|tune|setting:|notes:|time:|mix:(masked|boomy|limiter))/; const { name } = r.where; return r.found.filter(x => !own.test(x.id)).slice(0, 4).map(x => { const lost = /^(gone|mix:lost)/.test(x.id), clash = x.id === 'mix:clash'; return { key: x.id, in: name, text: `${x.text}, in ${name} (bars ${r.where.bars.join('-')})`, plain: lost ? x.text.replace(/^Nobody can hear (.*)$/, 'nobody can hear $1') : clash ? x.text.replace(/ clash at .*$/, ' in each other’s way') : '', heavy: lost || clash }; });
}
