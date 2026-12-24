import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import { STYLES, build as starter } from '../../src/rack/styles.js';
import { lay } from '../../src/words/fit.js';
import { build } from '../../src/arrange/build.js';
import { best } from '../../src/arrange/cast.js';
import { plan } from '../../src/arrange/forms.js';
import { nextSteps, unworded, wholeSong } from '../../src/ghost/next.js';
import { load } from '../../src/sounds/library.js';
import { linesOf, sounding } from '../../src/score.js';

load(JSON.parse(readFileSync(new URL('../../src/sounds/library.json', import.meta.url))));
const loop = (style, week = 'olength01') => M.prepare(starter({ style, week })), whole = p => { const b = best(p); return M.prepare(M.checked(build(p, plan(p, { take: [b.from, b.to] })))); };
const heard = (p, a, z) => p.tracks.filter(t => t.kind !== 'audio').map(t => sounding(p, t.id, a, z).filter(m => m.t >= a - 0.01 && m.t < z - 0.05).map(m => `${(m.t - a).toFixed(2)}/${m.n}`).join(' '));
const chained = p => { let t = 0; for (const s of p.sections) { assert.ok(Math.abs(s.t - t) < 1e-3, `${s.name} at ${s.t}, not ${t}`); t = s.t + s.len; } assert.ok(Math.abs(t - p.length) < 1e-3, `sections end at ${t}, the song at ${p.length}`); };

test('a section of another length: the rest of the song stays as it is, what is missing is the section again', () => {
  for (const style of ['pop', 'trap', 'house']) { const p = whole(loop(style)); for (let i = 0; i < p.sections.length; i++) for (const bars of [1, 3, 4, 8, 12, 32]) {
    const s = p.sections[i], q = M.prepare(M.checked(M.pack(M.resizeSection(p, i, bars)))), r = q.sections[i], who = `${style} ${s.name} ${s.len / p.bar} -> ${bars}`, same = Math.min(s.len, bars * p.bar); chained(q); assert.equal(q.sections.length, p.sections.length, who); assert.equal(r.len, bars * p.bar, who); assert.equal(r.name, s.name);
    // up to a beat before a seam: an upbeat goes with what it leads into
    assert.deepEqual(heard(q, r.t, r.t + same - p.bar), heard(p, s.t, s.t + same - p.bar), who); if (i + 1 < p.sections.length) { const a = p.sections[i + 1], b = q.sections[i + 1]; assert.deepEqual(heard(q, b.t, b.t + b.len - 1), heard(p, a.t, a.t + a.len - 1), `${who}: the next one`); }
    if (r.len >= 2 * s.len) assert.deepEqual(heard(q, r.t + s.len, r.t + 2 * s.len - p.bar), heard(p, s.t, s.t + s.len - p.bar), `${who}: once more`); } }
});
test('empty bars at the end go, never more than asked, and music never', () => {
  const p = loop('pop'), long = M.prepare({ ...p, length: p.length + 3 * p.bar, sections: p.sections.map((s, i, l) => i === l.length - 1 ? { ...s, len: s.len + 3 * p.bar } : s) }); assert.equal(M.trimmed(long, p.length).length, p.length); chained(M.trimmed(long, p.length)); assert.equal(M.trimmed(long, p.length + p.bar).length, p.length + p.bar); assert.equal(M.trimmed(p, 0).length, p.length);
});
test('from every loop the whole song is one step, also from two instruments, and never from a song', () => {
  for (const s of STYLES.filter(s => s.id !== 'empty')) { const p = loop(s.id), step = wholeSong(p); assert.ok(step?.id === 'song', s.id); const q = M.prepare(step.make(0).project); assert.ok(q.sections.length > 2, s.id); assert.equal(wholeSong(q), null); assert.ok(!nextSteps(q).some(x => x.id.startsWith('song'))); }
  const p = loop('trap'), two = M.prepare({ ...p, clips: p.clips.filter(c => ['drums', 'bass'].includes(M.trackOf(p, c.id).role)) }); assert.ok(M.prepare(wholeSong(two).make(0).project).sections.length > 2); assert.equal(wholeSong(M.emptySong({ week: 'olength02', title: 'x', bpm: 100, key: 'C major', bars: 4 })), null);
});
test('the parts without words are named once words were begun, and only then', () => {
  let p = whole(loop('pop')); assert.deepEqual(unworded(p), []); const id = p.tracks.find(t => ['lead', 'vocal'].includes(t.role)).id, lines = q => linesOf(q, 0, Infinity, { track: id, tune: true }).filter(l => l.text || l.syl.length > 1), hook = p.sections.find(s => s.hook), of = q => lines(q).find(l => !l.text && l.from >= hook.t - 1);
  p = lay(p, of(p), 'one light is on the water').project; const open = unworded(p); assert.ok(open.length > 2 && open.every(o => p.sections[o.section].name === o.name && !o.line.text)); for (let k = 0; k < 200; k++) { const l = lines(p).find(l => !l.text); if (!l) break; p = lay(p, l, 'la la la la').project; } assert.deepEqual(unworded(p), []);
});
