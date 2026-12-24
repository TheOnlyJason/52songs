// node --test studio/test/sonicpi.test.mjs          the Sonic Pi scripts: their form, and that Sonic Pi plays exactly the events of compile(), for one edited version per song
// FULL=1 node --test studio/test/sonicpi.test.mjs   the same for the songs as they are and for every kind of edit (about 3 minutes)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as M from '../src/model.js';
import { compile, engineArgs, runOf } from '../src/compile.js';
import { trackLevels } from '../src/session.js';
import { sonicPi } from '../src/export/sonicpi.js';

const here = file => new URL(file, import.meta.url), read = file => JSON.parse(fs.readFileSync(here(file))), info = read('../data/synthinfo.json');
const songs = Object.fromEntries(fs.readdirSync(here('../songs/')).filter(f => /^w\d+\.json$/.test(f)).map(f => [f.slice(1, 3), read(`../songs/${f}`)]));
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const load = w => freeze(M.prepare(songs[w]));
/** the songs that are edited and played below, with the tracks the edits are about */
const TRACKS = { '01': { chords: 'guitar', bass: 'bass', lead: 'answer', back: 'gang' }, 12: { chords: 'piano', bass: 'sub', lead: 'bell', back: 'mum' } };

// ---------------------------------------------------------------- the form of the script
/** the rows  name: "text"  in a part of a script: [[name, text], ...] */
const rows = text => [...text.matchAll(/^ +(\w+): "((?:\\.|[^"\\])*)"/gm)].map(m => m.slice(1));
for (const w of Object.keys(songs)) {
  const p = load(w), text = sonicPi(p), lines = text.split('\n'), loops = new Map([...text.matchAll(/^loops\[:(\w+)\] = \{\n([\s\S]*?)^\}/gm)].map(([, track, body]) => [track, new Map(rows(body))]));
  test(`week ${w}: header, sections and words as the tools want them`, () => {
    assert.deepEqual(lines.slice(0, 5), [`# Title: ${p.title}`, `# Week: ${p.week}`, `# Genre: ${p.genre}`, `# BPM: ${p.bpm}`, `# Key: ${p.key}`]);
    assert.match(lines[5], new RegExp(`^# Meter: .*bar = ${p.bar} beats`)); assert.ok(lines.includes(`use_bpm ${p.bpm}`)); assert.match(text, /^use_random_seed \d+$/m); assert.match(text, /^use_sched_ahead_time [1-9]/m);
    assert.doesNotMatch(text, /\b(live_loop|sync|cue)\b/); if (TRACKS[w]) assert.ok(Buffer.byteLength(text) <= 30000, `${Buffer.byteLength(text)} bytes`);
    const plan = [...text.matchAll(/^section "(.*?)", ([\d.]+)/gm)]; assert.equal(plan.length, p.sections.length); let t = 0;
    plan.forEach(([, name, beats], i) => { const s = p.sections[i]; assert.ok(name.startsWith(s.name)); assert.equal(/HOOK/.test(name), Boolean(s.hook) || /HOOK/.test(s.name)); assert.ok(Math.abs(s.t - t) < 1e-3); t += +beats; });
    const heard = new Set(p.clips.filter(c => !c.mute).map(c => c.p)), sung = p.patterns.filter(q => heard.has(q.id) && q.notes.some(n => n.w));
    assert.equal([...loops.values()].flatMap(all => [...all.values()]).filter(t => t.includes(' = ')).length, sung.length, 'words in every sung loop');
  });
  test(`week ${w}: every loop and part that a section names exists, and nothing is left over`, () => {
    const parts = new Map([...text.matchAll(/play_blocks :(\w+)(?:, :(\w+))?/g)].map(([, track, part]) => [part ? `${track}_${part}` : track, track])), seen = new Set();
    for (const [part, blocks] of rows(text.slice(text.indexOf('# ---- The song')))) {
      const track = parts.get(part); assert.ok(track, part); seen.add(part);
      for (const b of blocks.split(/, */).filter(Boolean)) { const name = b.split(' ')[1]; assert.ok(loops.get(track).has(name), `${track} ${name}`); seen.add(`${track} ${name}`); }
    }
    for (const part of parts.keys()) assert.ok(seen.has(part), part); for (const [track, all] of loops) for (const name of all.keys()) assert.ok(seen.has(`${track} ${name}`), `${track} ${name}`);
    for (const [, kind, name] of text.matchAll(/\b(synth|with_fx|sample)[ (]:(\w+)/g)) assert.ok(kind === 'sample' ? p.samples[name] : info[kind === 'synth' ? name : `fx_${name}`], `${kind} ${name}`);
  });
  test(`week ${w}: what is silent is left out and named`, () => {
    const [a, b] = p.tracks, mute = sonicPi(M.setTrack(p, a.id, { mute: true })), solo = sonicPi(M.setTrack(p, b.id, { solo: true }));
    const out = list => `# Left out, because they were silent in the page: ${list.map(t => t.name).join(', ')}\n`;
    assert.ok(mute.includes(out([a]))); assert.ok(!mute.includes(`define :${a.id} `)); assert.ok(solo.includes(out(p.tracks.filter(t => t !== b)))); assert.equal([...solo.matchAll(/^loops\[:/gm)].length, 1);
    assert.doesNotMatch(text, /Left out/); assert.match(sonicPi(M.setClips(p, p.clips.map(c => c.id), { mute: true })), /^mix = \{ \}$/m);
  });
}

// ---------------------------------------------------------------- what Sonic Pi plays, event by event
const TOOLS = fileURLToPath(here('../../tools/')), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sonicpi-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
/** runs a script in a real Sonic Pi with the time fast-forwarded: {report, trace} of tools/check.rb */
function run(p, text, lyrics) {
  const dir = path.join(tmp, `week-${p.week}`), file = path.join(dir, 'song.rb'), json = path.join(dir, 'trace.json');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); fs.writeFileSync(file, text); if (lyrics) fs.copyFileSync(lyrics, path.join(dir, 'lyrics.md'));
  for (let go = 1; ; go++) {
    fs.rmSync(json, { force: true }); const { stdout, stderr } = spawnSync('ruby', [path.join(TOOLS, 'check.rb'), file], { encoding: 'utf8' }); assert.ok(fs.existsSync(json), stdout + stderr);
    const trace = JSON.parse(fs.readFileSync(json)), count = k => trace.filter(e => e.k === k).length, threads = new Set(trace.filter(e => e.k === 'th').map(e => e.th)), roots = new Set(trace.filter(e => e.k === 'th' && !threads.has(e.parent)).map(e => e.parent));
    if (count('th') === count('te') && roots.size === 1) return { report: stdout, trace }; assert.ok(go < 3, 'check.rb stopped before the end');   // left-overs of an earlier run can mislead it
  }
}

/** every synth and sample of a project: {t, def, buf, a, ctl, chain: its effects, inner first}, in seconds */
function wanted(p) {
  const { notes, insts, spb } = compile(p), levels = trackLevels(p), timed = new Map(insts.map(i => [i.key, i])), fx = new Map(), out = [];
  const effect = (id, u, i) => { if (!fx.has(id)) fx.set(id, { id, fx: u.fx, kd: u.kd ?? 1, a: i ? i.a : engineArgs(u.a, `fx_${u.fx}`, p, spb), t: i ? i.t0 * spb : 0, ctl: i ? i.ctl.map(c => ({ t: c.t * spb, a: c.a })) : [] }); return fx.get(id); };
  for (const n of notes) if (levels[n.track]) {
    const track = p.tracks.find(t => t.id === n.track), chain = [];
    for (let k = n.unit, i; k !== -1; k = (i ? i.up : track.fx[k].up) ?? -1) { i = timed.get(k); chain.push(effect(i ? k : `${n.track} ${k}`, track.fx[i ? i.unit : k], i)); }
    for (let k = p.master.length - 1; k >= 0; k--) chain.push(effect(`song ${k}`, p.master[k]));
    for (const la of n.layers) { const t = n.t * spb + la.dt; out.push({ t, def: la.def.slice(9), buf: la.buf, a: { ...la.a, amp: la.a.amp * levels[n.track] }, ctl: la.ctl.map(c => ({ t: t + c.dt, a: c.a })), chain, w: n.note.w, name: `${n.track}, beat ${n.t.toFixed(3)}` }); }
  }
  return out;
}
/** the same from a trace */
function heard(trace) {
  const fx = new Map(), last = new Map(), nodes = new Map(), out = [];
  for (const e of trace) {
    if (e.k === 'fx') { fx.set(e.id, { id: e.id, fx: e.fx, t: e.t, up: fx.get(e.f), ctl: [] }); last.set(e.th, e.id); }
    if (e.k === 'fn') { const x = fx.get(last.get(e.th)), { in_bus, reps, ...a } = e.a; nodes.set(e.node, Object.assign(x, { a, kd: e.kd })); }
  }
  for (const e of trace) if (e.k === 's' || e.k === 'p') {
    const chain = [], { rpitch, ...a } = e.a; for (let x = fx.get(e.f); x; x = x.up) chain.push(x);
    const x = { t: e.t, def: e.synth || e.sn, buf: e.path && path.parse(e.path).name, a, ctl: [], chain }; nodes.set(e.node, x); out.push(x);
  }
  for (const e of trace) if (e.k === 'c') nodes.get(e.node).ctl.push({ t: e.t, a: e.a });
  return { events: out, fx: [...fx.values()] };
}
const ALWAYS = { finish: 1, start: 0, rate: 1, pan: 0, amp: 1 }, close = (x, y, rel, abs = 0) => Math.abs(x - y) <= Math.max(Math.abs(x) * rel, abs);
/** arguments that differ: levels by more than 0.5 %, pitches by 0.4 cents, others by 0.2 %; what is not given has its default */
function differ(def, a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => {
    const x = a[k] ?? info[def].d[k] ?? ALWAYS[k], y = b[k] ?? info[def].d[k] ?? ALWAYS[k]; if (k === 'note' && /noise$/.test(def) || typeof x !== 'number' || typeof y !== 'number') return k !== 'note' && x !== y;
    return !(k === 'amp' ? close(x, y, 0.005) : k === 'note' ? close(x, y, 0, 0.004) : k === 'rate' ? close(x, y, 5e-4) : close(x, y, 0.002, 5e-4));
  }).map(k => `${k} ${a[k]} / ${b[k]}`);
}
/** later changes: those of one moment as one, without those that change nothing */
function settle(a, ctl) {
  const now = { ...a }, out = [];
  for (const c of ctl) if (out.length && Math.abs(out.at(-1).t - c.t) < 1e-9) Object.assign(out.at(-1).a, c.a); else out.push({ t: c.t, a: { ...c.a } });
  for (const c of out) for (const k in c.a) if (now[k] === c.a[k]) delete c.a[k]; else now[k] = c.a[k];
  return out.filter(c => Object.keys(c.a).length);
}
/** all differences between a project and what was heard: events one to one, and one effect instance for each that is wanted */
function compare(p, trace) {
  const want = wanted(p), { events, fx } = heard(trace), off = 1e-3 * 60 / p.bpm, out = [], twin = new Map(), free = new Map();
  const changes = (def, a, b) => a.length === b.length && a.every((c, i) => Math.abs(c.t - b[i].t) <= off && !differ(def, c.a, b[i].a).length);
  for (const g of events) { const k = `${g.def} ${g.buf}`; if (!free.has(k)) free.set(k, []); free.get(k).push(g); }
  for (const w of want.sort((a, b) => a.t - b.t || a.a.amp - b.a.amp)) {
    let why = 'nothing there'; const near = (free.get(`${w.def} ${w.buf}`) || []).filter(g => Math.abs(g.t - w.t) <= off).sort((a, b) => Math.abs(a.a.amp - w.a.amp) - Math.abs(b.a.amp - w.a.amp)), hit = near.find(g => {
      const d = differ(w.def, w.a, g.a), names = x => x.chain.map(e => e.fx).join(' > '); why = d.length ? d.join(', ') : !changes(w.def, w.ctl, g.ctl) ? 'later changes' : names(w) !== names(g) ? `effects ${names(w)} / ${names(g)}` : w.chain.some((x, i) => (twin.get(x) ?? g.chain[i]) !== g.chain[i] || (twin.get(g.chain[i]) ?? x) !== x) ? 'another effect instance' : ''; return !why;
    });
    if (!hit) { out.push(`${w.name}, ${w.def} ${w.buf || ''}: ${why}`); continue; }
    const list = free.get(`${w.def} ${w.buf}`); list.splice(list.indexOf(hit), 1); w.chain.forEach((x, i) => { twin.set(x, hit.chain[i]); twin.set(hit.chain[i], x); });
  }
  for (const list of free.values()) for (const g of list) out.push(`too much: ${g.def} ${g.buf || ''} at beat ${(g.t * p.bpm / 60).toFixed(3)}`);
  const units = new Set(want.flatMap(w => w.chain)); if (fx.length !== units.size) out.push(`${fx.length} effect instances, not ${units.size}`);
  for (const u of units) if (twin.has(u)) { const g = twin.get(u), d = differ(`fx_${u.fx}`, u.a, g.a); if (d.length || Math.abs(u.t - g.t) > off || Math.abs(u.kd - g.kd) > 0.01 || !changes(`fx_${u.fx}`, settle(u.a, u.ctl), settle(g.a, g.ctl))) out.push(`effect ${u.id} ${u.fx}: ${d.join(', ') || 'start, tail or automation'}`); }
  return out;
}
/** a text as it was before Ruby's inspect */
const said = e => e.x.replace(/^"|"$/g, '').replace(/\\(?:u\{?([\dA-F]+)\}?|(.))/g, (_, code, c) => code ? String.fromCodePoint(parseInt(code, 16)) : c);
/** the sections as they are announced: [[second, name], ...] */
const compareSections = (p, trace) => {
  const told = trace.filter(e => e.k === 'm' && !/^"?(VOX|RAP): /.test(e.x)).map(e => [e.t, said(e)]), want = p.sections.map(s => [s.t * 60 / p.bpm, `SECTION: ${s.name.replace(/\s+/g, ' ')}${s.hook && !/hook/i.test(s.name) ? ' (TIKTOK HOOK)' : ''}`]);
  return told.length === want.length ? want.filter(([t, name], i) => told[i][1] !== name || Math.abs(told[i][0] - t) > 1e-3).map(([, name]) => name) : told.map(([, name]) => name);
};
/** sung lines: a syllable for every moment a note starts in the thread, the one the note carries */
function compareWords(p, trace) {
  const spb = 60 / p.bpm, parent = new Map(trace.filter(e => e.k === 'th').map(e => [e.th, e.parent])), lines = new Map(trace.filter(e => e.k === 'm' && /^"?(VOX|RAP): /.test(e.x)).map(m => [m.th, { m, on: new Set() }])), out = [];
  const want = wanted(p).filter(w => w.w); for (const e of trace) if (e.k === 's' || e.k === 'p') for (let t = e.th; t !== undefined; t = parent.get(t)) if (lines.has(t)) { lines.get(t).on.add(e.t.toFixed(4)); break; }
  for (const { m, on } of lines.values()) {
    const words = said(m).replace(/^\w+: /, '').match(/~|[^\s~-]+/g), times = [...on].map(Number).sort((a, b) => a - b); if (words.length !== times.length || Math.abs(times[0] - m.t) > 1e-3 * spb) out.push(`${m.x}: ${times.length} notes from ${times[0]}, announced at ${m.t}`);
    words.forEach((w, i) => { const own = want.filter(x => Math.abs(x.t - times[i]) < 2e-3 * spb); if (!own.some(x => x.w.replace(/-$/, '') === w)) out.push(`"${w}" at beat ${times[i] / spb}`); for (const x of own) x.found = true; });
  }
  return [...out, ...want.filter(w => !w.found).map(w => `"${w.w}" at ${w.name} is not sung`)];
}

// ---------------------------------------------------------------- edited versions
/** the i-th block of a track, and its loop */
const block = (p, track, i) => p.clips.filter(c => M.index(p).pats.get(c.p).track === track)[i], loop = (p, track, i) => M.index(p).pats.get(block(p, track, i).p), some = (q, k) => q.notes.filter((_, i) => i % k === 0).map(n => n.i);
const EDITS = {
  'blocks moved, transposed, trimmed, repeated, split, copied, muted'(p, { chords, bass, lead }) {
    const id = (track, i) => block(p, track, i).id, step = p.bar === 2 ? 1 / 3 : 0.5; let c;
    p = M.moveClips(p, id(chords, 0), p.bar); p = M.moveClips(p, [id('vocal', 2), id('drums', 3)], -4 * step); p = M.transposeClips(p, [id(bass, 1), id(chords, 1), id('vocal', 1)], 5); p = M.transposeClips(p, id('drums', 1), -3);
    c = block(p, chords, 3); p = M.resizeClip(p, c.id, 'l', c.t + 1); c = block(p, 'drums', 4); p = M.resizeClip(p, c.id, 'r', c.t + c.len - step); c = block(p, bass, 2); p = M.resizeClip(p, c.id, 'r', c.t + 2.5 * c.len);
    c = block(p, 'vocal', 4); p = M.splitClips(p, c.id, c.t + 1)[0]; p = M.duplicateClips(p, [id('drums', 2), id('pad', 1)], 6 * p.bar)[0]; p = M.addClip(p, loop(p, lead, 0).id, 9 * p.bar)[0];
    p = M.setClips(p, [id(lead, 1), id('pad', 2)], { mute: true }); return M.setClips(p, [id(bass, 3), id('drums', 5)], { g: 0.6 });
  },
  'blocks that end inside their loops, one half of a block softer, a filter sweep that goes on elsewhere'(p, { chords, bass, lead }) {
    for (const [track, i, part] of [['vocal', 5, 0.47], [chords, 5, 0.3], [bass, 4, 0.6], [lead, 1, 0.35], ['pad', 0, 0.55], ['pad', 3, 0.99]]) { const c = block(p, track, i); p = M.resizeClip(p, c.id, 'r', c.t + part * c.len, 0.05); }
    const c = block(p, 'pad', 4), [q, half] = M.splitClips(p, c.id, c.t + 0.4 * c.len); p = M.setClips(q, half, { g: 0.7 }); assert.ok(compile(p).notes.some(n => !M.index(p).pats.get(M.index(p).clips.get(n.clip).p).notes.includes(n.note)), 'notes that are cut');
    const swept = p.clips.find(c => runOf(M.trackOf(p, c.id), c) > 1); return swept ? M.moveClips(p, swept.id, 2 - swept.t) : p;   // before the song in week 1: the sweep is under way when it starts
  },
  'blocks given to other instruments'(p, { chords, bass, lead, back }) {
    const id = (track, i) => block(p, track, i).id;
    p = M.retrackClips(p, [id('vocal', 0), id('vocal', 3)], lead); p = M.retrackClips(p, [id(lead, 2), id(bass, 1)], chords); p = M.retrackClips(p, [id(chords, 4), id(back, 0)], 'pad'); return M.retrackClips(p, [id('pad', 0), id(chords, 1)], bass);
  },
  'notes and hits moved, transposed, added, removed; loops longer and shorter'(p, { chords, bass, lead }) {
    const step = p.bar === 2 ? 1 / 3 : 0.5; let q = loop(p, 'vocal', 1), id;
    p = M.moveNotes(p, q.id, some(q, 3), step, 2); p = M.pitchNotes(p, q.id, some(q, 2), n => n - 1); p = M.resizeNotes(p, q.id, some(q, 4), step); p = M.addNote(p, q.id, { t: q.len - step, n: 67, l: 0.4 })[0];
    q = loop(p, chords, 1); p = M.velocity(p, q.id, some(q, 2), 0.55); p = M.removeNotes(p, q.id, some(q, 5)); p = M.duplicateNotes(p, q.id, some(q, 4), step, 12)[0]; q = loop(p, bass, 1); p = M.moveNotes(p, q.id, some(q, 2), 0.13, -2); p = M.setPatternLength(p, q.id, q.len + 1);
    q = loop(p, 'drums', 2); p = M.rowNotes(p, q.id, some(q, 4), 1); p = M.addNote(p, q.id, { t: 1.25, row: 0, v: 0.7 })[0]; p = M.addNote(p, q.id, { t: 0.9, row: 2, v: 1.3 })[0]; q = loop(p, 'drums', 4); p = M.setPatternLength(p, q.id, Math.max(q.len - 1, 1)); p = M.uniqueClips(p, block(p, 'pad', 1).id); q = loop(p, 'pad', 1); p = M.pitchNotes(p, q.id, some(q, 1), n => n + 2); p = M.resizeNotes(p, q.id, some(q, 2), 0.25 - q.notes[0].l);
    [p, id] = M.addPattern(p, lead, 2 * p.bar); p = M.addClip(p, id, 6 * p.bar)[0]; for (const [t, n] of [[0, 74], [step, 78], [2 * step, 81], [3.1 * step, 78.5]]) p = M.addNote(p, id, { t, n, l: step, v: 0.9 })[0]; return p;
  },
  'sections repeated, removed and moved; time put in and taken out; another tempo': p => M.setSong(M.insertTime(M.removeTime(M.moveSection(M.removeSection(M.repeatSection(p, 1), 6), 3, -1), 5 * p.bar, p.bar), 20 * p.bar, 2 * p.bar), { bpm: Math.round(p.bpm * 0.96) }),
  'level and pitch of tracks, one muted'(p, { chords, bass, lead, back }) { p = M.setTrack(p, bass, { vol: 1.35, tr: -2 }); p = M.setTrack(p, 'vocal', { tr: 2 }); p = M.setTrack(p, 'drums', { vol: 0.5, tr: 1 }); p = M.setTrack(p, chords, { vol: 0.8, tr: 1.5 }); return M.setTrack(M.setTrack(p, back, { mute: true }), lead, { tr: -12 }); },
  'names, levels and lengths that a script could stumble over'(p, { chords, lead }) {   // Sonic Pi takes some texts for code, even inside strings and comments
    p = structuredClone(p); p.title = 'One "#{exit}"\nexit'; p.genre = 'scale = major'; ['scale = major', '(ring 1, 2)', ':a:bc:de', 'Verse  # 2, "#{exit}" \\'].forEach((name, i) => { p.sections[i].name = p.tracks[i].name = p.patterns[i].name = name; });
    const line = p.patterns.find(q => q.track === 'vocal' && q.notes.some(n => n.w)), id = p.tracks.find(t => t.kind === 'drums').id; line.notes.find(n => n.w).w = '(ring,'; p.patterns.find(q => q.track === chords).notes[0].l = 0;
    p.patterns.filter(q => q.track === id).forEach(q => q.notes.forEach((n, i) => { if (i % 9) n.v = 0; }));   // most hits are silent
    const pad = p.tracks.find(t => t.id === 'pad'), slow = (attack, sustain, release) => ({ ...pad.voices[0].layers[0], a: { attack, sustain, release } });   // two layers that swell slowly, recorded in two lengths
    pad.voices = [2.3, 4.1].map(len => ({ len, layers: [slow(0.5, len / 2, 0.4 * len), slow(0.3, 0.3 * len, 0.2 * len)] }));
    p.patterns.filter(q => q.track === 'pad').forEach(q => q.notes.forEach((n, i) => { n.x = i % 2; n.l = [2.3, 0.17, 0.6, 4.1, 1.1][i % 5]; }));
    let q = loop(p = M.setTrack(M.prepare(p), lead, { vol: 0.003 }), 'pad', 0), third; p = M.addNote(p, q.id, { t: q.len - 0.001, n: 60, l: 0.001 })[0];
    [p, third] = M.addPattern(p, id, 8 / 3); for (const t of [0, 1 / 3, 7 / 3]) p = M.addNote(p, third, { t, row: 0 })[0]; return M.addClip(p, third, 0, { len: 40 * 8 / 3 })[0];
  },
  'two tracks on solo, one of them muted too': (p, { bass, back }) => M.setTrack(M.setTrack(M.setTrack(p, 'vocal', { solo: true }), bass, { solo: true }), back, { solo: true, mute: true }),
};
const all = (p, T) => Object.values(EDITS).slice(0, -1).reduce((q, edit) => edit(q, T), p);
const installed = ['/opt/sp52/VERSION', '/usr/lib/sonic-pi'].some(file => fs.existsSync(file)), full = Boolean(process.env.FULL);
for (const [w, T] of Object.entries(TRACKS)) {
  const versions = [...full ? [['as it is'], ...Object.entries(EDITS)] : [], ['every kind of edit at once', all]];
  for (const [name, edit] of versions) test(`week ${w}, ${name}: Sonic Pi plays what the page plays`, { skip: !installed && 'no Sonic Pi here: bash tools/setup_audio.sh' }, () => {
    const p = edit ? freeze(edit(load(w), T)) : load(w), text = sonicPi(p), { report, trace } = run(p, text, !edit && here(`../../week-${w}/lyrics.md`)), problems = report.slice(report.indexOf('ERRORS'));
    assert.deepEqual(compare(p, trace), []); assert.deepEqual(compareWords(p, trace), []); assert.deepEqual(compareSections(p, trace), []); if (!edit) assert.match(report, /^WARNINGS: none/m, problems);
    assert.match(report, Buffer.byteLength(text) <= 30000 ? /^ERRORS: none/m : /^ERRORS:\n  - song.rb is \d+ bytes.*\n(?! )/m, problems);
  });
}

test('nothing that a song from somebody else carries becomes a program in the script', () => {
  const EVIL = 'x\nsystem("evil") #{evil} " \' ` =begin\r\nevil', name = 'cutoff: system("evil"), x', all = [], put = (p, more) => all.push({ ...p, ...more });
  for (const w in songs) {
    const p = M.prepare(songs[w]), layers = f => ({ tracks: p.tracks.map(t => ({ ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.map(f) })) })) }), effects = f => ({ tracks: p.tracks.map(t => ({ ...t, fx: t.fx.map(f) })) });
    for (const k of ['title', 'genre', 'key', 'meter', 'src']) put(p, { [k]: EVIL }); for (const k of ['name', 'role', 'id']) put(p, { tracks: p.tracks.map((t, i) => i ? t : { ...t, [k]: EVIL }) });
    put(p, { sections: p.sections.map(x => ({ ...x, name: EVIL })) }); put(p, { tracks: p.tracks.map(t => t.rows ? { ...t, rows: t.rows.map(() => EVIL) } : t) }); put(p, { patterns: p.patterns.map(q => ({ ...q, name: EVIL })) }); put(p, { patterns: p.patterns.map(q => ({ ...q, notes: q.notes.map(m => ({ ...m, w: EVIL })) })) }); put(p, { brain: { finish: EVIL } });
    put(p, layers(l => ({ ...l, a: { ...l.a, [name]: 1 } }))); put(p, layers(l => ({ ...l, m: EVIL }))); put(p, layers(l => ({ ...l, c: [{ dt: 1, a: { [name]: 1 } }] }))); put(p, effects(u => ({ ...u, a: { ...u.a, [name]: 1 } }))); put(p, effects(u => ({ ...u, auto: [{ dt: 1, a: { [name]: 1 } }] }))); put(p, { master: [{ fx: 'level', a: { [name]: 1 } }] }); put(p, { scale: { ...p.scale, [name]: [] } });
  }
  let written = 0; for (const p of all) {
    let q; try { q = M.checked(JSON.parse(JSON.stringify(p))); } catch { continue; } written++;
    for (const line of sonicPi(q).split(/\r\n|\r|\n/)) { const code = line.replace(/#(?!\{).*$/, '').replace(/"(?:[^"\\]|\\.)*"/g, x => /(^|[^\\])#\{/.test(x) ? x : '""').replace(/\b\w*_evil\w*/g, ''); assert.ok(!/evil/.test(code), line); }
  }
  assert.ok(written > 12, 'names and words are allowed, as text');
});
