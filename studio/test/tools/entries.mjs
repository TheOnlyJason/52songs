// node test/tools/entries.mjs FOLDER: how the band of every built song in a folder of whole-songs.mjs behaves: who comes in on the first beat of a section, how many sections have a bar more or less, how often somebody answers the tune, how many different rounds of chords there are
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import { chordsOf } from '../../src/brain/harmony.js';
import { sounding } from '../../src/score.js';

const [folder] = process.argv.slice(2);
/** an entry: an instrument plays in a section and was silent in the last bar of the one before, but for a note or two on the way */
export function entries(p) {
  let all = 0, on = 0; for (const t of p.tracks) { if (t.kind === 'audio' || t.role === 'fx') continue; p.sections.forEach((s, i) => { const l = sounding(p, t.id, s.t, s.t + s.len).filter(m => m.t >= s.t - 0.01), before = i ? sounding(p, t.id, s.t - p.bar, s.t).filter(m => m.t < s.t - 0.01) : [], lead = before.length && before.every(m => m.t >= s.t - 2.05); if (!l.length || before.length && !lead) return; all++; if (!lead && l[0].t < s.t + 0.06) on++; }); } return [on, all];
}
if (folder) for (const [c, name] of Object.entries(JSON.parse(readFileSync(`${folder}/key.json`)))) {
  const p = M.prepare(M.unpack(JSON.parse(readFileSync(`${folder}/${c}.json`)))), [on, all] = entries(p), odd = p.sections.filter(s => ![1, 2].includes(s.len / p.bar) && Math.round(s.len / p.bar) % 4).length, ch = chordsOf(p), rounds = p.sections.flatMap(s => Array.from({ length: Math.floor(s.len / p.bar / 4) }, (_, i) => [0, 1, 2, 3].map(b => ch.findLast(x => x.at <= s.t + (i * 4 + b) * p.bar + 0.05)?.name).join(' ')));
  console.log(`| ${name} | ${on} of ${all} (${Math.round(on / all * 100)} %) | ${odd} of ${p.sections.length} | ${new Set(rounds).size} of ${rounds.length} |`);
}
