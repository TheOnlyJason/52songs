import { asPlan } from '../arrange/again.js';
import { threeTakes } from '../arrange/three.js';
import { lengthOf, setTrack } from '../model.js';
import { apply } from '../ops.js';
import { sounding } from '../score.js';
import { checks } from './checks.js';
import { setKey } from './corrections.js';
import { facts } from './facts.js';
import { chordAt } from './harmony.js';
import { parseKey } from './keys.js';
import { chordBars, shortName, standsOut } from './insight.js';

const EPS = 1e-3, NOTES = 10, heavy = p => checks(p).reduce((a, c) => a + c.weight * c.bars.length, 0);
const run = (p, ops) => { const r = apply(p, ops); return r.failed.length || r.project === p ? null : r.project; }, span = s => `${s.bars[0]}-${s.bars[1]}`;

const pc = n => ((Math.round(n) % 12) + 12) % 12;
/** Songs repeat themselves: a pitch that the same instrument has at the same place in another loop is the likelier one to have been meant. */
const usual = (p, h, n) => p.patterns.some(q => q.track === h.q.track && q.notes.some(m => m !== h.m && Math.abs((m.t - h.m.t) % p.bar) < 0.01 && m.n === n - h.n + h.m.n));
/** The note is moved in its loop, so every block that plays the loop is put right with it. */
const shifted = (p, h, by) => ({ ...p, patterns: p.patterns.map(q => q.id === h.q.id ? { ...q, notes: q.notes.map(m => m === h.m ? { ...m, n: m.n + by } : m) } : q) });
function* inTune(p, item) {
  const [, kind, tracks] = item.id.split(':'), same = q => checks(q).find(c => c.kind === kind && c.tracks.join() === tracks); let q = p, moved = 0; const { pcs } = parseKey(p.key);
  for (let k = 0; k < NOTES; k++) {
    const c = same(q); if (!c) break; const now = heavy(q), chord = chordAt(q, c.at); let best = null, least = Infinity; for (const id of c.tracks) { const h = sounding(q, id, c.at - 0.01, c.at + 0.02).filter(x => x.row === undefined && Math.abs(x.t - c.at) < 0.02); for (const x of h) for (const by of [-1, 1, -2, 2]) { const next = shifted(q, x, by); const rest = heavy(next); if (rest > now - EPS) continue; const w = rest + Math.abs(by) * 1e-3 + (pcs.has(pc(x.n + by)) ? 0 : 0.1) + (usual(q, x, x.n + by) ? 0 : 0.02) + (chord?.pcs?.has(pc(x.n + by)) ? 0 : 0.01) + (pcs.has(pc(x.n)) ? 0.06 : 0) + (usual(q, x, x.n) ? 0.04 : 0); if (w < least) { least = w; best = next; } } }
    if (!best) break; q = best; moved++;
  }
  if (moved) yield { project: q, title: moved > 1 ? `${moved} notes moved into the chord` : 'One note moved into the chord' };
}

const alike = (f, a, b) => { const [x, y] = [a, b].map(s => chordBars(f, ...s.bars).map(c => (c.name || '').replace(/5$/, ''))), n = Math.min(x.length, y.length); return x.slice(0, n).filter((c, i) => c === y[i]).length / n; };
/** Taken over from where the person had it play already: the sound, the part and the level are theirs. */
function* takenOver(p, item, part, what, wanted) {
  const f = facts(p), ids = f.tracks.filter(t => part.includes(t.part) && !t.mute).map(t => t.id), plays = s => s.plays.some(t => ids.includes(t)), empty = f.sections.filter(s => wanted(s) && !plays(s)); let q = p; const sources = f.sections.filter(plays); if (!sources.length || !empty.length) return;
  for (const s of empty) {
    const from = [...sources].sort((a, b) => (b.kind === s.kind) - (a.kind === s.kind) || alike(f, b, s) - alike(f, a, s))[0], long = s.bars[1] - s.bars[0] + 1, have = Math.min(from.bars[1] - from.bars[0] + 1, long), to = []; for (let b = 0; b + have <= long; b += have) to.push(String(s.bars[0] + b)); const next = run(q, [{ op: 'copy', tracks: ids.filter(t => from.plays.includes(t)), bars: `${from.bars[0]}-${from.bars[0] + have - 1}`, to }]); if (next) q = next;
  }
  if (q !== p) yield { project: q, title: `${what} in ${empty.map(shortName).join(', ')}` };
}

function* lifted(p, item) {
  const f = facts(p), hook = f.sections.find(s => `lift:${s.id}` === item.id); if (!hook) return; const verse = f.sections.filter(s => s.kind === 'verse' && s.i < hook.i).at(-1) || f.sections.find(s => s.kind === 'verse'), ids = verse?.plays || [], name = shortName(hook);
  const full = threeTakes(p, asPlan(p), hook.i).find(v => v.title === 'Fuller')?.project; if (full) yield { project: full, title: `${name} played fuller` };
  for (const db of [-1.5, -3]) { const soft = verse && run(full || p, [{ op: 'level', tracks: ids, bars: span(verse), db }]); if (soft) yield { project: soft, title: full ? `${name} played fuller, ${shortName(verse)} softer` : `${shortName(verse)} softer` }; }
}

const WAYS = {
  *key(p, item) { yield { project: setKey(p, item.do.key), title: `The key is ${item.do.key}` }; },
  *solo(p, item) { yield { project: item.do.unsolo.reduce((q, id) => setTrack(q, id, { solo: false }), p), title: 'Solo off' }; },
  *mute(p, item) { yield { project: item.do.unmute.reduce((q, id) => setTrack(q, id, { mute: false }), p), title: 'Heard again' }; },
  *silent(p, item) { const q = run(p, [{ op: 'remove_bars', bars: item.bars.join('-') }]); if (q) yield { project: q, title: item.bars[0] === item.bars[1] ? 'The empty bar taken out' : 'The empty bars taken out' }; },
  nobass: (p, item) => takenOver(p, item, ['bass'], 'Bass', s => ['hook', 'verse'].includes(s.kind) && s.bars[1] - s.bars[0] > 2),
  nodrums: (p, item) => takenOver(p, item, ['drums'], 'Drums', s => s.hook), notune: (p, item) => takenOver(p, item, ['vocal', 'lead'], 'The melody', s => s.hook), lift: lifted, check: inTune,
};
export const canMend = item => item.kind === 'look' && Object.hasOwn(WAYS, item.id.split(':')[0]);

/** Only what has been tried is offered: the point has to be gone afterwards, and nothing as weighty may have come in its place. */
export function mend(p, item) {
  if (!canMend(item)) return null; const before = new Map(standsOut(p).filter(x => x.kind === 'look').map(x => [x.id, x.weight]));
  for (const way of WAYS[item.id.split(':')[0]](p, item)) { const after = standsOut(way.project).filter(x => x.kind === 'look'); if (after.some(x => x.id === item.id || !before.has(x.id) && x.weight >= item.weight * 0.7)) continue; const at = item.bars ? (item.bars[0] - 1) * p.bar : 0; return { ...way, from: Math.max(at - 2 * p.bar, 0), to: Math.min(item.bars ? Math.min(item.bars[1], item.bars[0] + 7) * p.bar : 8 * p.bar, lengthOf(way.project)) }; }
  return null;
}
