// An audio loop with chords (a guitar from the person's collection), a bass, a beat and a tune the person wrote: what do the bass and the guitar play in the second chorus?
import { tree, secs, bars, barText, ROOT } from './lib.mjs';
for (const which of ['before', 'tree']) {
  const T = await tree(which), { M } = T, L = await import(`${ROOT}/${which}/studio/test/tools/arranger-loops.mjs`);
  let p = L.make({ bpm: 100, key: 'C major', title: 'Mine' }, [
    ['Kit', 'kick-tight', 'drums', '1-8: Tight kick x--- ---- x-x- ---- / Snare ---- x--- ---- x--- / Closed hat x-x- x-x- x-x- x-x-', [['Snare', 'snare-tight'], ['Closed hat', 'hat-closed'], ['Open hat', 'hat-open'], ['Crash', 'cymbal-crash']]],
    ['Bass', 'sub-round', 'bass', '1,5: 1 C2 1.5, 2.5 C2 1, 4 C2 1\n2,6: 1 G1 1.5, 2.5 G1 1, 4 G1 1\n3,7: 1 A1 1.5, 2.5 A1 1, 4 A1 1\n4,8: 1 F1 1.5, 2.5 F1 1, 4 F1 1'],
    ['Tune', 'lead-voice', 'lead', '1: 1 E4 1, 2 G4 1, 3 C5 1.5\n2: 1 B4 1, 2 D5 1, 3 G4 1.5\n3: 1 C5 1, 2 E5 1, 3 A4 1.5\n4: 1 A4 1, 2 C5 1, 3 F4 1.5\n5: 1 E4 1, 2 G4 1, 3 C5 1.5\n6: 1 B4 1, 2 D5 1, 3 G4 1.5\n7: 1 C5 1, 2 E5 1, 3 A4 1.5\n8: 1 A4 1, 2 G4 1, 3 C5 1.5'],
  ]);
  // the guitar loop: four bars C G Am F, twice. `chords` is what the page heard in it
  const spb = 60 / 100, bar4 = 16 * spb; let gid, clip; [p, gid, clip] = M.addAudio(p, { src: 'own:guitarloop1', dur: bar4, name: 'Guitar loop', t: 0, role: 'chords' });
  const name = Object.keys(p.samples).find(k => p.samples[k].src === 'own:guitarloop1'); p = { ...p, samples: { ...p.samples, [name]: { ...p.samples[name], of: { src: 'own:guitarloop1', dur: bar4, at: 100, up: 0, loop: { from: 0, seconds: bar4, beats: 16, key: 'C major', sure: 1, follow: 1, heard: 16, chords: [[0, 0, ''], [4, 7, ''], [8, 9, 'm'], [12, 5, '']] } } } } };
  p = M.resizeClip(p, clip, 'r', 32); p = M.checked(p);
  const q = T.whole(p); console.log(`\n== ${which}: ${secs(q)}`); const x = M.index(q), g = q.tracks.find(t => t.id === gid), bass = q.tracks.find(t => t.name === 'Bass'), hooks = q.sections.filter(s => s.hook || /chorus|hook/i.test(s.name));
  { const pl = T.forms.plan(p, { take: [0, 32] }); console.log(pl.event, JSON.stringify(pl.sections.filter(s => s.hook).map(s => [s.name, s.with]))); const R = T.cast.read(p, [0, 32]); console.log(R.own.map(t => t.name + ":" + t.part).join(), [0,4,8,12,16,20].map(t => R.chord(t)?.name + "/" + R.chord(t)?.root).join(" ")); }
  const chord = ['C', 'G', 'Am', 'F']; for (const s of hooks) { const B = bars(T, q, bass.id, s.t, s.t + s.len), a = Math.round(s.t / q.bar); console.log(s.name); for (let b = a; b < a + Math.round(s.len / q.bar); b++) { const c = x.lanes.get(gid).find(c => !c.mute && c.t <= b * 4 + 0.01 && c.t + c.len > b * 4 + 0.01), at = c && (((b * 4 - c.t + (c.off || 0)) % 16) + 16) % 16; console.log(`  bar ${b + 1}: guitar ${c ? chord[Math.round(at / 4)] : '-'} | bass ${barText(q, b, B.get(b))}`); } }
}
