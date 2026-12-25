import { line } from '../rack/styles.js';
import { SHAPES } from './shape-list.js';

const beats = bar => bar.trim().split(/\s+/).map(e => { const [what, len] = e.split(':'); return { what, len: +len }; }), said = l => l.filter(e => e.len > 0.001).map(e => `${e.what}:${+e.len.toFixed(4)}`).join(' ');
/** what stands before the bar line: the notes after the last rest of a hook, when they run up to its end and are no longer than two beats */
export function upbeatOf(hook) { const l = beats(hook.split(' | ').at(-1)), i = l.findLastIndex(e => e.what === '-'); if (i < 0 || i === l.length - 1) return null; const up = l.slice(i + 1), len = up.reduce((a, e) => a + e.len, 0); return len <= 2 ? { up, len } : null; }
const ending = (bar, { up, len }) => { const out = []; let room = 4 - len; for (const e of beats(bar)) { if (room <= 0.001) break; out.push({ ...e, len: Math.min(e.len, room) }); room -= e.len; } return said([...out, ...up]); };
const changed = (text, bars) => text.split(' | ').map((b, i) => bars[i + 1] ?? b).join(' | ');

/** a written tune in another shape: other bars of its hook, and where the hook begins before the bar line its first words stand at the end of the build, of the verse and of the bridge as well */
export function shaped(turn, shape) {
  const { hook, answer, last, chords, end } = shape, t = { ...turn, hook, ...(answer ? { answer } : {}), ...(last ? { last } : {}), ...(chords ? { chords } : {}), ...(end ? { end } : {}) }, up = upbeatOf(hook); if (!up) return t;
  const pre = turn.pre.tune.split(' | '), verse = turn.tune.split(' | '), bridge = turn.bridge?.tune?.split(' | '), at = (l, n) => ending(l[n - 1], up);
  return { ...t, pre: { ...turn.pre, tune: changed(turn.pre.tune, { 4: at(pre, 4) }), again: { ...turn.pre.again, ...(turn.pre.again?.[4] ? { 4: ending(turn.pre.again[4], up) } : {}) } }, tune: changed(turn.tune, { 8: at(verse, 8) }), ...(bridge ? { bridge: { ...turn.bridge, tune: changed(turn.bridge.tune, { [bridge.length]: at(bridge, bridge.length) }) } } : {}), again: { ...turn.again, 8: ending(turn.again?.[8] || verse[7], up) } };
}
export const shapesOf = (style, turn) => SHAPES[`${style}-${turn}`] || [];
/** how a hook begins and where its highest note is: ten songs that agree in this are felt to come from one hand, though no two share a bar */
export const outline = text => { const l = line(text).notes, top = Math.max(...l.map(m => m.n)), high = l.filter(m => m.n === top), end = l.at(-1); return `${high.length > 2 ? 0 : Math.floor(high[0].t / 4 + 1e-6) + 1} ${end.t >= 30 && end.t + end.l > 31.6 ? 'before' : l[0].t < 0.01 ? 'on' : 'after'}`; };
