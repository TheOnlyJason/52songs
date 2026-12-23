// Sounds of the person's own: recordings, dropped files, split songs. A project names them as samples[name].src = 'own:<id>'.
// They live in this browser (IndexedDB) and, once record/keep.js has sent them there, with the page: files of the page (`assets`), found through the
// document recordings/<id> of its database. A sound that this browser lacks is fetched from there, whoever asks for it.
const mem = new Map(); let db;
const open = () => db ||= new Promise((ok, no) => { try { const r = indexedDB.open('52songs-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); } catch (e) { no(e); } });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('blobs', mode), r = fn(t.objectStore('blobs')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const key = src => src.replace(/^own:/, ''), coming = new Map(), late = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('no answer')), ms))]);
const PART = 9e6, WAIT = 12000;   // bytes of sound in one file of the page: as text it is a third longer, and 32 MB are allowed
const text = part => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([part])); });
const raw = async s => { const b = atob(s), out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; };
let base; const pages = () => base ||= Promise.resolve(window.claude?.use?.('db')).catch(() => null).then(d => d || null), paper = async src => (await late(pages(), WAIT))?.doc(`recordings/${key(src)}`);

export const blobs = {
  /** bytes: ArrayBuffer of a file every browser reads (WAV or FLAC). about: {name, seconds, rate, channels, ...}. Resolves with its name, 'own:<id>'; the same bytes get the same name */
  async put(bytes, about = {}) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), id = [...h.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join(''); await this.lay(id, { bytes, about, at: Date.now() }); return `own:${id}`;
  },
  async lay(id, row) { mem.set(id, row); try { await run('readwrite', s => s.put(row, id)); row.loose = false; } catch { row.loose = true; /* a private window, or no room: kept until the page is closed */ } },
  /** what this browser has of it, or null */
  async row(src) { const id = key(src); if (mem.has(id)) return mem.get(id); const r = await run('readonly', s => s.get(id)).catch(() => null); if (r) mem.set(id, r); return r || null; },
  /** the bytes: from this browser, else from the page; null when neither has them */
  async get(src) { return (await this.row(src))?.bytes || this.fetch(src); },
  async about(src) { return (await this.row(src))?.about || null; },
  /** more to know about a sound that is here (its waveform) */
  async note(src, more) { const r = await this.row(src); if (r) await this.lay(key(src), { ...r, about: { ...r.about, ...more } }); },
  async list() { const ids = await run('readonly', s => s.getAllKeys()).catch(() => [...mem.keys()]); return Promise.all([...new Set([...ids, ...mem.keys()])].map(async id => ({ src: `own:${id}`, at: (await this.row(id))?.at, loose: Boolean(mem.get(id)?.loose), size: mem.get(id)?.bytes?.byteLength, ...(await this.about(id)) }))); },
  async drop(src) { mem.delete(key(src)); await run('readwrite', s => s.delete(key(src))).catch(() => {}); },

  // ---- with the page
  /** everything the page keeps: [{src, name, seconds, size, at}] */
  async shelf() { try { const d = await late(pages(), WAIT), s = d && await late(d.collection('recordings').get(), WAIT); return s ? s.docs.map(x => ({ src: `own:${x.id}`, ...x.data() })) : []; } catch { return []; } },
  /** out of this browser and off the page, for good */
  async erase(src, assets) { const d = await this.online(src); if (d === undefined) throw new Error('no answer'); if (d && assets) { await (await paper(src)).delete(); for (const p of d.parts || []) await assets.delete(p).catch(() => {}); } await this.drop(src); },
  /** what the page knows about a sound that it keeps: {parts, name, seconds, ...}, null when it has none, undefined when it did not answer */
  async online(src) { try { const d = await paper(src); if (!d) return null; const s = await late(d.get(), WAIT); return s.exists ? s.data() : s.metadata?.fromCache ? undefined : null; } catch { return undefined; } },
  fetch(src) {
    const id = key(src); if (!coming.has(id)) coming.set(id, (async () => {
      const d = await this.online(src); if (!d?.parts?.length) return null; const parts = []; for (const p of d.parts) { const r = await fetch(`/_blob/${encodeURIComponent(p)}`); if (!r.ok) return null; parts.push(await raw((await r.json()).sound)); }
      const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let k = 0; for (const p of parts) { all.set(p, k); k += p.length; }
      await this.lay(id, { bytes: all.buffer, about: { name: d.name, seconds: d.seconds, rate: d.rate, channels: d.channels }, at: d.at || Date.now() }); return all.buffer;
    })().catch(() => null).finally(() => coming.delete(id))); return coming.get(id);
  },
  /** give it to the page. assets: that service of the page; onProgress(0..1). Rejects with the service's own error */
  async send(src, assets, onProgress = () => {}) {
    const r = await this.row(src), d = await paper(src); if (!r || !d) throw { code: 'not_granted' }; const size = r.bytes.byteLength, of = Math.ceil(size / PART), parts = [], { name = 'Recording', seconds = 0, rate = 0, channels = 1 } = r.about;
    for (let i = 0; i < of; i++) { const file = new Blob([JSON.stringify({ studio: 'recording', id: key(src), part: i + 1, of, sound: await text(r.bytes.slice(i * PART, (i + 1) * PART)) })], { type: 'application/json' }); parts.push((await assets.upload(file, { type: 'application/json' })).id); onProgress((i + 1) / of); }
    await d.set({ v: 1, name, seconds, rate, channels, size, at: r.at || Date.now(), parts });
  },
};
