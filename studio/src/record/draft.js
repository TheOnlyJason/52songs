/** What is being recorded, on disk every few seconds: a page that is closed or crashes in the middle loses nothing. Apart from the finished recordings (blobs.js), because this is written while they may be read */
const open = () => new Promise((ok, no) => { const r = indexedDB.open('52songs-draft', 1); r.onupgradeneeded = () => r.result.createObjectStore('parts'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
let db; const run = async (mode, fn) => { const d = await (db ||= open().catch(e => { db = null; throw e; })), t = d.transaction('parts', mode), r = fn(t.objectStore('parts')); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const ALIVE = 15000;
const ENDED = '52songs-studio/recorded', EVERY = 32, whole = id => IDBKeyRange.bound(`${id}/`, `${id}0`);

export class Draft {
  constructor(about) { Object.assign(this, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, about, parts: [], n: 0, line: Promise.resolve() }); }
  put(fn) { this.line = this.line.then(() => run('readwrite', fn)).catch(() => {}); return this.line; }
  add(part) { if (this.over) return; this.parts.push(part); if (this.parts.length >= EVERY) this.write(); }
  write() { const { parts, id } = this, key = `${id}/${String(this.n++).padStart(6, '0')}`; this.parts = []; this.put(s => { s.put(parts, key); return s.put({ ...this.about, at: Date.now() }, `about:${id}`); }); }
  drop() { this.over = true; this.parts = []; return Draft.erase(this.id, this.line); }
  /** It is in the song. Erasing takes a moment, and a page closed in that moment must not offer it a second time: said at once, in a place that needs no waiting */
  end() { try { localStorage.setItem(ENDED, this.id); } catch { /* erased all the same */ } return this.drop(); }
  static erase(id, after = Promise.resolve()) { return after.then(() => run('readwrite', s => { s.delete(whole(id)); return s.delete(`about:${id}`); })).catch(() => {}); }
  /** another window may be recording just now: its draft is younger than ALIVE */
  static async left() { let ended = null; try { ended = localStorage.getItem(ENDED); } catch { /* no storage */ } if (ended) await Draft.erase(ended); const keys = await run('readonly', s => s.getAllKeys(IDBKeyRange.bound('about:', 'about;'))).catch(() => []), out = []; for (const k of keys) { const about = await run('readonly', s => s.get(k)); if (Date.now() - about.at > ALIVE) out.push({ id: k.slice(6), about }); else out.young = true; } return out; }
  static parts(id) { return run('readonly', s => s.getAll(whole(id))).then(l => l.flat()); }
}
