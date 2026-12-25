import { arranged } from '../arrange/again.js';
import * as M from '../model.js';
import { apply } from '../ops.js';
import { blobs } from '../blobs.js';
import { cut } from '../sounds/mine.js';
import { FONT, box } from '../view.js';
import { dialog, menu } from '../ui.js';
import { Flips, padSound } from './flips.js';
import { SOUNDS, levelled, look, roleOf, store } from '../record/files.js';
import { channelsOf, decode, waveform } from '../record/waves.js';
import { isCompound } from '../theory.js';
import { DRUM, drumsFor, readMidi, soundFor } from './midi.js';
import { arrived, longer, plays } from '../tune/plan.js';
import { counted, lasts, nearest, ownTempo, target, unsure, words } from './follow.js';

const tidy = v => Math.round(v * 1e4) / 1e4, LONGEST = 62, SHORTEST = 1.5;
const whole = (loop, dur) => loop.from < 1e-3 && Math.abs(loop.seconds - dur) < 1e-3;
const untouched = of => whole(of.loop, of.dur) && !of.up && Math.abs(of.at - ownTempo(of.loop)) < 1e-4;
/** A song that has nothing but this ends where it ends: it would go round with silent bars otherwise. */
const snug = p => {
  const x = M.index(p), full = c => x.pats.get(c.p).notes.length > 0, end = M.lengthOf({ ...p, length: 0, clips: p.clips.filter(full) }); if (p.sections.length > 1 || end < p.bar || end >= p.length) return p;
  return { ...p, length: end, sections: p.sections.map(s => ({ ...s, t: 0, len: end })), clips: p.clips.filter(c => c.t < end).map(c => c.t + c.len > end ? { ...c, len: end - c.t } : c) };
};
const empty = p => !p.clips.some(c => { const q = M.index(p).pats.get(c.p); return q.notes.length > 0; });
const sampleIn = (p, src) => Object.keys(p.samples).findLast(k => p.samples[k].src === src);

export function restated(p, name, patch, follow = true) {
  const s = p.samples[name], loop = { ...counted(s.of.loop, patch.beats || s.of.loop.beats), ...patch, follow: follow ? 1 : 0 }, state = follow ? target(loop, p) : { at: ownTempo(loop), up: loop.lift || 0 }, dur = lasts(loop, state.at), q = { ...p, samples: { ...p.samples, [name]: { ...s, dur, of: { ...s.of, loop, ...state, due: 1 } } } };
  return Math.abs(dur / s.dur - 1) < 1e-6 ? q : longer(q, plays(p, name), dur / s.dur);
}
export function songFollows(p, name) {
  const { loop, up = 0 } = p.samples[name].of, by = up > 6 ? up - 12 : up < -6 ? up + 12 : up; let q = by ? apply(p, [{ op: 'key', by: -by }]).project : p; q = M.setSong(q, { bpm: Math.round(ownTempo(loop) * 100) / 100 }); return restated(q, name, { lift: 0 });
}

class Loops {
  constructor(app) {
    Object.assign(this, { app, busy: false, failed: new WeakSet(), waits: new Map(), n: 0 }); app.on(what => { if (what.has('project') || what.has('week')) this.work(); });
    const { keep } = app.record, sung = keep.remake; keep.remake = async src => { const p = app.model.project, name = sampleIn(p, src), of = name && p.samples[name].of; return of?.loop ? this.remake(name, of, src) : of?.flip ? app.flips.remake(name, of) : sung ? sung(src) : false; };
  }
  ask(job, channels, rate, how) {
    if (!this.worker) { this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); const all = e => { for (const { no } of this.waits.values()) no(new Error(e.message || 'no answer')); this.waits.clear(); this.worker = null; }; this.worker.onerror = all; this.worker.onmessage = ({ data }) => { const w = this.waits.get(data.id); this.waits.delete(data.id); if (data.wrong) w.no(new Error(data.wrong)); else w.ok(data.done); }; }
    return new Promise((ok, no) => { const id = ++this.n, copies = channels.map(x => x.slice()); this.waits.set(id, { ok, no }); this.worker.postMessage({ id, job, channels: copies, rate, ...how }, copies.map(x => x.buffer)); });
  }
  async read(src) { const bytes = await blobs.get(src); if (!bytes) throw new Error('missing'); const is = look(bytes), sound = await decode(bytes, is.rate || 44100); return { channels: channelsOf(sound), rate: sound.sampleRate, bits: is.bits <= 16 ? 16 : 24 }; }
  async made(of, read) {
    if (untouched(of)) return { src: of.src, dur: of.dur, gain: 1 }; const { channels, rate, bits } = read || await this.read(of.src), { loop, at, up = 0 } = of, out = await this.ask('refit', channels, rate, { from: loop.from, seconds: loop.seconds, to: lasts(loop, at), up, hits: loop.hits, drums: Boolean(loop.drums) });
    return store(out, rate, { name: 'Loop', bits, draft: true, week: this.app.state.week });
  }

  async prepared(sound, { t = 0, track, heard } = {}) {
    const { app } = this, p = app.project, read = await this.read(sound.src); heard ||= await this.ask('hear', read.channels, read.rate, { name: sound.name }); if (!heard) return null;
    const own = ownTempo(heard), free = empty(p) && own >= 40 && own <= 260, song = free ? { bpm: Math.round(own * 100) / 100, ...(heard.key ? { key: heard.key } : {}) } : null, loop = { ...(free ? heard : nearest(heard, p.bpm)), heard: heard.beats, follow: 1 }, state = target(loop, { bpm: p.bpm, key: p.key, ...song }), of = { src: sound.src, dur: sound.dur, loop, ...state }, fitted = await this.made(of, read), dur = lasts(loop, state.at);
    const put = q => { if (song) q = M.setSong(q, song); const role = loop.drums ? 'perc' : roleOf(sound.name) === 'fx' ? 'chords' : roleOf(sound.name); let clip; [q, , clip] = M.addAudio(q, { src: fitted.src, dur, channels: fitted.channels || sound.channels, name: sound.name, t, track, role, amp: levelled(sound.wave.loud) * (fitted.gain || 1) }); const name = sampleIn(q, fitted.src); q = { ...q, samples: { ...q.samples, [name]: { ...q.samples[name], dur, of: { ...of, ...(fitted.gain > 1.0001 ? { g: Math.round(fitted.gain * 1e4) / 1e4 } : {}) } } } }; return [song ? snug(q) : q, clip]; };
    return { p, heard, song, of, fitted, put, bent: Boolean(state.up || Math.abs(own - state.at) > 0.05) };
  }
  /** sure: somebody has said that it is a loop. Without that, one hit that rings on is none: it has no tempo */
  /** near: it was let go with the hand and no grid was chosen, so a loop means the bar line, and over a song that is one loop itself it means "together with it", not "one bar later" */
  async drop(sound, { t, track, sure = false, near = false } = {}) {
    if ((sound.dur < SHORTEST && !sure) || sound.dur > LONGEST) return null; const { app } = this, { week } = app.state; app.say(`Listening to "${sound.name}"`, null, 0); const r = await this.prepared(sound, { t, track }); if (!r || (!sure && r.heard.hits.length < 2 && !/\bloop|\d\s*bpm/i.test(sound.name))) return null; if (app.state.week !== week) return []; let clip = null; const { heard, song, of, bent } = r; let within = null;
    if (!app.edit(`add "${sound.name}"`, q => { const [n, id] = r.put(q); clip = id; if (!near || song) return n; const c = M.index(n).clips.get(id), bar = q.bar, line = c.len > bar - 0.01 ? Math.round(c.t / bar) * bar : c.t, inside = Math.max(Math.floor((q.length - c.len) / bar + 0.01) * bar, 0), to = !arranged(q) && q.clips.length && c.t < q.length - 0.01 && line + c.len > q.length + 0.25 ? Math.min(inside, line) : line;
      if (Math.abs(to - c.t) < 1e-3) return n; within = to / bar + 1; return M.trimmed(M.moveClips(n, [id], to - c.t), q.length); })) return []; app.record.keep.fresh(r.fitted.src); app.select([clip]); app.views.song?.show?.([clip]);
    const undo = { label: 'Undo', now: true, run: () => app.undo() }, back = { label: 'As it was', now: true, run: () => this.change(clip, 'the loop as it was', (q, name) => restated(q, name, { lift: 0 }, false)) }, ask = unsure(of) && !song && { label: 'Hear the likely keys', now: true, run: () => this.keys(clip) };
    const meets = lasts(of.loop, of.at) * of.at / 60 % r.p.bar, apart = !song && meets > 0.01 && r.p.bar - meets > 0.01 ? `. Its bars are not those of the song, which is in ${r.p.meter.split(' ')[0]}` : '';
    const where = within === null ? '' : `. It begins at bar ${within}`; app.say(song ? `The song takes ${heard.key ? 'tempo and key' : 'its tempo'} from "${sound.name}": ${words(of)}` : bent ? `"${sound.name}" fits: ${words(of)}${apart}${where}` : `"${sound.name}" fits as it is: ${words(of)}${apart}${where}`, ask || (song || !bent ? undo : back), 12000); return [clip];
  }
  async tried(about, { t = 0, until } = {}) {
    const known = this.heardOnce ||= new Map(), read = known.get(about.src) || await this.read(about.src).then(async ({ channels, rate }) => ({ wave: waveform(channels, rate), heard: await this.ask('hear', channels, rate, { name: about.name }) })); known.set(about.src, read); if (!read.heard) return null; const r = await this.prepared({ ...about, wave: read.wave }, { t, heard: read.heard }); let [project, clip] = r.put(r.p); if (until) project = M.resizeClip(project, clip, 'r', until); return { project, clip };
  }

  /** the ear decides faster than a menu */
  async keys(clip) {
    const { app } = this, l = this.of(clip); if (!l?.of.loop.key) return; const { player } = app, p = app.project, { loop } = l.of, list = [loop.key, ...(loop.others || [])].filter((k, i, all) => all.findIndex(o => target({ ...loop, key: o }, p).up === target({ ...loop, key: k }, p).up) === i).slice(0, 3), c = app.index.clips.get(clip), box = document.createElement('div'), songs = new Map([[loop.key, Promise.resolve(p)]]); box.className = 'loop-ways'; let on = loop.key, taken = false; const started = !player.playing;
    const song = key => { if (!songs.has(key)) songs.set(key, (async () => { const q = restated(p, l.name, { key, others: [loop.key, ...loop.others.filter(k => k !== key)] }), { of } = q.samples[l.name], s = await this.made(of), { due: _, ...rest } = of; return arrived(q, l.name, { src: s.src, dur: q.samples[l.name].dur }, { ...rest, g: s.gain > 1.0001 ? Math.round(s.gain * 1e4) / 1e4 : 1 }); })()); return songs.get(key); };
    const hear = async (key, b) => { on = key; for (const x of box.children) x.setAttribute('aria-pressed', String(x === b)); const q = await song(key).catch(e => { console.error(e); return null; }); if (on !== key || !q || !box.isConnected || app.project !== p) return; player.update(q); if (!player.playing) { player.setLoop([c.t, Math.min(c.t + c.len, c.t + 32)]); player.play(c.t).catch(() => {}); } };
    for (const [i, key] of list.entries()) { const b = document.createElement('button'), small = document.createElement('small'), up = target({ ...loop, key }, p).up; b.type = 'button'; b.append(`If it is in ${key}`); small.textContent = `${up ? M.step(up) : 'Stays as high as it is'}${i ? '' : ', what you hear now'}`; b.append(small); b.onclick = () => hear(key, b); box.append(b); }
    const d = dialog('Which key fits?', box, [{ label: 'Take this one', main: true, run: () => { taken = true; } }], { light: true }); for (const key of list) song(key).catch(() => {}); hear(loop.key, box.children[0]);
    d.addEventListener('close', async () => { const key = on; if (started) player.stop(true); if (player.project !== app.project) player.update(app.project); player.setLoop(app.state.looping ? app.state.loop : null); if (!taken || app.project !== p) return; const q = key === loop.key ? p : await song(key).catch(() => null); if (q && app.project === p) app.edit('the key of a loop', () => { const name = Object.keys(q.samples).find(n => q.samples[n].of?.loop && q.samples[n].of.src === l.of.src && q.samples[n].of.loop.key === key) || l.name; return { ...q, samples: { ...q.samples, [name]: { ...q.samples[name], of: { ...q.samples[name].of, loop: { ...q.samples[name].of.loop, sure: 1 } } } } }; }); }, { once: true });
  }
  async use(about) {
    const { app } = this, at = Math.max(Math.floor((app.spot ?? 0) / app.project.bar + 1e-6) * app.project.bar, 0); try { const { channels, rate } = await this.read(about.src); return await this.drop({ src: about.src, dur: about.seconds, channels: channels.length, name: about.title || about.name.replace(/\.\w{2,4}$/, ''), wave: waveform(channels, rate) }, { t: at, sure: true }) || app.record.place([{ src: about.src, dur: about.seconds, channels: channels.length, name: about.title || about.name, wave: waveform(channels, rate) }], { t: at }); } catch (e) { if (e.message !== 'missing') console.error(e); app.say('This sound is not on this device'); return null; }
  }
  // The files are asked for first: after the song has been made, browsers would no longer take it for the person's click
  begin() {
    const { app } = this, f = Object.assign(document.createElement('input'), { type: 'file', accept: SOUNDS, hidden: true }); document.body.append(f); f.oncancel = () => f.remove(); f.onchange = async () => { const files = [...f.files]; f.remove(); if (!files.length) return; await app.songs.make({ style: 'empty', bpm: 100, key: 'C major', title: files[0].name.replace(/\.\w{2,5}$/, '').slice(0, 60) || 'My song' }); app.takeFiles(files, { t: 0 }); }; f.click();
  }
  async midi(file, at) {
    const { app } = this, title = file.name.replace(/\.midi?$/i, ''); let song; try { song = readMidi(await file.arrayBuffer()); } catch { return app.say(`"${file.name}" could not be read as a MIDI file`, null, 9000); } if (!song.parts.length) return app.say(`There are no notes in "${file.name}"`, null, 9000); await app.sounds.ready;
    const p = app.project, k = isCompound(p) ? 2 / 3 : 1, alone = empty(p), made = [], bpm = song.bpm && Math.round(song.bpm * k * 100) / 100, own = alone && { ...(bpm >= 40 && bpm <= 260 ? { bpm } : {}), ...(song.key ? { key: song.key } : {}) }, parts = song.parts.slice(0, 24);
    const waltz = own && song.meter && song.meter[1] === 4 && song.meter[0] !== p.bar && [3, 4].includes(song.meter[0]) && !isCompound(p) ? song.meter[0] : 0, ok = app.edit(`add "${title}"`, q => { if (own) q = M.setSong(q, own); if (waltz) { const length = Math.round(q.length / q.bar) * waltz; q = { ...q, bar: waltz, meter: `${waltz}/4 (bar = ${waltz} beats)`, length, sections: [{ ...q.sections[0], t: 0, len: length }] }; } for (const part of parts) { const name = (parts.length === 1 ? title : part.name).slice(0, 60); let id, pat, clip, notes = part.notes; if (part.channel === DRUM) { const d = drumsFor(notes); notes = d.notes; id = null; for (const [row, sound] of d.rows) [q, id] = app.sounds.put(q, id, sound, id ? { row: 'new', name: row } : { name: 'Drums' }); } else [q, id] = app.sounds.put(q, null, soundFor(part), { name }); const len = Math.ceil(Math.max(...notes.map(n => n.t + Math.min(n.l, 0.1))) * k / q.bar - 1e-3) * q.bar; [q, pat] = M.addPattern(q, id, Math.max(len, q.bar), name); q = M.setNotes(q, pat, notes.map((n, i) => ({ t: tidy(n.t * k), l: tidy(n.l * k), n: n.n, ...(n.v === 1 ? {} : { v: Math.min(Math.max(n.v, 0.05), 1.27) }), ...(n.x ? { x: n.x } : {}), i }))); [q, clip] = M.addClip(q, pat, at); made.push(clip); } return q; });
    if (!ok) return null; app.select(made); app.views.song?.show?.([made[0]]); app.say(`"${title}" is in the song: ${parts.length === 1 ? 'one instrument' : `${parts.length} instruments`}${song.parts.length > parts.length ? ` of the ${song.parts.length} in the file` : ''} with ${parts.reduce((n, x) => n + x.notes.length, 0)} notes${own?.bpm ? `, at its ${own.bpm} BPM` : ''}`, { label: 'Undo', now: true, run: () => app.undo() }, 9000); return made;
  }

  of(clip) { const { app } = this, p = app.project, q = M.patternOf(p, clip), t = q && app.index.tracks.get(q.track), name = t?.kind === 'audio' && q.notes.length ? t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1) : null, s = name && p.samples[name]; return s?.of?.loop ? { name, s, of: s.of } : null; }
  change(clip, label, fn) { return this.app.edit(label, p => { const q = M.patternOf(p, clip), t = q && M.index(p).tracks.get(q.track), name = t?.voices[q.notes[0].x || 0]?.layers[0].y.slice(1); return p.samples[name]?.of?.loop ? fn(p, name) : p; }); }
  entries(clip) {
    const l = this.of(clip); if (!l) return []; const { loop } = l.of, { project } = this.app, go = (label, name, fn) => ({ label, run: () => this.change(clip, name, fn) }), count = (by, label) => { const beats = loop.beats * by, own = beats * 60 / loop.seconds; return Number.isInteger(beats) && own >= 30 && own <= 400 && go(label, 'count a loop anew', (p, n) => restated(p, n, { beats })); };
    const keys = loop.key && !loop.drums && [...(loop.others?.length ? [{ label: 'Hear the likely keys', run: () => this.keys(clip) }] : []), { title: `Heard: ${loop.key}` }, ...(loop.others || []).map(k => go(`No, it is ${k}`, 'the key of a loop', (p, n) => restated(p, n, { key: k, others: [loop.key, ...loop.others.filter(x => x !== k)] }))), go('The whole loop a semitone higher', 'a loop higher', (p, n) => restated(p, n, { lift: (loop.lift || 0) + 1 })), go('The whole loop a semitone lower', 'a loop lower', (p, n) => restated(p, n, { lift: (loop.lift || 0) - 1 }))];
    return [loop.follow ? go('As it was', 'the loop as it was', (p, n) => restated(p, n, { lift: 0 }, false)) : go('Fit it to the song', 'fit a loop to the song', (p, n) => restated(p, n, {})), ...(loop.follow ? [count(0.5, 'Twice as fast'), count(2, 'Half as fast'), keys && { label: 'Key', sub: () => keys }] : []), (Math.abs(ownTempo(loop) - project.bpm) > 0.05 || l.of.up) && go('The song follows the loop', 'the song follows a loop', songFollows), loop.hits?.length > 1 && { label: 'Cut it into pads', run: () => this.pads(clip) }].filter(Boolean);
  }
  async adopt(clip) {
    const { app } = this, about = () => { const q = M.patternOf(app.project, clip), name = q && M.trackOf(app.project, clip)?.voices[q.notes[0]?.x || 0]?.layers[0].y.slice(1); return { name, s: app.project.samples[name] }; }, { s } = about(), { week } = app.state; app.say('Listening to it', null, 0);
    try { const { channels, rate } = await this.read(s.src), heard = await this.ask('hear', channels, rate, { name: M.patternOf(app.project, clip).name, sure: true }), now = about(); if (app.state.week !== week || now.s !== s) return; if (!heard) return app.say('There is nothing to go by in it: it is silent, or longer than a minute', null, 9000); const loop = { ...nearest(heard, app.project.bpm), heard: heard.beats }; if (app.edit('fit a recording as a loop', p => { const name = now.name, q = { ...p, samples: { ...p.samples, [name]: { ...s, of: { src: s.src, dur: s.dur, at: ownTempo(loop), up: 0, loop } } } }; return restated(q, name, {}); })) app.say(`It fits: ${words(this.of(clip).of)}`, { label: 'Undo', now: true, run: () => app.undo() }, 12000); }
    catch (e) { if (e.message !== 'missing') console.error(e); app.say('This recording is not on this device'); }
  }
  adoptable(clip) { const q = M.patternOf(this.app.project, clip), t = q && this.app.index.tracks.get(q.track), s = t?.kind === 'audio' && q.notes.length && this.app.project.samples[t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1)]; return Boolean(s?.src && !s.of && s.dur >= SHORTEST && s.dur <= LONGEST); }
  lift(clip, d) { const l = this.of(clip), lift = (l.of.loop.lift || 0) + d; if (Math.abs(lift) > 24) return void this.app.say('Two octaves are the most'); return this.change(clip, `a loop ${d > 0 ? 'higher' : 'lower'}`, (p, n) => restated(p, n, { lift }, Boolean(l.of.loop.follow))); }
  pads(clip) {
    const { app } = this, l = this.of(clip), c = app.index.clips.get(clip); if (!l) return; const { loop } = l.of, t = M.trackOf(app.project, clip), layer = t.voices[M.patternOf(app.project, clip).notes[0].x || 0].layers[0], k = l.s.dur / loop.seconds, name = M.patternOf(app.project, clip).name; let made = null;
    if (app.edit('cut a loop into pads', p => { const [q, id] = cut(p, { name: `${name} pads`.slice(0, 60), ...padSound(p, layer, l) }, loop.hits.map(h => h * k), l.s.dur, l.s.dur * p.bpm / 60, c.t); made = id; return M.setClips(q, clip, { mute: true }); })) { const own = app.index.lanes.get(made)[0]; app.select([own.id], own.id); app.shell.go('rack'); app.say('Every hit of the loop has a row of its own now. The loop itself is muted.', { label: 'Undo', now: true, run: () => app.undo() }, 9000); }
  }

  waiting() { const p = this.app.model.project; for (const [name, { of }] of Object.entries(p?.samples || {})) if (of?.loop && of.due && !this.failed.has(of)) return { name, of }; return null; }
  async work() {
    if (this.busy) return; this.busy = true; const { model, record } = this.app;
    try { for (let w; (w = this.waiting());) try { const s = await this.made(w.of), p = model.project; if (p?.samples[w.name]?.of !== w.of) continue; record.keep.slow.add(s.src); const { due: _, g: __, ...of } = w.of; model.swap({ ...model.line, project: arrived(p, w.name, { src: s.src, dur: p.samples[w.name].dur }, { ...of, ...(s.gain > 1.0001 ? { g: Math.round(s.gain * 1e4) / 1e4 } : {}) }) }); record.keep.fresh(s.src); }
    catch (e) { this.failed.add(w.of); if (e.message !== 'missing') console.error(e); this.app.say(e.message === 'missing' ? 'The file this loop was made from is not on this device. It sounds as it did before.' : 'The loop could not be fitted. It sounds as it did before.', null, 9000); } } finally { this.busy = false; }
  }
  async remake(name, of, src) { if (of.due || this.failed.has(of)) return Boolean(of.due); const { model } = this.app; try { const s = await this.made(of), p = model.project; if (s.src !== src && p.samples[name]?.of === of) model.swap({ ...model.line, project: arrived(p, name, { src: s.src, dur: p.samples[name].dur }, of) }); this.app.record.keep.fresh(s.src); return true; } catch { this.failed.add(of); return false; } }
}

// The strip of a block is narrow: the tag gives way before the name does
function tag(app, loops) {
  const place = (v, c, g) => { const l = loops.of(c.id), f = l ? null : app.flips.of(c.id); if (!l && !f) return null; const row = app.project.tracks.findIndex(t => t.id === app.index.pats.get(c.p).track), x = v.x(c.t), w = v.x(c.t + c.len) - x, y = v.y(row), says = f ? [app.flips.words(f.of), 'Notes asleep'] : unsure(l.of) ? [words(l.of), 'Key not sure', 'Key?'] : l.of.loop.follow ? [words(l.of), 'Fitted'] : [`As it was: ${words(l.of)}`, 'As it was']; g.font = `600 12px ${FONT}`; const wide = t => g.measureText(t).width + 12, text = says.find(t => w >= wide(t) + 12) || says.at(-1), long = wide(text), h = Math.min(18, v.rowH - 24); return h < 14 || w < long + 12 ? null : { x: Math.max(x + 5, v.gutter + 4), y: y + v.rowH - h - 5, w: long, h, text, due: (l || f).of.due }; };
  let shown = []; return {
    paint(g, v) { shown = []; g.save(); g.beginPath(); g.rect(v.gutter, v.top, v.W - v.gutter, v.H - v.top); g.clip(); for (const c of app.project?.clips || []) { const at = v.x(c.t); if (at > v.W || v.x(c.t + c.len) < v.gutter) continue; const b = place(v, c, g); if (!b) continue; shown.push({ ...b, id: c.id }); box(g, b.x, b.y, b.w, b.h, 4); g.fillStyle = '#10181dcc'; g.fill(); g.fillStyle = b.due ? '#f2b134' : '#eaf0f3'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(b.text, b.x + 6, b.y + b.h / 2 + 0.5); } g.restore(); },
    hit(p) { const b = shown.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h); return b ? { tag: b.id } : null; },
    press: () => null, grabs: () => false, click(h, p, v) { app.select([h.tag]); const r = v.stick.getBoundingClientRect(); if (loops.of(h.tag) && unsure(loops.of(h.tag).of)) return void loops.keys(h.tag); menu(loops.of(h.tag) ? loops.entries(h.tag) : app.flips.entries(h.tag), r.left + p.x, r.top + p.y); }, menu(h, p, v) { app.select([h.tag]); const r = v.stick.getBoundingClientRect(); menu(loops.of(h.tag) ? loops.entries(h.tag) : app.flips.entries(h.tag), r.left + p.x, r.top + p.y); }, cursor: () => 'pointer',
  };
}

export function install(app) {
  const loops = app.loops = new Loops(app), flips = app.flips = new Flips(app); app.shell?.helps.set('Loops', touch => `${touch ? 'Add' : 'Drop'} a loop from your collection: it is stretched to the tempo of the song and moved into its key, and follows when either changes. ${touch ? 'Tap' : 'Click'} the tag on its block for other choices, such as the loop as it was, or its hits on pads. An empty song takes tempo and key from the loop. MIDI files become instruments.`); app.views.song?.layers.push(tag(app, loops)); app.adds.block.push(() => { const l = app.state.sel.size === 1 && loops.of([...app.state.sel][0]); return l ? [{ label: `Loop: ${words(l.of)}`, sub: () => loops.entries([...app.state.sel][0]) }] : app.state.sel.size === 1 && loops.adoptable([...app.state.sel][0]) ? [{ label: 'Fit it as a loop', run: () => loops.adopt([...app.state.sel][0]) }] : []; });
  const chosen = () => [...app.state.sel], can = ids => !app.readOnly && Boolean(flips.sources(ids)); app.adds.block.push(() => { const ids = chosen(); return ids.length === 1 && flips.of(ids[0]) ? [{ label: 'Flipped recording', sub: () => flips.entries(ids[0]) }] : can(ids) ? [{ label: 'Flip it: notes to a recording', run: () => flips.flip(ids) }] : []; });
  app.adds.section.push(i => { const ids = M.blocksOf(app.project, i).map(c => c.id); return can(ids) ? [{ label: 'Flip it: a recording of this section', run: () => flips.flip(ids, app.project.sections[i].name) }] : []; });
  app.adds.track.push(id => { const ids = (app.index.lanes.get(id) || []).map(c => c.id); return can(ids) ? [{ label: 'Flip it: notes to a recording', run: () => flips.flip(ids) }] : []; });
  app.adds.more.push(() => can(app.project?.clips.map(c => c.id) || []) ? [{ label: 'Flip the whole mix into a recording', run: () => flips.flip(app.project.clips.map(c => c.id), 'The whole mix') }] : []);
  app.shell?.helps.set('Flip it', () => 'Turns blocks, an instrument, a section or the whole mix into a recording to go on with: backwards, half speed, an octave down, in grains, or on pads. It is in their menus. The notes sleep beneath it, a change to them renews the recording, and they come back whenever you want.');
}
