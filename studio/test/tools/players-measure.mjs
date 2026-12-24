// what the feel does to the 16 styles: spread at one place, lateness, levels, exact copies. node test/tools/players-measure.mjs [stop 0..3, or nothing: the style's own] [style ...]
import * as M from '../../src/model.js';
import { STYLES, build } from '../../src/rack/styles.js';
import { compile } from '../../src/compile.js';
import { handOf, setFeel, without } from '../../src/players/feel.js';
import { STYLES as BANDS } from '../../src/players/drummers.js';

export const sd = l => { const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); };
export const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
/** the style's loop four times, 32 bars */
export function long(p, times = 4) { const len = p.length; return { ...p, length: len * times, sections: [{ ...p.sections[0], len: len * times }], clips: Array.from({ length: times }, (_, k) => p.clips.map(c => ({ ...c, id: `${c.id}+${k}`, t: c.t + k * len }))).flat() }; }
export function measure(p) {
  const plain = compile(without(p)).notes, played = compile(p).notes, T = new Map(p.tracks.map(t => [t.id, t])), key = n => `${n.clip} ${n.note.i} ${n.on.toFixed(4)}`, was = new Map(plain.map(n => [key(n), n])), out = new Map(), spb = 60 / p.bpm;
  if (plain.length !== played.length) throw new Error(`${plain.length} notes became ${played.length}`);
  for (const n of [...played].sort((a, b) => a.on - b.on)) {
    const t = T.get(n.track), row = t.kind === 'drums' ? t.voices[n.note.x || 0].row : 0, k = t.kind === 'drums' ? `drums: ${t.rows[row]}` : t.name, o = was.get(key(n)); if (!o) throw new Error('a note got lost');
    const e = out.get(k) || out.set(k, { hand: handOf(t, row), ms: [], dB: [], at: new Map(), copies: 0, last: null, power: [0, 0] }).get(k), ms = (n.t - n.on) * spb * 1000, dB = 20 * Math.log10(n.layers[0].a.amp / o.layers[0].a.amp), text = JSON.stringify(n.layers), place = `${(n.on % p.bar).toFixed(3)} ${n.n}`;
    e.ms.push(ms); e.dB.push(dB); e.power[0] += o.layers[0].a.amp ** 2; e.power[1] += n.layers[0].a.amp ** 2; if (text === e.last) e.copies++; e.last = text; if (!e.at.has(place)) e.at.set(place, []); e.at.get(place).push(ms);
  }
  return new Map([...out].map(([k, e]) => { const l = [...e.at.values()].filter(l => l.length > 3); return [k, { hand: e.hand, n: e.ms.length, late: mean(e.ms), spread: l.length ? Math.sqrt(mean(l.map(x => sd(x) ** 2))) : sd(e.ms), dB: sd(e.dB), copies: e.copies / e.ms.length, louder: 10 * Math.log10(e.power[1] / e.power[0]), far: Math.max(...e.ms.map(Math.abs)) }]; }));
}
if (process.argv[1]?.endsWith('players-measure.mjs')) {
  const [stop, ...only] = process.argv.slice(2); for (const s of STYLES) {
    if (only.length && !only.includes(s.id) || !s.parts.length) continue; const p = setFeel(long(build({ style: s.id })), stop ? +stop : BANDS[s.id][1]); console.log(`${s.name}: stop ${p.feel?.by}`);
    for (const [k, e] of measure(p)) console.log(`  ${k.padEnd(24)} ${String(e.hand).padEnd(7)} n ${String(e.n).padStart(4)}  late ${e.late.toFixed(1).padStart(5)} ms  spread ${e.spread.toFixed(1).padStart(4)}  far ${e.far.toFixed(0).padStart(3)}  level sd ${e.dB.toFixed(1)}  copies ${(100 * e.copies).toFixed(0).padStart(3)} %  louder ${e.louder.toFixed(2)} dB`);
  }
}
