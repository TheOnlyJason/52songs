import * as M from '../model.js';
import * as P from './plan.js';
import { blobs } from '../blobs.js';
import { look, store } from '../record/files.js';
import { channelsOf, decode } from '../record/waves.js';

const KEPT = 6;   // how many versions back are still at hand without singing them again
export class Voicing {
  constructor(app) {
    Object.assign(this, { app, root: null, state: 'none', progress: 0, tr: null, found: [], draft: null, want: null, busy: false, subs: new Set(), old: [], sel: new Set(), version: 0, trying: new Set() });
    app.on(what => { if (this.own) return; if (what.has('project') || what.has('week')) { this.draft = this.want = null; this.version++; } if (what.has('project') || what.has('pattern') || what.has('week') || what.has('side')) { if (this.root && this.now?.root !== this.root) this.shut(); else this.trim(); if (this.open_) this.load(); this.tell(); } });
    app.record?.keep.on((src, k) => { if (k === 'missing') this.again(src); });
  }
  on(fn) { this.subs.add(fn); }
  tell() { for (const fn of this.subs) fn(); }
  get now() {
    const { app } = this, p = app.project, q = p && app.index.pats.get(app.state.pattern), t = q && app.index.tracks.get(q.track); if (t?.kind !== 'audio' || !q.notes.length) return null;
    const name = t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1), s = p.samples[name]; if (!s?.src) return null; const c = app.index.clips.get(app.state.clip), clip = c?.p === q.id ? c : null; return { p, q, t, c: clip, src: s.src, dur: s.dur, of: s.of, root: s.of?.src || s.src, long: s.of?.dur || s.dur, base: clip ? clip.t - (clip.off || 0) : 0, spb: 60 / p.bpm };
  }
  get k() { return this.draft?.k ?? this.now?.of?.k ?? 1; }
  get x() { return this.draft?.x ?? this.now?.of?.x; }
  get notes() { if (this.draft) return this.draft.notes; const of = this.now?.of; if (!of) return this.found; if (this.read?.of !== of) this.read = { of, notes: P.unpack(of.notes) }; return this.read.notes; }
  get changed() { return this.notes.some(n => !P.plain(n)) || this.k !== 1; }

  shut() { this.worker?.terminate(); this.worker = null; this.root = null; this.state = 'none'; this.tr = null; this.found = []; this.sel = new Set(); this.draft = this.want = null; this.version++; }
  trim() { const n = this.notes.length; if ([...this.sel].some(i => i >= n)) this.sel = new Set(); }
  ask(w, job, data, move) { return new Promise((ok, no) => { const id = this.id = (this.id || 0) + 1, on = ({ data: d }) => { if (d.id !== id) return; if (d.progress !== undefined) return data.onProgress?.(d.progress); w.removeEventListener('message', on); if (d.wrong) no(new Error(d.wrong)); else ok(d.done); }; w.addEventListener('message', on); w.addEventListener('error', e => no(new Error(e.message || 'no answer')), { once: true }); const { onProgress, ...rest } = data; w.postMessage({ id, job, ...rest }, move || []); }); }
  async prepare(root, onProgress) {
    const bytes = await blobs.get(root); if (!bytes) throw new Error('missing'); const is = look(bytes), sound = await decode(bytes, is.rate || 44100), channels = channelsOf(sound).map(x => x.slice()), w = new Worker(new URL('./voice-worker.js', import.meta.url), { type: 'module' });
    try { const { tr, notes } = await this.ask(w, 'load', { channels, rate: sound.sampleRate, onProgress }, channels.map(x => x.buffer)); return { w, tr, notes, rate: sound.sampleRate, bits: is.bits <= 16 ? 16 : 24 }; } catch (e) { w.terminate(); throw e; }
  }
  /** find the notes of the recording that is open */
  async load() {
    const n = this.now; if (!n || this.root === n.root) return; this.shut(); this.root = n.root; this.state = 'busy'; this.progress = 0; this.tell();
    try { const r = await this.prepare(n.root, x => { if (this.root === n.root) { this.progress = x; this.tell(); } }); if (this.root !== n.root) return r.w.terminate(); this.worker = r.w; this.tr = r.tr; this.found = r.notes; this.rate = r.rate; this.bits = r.bits; this.state = r.notes.length ? 'ready' : 'empty'; }
    catch (e) { if (this.root !== n.root) return; if (e.message !== 'missing') console.error(e); this.state = e.message === 'missing' ? 'missing' : 'broken'; }
    this.version++; this.tell();
  }
  /** fn(notes) -> notes; more: {k, x}. What is seen changes at once, what is heard as soon as it is sung */
  edit(label, fn, more = {}) {
    const n = this.now; if (this.app.readOnly) return void this.app.edit(); if (!n || this.state !== 'ready') return false; const was = this.notes, notes = fn(was), k = more.k ?? this.k; if (JSON.stringify(P.pack(notes)) === JSON.stringify(P.pack(was)) && k === this.k) return false;
    this.draft = { notes, k, x: 'x' in more ? more.x : this.x }; this.want = { label, ...this.draft }; this.version++; this.tell(); this.work(); return true;
  }
  async work() {
    if (this.busy) return; this.busy = true; let wrong = null;
    try { while (this.want) { const w = this.want, n = this.now, root = this.root; this.want = null; if (!n || n.root !== root) break; const s = await this.made(this, n, w); if (this.want) continue; const m = this.now; if (this.draft === null || !m || m.root !== root || this.app.readOnly) break; this.put(m, w, s); } }
    catch (e) { console.error(e); wrong = e; } this.busy = false; if (!this.want) this.draft = null; this.version++; this.tell(); if (wrong) this.app.say('The recording could not be sung anew. Nothing was changed.');
  }
  async made({ worker, rate, bits }, n, { notes, k = 1 }) {
    if (k === 1 && notes.every(P.plain)) return null; const { channels } = await this.ask(worker, 'sing', { notes, k });
    return store(channels, rate, { name: n.q.name, bits, draft: true });
  }
  put(n, w, s) {
    const { app } = this, untouched = w.k === 1 && w.notes.length === this.found.length && w.notes.every((x, i) => P.plain(x) && x.a === this.found[i].a && x.b === this.found[i].b), sound = s || { src: n.root, dur: n.long }, of = untouched ? null : { src: n.root, dur: n.long, notes: P.pack(w.notes), ...(w.k !== 1 ? { k: w.k } : {}), ...(w.x !== undefined ? { x: w.x } : {}), ...(s && s.gain > 1.0001 ? { g: +s.gain.toFixed(4) } : {}) };
    this.own = true; app.record?.keep.slow.add(sound.src); this.draft = null; try { app.edit(w.label, p => P.swap(p, n.src, sound, of)); } finally { this.own = false; } this.trim(); app.record?.keep.fresh(sound.src); this.sweep(n.src, n.root);
  }
  /** Every change makes a sound as long as the recording: older ones leave the browser and the engine again. Undo sings them anew (`again`) */
  sweep(src, root) {
    if (src !== root) this.old.push(src); while (this.old.length > KEPT) { const o = this.old.shift(); if (!M.used(this.app.project).has(o) && !this.old.includes(o)) { this.app.record.keep.is.delete(o); blobs.drop(o); this.app.player.forget(o); this.app.player.engine?.lost.delete(o); } }
  }
  /** a sung version that this device does not have: it is made again from the recording and what was done to it */
  async again(src) {
    const p = this.app.project, name = p && M.used(p).get(src), of = name && p.samples[name].of; if (!of || this.trying.has(src)) return; this.trying.add(src);
    try {
      const mine = this.root === of.src && this.worker, r = mine ? null : await this.prepare(of.src), from = mine ? this : { worker: r.w, rate: r.rate, bits: r.bits }, notes = P.unpack(of.notes), s = await this.made(from, { q: { name: 'Recording' } }, { notes, k: of.k }); r?.w.terminate(); if (!s) return; const { keep } = this.app.record;
      if (s.src === src) keep.fresh(src); else if (this.app.project === p && !this.app.readOnly) { this.own = true; try { this.app.edit('sing it again', q => P.swap(q, src, s, of), { quiet: true }); } finally { this.own = false; } keep.fresh(s.src); }
    } catch (e) { if (e.message !== 'missing') console.error(e); } finally { this.trying.delete(src); }
  }
}
