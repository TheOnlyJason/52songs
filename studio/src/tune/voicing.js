import { settings } from '../record/mic.js';
import * as M from '../model.js';
import * as P from './plan.js';
import { apply } from '../ops.js';
import { dialog } from '../ui.js';
import { gridBeats } from '../theory.js';
import { blobs } from '../blobs.js';
import { look, store } from '../record/files.js';
import { channelsOf, decode } from '../record/waves.js';
import { bring } from '../arrive.js';

const KEPT = 12, LONGER = 4, FOUND = 4;
const HEARD = 0.15;   // semitones: only what one could hear counts as a note that had to be tuned; every real voice is a little beside every note
// dB in front of the band: a voice that was turned up by hand is not turned down unless it drowns the rest
const FORWARD = 6;
export class Voicing {
  constructor(app) {
    Object.assign(this, { app, root: null, state: 'none', progress: 0, tr: null, found: [], busy: false, subs: new Set(), sel: new Set(), version: 0, turn: 0, failed: new WeakSet(), knows: new Map(), settled: new Set() });
    app.on(what => { if (what.has('week')) this.sel = new Set(); if (!['project', 'week', 'pattern', 'side'].some(k => what.has(k))) return; this.version++; if (this.root && this.now?.root !== this.root) this.shut(); else this.trim(); if (what.has('project') && app.model.project && M.roots(app.model.project).size) this.tidy(25000); if (this.open_) this.load(); this.work(); this.tell(); });
    if (app.record) app.record.keep.remake = src => this.remake(src); this.tidy(30000);
  }
  on(fn) { this.subs.add(fn); }
  tell() { for (const fn of this.subs) fn(); }
  get now() {
    const { app } = this, p = app.project, q = p && (app.index.pats.get(app.state.pattern) || M.patternOf(p, app.state.clip ?? [...app.state.sel][0])), t = q && app.index.tracks.get(q.track); if (t?.kind !== 'audio' || !q.notes.length) return null;
    const name = t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1), s = p.samples[name]; if (!s?.src || s.of?.loop || s.of?.flip) return null; const c = app.index.clips.get(app.state.clip), clip = c?.p === q.id ? c : null; return { p, q, t, c: clip, name, src: s.src, dur: s.dur, of: s.of, root: s.of?.src || s.src, long: s.of?.dur || s.dur, base: clip ? clip.t - (clip.off || 0) : 0, spb: 60 / p.bpm };
  }
  get k() { return this.now?.of?.k ?? 1; }
  get x() { return this.now?.of?.x; }
  get up() { return this.now?.of?.up ?? 0; }
  get some() { return this.sel.size > 0 && this.sel.size < this.notes.length; }
  get clean() { return this.now?.of?.clean ?? 0; }
  get due() { const of = this.now?.of; return Boolean(of?.due && !this.failed.has(of)); }
  get notes() { const of = this.now?.of; if (!of) return this.found; if (this.read?.of !== of) this.read = { of, notes: P.unpack(of.notes) }; return this.read.notes; }
  get changed() { return this.notes.some(n => !P.plain(n)) || this.k !== 1; }

  shut() { this.turn++; if (this.singer) this.quit(this.singer); this.singer = null; this.root = null; this.state = 'none'; this.tr = null; this.found = []; this.sel = new Set(); this.version++; }
  trim() { const n = this.notes.length; if ([...this.sel].some(i => i >= n)) this.sel = new Set(); }
  /** a worker that is ended answers no more: whoever waits for it has to hear of that */
  quit(s) { s.w.terminate(); for (const no of s.waits) no(new Error('left')); s.waits.clear(); }
  ask(s, job, { onProgress, ...data }, move) {
    return new Promise((ok, no) => { const id = this.id = (this.id || 0) + 1, end = (fn, x) => { s.waits.delete(no); s.w.removeEventListener('message', on); s.w.removeEventListener('error', broke); fn(x); }, on = ({ data: d }) => { if (d.id !== id) return; if (d.progress !== undefined) return onProgress?.(d.progress); if (d.wrong) end(no, new Error(d.wrong)); else end(ok, d.done); }, broke = e => end(no, new Error(e.message || 'no answer')); s.waits.add(no); s.w.addEventListener('message', on); s.w.addEventListener('error', broke); s.w.postMessage({ id, job, ...data }, move || []); });
  }
  async prepare(root, onProgress) {
    const bytes = await blobs.get(root); if (!bytes) throw new Error('missing'); const is = look(bytes), sound = await decode(bytes, is.rate || 44100), channels = channelsOf(sound).map(x => x.slice()), s = { w: new Worker(new URL('./voice-worker.js', import.meta.url), { type: 'module' }), waits: new Set(), rate: sound.sampleRate, bits: is.bits <= 16 ? 16 : 24, dur: sound.duration };
    try { const known = this.knows.get(root); Object.assign(s, await this.ask(s, 'load', { channels, rate: s.rate, tr: known, onProgress }, channels.map(x => x.buffer))); this.knows.delete(root); this.knows.set(root, s.tr); if (this.knows.size > FOUND) this.knows.delete(this.knows.keys().next().value); return s; } catch (e) { this.quit(s); throw e; }
  }
  async load() {
    const n = this.now; if (!n || this.root === n.root) return; this.shut(); const turn = this.turn; this.root = n.root; this.state = 'busy'; this.progress = 0; this.tell();
    try { const s = await this.prepare(n.root, x => { if (this.turn === turn) { this.progress = x; this.tell(); } }); if (this.turn !== turn) return this.quit(s); this.singer = s; this.tr = s.tr; this.found = s.notes; this.state = s.notes.length ? 'ready' : 'empty'; }
    catch (e) { if (this.turn !== turn) return; if (e.message !== 'missing') console.error(e); this.state = e.message === 'missing' ? 'missing' : 'broken'; }
    this.version++; this.tell();
  }
  /** The notes in the song change at once, the sound follows as soon as it is sung: so undo, another edit or another song cannot lose anything */
  edit(label, fn, { merge, also = p => p, ...more } = {}) {
    const n = this.now, { app } = this; if (app.readOnly) return void app.edit(); if (!n || this.state !== 'ready') return false; const was = this.notes, notes = fn(was), k = more.k ?? this.k, x = 'x' in more ? more.x : this.x, up = more.up ?? this.up, clean = more.clean ?? this.clean; if (JSON.stringify(P.pack(notes)) === JSON.stringify(P.pack(was)) && k === this.k && up === this.up && clean === this.clean) return also(n.p) === n.p ? false : app.edit(label, also);
    if (k > LONGER || k < 1 / LONGER) return void app.say('The recording cannot be stretched any further');
    const plain = k === 1 && !clean && notes.every(P.plain), same = plain && notes.length === this.found.length && notes.every((o, i) => o.a === this.found[i].a && o.b === this.found[i].b), of = same ? null : { src: n.root, dur: n.long, notes: P.pack(notes), ...(k !== 1 ? { k } : {}), ...(x !== undefined ? { x } : {}), ...(up ? { up } : {}), ...(clean ? { clean } : {}), ...(plain ? {} : { due: 1, ...(n.of?.g ? { g: n.of.g } : {}) }) };
    return app.edit(label, p => also(P.planned(p, n.name, of, plain ? { src: n.root, dur: n.long } : null)), merge ? { merge: `voice ${merge}` } : {});
  }

  /** null: there are no notes, and the person knows why */
  async open(clip) {
    const { app } = this; if (app.readOnly) return void app.edit(); app.select([clip], clip); if (!this.now) { if (app.loops?.of(clip)) app.say('This is a loop that is fitted to the song. Its tempo and key are in the menu of its block, under Loop.', null, 9000); return null; } this.load(); if (this.state === 'busy') app.say('Finding the sung notes', null, 0); const { turn } = this;
    while (this.state === 'busy' && this.turn === turn) await new Promise(ok => setTimeout(ok, 30)); if (this.turn !== turn) return null;
    if (this.state !== 'ready') { app.say({ empty: 'No sung notes were found here. This works with one voice, or one instrument that plays one note at a time.', missing: 'This recording is not on this device' }[this.state] || 'This recording could not be read', null, 7000); return null; }
    return { label: 'Show the notes', run: () => app.shell.go('voice') };
  }
  async fix(clip, x = P.USUAL) {
    const { app } = this, show = await this.open(clip); if (!show) return false;
    return this.tune(x, show);
  }
  async place() {
    const { app, turn } = this, { up } = this, pcs = app.key.pcs, stay = { up, pcs, also: p => p }, other = up || this.settled.has(this.root) ? null : P.foreign(this.found, app.key); if (!other) return stay;
    const { by: k, name } = other, p = app.project, alone = !p.clips.some(c => { const q = app.index.pats.get(c.p); return q.notes.length && app.index.tracks.get(q.track).kind === 'notes'; }), song = alone ? M.setSong(p, { key: name }) : apply(p, [{ op: 'key', by: k }]).project; let to = null;
    await new Promise(ok => { const d = dialog(`You sang this in ${name}`, `<p>The song is in ${p.key}. ${alone ? 'No instrument plays notes in it yet, so it can simply take your key.' : 'What shall move?'}</p>`, [{ label: `The voice, ${M.step(-k)}`, main: !alone, run: () => { to = { ...stay, up: -k }; } }, { label: `The song, to ${song.key}`, main: alone, run: () => { to = { up, pcs: new Set([...pcs].map(v => (v + k + 12) % 12)), also: q => alone ? M.setSong(q, { key: name }) : apply(q, [{ op: 'key', by: k }]).project }; } }, { label: 'Nothing, tune it as it is', run: () => { this.settled.add(this.root); to = stay; } }], { light: true }); d.addEventListener('close', ok, { once: true }); });
    if (this.turn !== turn || !this.now || app.project !== p) return null; if (!to) app.say('Left as it was sung'); return to;
  }
  async tune(x, show) {
    const { app } = this, w = await this.place(); if (!w) return false; const was = this.notes; if (!this.edit('tune a recording to the key', l => P.fix(l, w.pcs, x, null, w.up), { x, up: w.up, also: w.also })) { app.say(`It is in tune with ${app.project.key} already`, show, 7000); return false; }
    const n = this.notes.filter((o, i) => Math.abs(P.pitch(o) - P.pitch(was[i])) > HEARD).length, far = P.bent(was, this.notes); app.say(`In tune with ${app.project.key}: ${n} of ${was.length} notes moved${far ? '. Many had to move far, so this tune may be in another key' : ''}`, far ? { label: 'Undo', now: true, run: () => app.undo() } : show, 9000); return true;
  }

  /** false: nothing was done, and the take is as it was sung; 'already': nothing had to be done */
  async finish(clip, x = P.USUAL, tell = (...a) => this.app.say(...a), { tuned = true, seated = true } = {}) {
    const { app } = this, before = app.project, sitting = app.readOnly || !seated ? [] : bring('tune/seat.js').then(async m => [m.levelled, await m.seat(before, clip)]).catch(e => { console.error(e); return []; }), show = await this.open(clip); if (!show) return false; const w = tuned ? await this.place() : { up: 0, also: q => q }; if (!w) return false; const { turn } = this; if (seated) tell('Listening to it with the band', null, 0); const [levelled, sits] = await sitting; if (this.turn !== turn || !this.now) return false;
    const n = this.now, was = this.notes, mean = l => l.reduce((s, v) => s + Math.abs(v), 0) / l.length, clipG = n.c?.g ?? 1, level = sits && Math.abs(sits.g / clipG - 1) > 0.02;
    const loud = level ? `${Math.abs(Math.round(20 * Math.log10(sits.g / clipG)))} dB ${sits.g > clipG ? 'louder' : 'softer'}` : '';
    if (!tuned) { this.edit('as I sang it', () => this.found, { k: 1, x: undefined, up: 0, clean: 0, also: q => level ? levelled(q, n.q.id, sits.g) : q }); tell(`This is how you sang it${loud ? '. Only the level is fitted to the band' : ''}`, null, 7000); return true; }
    const next = this.inPlace(n, was, w, x); if (!this.edit('make a recording sit in the song', () => next, { x, up: w.up, also: q => w.also(level ? levelled(q, n.q.id, sits.g) : q) })) { tell('It sits in the song already', show, 7000); return 'already'; }
    const count = next.filter((o, i) => Math.abs(P.pitch(o) - P.pitch(was[i])) > HEARD).length, far = P.bent(was, next), moved = Math.round(mean(next.map((o, i) => P.at(o) - P.at(was[i]))) * 1000);
    if (count && !far && !settings.get().straightened) {
      settings.set({ straightened: true }); tell(`I have straightened ${count} ${count === 1 ? 'note' : 'notes'}${moved ? ' and put them on the beat' : ''}. Leave it as you sang it?`, { label: 'As I sang it', now: true, run: () => this.finish(clip, x, tell, { tuned: false, seated: false }) }, 14000); return true;
    }
    tell(`${count ? `${count} of ${was.length} notes tuned to ${app.project.key}` : `In tune with ${app.project.key}`}, ${moved ? `moved by ${moved} ms on average` : 'in time'}${!seated ? '' : sits ? loud ? `, ${loud}` : ', level kept' : ', level not measured'}${far ? '. Many notes had to move far, so this tune may be in another key' : ''}`, far ? { label: 'Undo', now: true, run: () => app.undo() } : show, 9000); return true;
  }

  /** Outside the singing screen nobody hears what a press does to a voice. So the sound is made first, and then it is a change with a before and an after, told in the person's words. Resolves with these words, or false */
  async offer(clips, x = P.USUAL) {
    const { app } = this; if (app.readOnly) return void app.edit(); if (this.waiting()) { app.say('Singing it anew', null, 0); for (let k = 0; k < 1200 && this.waiting(); k++) await new Promise(r => setTimeout(r, 25)); }
    const p = app.project, parts = [], seen = new Set(), changed = () => { if (app.project === p) return false; app.say('The song has changed meanwhile. Press it once more.', null, 6000); return true; }; let also = q => q, show = null, notes = 0, count = 0, moved = false, far = false, level = '';
    for (const clip of clips) {
      const sitting = bring('tune/seat.js').then(async m => [m.levelled, await m.seat(p, clip)]).catch(e => { console.error(e); return []; }); show = await this.open(clip); if (!show) { if (clips.length > 1) continue; return false; } const n = this.now; if (seen.has(n.name)) continue; seen.add(n.name); const w = await this.place(); if (!w) return false; const { turn } = this;
      app.say('Listening to it with the band', null, 0); const [levelled, sits] = await sitting; if (changed()) return false; if (this.turn !== turn) return false; const was = this.notes, next = this.inPlace(n, was, w, x), sung = JSON.stringify(P.pack(next)) !== JSON.stringify(P.pack(was)), g = n.c?.g ?? 1;
      const down = sits && sits.g < g, turns = sits && Math.abs(sits.g / g - 1) > 0.02 && !(down && sits.was < FORWARD); if (parts.length === 0) also = w.also; if (!sits) level ||= 'none'; else if (turns) level = down ? 'down' : 'up'; if (!sung && !turns) continue;
      if (sung) app.say('Singing it anew', null, 0); const of = { src: n.root, dur: n.long, notes: P.pack(next), x, ...(this.k !== 1 ? { k: this.k } : {}), ...(w.up ? { up: w.up } : {}), ...(this.clean ? { clean: this.clean } : {}) }, s = sung ? await this.sung(of).catch(e => { console.error(e); return null; }) : null; if (sung && !s) { app.say('The recording could not be sung anew. Your song is as it was.', null, 7000); return false; } if (changed()) return false; if (s) app.record.keep.slow.add(s.src);
      parts.push(q => { const r = s ? P.planned(q, n.name, { ...of, ...(s.gain > 1.0001 ? { g: +s.gain.toFixed(4) } : {}) }, { src: s.src, dur: s.dur }) : q; return turns ? levelled(r, n.q.id, sits.g) : r; }); notes += was.length; count += next.filter((o, i) => Math.abs(P.pitch(o) - P.pitch(was[i])) > HEARD).length; moved ||= next.some((o, i) => Math.abs(P.at(o) - P.at(was[i])) > 0.005); far ||= P.bent(was, next);
    }
    if (!parts.length) { app.say('It sits in the song already', show, 7000); return false; }
    const project = also(parts.reduce((q, fn) => fn(q), p)), beat = moved ? ' and put them on the beat' : '', about = [count ? `I have straightened ${count === notes ? `all ${notes}` : `${count} of your ${notes}`} notes${beat}` : moved ? 'Your notes were in tune. I have put them on the beat' : 'Your notes stay as they are', { up: 'It is louder now, in front of the band', down: 'It stood far in front of the band, so it is a little quieter', none: 'How loud it has to be could not be measured here' }[level] || 'It is as loud as before', far && 'Many notes had to move far, so this tune may be in another key'].filter(Boolean).join('. ') + '.';
    app.say('', null, 1); if (!app.takes?.propose({ tool: 'tune', title: 'Your voice, in tune and in time', about, versions: [{ project }] }) && !app.edit('make a recording sit in the song', () => project)) return false; if (matchMedia('(max-width: 699px)').matches) app.say(about, null, 9000);   /* the bar has no room for words there */ return about;
  }
  inPlace(n, was, w, x) { const g = [gridBeats(n.p, '16'), gridBeats(n.p, '8')].find(b => b * n.spb > 0.11) || 1; return P.inTime(P.fix(was, w.pcs, x, null, w.up), t => n.base + t / n.spb, b => (b - n.base) * n.spb, g, n.long * this.k); }

  async move(clip, d) {
    const { app } = this; if (app.loops?.of(clip)) return app.loops.lift(clip, d); const show = await this.open(clip); if (!show) return false; const up = this.up + d; if (Math.abs(up) > 24) return app.say('Two octaves are the most');
    if (!this.edit(`voice ${d > 0 ? 'up' : 'down'}`, l => P.whole(l, d), { up, merge: 'whole' })) return false; app.announce(up ? `The whole voice ${M.step(up)}` : 'The voice as high as it was sung'); return true;
  }
  upOf(clip) { const { app } = this, q = M.patternOf(app.project, clip), t = q && app.index.tracks.get(q.track); if (t?.kind !== 'audio' || !q.notes.length) return 0; const of = app.project.samples[t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1)]?.of; return (of?.loop ? of.loop.lift : of?.up) || 0; }

  waiting() { const p = this.app.model.project; for (const name of p ? new Set(M.used(p).values()) : []) { const { of } = p.samples[name]; if (of?.due && of.notes && !this.failed.has(of)) return { name, of }; } return null; }
  async work() {
    if (this.busy) return; this.busy = true; const { model, record } = this.app;
    try {
      for (let w; (w = this.waiting());) try {
        const s = await this.sung(w.of), p = model.project; if (p?.samples[w.name]?.of !== w.of) continue; record.keep.slow.add(s.src); const { due: _, g: __, ...of } = w.of;
        model.swap({ ...model.line, project: P.arrived(p, w.name, s, { ...of, ...(s.gain > 1.0001 ? { g: +s.gain.toFixed(4) } : {}) }) }); record.keep.fresh(s.src);
      } catch (e) { if (e.message === 'left') continue; this.failed.add(w.of); if (e.message !== 'missing') console.error(e); this.app.say(e.message === 'missing' ? 'The recording this was made from is not on this device. What you hear is as it was before the change.' : 'The recording could not be sung anew. What you hear is as it was before the change.', null, 9000); }
    } finally { this.busy = false; this.version++; this.tell(); }
  }
  async sung(of) {
    const { week } = this.app.state, mine = this.root === of.src && this.singer, s = mine || await this.prepare(of.src);
    try { const { channels } = await this.ask(s, 'sing', { notes: P.unpack(of.notes), k: of.k || 1, clean: of.clean }); return await store(channels, s.rate, { name: 'Recording', bits: s.bits, draft: true, week }); } finally { if (!mine) this.quit(s); }
  }
  async remake(src) {
    const { model, record } = this.app, p = model.project, name = p && M.used(p).get(src), of = name && p.samples[name].of; if (!of?.notes) return false; if (of.due) return !this.failed.has(of); if (this.failed.has(of)) return false;
    try { const s = await this.sung(of), now = model.project; if (s.src !== src && now.samples[name]?.of === of) model.swap({ ...model.line, project: P.arrived(now, name, s, of) }); record.keep.fresh(s.src); return true; }
    catch (e) { if (e.message === 'left') return this.remake(src); this.failed.add(of); if (e.message !== 'missing') console.error(e); return false; }
  }
  tidy(ms) { clearTimeout(this.later); this.later = setTimeout(() => this.sweep(), ms); }
  /** Every change makes a sound as long as the recording. The page keeps only those in use, this browser also the newest: they can be sung again at any time. Those of other songs are left alone, nobody here knows whether they are in use */
  async sweep() {
    const { app } = this, { week } = app.state, { keep } = app.record; if (!app.model.project) return; const wanted = src => app.state.week !== week || [app.model.project, app.model.original].some(p => p && ([...M.ownFiles(p).values()].includes(src) || M.roots(p).has(src)));
    const all = (await blobs.list()).filter(a => a.draft && (!a.week || a.week === week)).sort((a, b) => (b.at || 0) - (a.at || 0)), here = new Set(all.map(a => a.src)), there = (await blobs.shelf()).filter(a => a.draft && a.week === week && !here.has(a.src));
    for (const { src, week: of } of [...all, ...there]) if (of === week && !wanted(src)) await keep.retire(src, () => wanted(src));
    for (const { src } of all.slice(KEPT)) if (!wanted(src)) { keep.is.delete(src); keep.slow.delete(src); await blobs.drop(src); app.player.forget(src); app.player.engine?.lost.delete(src); }
  }
}
