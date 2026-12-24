import { M, ops, S, sounds, score } from './base.mjs'; import * as X from './songs.mjs';
const mine = await import(S + 'sounds/mine.js'), lib = await import(S + 'sounds/library.js'), W = await import(S + 'words/fit.js');
/** a kit of the person's own files: two hits and a loop cut into pads */
export function ownKit(p) {
  const f = { db: -12, peak: 0.8, hz: 55, clear: 0.9, bright: 300, top: 2000, low: 0.8, attack: 3, decay: 0.2, len: 0.35, tail: 0, punch: 2, noise: 0.1, width: 0, bands: Array(28).fill(-20) }, src = k => `own:${k.repeat(20)}`;
  const kick = mine.soundOf({ src: src('c'), name: 'my kick.wav', kind: 'kick', seconds: 0.35, channels: 1, f }), snare = mine.soundOf({ src: src('d'), name: 'my snare.wav', kind: 'snare', seconds: 0.3, channels: 1, f }); lib.keep(kick); lib.keep(snare);
  let q, id, pat; [q, id] = lib.put(p, null, kick.id, { name: 'My kit' }); [q, id] = lib.put(q, id, snare.id, { row: 'new', name: 'My snare' }); [q, pat] = M.addPattern(q, id, 8, 'My beat'); q = M.setNotes(q, pat, [[0, 0], [1, 1], [2, 0], [3, 1], [4, 0], [5, 1], [6, 0], [7, 1]].map(([t, x], i) => ({ t, n: 60, l: 0.25, i, ...(x ? { x } : {}) }))); q = M.addClip(q, pat, 0, { len: 32 })[0];
  const loop = mine.soundOf({ src: src('e'), name: 'break.wav', kind: 'loop', seconds: 2.4, channels: 2, f, beats: 4 }); let pads; [q, pads] = mine.cut(q, loop, [0, 0.6, 1.2, 1.8], 2.4, 4, 32); return [M.checked(q), id, pads];
}
export function everything() {
  let p = X.whole('pop'), id; [p] = X.withLoop(p, { t: p.sections[3].t }); [p] = X.withVoice(p, { t: p.sections[3].t, dur: 12 }); [p] = ownKit(p);
  p = X.need(p, [{ op: 'group', name: 'Band', tracks: 'Piano, Guitar', db: -3 }, { op: 'effect', group: 'Band', fx: 'delay', amount: 30 }, { op: 'effect', tracks: 'mix', fx: 'final', amount: 40 }, { op: 'effect', tracks: 'Bass', fx: 'lowpass', amount: 30 }, { op: 'move', tracks: 'Bass', knob: 'Low-pass filter: Amount', every: 4 }, { op: 'move', tracks: 'Melody', knob: 'Shared reverb', follow: 'Drums: Kick' }, { op: 'fade', tracks: 'Guitar', from: 5, to: 12, start: 0, end: 100 }, { op: 'time_effect', kind: 'tape_stop', bars: '24' }, { op: 'time_effect', kind: 'stutter', bars: '30', tracks: 'My voice' }, { op: 'mute', tracks: 'Answer' }, { op: 'mute', tracks: 'Drums: Hat' }]); return p;
}
