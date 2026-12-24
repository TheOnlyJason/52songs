import fs from 'node:fs';
import * as M from '../../src/model.js';
import { understood } from '../../src/chat/plain.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), sounds = file('../../src/sounds/library.json').sounds, songs = { '01': M.prepare(file('../../songs/w01.json')), '12': M.prepare(file('../../songs/w12.json')) };
const low = s => String(s).toLowerCase().replace(/\s*\([^)]*\)/g, '').trim();

export function selection(p, s) {
  if (!s) return {}; const id = n => p.tracks.find(t => low(t.name) === low(n))?.id, who = s.blocks || s.notes || s.track;
  if (s.notes) return { kind: 'notes', tracks: [id(s.notes)], section: s.section }; if (s.blocks) return { kind: 'blocks', tracks: [id(s.blocks)], section: s.section }; if (who) return { kind: 'track', tracks: [id(who)] };
  return { kind: 'section', section: p.sections.find(x => low(x.name) === low(s.section)).name };
}
function fits(p, item, got, want) {
  if (want.act !== got.act) return false; const sel = item.selected || {}, tracks = l => l === undefined ? null : l === 'all' ? 'all' : [...l].map(low).sort().join(), mine = got.tracks === 'all' ? 'all' : got.tracks && tracks(got.row ? [got.row] : got.tracks.map(id => p.tracks.find(t => t.id === id).name));
  const where = w => { let l = w === undefined || w === null ? 'song' : w; if (l === 'selection' && sel.section && !sel.blocks && !sel.notes) l = [sel.section]; if (Array.isArray(l) && l.length === 1 && l[0] === 'selection') l = 'selection'; return Array.isArray(l) ? [...l].map(low).sort().join() : typeof l === 'object' ? JSON.stringify(l) : low(l); };
  if (got.act === 'sound') return low(want.name) === low(got.name) && (tracks([want.track]) === mine); if (['undo', 'redo', 'stop'].includes(got.act)) return true; if (got.act === 'play') return where(want.where) === where(got.where);
  if (got.act === 'tempo') return want.dir === got.dir && (want.bpm ?? null) === (got.bpm ?? null) || Boolean(want.bpm) && want.bpm === got.bpm;
  if (got.act === 'repeat' || got.act === 'remove') return want.what === 'instrument' ? got.what === 'instrument' && tracks(want.tracks) === mine : where(want.what) === where(got.what);
  const all = got.where === 'selection' && sel.track; if (tracks(want.tracks) !== mine || (want.dir ?? null) !== (got.dir ?? null) || (want.semitones ?? null) !== (got.semitones ?? null) || (want.db ?? null) !== (got.db ?? null)) return false; return got.act === 'reverb' || where(want.where) === where(got.where) || Boolean(all);
}
export function score(name) {
  const l = file(`./sayings/${name}.json`), out = { name, sentences: l.length, simple: 0, done: 0, wrong: [], missed: [], slowest: 0 };
  for (const item of l) {
    const p = songs[item.song], sel = selection(p, item.selected), t = performance.now(), got = understood(p, item.say, { sel, sounds }); out.slowest = Math.max(out.slowest, performance.now() - t); const simple = item.want.act !== 'ai'; if (simple) out.simple++;
    if (!got) { if (simple) out.missed.push(item); continue; } if ([item.want, ...(item.also || [])].some(w => fits(p, item, got, w))) { if (simple) out.done++; } else out.wrong.push([item, got]);
  }
  return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname) for (const n of process.argv.slice(2).filter(a => !a.startsWith('-'))) {
  const r = score(n); console.log(`${n}: ${r.sentences} sentences, ${r.simple} simple: ${r.done} done at once, ${r.missed.length} left to Claude; ${r.wrong.length} done wrongly; slowest ${r.slowest.toFixed(1)} ms`);
  if (process.argv.includes('--show')) { for (const [i, g] of r.wrong) console.log('  WRONG', JSON.stringify(i.say), JSON.stringify(i.selected), '\n     want', JSON.stringify(i.want), i.also ? JSON.stringify(i.also) : '', '\n     got ', JSON.stringify(g)); for (const i of r.missed) console.log('  missed', JSON.stringify(i.say), JSON.stringify(i.selected), JSON.stringify(i.want)); }
}
