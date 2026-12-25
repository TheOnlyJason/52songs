import { apply } from '../ops.js';
import { foretell } from './change.js';
import { hear } from './ear.js';
import { examine, vitals, weigh } from './examine.js';
import { measure } from './measure.js';
import { facts } from '../brain/facts.js';
import { better, remedy } from './remedy.js';
import { heardFrom } from './stretch.js';
import { design, verdict } from './finish.js';
import { truePeak } from './loud.js';
import { lossesAt } from './small.js';
import { jumps, louds } from './survey.js';

let heards = [], project = null, notes = [], found = [], high = -Infinity;
// A few seconds of the hook are enough for these; the others need more of the song.
const SURE = new Set(['clash', 'masked', 'mud', 'boomy', 'harsh', 'rumble', 'limiter']);
const slim = r => r && { ops: r.ops, title: r.title, gone: r.gone, project: r.project }, scores = l => l.map(x => ({ id: x.id, kind: x.kind, score: x.score }));

const does = {
  start({ p, notes: n }) { project = p; notes = n || []; heards = []; found = []; high = -Infinity; return true; },
  sound({ s, parts }) { high = Math.max(high, truePeak(parts.mix)); heards.push(heardFrom(project, s, parts)); return true; },
  glance({ s, parts }) { const h = [heardFrom(project, s, parts)]; return { found: examine(project, h, notes).filter(x => SURE.has(x.kind) && x.score > 0.3), vitals: vitals(project, h) }; },
  examine() { found = examine(project, heards, notes); return { found: found.map(x => ({ ...x, picture: picture(x) })), vitals: does.vitals(), heard: summary() }; },
  vitals() { return vitals(project, heards, high); },
  async fix({ id }) { const x = found.find(q => q.id === id), r = x && await remedy(project, heards, x, notes); if (x) x.fix = r; return slim(r); },
  proof({ id, copies }) {
    const x = found.find(q => q.id === id), r = x?.fix; if (!r) return null; const next = r.heards.map(h => ({ ...h, tracks: { ...h.tracks, ...Object.fromEntries(copies.filter(c => c.key === h.key).map(c => [c.id, hear(c.sound)])) } })), before = weigh(project, heards, notes), after = weigh(r.project, next, notes);
    return { ok: better(id, before, after) !== null, before: scores(before), after: scores(after), was: x.value, now: vitals(r.project, next) };
  },
  finish({ sound, whole, ...how }) { return design(sound, whole, how); },
  elsewhere(d) { return lossesAt(d); },
  verdict({ sound, places, scale }) { return verdict(sound, places, scale); },
  survey({ first, p, places, mix, rate }) { if (first) high = Math.max(high, truePeak(mix)); return jumps(p, places, louds(mix, places, p, rate)); },
  // a tune in a dense band comes out of the engine a little less clear than foretold, so it is looked at more strictly once it was a trouble
  async all({ first = [], skip = [] }) {
    let p = project, h = heards; const steps = []; for (const s of first) { const r = apply(p, s.ops); if (r.failed.length || r.project === p) continue; h = h.map(x => foretell(x, p, r.project)); p = r.project; steps.push(s); } const given = new Set(skip); const goes = new Map(); for (let k = 0; k < 16; k++) { const x = weigh(p, h, notes).find(q => !given.has(q.id)) || weigh(p, h, notes, 'masked').find(q => q.kind === 'masked' && goes.has(q.id) && !given.has(q.id)); if (!x) break; let r = await remedy(p, h, x, notes); if (!r?.gone) r = [await remedy(p, h, x, notes, { among: true })].find(q => q?.gone) || r; if (!r) { given.add(x.id); continue; } goes.set(x.id, (goes.get(x.id) || 0) + 1); if (goes.get(x.id) > (x.kind === 'masked' ? 3 : 1) || !r.gone && x.kind !== 'masked') given.add(x.id); steps.push({ id: x.id, ops: r.ops, title: r.title }); p = r.project; h = r.heards; }
    return { project: p, steps, left: scores(weigh(p, h, notes)), vitals: vitals(p, h) };
  },
};
function summary() { const f = facts(project); return heards.map(h => { const m = measure(h, project, f); return { key: h.key, i: h.i, name: h.name, bars: h.bars, loud: m.loud, lead: m.lead && { track: m.lead.track, margin: m.lead.margin }, squeeze: m.squeeze.mean, tone: { ...m.tone, ...m.out }, tracks: Object.fromEntries(Object.entries(m.tracks).filter(([, t]) => !t.silent).map(([id, t]) => [id, { loud: t.loud, clear: t.clear }])) }; }); }
function picture(x) {
  if (!['clash', 'masked', 'mud', 'harsh', 'rumble', 'boomy'].includes(x.kind)) return null; const h = heards.find(q => q.key === x.key), out = [], take = (id, src, frames) => { const db = new Float64Array(39); for (const q of frames) for (let k = 0; k < 39; k++) db[k] += src.ll[q * 39 + k] + src.rr[q * 39 + k]; out.push({ id, db: Array.from(db, v => 10 * Math.log10(Math.max(v / Math.max(frames.length, 1), 1e-9))) }); }, every = Array.from({ length: h.mix.frames }, (_, i) => i);
  if (x.kind === 'clash') { take('kick', h.kick, h.hits); take(x.tracks[0], h.tracks[x.tracks[0]], h.hits); }
  else if (x.kind === 'masked') { const use = measure(h, project, facts(project)).tracks[x.tracks[0]].use; for (const id of x.tracks) take(id, h.tracks[id], use); }
  else { take(x.tracks[0], h.tracks[x.tracks[0]], every); const sum = { ll: new Float64Array(h.mix.frames * 39), rr: new Float64Array(h.mix.frames * 39) }; for (const id in h.tracks) if (id !== x.tracks[0]) for (let i = 0; i < sum.ll.length; i++) { sum.ll[i] += h.tracks[id].ll[i]; sum.rr[i] += h.tracks[id].rr[i]; } take('rest', sum, every); }
  return out;
}
onmessage = async ({ data }) => { try { postMessage({ n: data.n, ok: await does[data.do](data) }); } catch (e) { postMessage({ n: data.n, bad: e.message || String(e) }); } };
postMessage({ ready: true });
