// The thinking of the Mix Doctor beside the page, so that the page stays alive: gets sounds, keeps what was heard, finds, tries and measures again.
// Messages {n, do, ...} -> {n, ok} or {n, bad}. To stop it, the page ends it.
import { apply } from '../ops.js';
import { foretell } from './change.js';
import { hear } from './ear.js';
import { examine, vitals, weigh } from './examine.js';
import { measure } from './measure.js';
import { facts } from '../brain/facts.js';
import { better, remedy } from './remedy.js';
import { heardFrom } from './stretch.js';
import { jumps, louds } from './survey.js';

let heards = [], project = null, notes = [], found = [];
const slim = r => r && { ops: r.ops, title: r.title, gone: r.gone, project: r.project }, scores = l => l.map(x => ({ id: x.id, kind: x.kind, score: x.score }));

const does = {
  start({ p, notes: n }) { project = p; notes = n || []; heards = []; found = []; return true; },
  sound({ s, parts }) { heards.push(heardFrom(project, s, parts)); return true; },
  examine() { found = examine(project, heards, notes); return { found: found.map(x => ({ ...x, picture: picture(x) })), vitals: vitals(project, heards), heard: summary() }; },
  async fix({ id }) { const x = found.find(q => q.id === id), r = x && await remedy(project, heards, x, notes); if (x) x.fix = r; return slim(r); },
  /** versions of instruments that the engine has rendered for the fix of a finding: does it hold? copies: [{key, id, sound: [left, right]}] */
  proof({ id, copies }) {
    const x = found.find(q => q.id === id), r = x?.fix; if (!r) return null; const next = r.heards.map(h => ({ ...h, tracks: { ...h.tracks, ...Object.fromEntries(copies.filter(c => c.key === h.key).map(c => [c.id, hear(c.sound)])) } })), before = weigh(project, heards, notes), after = weigh(r.project, next, notes);
    return { ok: better(id, before, after) !== null, before: scores(before), after: scores(after), was: x.value, now: vitals(r.project, next) };
  },
  /** the pieces of all sections one after the other -> which fall out of line */
  survey({ p, places, mix, rate }) { return jumps(p, places, louds(mix, places, p, rate)); },
  /** first: steps that are done before all others [{id, ops, title}]. Then one trouble after the other, each on top of what the fixes before have made of the song: {project, steps: [{id, ops, title}], left: [ids]} */
  async all({ first = [] }) {
    let p = project, h = heards; const steps = []; for (const s of first) { const r = apply(p, s.ops); if (r.failed.length || r.project === p) continue; h = h.map(x => foretell(x, p, r.project)); p = r.project; steps.push(s); } const given = new Set(); for (let k = 0; k < 12; k++) { const x = weigh(p, h, notes).find(q => !given.has(q.id)); if (!x) break; let r = await remedy(p, h, x, notes); if (!r?.gone) r = [await remedy(p, h, x, notes, { among: true })].find(q => q?.gone) || r; if (!r) { given.add(x.id); continue; } if (!r.gone || steps.some(s => s.id === x.id)) given.add(x.id); steps.push({ id: x.id, ops: r.ops, title: r.title }); p = r.project; h = r.heards; }
    return { project: p, steps, left: scores(weigh(p, h, notes)), vitals: vitals(p, h) };
  },
};
function summary() { const f = facts(project); return heards.map(h => { const m = measure(h, project, f); return { key: h.key, i: h.i, name: h.name, bars: h.bars, loud: m.loud, lead: m.lead && { track: m.lead.track, margin: m.lead.margin }, squeeze: m.squeeze.mean, tone: m.tone, tracks: Object.fromEntries(Object.entries(m.tracks).filter(([, t]) => !t.silent).map(([id, t]) => [id, { loud: t.loud, clear: t.clear }])) }; }); }
function picture(x) {
  if (!['clash', 'masked', 'mud', 'harsh', 'rumble', 'boomy'].includes(x.kind)) return null; const h = heards.find(q => q.key === x.key), out = [], take = (id, src, frames) => { const db = new Float64Array(39); for (const q of frames) for (let k = 0; k < 39; k++) db[k] += src.ll[q * 39 + k] + src.rr[q * 39 + k]; out.push({ id, db: Array.from(db, v => 10 * Math.log10(Math.max(v / Math.max(frames.length, 1), 1e-9))) }); }, every = Array.from({ length: h.mix.frames }, (_, i) => i);
  if (x.kind === 'clash') { take('kick', h.kick, h.hits); take(x.tracks[0], h.tracks[x.tracks[0]], h.hits); }
  else if (x.kind === 'masked') { const use = measure(h, project, facts(project)).tracks[x.tracks[0]].use; for (const id of x.tracks) take(id, h.tracks[id], use); }
  else { take(x.tracks[0], h.tracks[x.tracks[0]], every); const sum = { ll: new Float64Array(h.mix.frames * 39), rr: new Float64Array(h.mix.frames * 39) }; for (const id in h.tracks) if (id !== x.tracks[0]) for (let i = 0; i < sum.ll.length; i++) { sum.ll[i] += h.tracks[id].ll[i]; sum.rr[i] += h.tracks[id].rr[i]; } take('rest', sum, every); }
  return out;
}
onmessage = async ({ data }) => { try { postMessage({ n: data.n, ok: await does[data.do](data) }); } catch (e) { postMessage({ n: data.n, bad: e.message || String(e) }); } };
postMessage({ ready: true });
