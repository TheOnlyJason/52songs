const MOST = 20;
let db; const open = () => db ||= new Promise((ok, no) => { try { const r = indexedDB.open('52songs-jams', 1); r.onupgradeneeded = () => r.result.createObjectStore('jams', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); } catch (e) { no(e); } });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('jams', mode), r = fn(t.objectStore('jams')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const sound = x => x && typeof x.id === 'string' && typeof x.name === 'string' && x.c?.bpm > 0 && Array.isArray(x.c.you) && Array.isArray(x.c.band) && Array.isArray(x.c.moves) && Array.isArray(x.c.marks);
export class Reel {
  constructor() { this.list = []; this.loose = false; this.listeners = new Set(); this.ready = run('readonly', s => s.getAll()).then(l => { const have = new Set(this.list.map(x => x.id)); this.list = [...l.filter(x => sound(x) && !have.has(x.id)), ...this.list].sort((a, b) => a.at - b.at); this.tell(); }, () => { this.loose = true; }); }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  tell() { for (const fn of this.listeners) fn(); }
  make() { const at = Date.now(), n = Math.max(0, ...this.list.map(x => +/^Jam (\d+)$/.exec(x.name)?.[1] || 0)) + 1; return { id: `${at.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, at, name: `Jam ${n}` }; }
  add(x) {
    this.list = [...this.list.filter(y => y.id !== x.id), x]; const old = this.list.splice(0, Math.max(0, this.list.length - MOST)); this.tell(); return this.write(x, old);
  }
  /** a jam still going on is written now and then, so that a reload in the middle does not lose it */
  write(x, old = []) { return run('readwrite', s => { s.put(x); for (const y of old) s.delete(y.id); }).then(() => { this.loose = false; }, () => { this.loose = true; }); }
}
