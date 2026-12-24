import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import { SEEDS } from '../../src/rack/seeds.js';
import { build } from '../../src/rack/styles.js';
import { dice } from '../../src/rack/groove.js';
import { sheet } from './next-sheets.mjs';

const has = (q, word) => (q.part || '').split(' ').includes(word);
/** what lies ready in a style as the middle of a song: verse, hook, verse, hook with everybody */
export function excerpt(p) {
  const len = p.length, home = p.clips, clips = [], put = (q, t, l = len) => clips.push({ id: `${q.id}@${t}`, p: q.id, t, len: l }), last = p.patterns.find(q => q.name === 'Last bar'), pre = p.patterns.filter(q => has(q, 'pre')), climb = Math.max(0, ...pre.map(q => q.len));
  const verse = (t, word) => { for (const q of p.patterns) if (has(q, word)) put(q, t); const again = word === 'verse2' ? p.patterns.filter(q => has(q, 'pre2')) : []; for (const q of pre) if (!again.some(o => o.track === q.track)) put(q, t + len, climb); for (const q of again) put(q, t + len, climb); }, hook = t => { for (const c of home) clips.push({ ...c, id: `${c.id}+${t}`, t: c.t + t }); }, two = len + climb, at = [0, len, two, two + len, two + 2 * len, 2 * two + len];
  verse(0, 'verse'); hook(at[2]); verse(at[3], 'verse2'); hook(at[5]); for (const q of p.patterns) if (has(q, 'ornament')) put(q, at[5]);
  for (const q of p.patterns) if (has(q, 'last') || (has(q, 'answer') && !p.patterns.some(o => o.track === q.track && has(o, 'last')))) { const own = p.patterns.find(o => o.track === q.track && home.some(c => c.p === o.id)); clips.splice(clips.findIndex(c => c.p === own.id && c.t >= at[5]), 1); put(q, at[5]); }
  return M.prepare({ ...p, length: at[5] + len, sections: ['Verse 1', 'Pre-Chorus 1', 'Hook 1', 'Verse 2', 'Pre-Chorus 2', 'Hook 2'].map((name, i) => ({ name, t: at[i], len: i % 3 === 1 ? climb : len, i, ...(i % 3 === 2 ? { hook: 1 } : {}) })), clips });
}
export function middle(week, names) { const p = M.prepare(JSON.parse(readFileSync(new URL(`../../songs/w${week}.json`, import.meta.url)))), a = p.sections.find(s => s.name.startsWith(names[0])), b = p.sections.find(s => s.name.startsWith(names[1])); return M.prepare(M.removeTime ? cut(p, a.t, b.t + b.len) : p); }
function cut(p, from, to) { const q = M.splitClips(M.splitClips(p, p.clips.map(c => c.id), from)[0], M.splitClips(p, p.clips.map(c => c.id), from)[0].clips.map(c => c.id), to)[0]; return { ...q, length: to - from, sections: q.sections.filter(s => s.t >= from - 1e-3 && s.t < to - 1e-3).map(s => ({ ...s, t: s.t - from })), clips: q.clips.filter(c => c.t >= from - 1e-3 && c.t < to - 1e-3).map(c => ({ ...c, t: c.t - from })) }; }
export const ASK = folder => `You are an experienced producer and songwriter reading instrumental song sheets blindly: all files in ${folder}. Read only these files; no scripts, nothing else in that folder's parent or in any repository. Each is an excerpt from the middle of a song (verses and hooks), not a whole song: do not mark down a missing intro, bridge or ending. Some may be written by people, some by a program; you are not told which. Notes are "position in the bar : pitches / length in beats"; [3-4] means bars 3 to 4 of the section; long parts show their first bars; drums are step strings.

Judge as music. For each excerpt one line: "N: score 1-10 as the core of a finished song; can you hum the hook after one reading (yes/no, and its motif in five words); does the hook lift against the verse; strongest point; what weakens it most, with section, bar and instrument". Name any melody that reminds you of a specific existing song. Then the three weaknesses that hurt most over all excerpts, worst first, with exact places and a concrete better version in the same notation. Be blunt. Under 700 words.`;
if (process.argv[1]?.endsWith('seeds-sheets.mjs')) {
  const [folder, turn = '0', seed = '1', ...only] = process.argv.slice(2), roll = dice(+seed), ids = only.length ? only : Object.keys(SEEDS);
  const songs = [...ids.map((id, i) => [`${id} ${(+turn + i) % SEEDS[id].turns.length}`, excerpt(build({ style: id, turn: +turn + i }))]), ['week 01', middle('01', ['Verse 1', 'Chorus 1'])], ['week 12', middle('12', ['Verse 1', 'Chorus 1'])]].map(x => [roll(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  mkdirSync(folder, { recursive: true }); songs.forEach(([, p], i) => { M.checked(M.pack(p)); writeFileSync(`${folder}/song${i + 1}.md`, sheet(p, `Song ${i + 1}`)); }); console.log(songs.map(([n], i) => `song${i + 1}: ${n}`).join('\n')); console.log(`\n${ASK(folder)}`);
}
