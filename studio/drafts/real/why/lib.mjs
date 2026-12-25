import { readFileSync } from 'node:fs';
import { chordsOf } from '../../../src/brain/harmony.js';
import { facts } from '../../../src/brain/facts.js';
import { dice } from '../../../src/ghost/context.js';
import { hookOf } from '../../../src/ghost/hooks.js';
import { strikes } from '../../../src/ghost/idea.js';
import { checked, prepare } from '../../../src/model.js';
import { STYLES, build } from '../../../src/rack/styles.js';
import { SEEDS } from '../../../src/rack/seeds.js';
import { sounding } from '../../../src/score.js';
import { noteName } from '../../../src/theory.js';
import { fresh } from '../../../src/fresh/index.js';
import { load } from '../../../src/sounds/library.js';
load(JSON.parse(readFileSync(new URL('../../../src/sounds/library.json', import.meta.url))));
export const styleOf = id => STYLES.find(s => s.id === id), num = x => String(+x.toFixed(2));
export const written = (style, turn) => prepare(build({ style, turn }));
export const invented = (style, seed, more = {}) => { const s = styleOf(style), own = fresh(s, seed, { turn: null, ...more }); return prepare(build({ style, own, bpm: own.bpm, key: own.key })); };
/** {genre, key, bpm, bar, bars, chords: [[beat, name, pcs, root]], kick: [beats], notes: [{t, n, l}]} : a hook as numbers, whoever wrote it */
export function lead(p, notes = null) {
  const H = hookOf(p), long = H.bars * p.bar, own = notes || sounding(p, H.track, H.from, H.from + long).filter(m => m.t >= H.from - 0.01).map(m => ({ t: m.t - H.from, n: Math.round(m.n), l: m.m.l })), l = [...own].sort((a, b) => a.t - b.t || b.n - a.n).filter((m, i, all) => !i || m.t - all[i - 1].t > 0.04);
  return { genre: p.genre || '', key: p.key, bpm: Math.round(p.bpm), bar: p.bar, bars: H.bars, chords: chordsOf(p).filter(c => c.name && c.at < H.from + long - 0.01 && c.at + c.len > H.from + 0.01).map(c => [Math.max(c.at - H.from, 0), c.name, [...c.pcs], c.root]), kick: Array.from({ length: H.bars }, (_, b) => strikes(p, sounding, facts, H.from + b * p.bar).map(t => t + b * p.bar)).flat(), notes: l.map(({ t, n, l }) => ({ t: +t.toFixed(3), n, l: +l.toFixed(3) })) };
}
export function sheetOf(x, key) {
  const step = x.bar === 2 ? 1 / 6 : 1 / 4, at = (l, b) => l.filter(m => (m.t ?? m[0] ?? m) >= b * x.bar - 0.02 && (m.t ?? m[0] ?? m) < (b + 1) * x.bar - 0.02), K = key;
  return `${x.genre}, ${x.key}, ${x.bpm} beats a minute, ${num(x.bar)} beats in a bar${x.bar === 2 ? ' (each beat falls into three)' : ''}\n${Array.from({ length: x.bars }, (_, b) => `    bar ${b + 1} | ${at(x.chords, b).map(c => `${c[1]}${c[0] - b * x.bar > 0.05 ? ` (from ${num(c[0] - b * x.bar + 1)})` : ''}`).join(', ') || 'same chord'} | kick ${x.kick.filter(t => t >= b * x.bar - 0.02 && t < (b + 1) * x.bar - 0.02).map(t => num(Math.round((t - b * x.bar + 1) * 100) / 100)).join(' ') || '-'} | ${at(x.notes, b).map(m => `${num(Math.max(m.t - b * x.bar, 0) + 1)} ${noteName(m.n, K)} (${num(Math.max(Math.round(m.l / step), 1) * step)})`).join(', ') || 'rest'}`).join('\n')}`;
}
export { dice, prepare, checked, SEEDS, STYLES };
