import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { addClip, addNote, addPattern, addTrack, emptySong, index, prepare } from '../../src/model.js';
import { facts } from '../../src/brain/facts.js';
import { standsOut } from '../../src/brain/insight.js';
import { parseKey } from '../../src/brain/keys.js';
import { piece } from '../../src/ghost/compose.js';
import { dice } from '../../src/ghost/context.js';
import { nextSteps } from '../../src/ghost/next.js';
import { build } from '../../src/rack/styles.js';
import { sounding } from '../../src/score.js';
import { noteName } from '../../src/theory.js';

export const BEGINNINGS = {
  minor: [[[0, 67, 1], [1, 72, 0.5], [1.5, 70, 0.5], [2, 68, 2], [4, 67, 1], [5, 65, 0.5], [5.5, 63, 0.5], [6, 62, 2]], {}],
  otherKey: [[[0, 69, 1], [1, 71, 0.5], [1.5, 73, 0.5], [2, 76, 1.5], [4, 74, 1], [5, 73, 0.5], [5.5, 71, 0.5], [6, 69, 1.5]], { bpm: 128 }],
  slow: [[[0, 64, 0.5], [0.5, 67, 0.5], [1, 72, 1], [2, 71, 2], [4, 69, 0.5], [4.5, 72, 0.5], [5, 76, 1], [6, 74, 1.5]], { bpm: 72, key: 'C major' }],
  six: [[[0, 65, 2 / 3], [2 / 3, 68, 1 / 3], [1, 72, 1], [2, 70, 2 / 3], [8 / 3, 68, 1 / 3], [3, 65, 1]], { bar: 2, bpm: 60, key: 'F minor', meter: '6/8 (bar = 2 beats)' }],
  waltz: [[[0, 67, 1], [1, 71, 1], [2, 74, 1], [3, 72, 2], [5, 71, 1]], { bar: 3, bpm: 120, key: 'G major', meter: '3/4 (bar = 3 beats)' }],
  bass: [[[0, 40, 1.5], [1.5, 40, 0.5], [2, 43, 1], [3, 45, 1], [4, 36, 1.5], [5.5, 36, 0.5], [6, 38, 2]], { bpm: 140, key: 'E minor', role: 'bass' }],
  nothing: [[], {}] };
export function beginning([notes, { key = 'C minor', bpm = 100, bar = 4, meter, role = 'lead' }]) {
  let p = emptySong({ key, bpm, bar, ...(meter ? { meter } : {}), week: 'osheets1' }), track, loop; if (!notes.length) return p; const style = piece(p, 'ballad'), like = style.tracks.find(t => t.role === 'lead');
  [p, track] = addTrack(p, { ...like, id: 'me', name: 'My tune', role, scale: style.scale, samples: style.samples }); [p, loop] = addPattern(p, track, 2 * bar); [p] = addClip(p, loop, 0); for (const [t, n, l] of notes) [p] = addNote(p, loop, { t, n, l }); return prepare(p);
}
export const STARTS = [['pop', 0], ['trap', 1], ['lofi', 2], ['rnb', 0], ['house', 1], ['boombap', 0], ['synthwave', 0]];
export function through(p, way = 0) { for (let k = 0; k < 16; k++) { const [step] = nextSteps(p, { outstanding: standsOut(p) }), made = step?.make(way % step.ways); if (!made) break; p = prepare(made.project); } return p; }

const KIND = { intro: 'Intro', verse: 'Verse', pre: 'Build', hook: 'Hook', bridge: 'Bridge', break: 'Break', outro: 'Outro', other: 'Part' }, PART = { vocal: 'Tune', lead: 'Tune', backing: 'Second voice', drums: 'Drums', bass: 'Bass', pad: 'Pad', chords: 'Chords', keys: 'Keys', arp: 'Figure', perc: 'Percussion' };
export function sheet(p, title) {
  const F = facts(p), key = parseKey(p.key), seen = new Map(), steps = p.bar === 4 ? 16 : 12; let out = `# ${title}: ${p.key}, ${p.bpm} BPM, bar = ${p.bar} beats, ${F.seconds.toFixed(0)} s\n`;
  F.sections.forEach((s, i) => {
    const bars = s.bars[1] - s.bars[0] + 1; out += `\n## Section ${i + 1}: ${KIND[s.kind]}, bars ${s.bars[0]}-${s.bars[1]}, fullness ${s.energy.toFixed(2)}\n`;
    for (const t of F.tracks) {
      if (t.mute || t.part === 'fx') continue; const track = index(p).tracks.get(t.id), drums = track.kind === 'drums';
      // a recorded sound has no written pitch: shown with its number it reads as a wrong note
      const l = sounding(p, t.id, s.from, s.to).filter(m => m.t >= s.from - 1e-3 && (drums || track.voices[m.m.x || 0].layers.some(a => a.y[0] !== '*' || a.m === 's'))).map(m => ({ t: m.t - s.from, n: m.n, l: m.m.l, row: track.voices[m.m.x || 0]?.row || 0 })); if (!l.length) continue;
      const bar = b => { const own = l.filter(m => Math.floor(m.t / p.bar + 0.004) === b), at = m => m.t - b * p.bar; if (drums) { const rows = {}; for (const m of own) (rows[track.rows[m.row]] ||= Array(steps).fill('-'))[Math.min(Math.round(at(m) / p.bar * steps), steps - 1)] = 'x'; return Object.entries(rows).map(([n, x]) => `${n} ${x.join('')}`).join(', ') || '-'; } const hits = []; for (const m of own) { const h = hits.at(-1); if (h && Math.abs(h.t - m.t) < 0.05) h.n.push(m.n); else hits.push({ t: m.t, l: m.l, n: [m.n] }); } return hits.map(h => `${+(at(h) + 1).toFixed(2)}:${h.n.map(n => noteName(n, key)).join('+')}/${+h.l.toFixed(1)}`).join(' ') || '-'; };
      const shown = Math.min(bars, ['Tune', 'Second voice'].includes(PART[t.part]) ? 8 : 4), lines = Array.from({ length: shown }, (_, b) => bar(b)), id = t.id + lines.join(), name = PART[t.part] || t.part, whole = Array.from({ length: bars }, (_, b) => bar(b)), was = seen.get(id); if (was) { const other = whole.map((l, b) => l === was.whole[b] ? '' : `[${b + 1}] ${l || '-'}`).filter(Boolean); out += `${name}: as in section ${was.section}${other.length ? `, but ${other.join(' ')}` : ''}\n`; continue; } seen.set(id, { section: i + 1, whole });
      const packed = []; lines.forEach((x, b) => { const last = packed.at(-1); if (last?.[1] === x) last[0].push(b + 1); else packed.push([[b + 1], x]); }); out += `${name}: ${packed.map(([b, x]) => `[${b.length > 1 ? `${b[0]}-${b.at(-1)}` : b[0]}] ${x}`).join(' ')}${bars > shown && drums ? ` ... last bar: ${bar(bars - 1)}` : ''}\n`;
    }
  }); return out;
}
export const ASK = folder => `You are an experienced producer and songwriter reading complete instrumental song sheets blindly: all files in ${folder}. Read only these files; no scripts, nothing else in that folder's parent or in any repository. Some may be written by people, some by a program; you are not told which. Notes are "position in the bar : pitches / length in beats"; [3-4] means bars 3 to 4 of the section; long parts show their first bars; drums are step strings.

Judge as music. For each song one line: "N: score 1-10 as a finished song; person or machine (with 0-100 % sure); strongest point; what gives it away or weakens it most, with section, bar and instrument". Then one short paragraph each on: the verse tunes, the builds before the hooks, the last hooks (what works, what does not, with places). Then the three weaknesses that hurt most over all songs, worst first, with exact places and a concrete better version. Be blunt. Under 800 words.`;

if (process.argv[1]?.endsWith('next-sheets.mjs')) {
  const [folder, seed = '1', from] = process.argv.slice(2); if (!folder) { console.error('node test/tools/next-sheets.mjs FOLDER [SEED] [styles]'); process.exit(1); } const roll = dice(+seed), finished = w => prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))));
  const made = from === 'styles' ? STARTS.map(([style, turn]) => [`next from ${style} ${turn}`, through(build({ style, turn, week: 'osheets2' }))]) : Object.entries(BEGINNINGS).map(([n, b]) => [`next ${n}`, through(beginning(b))]), songs = [...made, ['week 01', finished('01')], ['week 12', finished('12')]].map(x => [roll(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  mkdirSync(folder, { recursive: true }); songs.forEach(([, p], i) => writeFileSync(`${folder}/song${i + 1}.md`, sheet(p, `Song ${i + 1}`))); console.log(`${songs.map(([n], i) => `song${i + 1}: ${n}`).join('\n')}\n\nKeep this list from the reader. The question:\n\n${ASK(folder)}`);
}
