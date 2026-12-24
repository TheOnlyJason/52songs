import * as M from '../model.js';
import { blobs } from '../blobs.js';
import { cut } from '../sounds/mine.js';
import { strikes } from '../split/beats.js';
import { dialog } from '../ui.js';
import { wav } from '../dsp.js';
import { store } from '../record/files.js';
import { arrived } from '../tune/plan.js';
import { lives, playing } from './follow.js';
import { resampled } from './stretch.js';
import { RATE, TAIL, WAYS, awake, extent, flipOf, flipped, replaced, starts, sumOf, turned, unflipped } from './flip.js';
import { bring } from '../arrive.js';

// Measured with noise: the engine plays a recording 58 samples before its beat and a millionth too slowly. Both are taken out, so that a flipped part lies where its notes lay
const EARLY = 58, SLOW = 1.55e-6;
const sampleAt = (p, clip) => { const q = M.patternOf(p, clip), t = q && M.index(p).tracks.get(q.track); return t?.kind === 'audio' && q.notes.length ? t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1) : null; };

// The pads get an entry of their own: they keep the sound they were cut from, while the recording goes on following the song
export function padSound(p, layer, { name, s }) { let own = `${name}_pads`; for (let i = 2; p.samples[own]; i++) own = `${name}_pads${i}`; const { of: _, ...plain } = s; return { voice: { layers: [{ ...layer, y: `*${own}` }] }, samples: { [own]: { ...plain, ...(s.of?.flip ? { beneath: s.of.flip.clips } : {}) } } }; }

export class Flips {
  constructor(app) { Object.assign(this, { app, busy: false, failed: new Set() }); app.on(what => { if (what.has('project') || what.has('week')) { clearTimeout(this.timer); this.timer = setTimeout(() => this.work(), 350); } }); app.model.on(ch => { if (ch.kind !== 'edit') return; const p = app.model.project, sounds = playing(ch.prev), still = playing(p), before = Object.entries(ch.prev.samples).filter(([n, s]) => s.of?.flip && sounds.has(n) && !still.has(n)).map(([, s]) => s), now = new Map(p.clips.map(c => [c.id, c])), was = new Map(ch.prev.clips.map(c => [c.id, c])); if (before.length && !/back to the notes/.test(ch.label || '') && before.some(s => s.of.flip.clips.some(id => was.get(id)?.mute && now.get(id) && !now.get(id).mute))) setTimeout(() => app.say('The recording is gone, so its notes play again', { label: 'Undo', now: true, run: () => app.undo() }, 9000), 60); }); }
  of(clip) { const p = this.app.project, name = sampleAt(p, clip), of = name && p.samples[name]?.of; return of?.flip ? { name, s: p.samples[name], of } : null; }

  async made(p, flip) {
    const { renderParts } = await bring('render.js'), { from, to } = extent(p, flip), [song, tracks] = awake(p, flip), { tracks: apart, rate } = await renderParts(song, { from, to, tracks, tail: TAIL }), all = Object.values(apart), n = all[0][0].length, sum = [0, 1].map(c => { const y = new Float32Array(n); for (const t of all) for (let i = 0; i < n; i++) y[i] += t[c][i]; return resampled(y, 1 + SLOW, n, -EARLY); });
    const inside = Math.round((to - from) * 60 / p.bpm * rate); return turned(sum, flip.way || 'plain', inside, 60 / p.bpm * rate);
  }
  keep(channels, name) { return store(channels, RATE, { name, bits: 24, draft: true, week: this.app.state.week }); }

  sources(ids) { const p = this.app.project, x = M.index(p), own = ids.map(i => x.clips.get(i)).filter(c => c && !c.mute && x.pats.get(c.p).notes.length && !x.tracks.get(x.pats.get(c.p).track).mute); if (!own.length) return null; const from = Math.min(...own.map(c => c.t)), to = Math.max(...own.map(c => c.t + c.len)), names = [...new Set(own.map(c => x.tracks.get(x.pats.get(c.p).track).name))]; return { clips: own.map(c => c.id), from, to, name: names.length === 1 ? names[0] : names.length === 2 ? names.join(' and ') : 'Flipped', role: names.length === 1 ? x.tracks.get(x.pats.get(own[0].p).track).role : 'fx' }; }
  async flip(ids, title) {
    const { app } = this; if (app.readOnly) return app.edit('', p => p); if (this.asking) return app.say('One moment: the recording before this one is still being made'); const what = this.sources(ids); if (!what) return app.say('Nothing sounds there that could be recorded'); if ((what.to - what.from) * 60 / app.project.bpm > 600) return app.say('Ten minutes are the most that can be recorded at once'); this.asking = true; const p = app.project; if (title) what.name = title; app.say(`Recording ${what.name}`, null, 0);
    try { const sound = await this.keep(await this.made(p, { ...what, way: 'plain' }), what.name); if (app.project !== p) return app.say('The song has changed meanwhile, so nothing was flipped. Try again.'); let clip = null; const role = ['drums', 'perc'].includes(what.role) ? 'perc' : what.role; if (!app.edit(`flip ${what.name}`, q => { const [r, id] = flipped(q, { ...what, name: `${what.name}, flipped`, role }, sound); clip = id; return r; })) return; app.record.keep.fresh(sound.src); app.select([clip]); app.views.song?.show?.([clip]); app.say(`${what.name} is a recording now. Its notes sleep beneath it`, { label: 'Ways to go on', now: true, run: () => this.ways(clip) }, 12000); return clip; }
    catch (e) { if (e.name === 'NotSupportedError') return app.say('This browser cannot record single instruments. Chrome, Edge and Safari can.', null, 9000); console.error(e); app.say('That did not work. Try again.', null, 9000); } finally { this.asking = false; }
  }
  back(clip) { if (this.app.edit('back to the notes', p => unflipped(p, clip))) this.app.say('The notes play again', { label: 'Undo', now: true, run: () => this.app.undo() }); }

  async turn(clip, way) {
    const { app } = this, l = this.of(clip); if (!l) return; if ((l.of.flip.way || 'plain') === way) return; const p = app.project, flip = { ...l.of.flip, way }; app.say('Making it', null, 0); const sound = await this.keep(await this.made(p, flip), 'Flipped'); if (app.project !== p) return app.say('The song has changed meanwhile. Try again.');
    app.edit(`flipped: ${WAYS.find(w => w.id === way).name.toLowerCase()}`, q => this.put(q, l.name, flip, sound, clip)); app.record.keep.fresh(sound.src); app.say(WAYS.find(w => w.id === way).name, { label: 'Undo', now: true, run: () => app.undo() });
  }
  put(p, name, flip, sound, clip) {
    const beats = Math.round(sound.dur * p.bpm / 60 * 1e5) / 1e5, { put: _, rel: __, ...kept } = flip, was = p.samples[name].of, of = { at: p.bpm, flip: { ...kept, ...extent(p, flip), beats, sum: sumOf(p, flip) }, g: sound.gain > 1.0001 ? Math.round(sound.gain * 1e4) / 1e4 : 1 }, id = M.patternOf(p, clip).id, q = arrived(p, name, sound, of);
    return replaced({ ...q, patterns: q.patterns.map(x => x.id === id ? { ...x, len: beats, notes: x.notes.map(n => ({ ...n, l: beats })) } : x) }, id, { ...was.flip, way: flip.way }, beats);
  }
  async work() {
    if (this.busy) return; const { model, record } = this.app, stale = () => { const p = model.project; for (const c of p?.clips || []) { const name = sampleAt(p, c.id), of = name && p.samples[name].of; if (!of?.flip) continue; const sum = sumOf(p, of.flip); if (sum && (sum !== of.flip.sum || of.due) && !this.failed.has(sum)) return { p, name, of, sum, clip: c.id }; } return null; }; this.busy = true;
    try { for (let w; (w = stale());) try { const sound = await this.keep(await this.made(w.p, w.of.flip), 'Flipped'), p = model.project; if (p.samples[w.name]?.of !== w.of || sumOf(p, w.of.flip) !== w.sum) continue; model.swap({ ...model.line, project: this.put(p, w.name, w.of.flip, sound, w.clip) }); record.keep.slow.add(sound.src); record.keep.fresh(sound.src); } catch (e) { this.failed.add(w.sum); if (e.name !== 'NotSupportedError') console.error(e); this.app.say('The notes beneath a recording have changed, but it could not be made anew. It sounds as before.', null, 9000); } } finally { this.busy = false; }
  }
  async remake(name, of) { const p = this.app.model.project; if (!sumOf(p, of.flip)) return false; try { const sound = await this.keep(await this.made(p, of.flip), 'Flipped'), now = this.app.model.project, clip = now.clips.find(c => sampleAt(now, c.id) === name); if (clip && now.samples[name]?.of === of) this.app.model.swap({ ...this.app.model.line, project: this.put(now, name, of.flip, sound, clip.id) }); this.app.record.keep.fresh(sound.src); return true; } catch { return false; } }

  async pads(clip) {
    const { app } = this, l = this.of(clip), p = app.project, c = M.index(p).clips.get(clip); if (!l) return; const bytes = await blobs.get(l.s.src); if (!bytes) return app.say('This recording is not on this device'); const { flip } = l.of, sound = await app.loops.read(l.s.src), beat = 60 / p.bpm, seconds = Math.min((flip.to - flip.from) * beat, l.s.dur), n = Math.round(seconds * sound.rate), at = strikes(i => (sound.channels[0][i] + (sound.channels[1] || sound.channels[0])[i]) / 2, n, sound.rate).map(x => x / sound.rate), from = starts(at, seconds, beat);
    const layer = M.trackOf(p, clip).voices[M.patternOf(p, clip).notes[0].x || 0].layers[0]; let made = null; if (app.project !== p) return;
    if (app.edit('a flipped recording on pads', q => { const [r, id] = cut(q, { name: `${M.patternOf(q, clip).name} pads`.slice(0, 60), ...padSound(q, layer, l) }, from, l.s.dur, l.s.dur * p.bpm / 60, c.t); made = id; return M.setClips(r, clip, { mute: true }); })) { const own = M.index(app.project).lanes.get(made)[0]; app.select([own.id], own.id); app.shell.go('rack'); app.say(`${from.length} pads. Open Play to have them on your keys`, { label: 'Play them', now: true, run: () => app.shell.show('play') }, 12000); }
    return made;
  }

  /** pointing at a way lets it be heard, a click takes it */
  async ways(clip) {
    const { app } = this, l = this.of(clip); if (!l || !lives(app.project, l.of.flip)) return; const box = document.createElement('div'), urls = new Map(), audio = new Audio(); box.className = 'loop-ways'; let plain = null, on = null; const p = app.project, whole = () => plain ||= this.made(p, { ...l.of.flip, way: 'plain' }), inside = Math.round((l.of.flip.to - l.of.flip.from) * 60 / p.bpm * RATE);
    const hear = async (way, b) => { on = way; if (!urls.has(way)) urls.set(way, whole().then(x => URL.createObjectURL(new Blob([wav(turned(x, way, inside, 60 / p.bpm * RATE), RATE, 16)], { type: 'audio/wav' })))); const url = await urls.get(way).catch(() => null); if (on !== way || !url || !box.isConnected) return; audio.src = url; audio.currentTime = 0; audio.play().catch(() => {}); for (const x of box.children) x.classList.toggle('on', x === b); }, hush = () => { on = null; audio.pause(); };
    let d = null; const add = (name, about, way, run) => { const b = document.createElement('button'), small = document.createElement('small'); b.type = 'button'; b.append(name); small.textContent = about; b.append(small); b.setAttribute('aria-pressed', String(way && (l.of.flip.way || 'plain') === way)); if (way) { b.onpointerenter = e => { if (e.pointerType !== 'touch') hear(way, b); }; b.onfocus = () => { if (b.matches(':focus-visible')) hear(way, b); }; } b.onclick = () => { hush(); d.close(); run(); }; box.append(b); };
    for (const w of WAYS) add(w.name, w.about, w.id, () => this.turn(clip, w.id)); add('On pads', 'Its hits on the letters of your keyboard', null, () => this.pads(clip)); add('Back to the notes', 'The recording goes, the notes play again', null, () => this.back(clip)); d = dialog('Flip it', box, [], { light: true }); d.addEventListener('close', () => { hush(); for (const u of urls.values()) u.then(URL.revokeObjectURL).catch(() => {}); }, { once: true });
  }
  words(of) { if (!lives(this.app.project, of.flip)) return 'Recording of notes that are gone'; return `${of.flip.way && of.flip.way !== 'plain' ? `${WAYS.find(w => w.id === of.flip.way).name}, ` : ''}notes asleep beneath`; }
  entries(clip) { const l = this.of(clip); return l && !lives(this.app.project, l.of.flip) ? [{ label: 'Put it on pads', run: () => this.pads(clip) }] : l ? [{ label: 'Ways to go on', run: () => this.ways(clip) }, { label: 'Put it on pads', run: () => this.pads(clip) }, { label: 'Back to the notes', run: () => this.back(clip) }] : []; }
}
export { flipOf };
