import { blobs } from '../../blobs.js';
import { wav } from '../../dsp.js';
import { get, keepFiles, library } from '../library.js';
import { soundOf } from '../mine.js';
import { addFiles, cooked, levelOf } from '../own.js';
import { channelsOf, decode } from '../../record/waves.js';
import { hearsLoop } from './loops.js';
import { memory } from './memory.js';
import { fromFiles, fromHandle } from './source.js';
import { alike, idOf, namedKind, telling, titleOf, wordsIn } from './words.js';

const LONGEST = 60e6, LENT = 24, WRITE = 50, breath = () => new Promise(ok => setTimeout(ok));
const usual = new Map(), usualFor = kind => { if (!usual.has(kind)) { const l = library().filter(s => s.kind === kind && !s.own).sort((a, b) => a.f.bright - b.f.bright); usual.set(kind, (l[l.length >> 1] || library()[0])?.f); } return usual.get(kind); };

export class Folders {
  constructor(app, tell) { Object.assign(this, { app, tell, all: new Map(), items: new Map(), todo: [], hurry: [], hands: [], lent: [], ways: [], dirty: new Map(), lists: new Set() }); }
  /** another way to a folder, such as a program that may read the disk: {choose(): source or null}. The last one that came is asked first */
  way(w) { this.ways.unshift(w); }
  get listing() { return [...this.lists].map(f => f.name).join(', '); }
  /** files that are there but no use: silent, longer than a minute, or of a kind the browser cannot read */
  get out() { let n = 0; for (const f of this.all.values()) for (const k of f.known.values()) if (k.about?.no) n++; return n; }
  get size() { return this.items.size; }
  get left() { return this.todo.length + this.busy; }
  get busy() { return this.hands.filter(h => h.job).length; }
  /** known from an earlier visit, but the browser has to be shown them again */
  get closed() { return [...this.all.values()].filter(f => !f.source).map(f => f.name); }

  async wake() { return this.woken ||= (async () => { for (const { name, handle } of await memory.folders()) { if (this.all.has(name)) continue; const f = { name, handle, source: null, known: new Map() }; this.all.set(name, f); for (const x of await memory.sounds(name)) f.known.set(x.path, x); let since = performance.now(); for (const x of f.known.values()) { if (!x.about?.no) this.item(f, x); if (performance.now() - since > 12) { await breath(); since = performance.now(); } } if (handle && await handle.queryPermission?.({ mode: 'read' }).catch(() => '') === 'granted') this.take(fromHandle(handle)); await breath(); } this.show(); })(); }
  item(f, { path, about }) {
    const id = idOf(f.name, path), kind = about?.kind || namedKind(path), name = titleOf(path), was = this.items.get(id), s = was || { id }, src = 'own:file', shape = about ? soundOf({ ...about, src, name: path.split('/').at(-1), level: levelOf(kind, about.f) }) : { voice: { len: 1, layers: [{ y: '*own_file', m: 'x', amp: 1, a: {}, p: 'basic_mono_player' }] }, scale: {}, samples: {}, bpm: 120 };
    if (!s.made) Object.assign(s, { name, kind, voice: shape.voice, scale: shape.scale, samples: shape.samples, bpm: 120, beats: shape.beats, tags: wordsIn(f.name, path), f: about ? { ...about.f, db: Math.round((about.f.db + 20 * Math.log10(shape.voice.layers[0].amp)) * 10) / 10 } : usualFor(kind), guess: !about, about, file: { folder: f.name, path } }); this.items.set(id, s); return s;
  }
  show(now = true) { clearTimeout(this.showing); const go = () => { this.showing = 0; keepFiles([...this.items.values()]); this.tell(); }; if (now) go(); else this.showing = setTimeout(go, 1500); }

  /** names first, so that a search answers at once; then what they sound like. A file that is as it was is not read again */
  async take(source) {
    if (!source.name) return; await this.wake().catch(() => {}); source = await this.apart(source); const { name } = source, was = this.all.get(name), f = { name, source, known: was?.known || new Map(), files: new Map(), run: (was?.run || 0) + 1 }; this.todo = this.todo.filter(j => j.f.name !== name); this.all.set(name, f); this.lists.add(f); this.show(); this.kept = await memory.keep(name, source.handle); let since = performance.now();
    try { for await (const x of source.list()) { if (this.all.get(name) !== f) return; if (f.files.has(x.path)) continue; f.files.set(x.path, x); const k = f.known.get(x.path), same = k?.about && k.size === x.size && k.time === x.time; if (!same) { const old = this.items.get(idOf(name, x.path)); if (old) Object.assign(old, { made: null, heard: null, making: null }); f.known.set(x.path, { path: x.path, size: x.size, time: x.time }); this.todo.push({ f, path: x.path }); } if (!(same && k.about.no)) this.item(f, f.known.get(x.path)); if (performance.now() - since > 12) { if (!this.showing) this.show(false); await breath(); since = performance.now(); } } }
    catch (e) { console.warn(e); this.app.say(`${name} could not be read to the end`); } finally { this.lists.delete(f); }
    if (this.all.get(name) !== f) return; const gone = [...f.known.keys()].filter(p => !f.files.has(p)); for (const p of gone) { f.known.delete(p); this.items.delete(idOf(name, p)); } if (gone.length) memory.forget(name, gone); if (!f.files.size) { if (!was?.known.size) { this.all.delete(name); memory.drop(name); } this.show(); this.app.say(`There are no sounds in ${name}`); return 0; } this.show(); this.work(); return f.files.size;
  }
  /** many folders are called "Samples". One that has nothing in common with the one that is known by this name is another one */
  async apart(source) {
    const it = source.list()[Symbol.asyncIterator](), first = []; try { for (let r; first.length < 40 && !(r = await it.next()).done;) first.push(r.value); } catch (e) { console.warn(e); } const list = async function* () { yield* first; for (let r; !(r = await it.next()).done;) yield r.value; }; let { name } = source;
    if (first.length) for (let k = 2; ; k++) { const f = this.all.get(name); if (!f?.known.size || first.some(x => f.known.has(x.path))) break; name = `${source.name} (${k})`; } return { ...source, name, list };
  }
  async choose() {
    for (const w of this.ways) { const s = await w.choose(); if (s) return this.take(s); if (s === null) return null; }
    const again = [...this.all.values()].find(f => !f.source && f.handle); if (again) try { if (await again.handle.requestPermission({ mode: 'read' }) === 'granted') return this.take(fromHandle(again.handle)); } catch { /* a page inside another one may not ask: it is chosen again */ }
    if (window.showDirectoryPicker && window.top === window && !this.refused) try { return await this.take(fromHandle(await window.showDirectoryPicker({ mode: 'read' }))); } catch (e) { if (e.name === 'AbortError') return null; this.refused = true; }
    return new Promise(ok => { const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, webkitdirectory: true, hidden: true }); document.body.append(i); i.oncancel = () => { i.remove(); ok(null); }; i.onchange = () => { i.remove(); if (!i.files.length) this.app.say('There are no files in that folder'); ok(i.files.length ? this.take(fromFiles(i.files)) : null); }; i.click(); });
  }
  async forget(name) { this.lists.delete(this.all.get(name)); this.all.delete(name); this.dirty.delete(name); this.todo = this.todo.filter(j => j.f.name !== name); for (const [id, s] of this.items) if (s.file.folder === name) this.items.delete(id); this.show(); await memory.drop(name); }

  /** those that somebody looks at are measured before the others */
  first(ids) { this.hurry = ids.filter(id => this.items.get(id)?.guess); }
  next() { for (const id of this.hurry) { const s = this.items.get(id), i = s ? this.todo.findIndex(j => j.f.name === s.file.folder && j.path === s.file.path) : -1; if (i >= 0) { this.hurry = this.hurry.filter(x => x !== id); return this.todo.splice(i, 1)[0]; } } this.hurry = []; return this.todo.shift(); }
  /** without its worker the folder is still found by names, and what is heard is measured then */
  fail(h) { h.job = null; h.w.terminate(); this.hands = this.hands.filter(o => o !== h); if (!this.hands.some(o => o.job)) { this.hands = []; this.todo = []; this.blind = true; this.end(); } }
  work() {
    if (this.blind) { this.todo = []; return this.end(); } const most = Math.max(Math.min((navigator.hardwareConcurrency || 2) - 2, 3), 1); while (this.hands.length < most && this.todo.length > this.hands.length) this.hands.push(this.hand()); for (const h of this.hands) if (!h.job) this.feed(h);
  }
  hand() {
    const h = { w: new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), job: null }; h.w.onmessage = ({ data }) => data.id === h.job?.id && (data.dead ? this.fail(h) : data.decode ? this.decode(h) : this.done(h, data.about)); h.w.onerror = e => { e.preventDefault?.(); this.fail(h); }; return h;
  }
  async feed(h) {
    if (h.waits) return; h.waits = true; while (this.app.player.playing && this.hands.some(o => o !== h && o.job) && this.todo.length) await new Promise(ok => setTimeout(ok, 500)); h.waits = false;   // one at a time beside the music
    let j; do j = this.next(); while (j && this.all.get(j.f.name) !== j.f); if (!j) return this.end(); if (!this.hands.includes(h)) return; const x = j.f.files.get(j.path); h.job = { ...j, id: this.count = (this.count || 0) + 1 }; const { id } = h.job;
    try { if (x.size > LONGEST) return this.done(h, { no: 'long' }); const file = h.job.file = await x.open(); if (h.job?.id === id) h.w.postMessage({ id, file, name: telling(j.path) }); } catch { if (h.job?.id === id) this.done(h, { no: 'gone' }); }
  }
  async decode(h) { const { job } = h; let bytes; try { bytes = await job.file.arrayBuffer(); } catch { if (h.job === job) this.done(h, { no: 'gone' }); return; } try { const s = await decode(bytes, 44100); if (h.job !== job) return; if (s.duration > 60) return this.done(h, { no: 'long' }); const channels = channelsOf(s).map(c => c.slice()); h.w.postMessage({ id: job.id, sound: { channels, rate: s.sampleRate, seconds: s.duration }, name: telling(job.path) }, channels.map(c => c.buffer)); } catch { if (h.job === job) this.done(h, { no: 'unread' }); } }
  done(h, about) {
    const { f, path } = h.job; h.job = null;
    if (about.no === 'gone') { if (this.all.get(f.name) === f && (f.lost = (f.lost || 0) + 1) >= 8) { f.source = null; this.todo = this.todo.filter(j => j.f !== f); this.app.say(`${f.name} cannot be read any more. Choose it again when it is back`, { label: 'Choose it', run: () => this.choose() }, 9000); this.show(); } return this.feed(h); }   // a stick that was pulled out says nothing about its files
    f.lost = 0; if (this.all.get(f.name) === f) { const k = { ...f.known.get(path), about }; f.known.set(path, k); if (about.no) this.items.delete(idOf(f.name, path)); else this.item(f, k); const l = this.dirty.get(f.name) || this.dirty.set(f.name, []).get(f.name); l.push(k); if (l.length >= WRITE) { this.dirty.delete(f.name); memory.write(f.name, l); } this.progress(); } this.feed(h);
  }
  progress() { const now = performance.now(); if (now - (this.said || 0) > 1000) { this.said = now; this.tell(true); } }
  end() { if (this.busy || this.todo.length) return; for (const [name, l] of this.dirty) memory.write(name, l); this.dirty.clear(); this.show(); }

  file(s) { const f = this.all.get(s.file.folder); return f?.source && f.files.get(s.file.path) ? f.files.get(s.file.path).open() : Promise.reject(Object.assign(new Error('closed'), { closed: true })); }
  /** what a loop has to be here belongs to the song: with another tempo it is made anew */
  mark(s) { const p = this.app.project; return s.kind === 'loop' ? `${p.bpm} ${p.key}` : 'as it is'; }
  ready(s) { return s.made === this.mark(s); }
  /** the bytes are lent to the engine for hearing: nothing is stored or sent before a sound is used */
  prepare(s) {
    if (this.ready(s)) return Promise.resolve(s); const mark = this.mark(s); if (s.making?.mark === mark) return s.making.job; const job = (async () => {
      const file = await this.file(s), c = await cooked(file, { name: telling(s.file.path), about: s.about }), fitted = c.about.kind === 'loop' && await hearsLoop(this.app, c, s), about = { ...c.about, ...(fitted?.about || {}) }, bytes = wav(fitted?.channels || c.channels, fitted?.rate || c.rate, 16).buffer, src = await blobs.lend(bytes);
      const made = soundOf({ ...about, src, name: s.file.path.split('/').at(-1), level: levelOf(about.kind, about.f) }); Object.assign(s, { kind: about.kind, voice: made.voice, scale: made.scale, samples: made.samples, beats: made.beats, about: c.about, guess: false, f: { ...about.f, db: Math.round((about.f.db + 20 * Math.log10(made.voice.layers[0].amp)) * 10) / 10 }, made: mark }); this.lent = [...this.lent.filter(x => x.s !== s), { s, src }]; while (this.lent.length > LENT) { const old = this.lent.shift(); old.s.made = null; if (!this.lent.some(x => x.src === old.src)) blobs.back(old.src); } return s;
    })(); s.making = { mark, job }; job.finally(() => { if (s.making?.job === job) s.making = null; }).catch(() => {}); return job;
  }
  /** the person's file for a path that another program wrote down: the same name, and most of its folders the same, counted from the file */
  find(path) { const l = [...this.items.values()].map(s => [s, alike(path, `${s.file.folder}/${s.file.path}`)]).filter(e => e[1] > 0); return l.length ? l.reduce((a, b) => b[1] > a[1] ? b : a)[0] : null; }
  /** used: from now on it is one of the person's own sounds */
  async own(s) { const file = await this.file(s), { added, failed } = await addFiles([new File([file], s.file.path.split('/').at(-1), { type: file.type })], () => {}, new Set(), { name: telling(s.file.path), about: s.about }); if (!added.length) throw new Error(failed[0]?.why || 'it could not be read'); return get(added[0].id); }
}
