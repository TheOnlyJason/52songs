import { M, B, ST, LF, J, track, C, SC, again } from './lib.mjs';
const { hearLoop } = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/loop/ear.js'), { chordLoop, RATE } = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/tools/loop-sounds.mjs'), { harmony } = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/brain/harmony.js').then(m => ({ harmony: m }));
const SRC = `own:${'a'.repeat(20)}`, loop = hearLoop(chordLoop(), null, RATE);
export const inSong = (p, { t = 0 } = {}) => { let id; const st = LF.target(loop, p); [p, , id] = M.addAudio(p, { src: SRC, dur: LF.lasts(loop, st.at), name: 'Chord loop', role: 'chords', t }); const name = Object.keys(p.samples).find(k => p.samples[k].src === SRC); return [{ ...p, samples: { ...p.samples, [name]: { ...p.samples[name], of: { src: SRC, dur: loop.seconds, loop: { ...loop, heard: loop.beats, follow: 1 }, ...st } } } }, id, name]; };
const show = (what, p, id) => { const c = M.index(p).clips.get(id), q = M.patternOf(p, id), t = M.trackOf(p, id), n = t.voices[q.notes[0].x || 0].layers[0].y.slice(1), s = p.samples[n]; const secs = c.len * 60 / p.bpm; console.log(`${what}: song ${p.bpm} BPM ${p.key} | block ${c.len} beats = ${secs.toFixed(3)} s, loop ${q.len} beats | sound lasts ${s.dur.toFixed(3)} s, made for ${s.of?.at} BPM, up ${s.of?.up}, due ${s.of?.due} | ${LF.words(s.of)} | sounds for ${C.compile(p).notes.filter(x => x.track === t.id).map(x => ((x.end - x.t) * 60 / p.bpm).toFixed(3))} s from beats ${C.compile(p).notes.filter(x => x.track === t.id).map(x => x.t)}`); };
if (process.argv[1].endsWith('s_loop.mjs')) {
  const A = ST.build({ style: 'empty', bpm: 140, key: 'F minor', meter: '4/4', title: 'A', week: 'oaaaaaaa1', turn: 0 }), Bs = ST.build({ style: 'house', turn: 0, bpm: 90, key: 'A minor', meter: '4/4', title: 'B', week: 'obbbbbbb1' });
  const [a, id] = inSong(A); show('dropped into A', a, id);
  const parcel = JSON.parse(J(B.parcel(a, [M.index(a).clips.get(id)]))), [b, ids, came] = B.unpackIn(Bs, parcel, 0); show('pasted into B', b, ids[0]); console.log('  came', came);
  const [want, wid] = inSong(Bs); show('  if it had been dropped into B', want, wid);
  const c = M.setSong(b, { bpm: 100 }); show('B then goes to 100 BPM', c, ids[0]);
  const d = M.setSong(b, { key: 'C minor' }); show('B then goes to C minor', d, ids[0]);
  const e = M.setSong(want, { bpm: 100 }); show('  dropped, then 100 BPM', e, wid);
  console.log('checked', Boolean(again(c)));
  console.log('chords told to the Brain in B:', harmony.chordsOf({ ...b, tracks: b.tracks.filter(t => t.kind === 'audio'), patterns: b.patterns.filter(q => track(b, q.track).kind === 'audio'), clips: b.clips.filter(c => ids.includes(c.id)) }).filter(c => c.name).map(c => `${c.at} ${c.name}`).join(', '), '| dropped:', harmony.chordsOf({ ...want, tracks: want.tracks.filter(t => t.kind === 'audio'), patterns: want.patterns.filter(q => track(want, q.track).kind === 'audio'), clips: want.clips.filter(c => c.id === wid) }).filter(c => c.name).map(c => `${c.at} ${c.name}`).join(', '));
}
