// A small world for the code that saves: virtual time, one database, devices with their storage, and windows, each a realm of its own with the page's real modules. Needs node --experimental-vm-modules
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { TextEncoder as TE, TextDecoder as TD } from 'node:util';
import { webcrypto } from 'node:crypto';
import { PAGE, SRC, small } from './page.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname) + '/', MAIN = `${SRC}main.js#small`, songs = new Map(['01', '12'].map(k => [k, JSON.stringify(small(k))]));
const texts = new Map([[MAIN, PAGE]]), read = f => { if (!texts.has(f)) texts.set(f, fs.readFileSync(f, 'utf8')); return texts.get(f); };
const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class World {
  constructor(seed = 1) { this.now = 1.8e12; this.timers = []; this.n = 0; this.random = rng(seed); this.server = new Server(this); this.windows = []; this.log = []; }
  after(ms, fn, win = null) { const t = { id: ++this.n, at: this.now + Math.max(ms || 0, 0), fn, win }; this.timers.push(t); return t.id; }
  clear(id) { this.timers = this.timers.filter(t => t.id !== id); }
  async run(ms) {
    const until = this.now + ms; await settle(3);
    for (;;) { let next = null; for (const t of this.timers) if (t.at <= until && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t; if (!next) break; this.timers.splice(this.timers.indexOf(next), 1); this.now = Math.max(this.now, next.at); if (next.win?.dead) continue; next.fn(); await settle(3); }
    this.now = until; await settle(2);
  }
  note(...a) { this.log.push(`${((this.now - 1.8e12) / 1000).toFixed(2)} ${a.join(' ')}`); }
}

/** the database of the page: every device has a line to it that can be 'ok', 'silent' (no answer; what was sent is lost), 'late' (no answer, but writes arrive once the line is back), 'refuse', 'full', 'shut' (writes come back with an error) */
class Server {
  constructor(w) { this.w = w; this.docs = new Map(); this.subs = []; this.writes = 0; this.history = []; }
  put(path, text, by = '') { const was = this.docs.get(path); this.w.note(by, `  >> ${path} at ${(JSON.parse(text).at - 1.8e12) / 1000}${was ? ` over ${(JSON.parse(was).at - 1.8e12) / 1000}` : ''}`); this.docs.set(path, text); this.writes++; this.history.push([this.w.now, path, text]); for (const s of [...this.subs]) if (s.path === path) s.tell(); }
}
export class Device {
  constructor(w, name) { Object.assign(this, { w, name, line: 'ok', store: new Map(), room: Infinity, dbs: new Map(), held: [], blocked: false, aside: new Set() }); }
  lat() { return 20 + this.w.random() * 200; }
  setLine(mode) { this.line = mode; if (mode !== 'silent' && mode !== 'late') { const h = this.held.splice(0); for (const f of h) this.w.after(this.lat(), f); } }
}
const snapOf = (win, path, text, more = {}) => { const o = win.ctx.__object(); o.id = path.split('/').pop(); o.exists = text !== undefined; o.data = () => text === undefined ? undefined : win.ctx.__parse(text); o.metadata = { fromCache: false, hasPendingWrites: false, ...more }; return o; };
function database(win) {
  const { device: d, w } = win, { server } = w;
  const doc = path => ({ path, id: path.split('/').pop(),
    onSnapshot(next, lost) { const s = { path, first: true, off: false, fail: () => { s.off = true; server.subs = server.subs.filter(x => x !== s); w.after(1, () => lost?.(win.ctx.__fail('unavailable')), win); }, tell: () => w.after(d.lat(), () => { if (s.off) return; if (d.line === 'silent' || d.line === 'late') { d.held.push(() => s.tell()); return; } const t = server.docs.get(path); if (!s.first && t === s.last) return; s.first = false; s.last = t; next(snapOf(win, path, t)); }, win) }; server.subs.push(s); w.after(5, () => !s.off && next(snapOf(win, path, undefined, { fromCache: true })), win); s.tell(); return () => { s.off = true; server.subs = server.subs.filter(x => x !== s); }; },
    async set(data) {
      const text = win.ctx.__text(data); if (text.length > 262144) { await win.wait(d.lat()); throw win.ctx.__fail('invalid_argument'); }
      return new Promise((ok, no) => { const go = () => w.after(d.lat(), () => { if (d.line === 'silent') return; d.tried = (d.tried || 0) + 1; if (d.line === 'late') { d.held.push(() => { if (!win.dead) go(); }); return; } const code = { refuse: 'invalid_argument', full: 'quota_exceeded', shut: 'revoked' }[d.line]; if (code) return void w.after(d.lat(), () => no(win.ctx.__fail(code)), win); server.put(path, text, win.name); w.after(d.lat(), () => { if (d.line === 'ok') ok(); else d.held.push(ok); }, win); }); go(); });   // what is on its way arrives, also when its window is closed meanwhile
    },
    async delete() { await win.wait(d.lat()); server.docs.delete(path); },
    get() { return new Promise(ok => { const go = () => w.after(d.lat(), () => { if (d.line === 'silent' || d.line === 'late') { d.held.push(go); return; } ok(snapOf(win, path, server.docs.get(path))); }, win); go(); }); } });
  const collection = path => ({ path, get() { return new Promise(ok => { const go = () => w.after(d.lat(), () => { if (d.line === 'silent' || d.line === 'late') { d.held.push(go); return; } const n = path.split('/').length + 1, docs = [...server.docs.keys()].filter(k => k.startsWith(`${path}/`) && k.split('/').length === n).map(k => snapOf(win, k, server.docs.get(k))); ok({ docs, size: docs.length, metadata: { fromCache: false } }); }, win); go(); }); } });
  return { doc, collection };
}
function idb(win) {
  const { device: d, w } = win, inside = (k, r) => r === undefined || r === null || (r.__range ? k >= r.lo && k <= r.hi : k === r);
  const request = () => ({ result: undefined, onsuccess: null, onerror: null });
  return { open(name) {
    const r = request(); w.after(1 + w.random() * 3, () => {
      if (d.noIdb) { r.error = new Error('blocked'); r.onerror?.(); return; } const fresh = !d.dbs.has(name); if (fresh) d.dbs.set(name, new Map()); const db = d.dbs.get(name);
      r.result = { objectStoreNames: [...db.keys()], createObjectStore: (s, o = {}) => { db.set(s, { key: o.keyPath, rows: new Map() }); return {}; },
        transaction(s, mode) {
          const t = { error: null, oncomplete: null, onerror: null, onabort: null }, todo = [], store = db.get(s); const add = fn => { const q = request(); todo.push(() => { q.result = fn(); q.onsuccess?.({ target: q }); }); return q; };
          t.objectStore = () => ({ name: s, put: (v, k) => { const text = win.ctx.__text(v); return add(() => { store.rows.set(store.key ? v[store.key] : k, text); }); }, get: k => add(() => store.rows.has(k) ? win.ctx.__parse(store.rows.get(k)) : undefined), getKey: k => add(() => store.rows.has(k) ? k : undefined), getAll: x => add(() => [...store.rows.keys()].filter(k => inside(k, x)).sort().map(k => win.ctx.__parse(store.rows.get(k)))), getAllKeys: x => add(() => [...store.rows.keys()].filter(k => inside(k, x)).sort()), delete: x => add(() => { for (const k of [...store.rows.keys()]) if (inside(k, x)) store.rows.delete(k); }), clear: () => add(() => store.rows.clear()) });
          w.after(1 + w.random() * 4, () => { if (win.dead && w.random() < 0.5) return; for (let i = 0; i < todo.length; i++) todo[i](); if (!win.dead) t.oncomplete?.(); });   // a window that closes: what it wrote last may or may not arrive
          return t;
        } };
      if (fresh) r.onupgradeneeded?.({ target: r }); r.onsuccess?.({ target: r });
    }, win); return r;
  } };
}

export class Window {
  constructor(device, { db = true, outside = false } = {}) { Object.assign(this, { outside, device, w: device.w, dead: false, hidden: false, listeners: new Map(), docListeners: new Map(), said: [], errors: [], asked: [], modules: new Map(), db }); this.w.windows.push(this); }
  wait(ms) { return new Promise(r => this.w.after(ms, r, this)); }
  fire(type, more = {}, on = this.listeners) { for (const f of [...on.get(type) || []]) { try { f({ type, preventDefault() {}, ...more }); } catch (e) { this.errors.push(e.stack || String(e)); } } }
  async open(hash = '', was = null) {
    const { w, device: d } = this, win = this, listen = map => ({ add: (t, f) => { if (!map.has(t)) map.set(t, new Set()); map.get(t).add(f); }, remove: (t, f) => map.get(t)?.delete(f) }), a = listen(this.listeners), b = listen(this.docListeners);
    const storage = { getItem: k => { if (d.blocked) throw new Error('blocked'); return d.store.has(k) ? d.store.get(k) : null; }, setItem: (k, v) => { if (d.blocked) throw new Error('blocked'); v = String(v); let n = k.length + v.length; for (const [q, x] of d.store) if (q !== k) n += q.length + x.length; if (n > d.room) throw Object.assign(new Error('no room'), { name: 'QuotaExceededError' }); const was = d.store.get(k); d.store.set(k, v); if (/\/before$/.test(k)) for (const o of JSON.parse(v)) d.aside.add(o.project); for (const o of w.windows) if (o !== win && o.device === d && !o.dead && was !== v) w.after(2, () => o.fire('storage', { key: k, oldValue: was ?? null, newValue: v }), o); }, removeItem: k => { d.store.delete(k); } };
    const local = new Proxy(storage, { get: (t, k) => t[k] ?? (typeof k === 'string' && d.store.has(k) ? d.store.get(k) : undefined), ownKeys: () => { if (d.blocked) throw new Error('blocked'); return [...d.store.keys(), ...Object.keys(storage)]; }, getOwnPropertyDescriptor: (t, k) => d.store.has(k) ? { configurable: true, enumerable: true, value: d.store.get(k) } : k in storage ? { configurable: true, enumerable: false, writable: true, value: storage[k] } : undefined });
    const el = () => { const f = function () {}; return new Proxy(f, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k in t ? t[k] : k === 'children' || k === 'childNodes' ? [] : k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? { setProperty() {} } : k === 'dataset' ? {} : k === 'querySelectorAll' ? () => [] : typeof k === 'string' && /^(offset|client|scroll)(Width|Height|Top|Left)$/.test(k) ? 0 : el(), set: (t, k, v) => { t[k] = v; return true; }, apply: () => el() }); };
    const document = { get hidden() { return win.hidden; }, addEventListener: b.add, removeEventListener: b.remove, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => el(), body: el(), head: el(), documentElement: el(), activeElement: null, fonts: { load: async () => {}, addEventListener() {} } };
    const ctx = this.ctx = vm.createContext({ document, localStorage: local, sessionStorage: local, indexedDB: idb(this), IDBKeyRange: { bound: (lo, hi) => ({ __range: 1, lo, hi }) }, addEventListener: a.add, removeEventListener: a.remove, dispatchEvent: e => this.fire(e.type, e), setTimeout: (f, ms, ...x) => w.after(ms, () => { try { const r = f(...x); r?.catch?.(e => this.errors.push(e?.stack || String(e))); } catch (e) { this.errors.push(e.stack || String(e)); } }, this), clearTimeout: id => w.clear(id), setInterval: () => 0, clearInterval() {}, requestAnimationFrame: f => w.after(16, f, this), cancelAnimationFrame: id => w.clear(id), queueMicrotask, structuredClone, TextEncoder: TE, TextDecoder: TD, crypto: webcrypto, performance: { now: () => w.now - 1.8e12 }, matchMedia: () => ({ matches: false, addEventListener() {} }), navigator: { userAgent: 'x', platform: 'x', language: 'en' }, location: { hash, href: 'http://x/' }, history: { replaceState: (x, y, h) => { ctx.location.hash = h || ''; } }, ResizeObserver: class { observe() {} }, URL, AbortController, AbortSignal, Event: class { constructor(type) { this.type = type; } }, console: { log() {}, warn: (...x) => this.said.push(`warn ${x.join(' ')}`), error: (...x) => this.errors.push(x.map(q => q?.stack || String(q)).join(' ')), info() {} }, __win: this, __now: () => { w.now += 0.4; return Math.floor(w.now); }, __random: () => w.random(), __files: { index: JSON.stringify([{ week: '01', title: 'Day One (Again)', bpm: 168 }, { week: '12', title: 'Twelve', bpm: 52 }]), song: k => songs.get(k) } });
    vm.runInContext(`globalThis.window = globalThis; { const R = Date; globalThis.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(__now()); } static now() { return __now(); } }; Math.random = () => __random(); } globalThis.__parse = t => JSON.parse(t); globalThis.__text = o => JSON.stringify(o); globalThis.__object = () => ({}); globalThis.__fail = code => ({ code, message: code });`, ctx);
    if (this.db) ctx.claude = { use: async name => { await this.wait(20); return name === 'db' ? database(this) : name === 'user' ? this.outside ? { can: async () => null, canEdit: async () => false, id: async () => null } : { can: async () => true, id: async () => 'me' } : null; } };
    ctx.fetch = async url => { await this.wait(d.slow ?? (10 + w.random() * 60)); if (d.noPage) throw new Error('offline'); const m = /songs\/(?:w(\w+)|index)\.json/.exec(url); return { ok: true, json: async () => ctx.__parse(m[1] ? ctx.__files.song(m[1]) : ctx.__files.index) }; };
    const link = async (spec, from) => { const file = path.resolve(path.dirname(from), spec); return this.module(/\/src\/ui\.js$/.test(file) ? `${HERE}ui.js` : /takes\/(bar|marks|list)\.js$/.test(file) ? `${HERE}none.js` : file); };
    this.module = async file => { if (!this.modules.has(file)) this.modules.set(file, new vm.SourceTextModule(read(file), { context: ctx, identifier: file, initializeImportMeta: m => { m.url = `file://${file}`; }, importModuleDynamically: async (s, from) => { const m = await link(s, from.identifier); if (m.status === 'unlinked') await m.link((x, y) => link(x, y.identifier)); if (m.status === 'linked') await m.evaluate(); return m; } })); return this.modules.get(file); };
    const main = await this.module(MAIN); await main.link((s, from) => link(s, from.identifier)); await main.evaluate(); this.app = ctx.studio; this.M = main.namespace.M; this.main = main.namespace; this.main.begin(was);
    return this;
  }
  get dialog() { return this.ctx.__dialog; }
  /** the tab goes to the background, or comes back */
  hide(on = true) { this.hidden = on; this.fire('visibilitychange', {}, this.docListeners); if (!on) this.fire('focus'); }
  /** clean: the page hears of it. Otherwise it is gone at once (a crash) */
  close(clean = true) { if (this.dead) return; if (clean) { this.hidden = true; this.fire('visibilitychange', {}, this.docListeners); this.fire('pagehide'); } this.dead = true; this.w.server.subs = this.w.server.subs.filter(s => !s.win || s.win !== this); }
}
