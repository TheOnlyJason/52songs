import { readFileSync } from 'node:fs';
import { checks } from '../../src/brain/checks.js';
import { facts } from '../../src/brain/facts.js';
import { chordsOf } from '../../src/brain/harmony.js';
import { standsOut } from '../../src/brain/insight.js';
import { parseKey } from '../../src/brain/keys.js';
import { lay } from '../../src/ghost/compose.js';
import { dice, triad } from '../../src/ghost/context.js';
import { emptied, inside, nextSteps } from '../../src/ghost/next.js';
import { ripples } from '../../src/ghost/ripple.js';
import { index, lengthOf, prepare, setNotes } from '../../src/model.js';
import { STYLES, build } from '../../src/rack/styles.js';
import { sounding } from '../../src/score.js';

export function songs(week = 'otwins001') {
  const l = STYLES.filter(s => s.id !== 'empty').flatMap(s => { const p = prepare(build({ style: s.id, title: s.name, week })), step = nextSteps(p, { outstanding: standsOut(p) }).find(x => x.id === 'song'); return step ? [[s.name, prepare(step.make(0).project)]] : []; });
  return [...l, ...['01', '12'].map(w => [`Week ${w}`, prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))))])];
}
// a chorus in a higher key plays the same loop from another pitch: written is the figure as it stands in the loop
export const written = (p, id, b) => figure(p, id, b, h => h.m.n);
export const figure = (p, id, b, pitch = h => h.n) => sounding(p, id, b * p.bar, (b + 1) * p.bar).filter(h => h.t >= b * p.bar - 1e-3 && h.t < (b + 1) * p.bar - 1e-3).map(h => `${(h.t - b * p.bar).toFixed(2)}/${pitch(h)}/${h.m.x || 0}/${h.m.l.toFixed(2)}`).sort().join(' ');
const pick = (l, roll) => l[Math.floor(roll() * l.length)];
export function edited(p, roll) {
  const t = pick(p.tracks.filter(k => k.kind !== 'audio' && !k.mute && index(p).lanes.get(k.id).length), roll), c = pick(index(p).lanes.get(t.id).filter(k => !k.mute), roll); if (!c) return null; const q = index(p).pats.get(c.p); if (!q.notes.length) return null;
  const m = pick(q.notes, roll), drums = t.kind === 'drums', key = parseKey(p.key), how = pick(drums ? ['add', 'delete', 'move'] : ['pitch', 'move', 'shorten', 'delete'], roll); let l = q.notes;
  if (how === 'delete') l = l.filter(n => n !== m); else if (how === 'shorten') l = l.map(n => n === m ? { ...n, l: Math.max(n.l / 2, 0.1) } : n); else if (how === 'add') { const at = Math.floor(roll() * q.len * 4) / 4; if (l.some(n => Math.abs(n.t - at) < 0.05 && (n.x || 0) === (m.x || 0))) return null; l = [...l, { ...m, t: at, i: Math.max(...l.map(n => n.i)) + 1 }]; }
  else if (how === 'move') { const at = m.t + (roll() < 0.5 ? -0.25 : 0.25); if (at < 0 || at >= q.len || l.some(n => n !== m && Math.abs(n.t - at) < 0.05 && n.n === m.n && (n.x || 0) === (m.x || 0))) return null; l = l.map(n => n === m ? { ...n, t: at } : n); }
  else { let n = m.n; const d = roll() < 0.5 ? 1 : -1; do n += d; while (!key.pcs.has((((n + (c.tr || 0) + (t.tr || 0)) % 12) + 12) % 12)); l = l.map(k => k === m ? { ...k, n } : k); }
  return { now: prepare(setNotes(p, q.id, l)), track: t, how };
}
export function single(all, many = 300, seed = 5) {
  const roll = dice(seed), r = { tried: 0, right: 0, chord: 0, none: 0, wrong: [], calm: 0, noisy: [], ms: [] }; while (r.tried < many) {
    const [name, p] = pick(all, roll), e = edited(p, roll); if (!e) continue; const { now, track } = e, n = Math.ceil(lengthOf(p) / p.bar), was = Array.from({ length: n }, (_, b) => figure(p, track.id, b)), then = was.map((_, b) => figure(now, track.id, b)), hit = was.flatMap((k, b) => k !== then[b] ? [b] : []); if (!hit.length) continue; const old = hit.map(b => was[b]), left = was.flatMap((k, b) => k && k === then[b] && old.includes(k) ? [b] : []);
    chordsOf(p); checks(p); facts(p); const t0 = performance.now(), l = ripples(p, now), ms = performance.now() - t0, [first] = l; if (!left.length) { r.calm++; if (l.some(o => o.kind === 'twin')) r.noisy.push(name); continue; } r.tried++; r.ms.push(ms); const who = `${name}, ${track.name}, ${e.how}, bar ${hit[0] + 1}`;
    if (!first) { r.none++; r.wrong.push(`${who}: no offer`); continue; } if (first.kind === 'chord') { r.chord++; continue; } const q = first.make(now), ok = first.bars.every(b => left.includes(b) && hit.some(h => was[h] === was[b] && figure(q, track.id, b) === then[h]) || hit.some(h => written(p, track.id, h) === written(p, track.id, b) && written(q, track.id, b) === written(now, track.id, h))) && was.every((_, b) => first.bars.includes(b) || figure(q, track.id, b) === then[b]) && p.tracks.every(t => t.id === track.id || t.kind === 'audio' || JSON.stringify(index(q).lanes.get(t.id)) === JSON.stringify(index(now).lanes.get(t.id)));
    if (ok) r.right++; else r.wrong.push(`${who}: ${first.text}`);
  } r.ms.sort((a, b) => a - b); return r;
}
export function chordChanges(all) {
  const r = { tried: 0, offered: 0, one: 0, clean: 0, ms: [], silent: [], bad: [] }; for (const [name, p] of all) { const key = parseKey(p.key), F = facts(p), bass = F.tracks.find(t => t.part === 'bass'), hook = p.sections.find(x => x.hook); if (!bass || !hook) continue;
    for (const bar of [1, 2]) for (const d of [6, 4, 2]) {
      const at = hook.t + bar * p.bar, S = { t: at, len: p.bar }, l = inside(p, bass.id, S); if (!l.length) continue; const under = x => chordsOf(x).find(c => c.at <= at + 1e-3 && c.at + c.len > at + 1e-3), was = under(p), to = triad(key, d); if (!was?.name || was.root === to.root) continue; const others = F.tracks.filter(t => ['chords', 'keys', 'pad', 'arp'].includes(t.part) && inside(p, t.id, S).length); if (!others.length) continue; r.tried++;
      const shift = ((to.root - was.root + 18) % 12) - 6, now = prepare(lay(emptied(p, bass.id, S), bass.id, l.map(m => ({ ...m, n: m.n + shift - (index(p).tracks.get(bass.id).tr || 0) })), at, p.bar, 'edit')[0]), t0 = performance.now(), offer = ripples(p, now).find(o => o.kind === 'chord'); r.ms.push(performance.now() - t0); const who = `${name} bar ${at / p.bar + 1} ${was.name} to ${to.root}`; if (!offer) { r.silent.push(who); continue; }
      r.offered++; const q = offer.make(now), c = under(q); if (c?.root === to.root) r.one++; else r.bad.push(`${who}: ${c?.name}`); if (checks(q, [[at, at + p.bar]]).length <= checks(p, [[at, at + p.bar]]).length) r.clean++; else r.bad.push(`${who}: new fault`); } } r.ms.sort((a, b) => a - b); return r;
}
if (process.argv[1]?.endsWith('ripple-measure.mjs')) {
  const all = songs(process.argv[3]); for (const seed of [5, 6]) { const s = single(all, +(process.argv[2] || 300), seed); console.log(`${s.tried} single edits with a twin: first offer right ${s.right}, a chord first ${s.chord}, none ${s.none}, wrong ${s.wrong.length - s.none}; ${s.calm} without a twin, ${s.noisy.length} of them with an offer; ms middle ${s.ms[s.ms.length >> 1].toFixed(0)}, 95 % ${s.ms[Math.floor(s.ms.length * 0.95)].toFixed(0)}, most ${s.ms.at(-1).toFixed(0)}`); console.log(s.wrong.slice(0, 8).join('\n')); }
  const c = chordChanges(all); console.log(`${c.tried} chord changes: offered ${c.offered}, one chord in all ${c.one}, nothing new wrong ${c.clean}; ms middle ${c.ms[c.ms.length >> 1].toFixed(0)}, most ${c.ms.at(-1).toFixed(0)}`); console.log([...c.bad, ...c.silent.map(x => `silent: ${x}`)].slice(0, 14).join('\n'));
}
