// Sounds of the person's own: recordings, dropped files, split songs. Kept in this browser (IndexedDB); a project names them as samples[name].src = 'own:<id>'.
const mem = new Map(); let db;
const open = () => db ||= new Promise((ok, no) => { try { const r = indexedDB.open('52songs-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); } catch (e) { no(e); } });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('blobs', mode), r = fn(t.objectStore('blobs')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const key = src => src.replace(/^own:/, '');
export const blobs = {
  /** bytes: ArrayBuffer of a file every browser reads (WAV or FLAC). about: {name, seconds, rate, channels, peaks?, ...}. Resolves with its name, 'own:<id>'; the same bytes get the same name */
  async put(bytes, about = {}) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), id = [...h.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join(''), row = { bytes, about, at: Date.now() }; mem.set(id, row);
    try { await run('readwrite', s => s.put(row, id)); } catch { /* a private window: kept until the page is closed */ } return `own:${id}`;
  },
  async row(src) { const id = key(src); if (mem.has(id)) return mem.get(id); const r = await run('readonly', s => s.get(id)).catch(() => null); if (r) mem.set(id, r); return r || null; },
  /** the bytes, or null when this device does not have them */
  async get(src) { return (await this.row(src))?.bytes || null; },
  async about(src) { return (await this.row(src))?.about || null; },
  async list() { const ids = await run('readonly', s => s.getAllKeys()).catch(() => [...mem.keys()]); return Promise.all(ids.map(async id => ({ src: `own:${id}`, ...(await this.about(id)) }))); },
  async drop(src) { mem.delete(key(src)); await run('readwrite', s => s.delete(key(src))).catch(() => {}); },
};
