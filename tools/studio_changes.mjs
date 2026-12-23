#!/usr/bin/env node
// What a person changed in the studio page, and whether song.rb plays it already ("use my week 1 changes").
//
//   node tools/studio_changes.mjs saved.json               the changes in sentences
//   node tools/studio_changes.mjs saved.json --check       after song.rb was edited and exported again (tools/studio_export.py):
//                                                          every note that still differs from the person's version; exit 1 if any
//   node tools/studio_changes.mjs saved.json --rb my.rb    the person's version as a Sonic Pi script of its own
//
// saved.json: the document songs/wXX of the page's database (as db_get gives it, alone or with its envelope), or a project file saved
// from the page.
import fs from 'node:fs';
import { changes, prepare, unpack } from '../studio/src/model.js';
import { compile } from '../studio/src/compile.js';
import * as B from '../studio/src/bend.js';

const [file, mode, out] = process.argv.slice(2), root = new URL('../', import.meta.url), stop = text => { console.error(text); process.exit(2); };
if (!file) stop('usage: node tools/studio_changes.mjs saved.json [--check | --rb out.rb]');
let doc = JSON.parse(fs.readFileSync(file, 'utf8')); while (doc && doc.data && doc.project === undefined && !doc.tracks) doc = doc.data;
if (doc.project === '') stop(`week ${doc.week}: back to the original, nothing to apply`);
const mine = prepare(unpack(doc.tracks ? doc : JSON.parse(doc.project))), song = prepare(JSON.parse(fs.readFileSync(new URL(`studio/songs/w${mine.week}.json`, root), 'utf8')));

console.log(`week ${mine.week} "${mine.title}"${doc.at ? `, saved ${new Date(doc.at).toISOString().slice(0, 16)} UTC` : ''}`);
if (mode === '--rb') { const { sonicPi } = await import('../studio/src/export/sonicpi.js'); fs.writeFileSync(out || stop('--rb needs a file name'), sonicPi(mine)); console.log(`wrote ${out}`); }
else if (mode === '--check') {
  /** how far a sound has slid at seven moments of its life, in half semitones; '' when its pitch stays where it began */
  const slid = n => {
    const all = n.layers.map(l => {
      const sample = l.a.note === undefined, up = a => a.note ?? (a.rate === undefined ? undefined : 12 * Math.log2(Math.abs(a.rate) || 1)), steps = l.ctl.filter(c => up(c.a) !== undefined); if (!steps.length) return ''; const life = (l.a.attack || 0) + (l.a.decay || 0) + (l.a.sustain || 0) + (sample ? 0 : l.a.release || 0), first = up(l.a) ?? 0;
      return [1, 2, 3, 4, 5, 6, 7].map(k => { const x = life * k / 7; let y = first, slide = l.a.note_slide || 0; for (const [i, c] of steps.entries()) { if (c.dt >= x) break; slide = c.a.note_slide ?? c.a.rate_slide ?? slide; const z = Math.min(steps[i + 1]?.dt ?? x, x) - c.dt; y += (up(c.a) - y) * (slide > 0 ? B.ease(Math.min(z / slide, 1), c.a.note_slide_shape === 5 ? c.a.note_slide_curve : c.a.note_slide_shape === 3 ? undefined : 0) : 1); } return Math.round((y - first) * 2) / 2; }).join(' ');
    }); return all.some(x => /[1-9]/.test(x)) ? `, slides (semitones from its start, at seven moments) ${[...new Set(all.filter(Boolean))].join(' + ')}` : '';
  };
  // every sounding note, with track volume, mute and solo worked in; times in beats
  const heard = p => {
    const solo = p.tracks.some(t => t.solo), by = new Map(p.tracks.map(t => [t.id, t])), list = new Map();
    for (const n of compile({ ...p, bpm: song.bpm }).notes) {   // at one tempo: another one is told once, not for every note
      const t = by.get(n.track); if (t.mute || (solo && !t.solo)) continue; const sound = n.layers.map(l => `${l.buf || l.def.slice(9)} ${(l.a.note ?? 12 * Math.log2(l.a.rate ?? 1)).toFixed(2)} for ${((l.a.sustain ?? 0) + (l.a.release ?? 0)).toFixed(2)} s`).join(' + ');
      const line = slid(n), k = `${t.name} | ${n.t.toFixed(3)} | ${sound}${line}`; if (!list.has(k)) list.set(k, []); list.get(k).push(n.layers.reduce((m, l) => m + l.a.amp, 0) * (t.vol ?? 1));
    }
    for (const v of list.values()) v.sort((x, y) => x - y); return list;
  };
  const a = heard(song), b = heard(mine), lines = [], levels = new Map(), place = k => +k.split(' | ')[1], bar = t => `bar ${Math.floor(t / mine.bar + 1e-6) + 1} beat ${+(t % mine.bar + 1).toFixed(2)}`;
  for (const [k, v] of b) { const w = a.get(k) || []; for (let i = w.length; i < v.length; i++) lines.push([k, 'missing in song.rb']); w.forEach((x, i) => { if (v[i] !== undefined) { const t = k.split(' | ')[0], r = (v[i] / x).toFixed(2); if (!levels.has(t)) levels.set(t, new Map()); levels.get(t).set(r, [...(levels.get(t).get(r) || []), k]); } }); }
  for (const [k, v] of a) for (let i = (b.get(k) || []).length; i < v.length; i++) lines.push([k, 'only in song.rb']);
  if (song.bpm !== mine.bpm) console.log(`tempo: song.rb ${song.bpm}, the person's version ${mine.bpm}`); let off = 0;
  for (const [t, m] of levels) { const all = [...m.values()].reduce((n, k) => n + k.length, 0); for (const [r, ks] of m) if (r !== '1.00') { off += ks.length; console.log(`${t}: ${ks.length === all ? 'all notes' : `${ks.length} notes (${[...new Set(ks.map(k => bar(place(k))))].slice(0, 4).join(', ')}${ks.length > 4 ? ' ...' : ''})`} at ${r} times the level in song.rb`); } }
  for (const [k, what] of lines.sort((x, y) => place(x[0]) - place(y[0])).slice(0, 60)) { const [track, t, sound] = k.split(' | '); console.log(`${what}: ${track}, ${bar(+t)}: ${sound}`); }
  const bad = lines.length || off || song.bpm !== mine.bpm; console.log(bad ? `${lines.length} notes differ${lines.length > 60 ? ' (the first 60 are shown)' : ''}, ${off} have another level` : 'song.rb plays exactly the notes of the person\'s version'); process.exit(bad ? 1 : 0);
} else {
  if (doc.src && doc.src !== song.src || mine.src !== song.src) console.log('NOTE: song.rb has been edited since this version was saved; compare the two before you apply anything');
  const c = changes(song, mine); console.log(c.length ? c.map(x => `- ${x}`).join('\n') : 'no changes');
}
