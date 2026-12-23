// Small made-up songs for the tests of the Project Brain.
import * as M from '../../src/model.js';

const voice = { len: 1, layers: [{ y: 'saw', m: 's', amp: 1, a: { sustain: 1 } }] };
/** {bpm, key, meter, bar, bars, tracks: [{name, role, kind?, rows?, notes: [[beat, pitch, length, level?, row?]]}], sections: [[name, first bar, bars, hook?]]} */
export function song({ bpm = 120, key = 'C major', meter = '4/4', bar = 4, bars = 8, tracks = [], sections, brain } = {}) {
  let p = { ...M.emptySong({ week: 'obrain01', bpm, key, meter, bar, bars }), scale: { saw: [] } };
  if (sections) p = { ...p, sections: sections.map(([name, at, n, hook], i) => ({ name, t: (at - 1) * bar, len: n * bar, i, ...(hook ? { hook: true } : {}) })) };
  for (const { notes, rows, ...t } of tracks) {
    let id; [p, id] = M.addTrack(p, { kind: rows ? 'drums' : 'notes', role: 'keys', voices: rows ? rows.map((_, row) => ({ ...voice, row })) : [voice], ...(rows ? { rows } : {}), ...t });
    const pat = `${id}-loop`; p = { ...p, patterns: [...p.patterns, { id: pat, track: id, name: 'loop', len: bars * bar, notes: notes.map(([t, n, l = 1, v, row], i) => ({ t: M.round(t), n: rows ? 60 : n, l, ...(v ? { v } : {}), ...(row ? { x: row } : {}), i })).sort((a, b) => a.t - b.t) }], clips: [...p.clips, { id: `${id}-block`, p: pat, t: 0, len: bars * bar }] };
  }
  return M.checked(brain ? { ...p, brain } : p);
}
const near = (pc, from) => from + ((((pc - from) % 12) + 12) % 12);
/** instruments that play these chords ([{root, steps, bass?}], one per bar) in one of several ways */
export function band(chords, { bar = 4, way = 0, low = 36, melody = false } = {}) {
  const pad = [], bass = [], tune = []; chords.forEach((c, b) => {
    if (!c) return; const at = b * bar, tones = c.steps.map(s => near(c.root + s, [55, 60, 52, 57][way % 4])), root = near(c.bass ?? c.root, low);
    if (way === 0) tones.forEach(n => pad.push([at, n, bar]));   // held
    if (way === 1) for (let k = 0; k < bar * 2; k++) pad.push([at + k / 2, tones[k % tones.length] + 12, 0.75]);   // broken, ringing on
    if (way === 2) for (let k = 0; k < bar; k++) tones.forEach(n => pad.push([at + k, n, 0.4]));   // struck on every beat
    if (way === 3) tones.forEach(n => pad.push([at, n, bar + 0.8]));   // tails that ring into the next bar
    if (way === 1 || way === 3) bass.push([at, root, bar * 0.95]); else for (let k = 0; k < bar * 2; k++) bass.push([at + k / 2, k === bar * 2 - 1 ? root + 2 : root, 0.45]);   // with a step towards the next bar
    if (melody) for (let k = 0; k < bar; k++) tune.push([at + k, tones[(k * 2) % tones.length] + 12 + (k % 2 ? 2 : 0), 0.9]);
  });
  return [{ name: 'Chords', role: 'pad', notes: pad }, { name: 'Bass', role: 'bass', notes: bass }, ...(melody ? [{ name: 'Voice', role: 'vocal', notes: tune }] : [])];
}
