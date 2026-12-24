// node test/tools/blocks.mjs FILE writes what 27 built songs play and how many blocks they have; with a FILE that is there it compares instead: every note, its sound, level and side
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import { compile } from '../../src/compile.js';
import { STYLES, build } from '../../src/rack/styles.js';
import { SEEDS } from '../../src/rack/seeds.js';
import { load } from '../../src/sounds/library.js';
import { songOf } from '../../src/year/make.js';
import { hummed, whole } from './whole-songs.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url))), week = 'owhole001';
export function songs() {
  load(read('../../src/sounds/library.json')); const year = read('../../src/year/songs.json'), weeks = Object.keys(year).filter(w => year[w].style !== 'empty').filter((_, i) => i % 6 === 2).slice(0, 8);
  return [...STYLES.filter(s => SEEDS[s.id]).map((s, i) => [`${s.id} ${i % 3}`, build({ style: s.id, turn: i % 3, week })]), ...weeks.map(w => [`year ${w}`, songOf(year[w], { title: 'x', week })]), ...['synthwave', 'afro', 'disco'].map(s => [`hummed ${s}`, hummed(s)])].map(([n, p]) => [n, whole(p)]);
}
/** the most blocks shorter than two bars that one instrument has in one section, drums and transitions aside */
export function crumbs(q) {
  const x = M.index(q); let most = { n: 0 }; for (const t of q.tracks) { if (t.kind !== 'notes' || t.role === 'fx') continue; for (const s of q.sections) { const n = x.lanes.get(t.id).filter(c => c.t >= s.t - 1e-3 && c.t < s.t + s.len - 1e-3 && c.len < 2 * q.bar - 1e-3).length; if (n > most.n) most = { n, who: `${t.name}, ${s.name}` }; } } return most;
}
// which loop or block a note stands in is what may change, and with it the numbers that the engine counts its places by
const heard = q => compile(q).notes.map(({ id, clip, pattern, c, q: _, i, k, ...n }) => JSON.stringify(n, (key, v) => ['clip', 'pattern', 'src', 'note', 'from', 'pat', 'c', 'p_', 'index'].includes(key) ? undefined : typeof v === 'number' ? +v.toFixed(6) : v)).sort();
if (process.argv[1]?.endsWith('blocks.mjs')) {
  const [file] = process.argv.slice(2); if (!file) { console.error('node test/tools/blocks.mjs FILE'); process.exit(1); } const now = Object.fromEntries(songs().map(([n, q]) => [n, { blocks: q.clips.length, crumbs: crumbs(q), notes: heard(q) }]));
  if (!existsSync(file)) { writeFileSync(file, JSON.stringify(now)); console.log(JSON.stringify(compile(songs()[0][1]).notes[5]).slice(0, 600)); process.exit(); }
  const was = JSON.parse(readFileSync(file)); let bad = 0; for (const [n, a] of Object.entries(was)) { const b = now[n], old = new Set(a.notes), is = new Set(b.notes), gone = a.notes.filter(k => !is.has(k)), come = b.notes.filter(k => !old.has(k)), same = a.notes.length === b.notes.length && !gone.length && !come.length; bad += !same; console.log(`| ${n} | ${a.blocks} | ${b.blocks} | ${a.crumbs.n} | ${b.crumbs.n} |${same ? '' : `  DIFFERENT ${gone.length} ${come.length}\n${gone[0]}\n${come[0]}`}`); }
  const sum = (o, f) => Object.values(o).reduce((s, x) => s + f(x), 0); console.log(`blocks ${sum(was, x => x.blocks)} -> ${sum(now, x => x.blocks)}, songs that sound different: ${bad}`); process.exitCode = bad ? 1 : 0;
}
