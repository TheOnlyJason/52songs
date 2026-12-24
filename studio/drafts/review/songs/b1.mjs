// Tunes the person played, 2 to 16 bars long, in four meters, with chords, bass and beat added by the page, then "Make it a song": is a hook a whole number of rounds of the tune?
import { tree, secs, bars, barText } from './lib.mjs';
const A = await tree('before'), B = await tree('tree');
export function own(T, { n, bar = 4, meter = `${bar}/4 (bar = ${bar} beats)`, bpm = 100, style = 'pop', compound = false, seed = 1, more = [] }) {
  const { M } = T, k = T.kits.KITS['real-grand'], e = M.emptySong({ title: 'Mine', bpm, key: 'C major', bar, meter, bars: n, week: 'oreview01' }), scale = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
  let r = seed * 7919 + 13; const roll = m => (r = (r * 1103515245 + 12345) % 2147483648) % m; let at = 4; const notes = []; const rh = compound ? [[0, 2 / 3], [2 / 3, 1 / 3], [1, 0.9]] : bar === 3 ? [[0, 1], [1, 0.5], [1.5, 0.5], [2, 0.9]] : [[0, 1], [1, 0.5], [1.5, 0.5], [2, 1.5]];
  for (let b = 0; b < n; b++) for (const c of compound && bar === 4 ? [0, 2] : [0]) for (const [t, l] of rh) { at = Math.min(Math.max(at + roll(5) - 2, 0), scale.length - 1); notes.push({ t: b * bar + c + t, n: scale[at], l }); }
  let p = M.prepare({ ...e, scale: { ...e.scale, ...k.scale }, samples: { ...e.samples, ...k.samples }, tracks: [{ id: 'hum', name: 'Piano', role: 'lead', kind: 'notes', color: '#888888', voices: [k.voice], fx: [] }], patterns: [{ id: 'hum-1', track: 'hum', name: 'Hum', len: n * bar, notes: [...notes, ...more] }], clips: [{ id: 'hum-1@0', p: 'hum-1', t: 0, len: n * bar }] });
  return p;
}
export function band(T, p, parts = ['chords', 'bass', 'drums']) { let q = p; for (const id of parts) { const s = T.next.nextSteps(q, { outstanding: T.insight.standsOut(q) }).find(x => x.id === id); if (!s) { continue; } const r = s.make(0); q = T.M.prepare(r.project); } return q; }
if (process.argv[1].endsWith('b1.mjs')) for (const [bar, compound, meter] of [[4, false], [3, false], [2, true, '6/8 (bar = 2 beats)'], [4, true, '12/8 (bar = 4 beats)']]) for (const n of [2, 3, 4, 5, 6, 7, 8, 12, 16]) {
  const out = [A, B].map(T => { try { const p = band(T, own(T, { n, bar, compound, ...(meter ? { meter } : {}) })), q = T.whole(p), take = T.cast.best(p), M = T.cast.read(p, [take.from, take.to]); return `${secs(q)}  (take ${(take.to - take.from) / bar} bars, ${(q.length * 60 / q.bpm).toFixed(0)} s, checks ${T.checks.checks(q).length})`; } catch (e) { return `ERROR ${e.message}`; } });
  console.log(`${meter || bar + '/4'} tune of ${n} bars\n  was ${out[0]}\n  now ${out[1]}`);
}
