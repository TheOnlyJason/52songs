// pure: what "Hum it" does to a tune that was hummed in another key than the song's. placed() is the page's own code
const R = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/';
const { placed } = await import(R + 'record/hum.js'), { STYLES } = await import(R + 'rack/styles.js');
const { parseKey: keyOf } = await import(R + 'theory.js');
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// eight made-up tunes, in scale degrees of a major or minor key (0 = tonic), one note a beat
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], up = (s, d) => s[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const TUNES = [[MAJ, [0, 1, 2, 4, 3, 2, 1, 0]], [MAJ, [4, 2, 4, 5, 4, 2, 1, 2]], [MAJ, [2, 2, 1, 0, 2, 4, 6, 4]], [MAJ, [0, 4, 3, 2, 5, 4, 1, 0]], [MIN, [0, 2, 4, 3, 2, 1, 2, 0]], [MIN, [4, 4, 5, 4, 2, 1, 0, 1]], [MIN, [0, 6, 5, 4, 5, 2, 1, 0]], [MIN, [2, 3, 4, 2, 6, 4, 3, 2]]];
const run = (key, tonic, [scale, line]) => { const n = line.map(d => 57 + tonic + up(scale, d)), r = placed({ notes: n.map((v, i) => ({ at: 1 + i * 0.5, len: 0.45, n: v, v: 0.7 })), hits: [] }, { bpm: 120, pre: 1, part: [0, 8], step: 0.25, key, drums: false, names: [], middle: 66 }); const got = r.map(o => o.what?.n ?? o.n), move = got[0] - n[0]; const best = Math.min(...[...Array(37).keys()].map(k => k - 18).map(k => got.filter((g, i) => g - n[i] !== k).length)); return { n, got, wrong: best }; };
const styles = [...new Set(STYLES.map(s => `${s.id}|${s.key}`))]; console.log(styles.join('  '));
let all = 0, bent = 0, whole = 0, tunes = 0; const per = [];
for (const s of STYLES) { let w = 0, t = 0, clean = 0; for (let tonic = 0; tonic < 12; tonic++) for (const tune of TUNES) { const r = run(keyOf(s.key), tonic, tune); w += r.wrong; t += 8; tunes++; if (!r.wrong) { clean++; whole++; } } all += t; bent += w; per.push([s.id, s.key, (w / t * 100).toFixed(0) + ' %', clean + ' of 96 tunes unharmed']); }
console.table(per); console.log(`notes changed ${bent} of ${all} = ${(bent / all * 100).toFixed(1)} %; tunes that came out as hummed: ${whole} of ${tunes} = ${(whole / tunes * 100).toFixed(1)} %`);
const x = run(keyOf('F major'), 7, TUNES[0]); console.log('G major tune into a song in F major', x.n, '->', x.got);
