import { writeFileSync } from 'node:fs';
import { checks } from '../../src/brain/checks.js';
import { chordsOf } from '../../src/brain/harmony.js';
import { alikeStarts, five, hookOf, joined, withTune } from '../../src/ghost/hooks.js';
import { prepare } from '../../src/model.js';
import { noteName } from '../../src/theory.js';
import { songs } from './ripple-measure.mjs';

export function all(seeds = [0, 1, 2]) {
  const r = { sets: 0, tunes: 0, dirty: [], close: [], late: [], wide: [], peaks: [], ms: [], halves: 0, broken: [], empty: [] };
  for (const [name, p] of songs()) { const H = hookOf(p); if (!H || H.why) { r.empty.push(name); continue; } const base = checks(p).length; for (const seed of seeds) {
    const t0 = performance.now(), l = five(p, H, { seed }); r.ms.push(performance.now() - t0); r.sets++; if (l.length !== 5) { r.empty.push(`${name}: ${l.length}`); continue; } const peaks = l.map(x => x.facts.peak); if (new Set(peaks).size < 5) r.peaks.push(`${name} ${seed}: ${peaks}`);
    l.forEach((x, i) => { r.tunes++; if (x.facts.wide > 17 || x.facts.low < 55 || x.facts.top > 79) r.wide.push(`${name} ${x.id}: ${x.facts.low}-${x.facts.top}`); const q = withTune(p, H, x.notes), n = checks(q).length; if (n > base) r.dirty.push(`${name} ${x.id}: ${checks(q).map(c => c.text).join('; ').slice(0, 160)}`); l.slice(i + 1).forEach(y => { const s = alikeStarts(x.notes, y.notes); if (s >= 0.6) r.close.push(`${name} ${x.id}/${y.id} ${s.toFixed(2)}`); }); });
    for (const [i, j] of [[0, 3], [1, 4], [2, 1]]) { r.halves++; const h = joined(l[i].notes, l[j].notes, H.bars * p.bar / 2), a = h.findLast(m => m.t < H.bars * p.bar / 2 - 0.01), b = h.find(m => m.t >= H.bars * p.bar / 2 - 0.01); if (Math.abs(a.n - b.n) > 12 || checks(withTune(p, H, h)).length > base) r.broken.push(`${name} ${l[i].id}+${l[j].id}`); } } } return r;
}
export function sheet(p, H, l) {
  const { bar } = p, ch = chordsOf(p); return l.map((x, i) => `Tune ${i + 1}\n${Array.from({ length: H.bars }, (_, b) => `  bar ${b + 1} [${ch.filter(c => c.at >= H.from + b * bar - 0.01 && c.at < H.from + (b + 1) * bar - 0.01).map(c => c.name).join(' ')}] ${x.notes.filter(m => Math.floor(m.t / bar + 0.004) === b).map(m => `${(m.t - b * bar + 1).toFixed(2).replace(/\.?0+$/, '')}:${noteName(m.n)}/${+m.l.toFixed(2)}`).join(' ')}`).join('\n')}`).join('\n');
}
if (process.argv[1]?.endsWith('hooks-measure.mjs')) {
  const r = all(); console.log(`${r.sets} sets, ${r.tunes} tunes: new findings in ${r.dirty.length}, pairs that begin together in 60 % or more ${r.close.length}, out of a singer's range ${r.wide.length}, sets where two peaks share a bar ${r.peaks.length}; ${r.halves} mixed halves, ${r.broken.length} with a fault; ms ${r.ms.sort((a, b) => a - b)[r.ms.length >> 1].toFixed(1)}`); console.log([...r.empty.map(x => `none: ${x}`), ...r.dirty.slice(0, 6), ...r.close.slice(0, 6), ...r.wide.slice(0, 5), ...r.peaks.slice(0, 5), ...r.broken.slice(0, 5)].join('\n'));
  if (process.argv[2]) { const pick = songs().filter(([n]) => (process.argv[3] || 'Trap,Ballad,House,Folk pop').split(',').includes(n)); writeFileSync(process.argv[2], pick.map(([, p], i) => { const H = hookOf(p); return `# Song ${i + 1}: ${p.key}, ${p.bpm} BPM, ${p.bar} beats per bar\n${sheet(p, H, five(p, H))}\n`; }).join('\n')); }
}
