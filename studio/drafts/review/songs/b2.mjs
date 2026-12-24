// A loop of n bars in which everything (beat, bass, chords, tune) was written by the person and is n bars long, then "Make it a song"
import { tree, secs, bars, barText, ROOT } from './lib.mjs';
export async function loops(T, which) { return (await import(`${ROOT}/${which}/studio/test/tools/arranger-loops.mjs`)); }
const KIT = [['Snare', 'snare-tight'], ['Closed hat', 'hat-closed'], ['Open hat', 'hat-open'], ['Crash', 'cymbal-crash']];
const PROG = [['C', 'C2', 'C4+E4+G4', ['E4', 'G4', 'C5']], ['G', 'G1', 'B3+D4+G4', ['D5', 'B4', 'G4']], ['Am', 'A1', 'C4+E4+A4', ['C5', 'E5', 'A4']], ['F', 'F1', 'C4+F4+A4', ['A4', 'C5', 'F4']], ['Dm', 'D2', 'D4+F4+A4', ['F4', 'A4', 'D5']], ['Em', 'E2', 'B3+E4+G4', ['G4', 'B4', 'E5']], ['F', 'F1', 'C4+F4+A4', ['C5', 'A4', 'G4']], ['G', 'G1', 'B3+D4+G4', ['D5', 'G4', 'B4']]];
export function written(L, n, bar = 4, bpm = 100, meter) {
  const compound = Boolean(meter), c = i => PROG[i % 8], out = (f) => Array.from({ length: n }, (_, i) => `${i + 1}: ${f(c(i), i)}`).join('\n'), last = { 4: 1.5, 3: 0.9 }[bar] ?? 2;
  const steps = compound ? (bar === 2 ? ['x----- ------', '------ x-----', 'x-x-x- x-x-x-'] : ['x----- ------ x----- ------', '------ x----- ------ x-----', 'x-x-x- x-x-x- x-x-x- x-x-x-']) : bar === 3 ? ['x--- ---- ----', '---- x--- x---', 'x-x- x-x- x-x-'] : ['x--- ---- x-x- ----', '---- x--- ---- x---', 'x-x- x-x- x-x- x-x-'], u = compound ? 3 : 1, long = bar * u;
  return L.make({ bpm, key: 'C major', title: 'Mine', bar, ...(meter ? { meter } : { meter: `${bar}/4 (bar = ${bar} beats)` }), bars: n }, [
    ['Kit', 'kick-tight', 'drums', `1-${n}: Tight kick ${steps[0]} / Snare ${steps[1]} / Closed hat ${steps[2]}`, KIT],
    ['Bass', 'sub-round', 'bass', out(k => `1 ${k[1]} ${long / 2}, ${long / 2 + 1} ${k[1]} ${long / 2}`)],
    ['Keys', 'keys-electric', 'chords', out(k => `1 ${k[2]} ${long}`)],
    ['Tune', 'lead-voice', 'lead', out(k => compound ? `1 ${k[3][0]} 2, 3 ${k[3][1]} 1, 4 ${k[3][2]} 3${bar === 4 ? `, 7 ${k[3][1]} 2, 9 ${k[3][0]} 1, 10 ${k[3][2]} 2` : ''}` : `1 ${k[3][0]} 1, 2 ${k[3][1]} 1, 3 ${k[3][2]} ${last}`)],
  ]);
}
if (process.argv[1].endsWith('b2.mjs')) {
  const T2 = {}; for (const w of ['before', 'tree']) { T2[w] = await tree(w); T2[w].L = await loops(T2[w], w); }
  for (const [bar, meter] of [[4], [3], [2, '6/8 (bar = 2 beats)'], [4, '12/8 (bar = 4 beats)']]) for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 12, 16]) {
    const out = ['before', 'tree'].map(w => { const T = T2[w]; try { const p = written(T.L, n, bar, 100, meter), take = T.cast.best(p), size = (take.to - take.from) / bar, q = T.whole(p), hooks = q.sections.filter(s => s.hook || /hook|chorus|drop/i.test(s.name) && !/pre/i.test(s.name)), odd = hooks.filter(s => s.len / bar % size > 0.01); return `${secs(q)}  (take ${size} bars, ${(q.length * 60 / q.bpm).toFixed(0)} s)${odd.length ? `  HOOK CUT INSIDE THE TUNE: ${odd.map(s => `${s.name} ${s.len / bar}`).join(', ')}` : ''}`; } catch (e) { return `ERROR ${e.stack.slice(0, 300)}`; } });
    console.log(`${meter || bar + '/4'} loop of ${n} bars\n  was ${out[0]}\n  now ${out[1]}`);
  }
}
