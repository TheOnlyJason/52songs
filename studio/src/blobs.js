// They live in this browser (IndexedDB) and, once record/keep.js has sent them there, with the page: files of the page (`assets`), found through the
// document recordings/<id> of its database. A sound that this browser lacks is fetched from there, whoever asks for it.
const mem = new Map(); let db;   // mem: only what the browser would not keep
const open = () => db ||= new Promise((ok, no) => { try { const r = indexedDB.open('52songs-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); } catch (e) { no(e); } });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('blobs', mode), r = fn(t.objectStore('blobs')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const key = src => src.replace(/^own:/, ''), note = id => `about:${id}`, coming = new Map(), late = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('no answer')), ms))]);
const PART = 9e6, WAIT = 12000, LONG = 240000;   // bytes of sound in one file of the page: as text it is a third longer, and 32 MB are allowed
const text = part => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([part])); });
const raw = async s => { const b = atob(s), out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; };
let base, after = Promise.resolve(); const pages = () => base ||= Promise.resolve(window.claude?.use?.('db')).catch(() => null).then(d => d || null), paper = async src => (await late(pages(), WAIT))?.doc(`recordings/${key(src)}`);

const nameOf = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join('');

export const blobs = {
  /** what a link brings along: id -> what the page knows about that sound. guest: somebody who was sent one, and gets no other */
  given: new Map(), guest: false, after(p) { after = Promise.all([after, p]); },
  named: async bytes => `own:${await nameOf(bytes)}`,
  /** bytes: ArrayBuffer of a file every browser reads (WAV or FLAC). about: {name, seconds, rate, channels, ...}. Resolves with its name, 'own:<id>'; the same bytes get the same name */
  async put(bytes, about = {}) { const id = await nameOf(bytes), was = await this.about(`own:${id}`); const { draft, week, lent, ...all } = { ...was, ...about }, spare = about.draft && (!was || was.draft);   // the same bytes as a sound of one's own: never one that may go
    await this.lay(id, bytes, { ...all, ...(spare ? { draft, week } : {}), at: was?.at || Date.now() }); return `own:${id}`; },
  /** the sound and what is known about it lie apart, so that a list does not have to read every sound */
  async lay(id, bytes, about) { about = { ...about, size: bytes.byteLength }; try { await run('readwrite', s => { s.put(bytes, id); s.put(about, note(id)); }); mem.delete(id); } catch { mem.set(id, { bytes, about }); /* a private window, or no room: kept until the page is closed */ } },
  /** a sound that is only heard so far: in memory, stored nowhere, sent nowhere */
  async lend(bytes) { const id = await nameOf(bytes); if (!await this.here(`own:${id}`)) mem.set(id, { bytes, about: { lent: 1 } }); return `own:${id}`; },
  back(src) { const id = key(src); if (mem.get(id)?.about.lent) mem.delete(id); },
  /** a guest makes a copy of their own: its sounds go with it, also those still on their way. False: the page did not answer */
  async hold(src) { const id = key(src), there = await this.get(src), x = mem.get(id); if (x?.about.lent) { const { lent, ...about } = x.about; await this.lay(id, x.bytes, { ...about, name: 'Recording', at: Date.now() }); } return there !== undefined; },
  async row(src) { const id = key(src); if (mem.has(id)) return mem.get(id).bytes; return await run('readonly', s => s.get(id)).catch(() => null) || null; },
  async here(src) { const id = key(src); return mem.has(id) || Boolean(await run('readonly', s => s.getKey(id)).catch(() => null)); },
  /** kept only as long as the page is open */
  loose(src) { const x = mem.get(key(src)); return Boolean(x && !x.about.lent); },
  /** the bytes: from this browser, else from the page; null when neither has them, undefined when the page did not answer */
  async get(src) { return await this.row(src) || this.fetch(src); },
  async about(src) { const id = key(src); return mem.get(id)?.about || await run('readonly', s => s.get(note(id))).catch(() => null) || null; },
  async note(src, more) { const id = key(src); if (mem.has(id)) Object.assign(mem.get(id).about, more); else if (await this.here(src)) await run('readwrite', s => { const r = s.get(note(id)); r.onsuccess = () => s.put({ ...r.result, ...more }, note(id)); }).catch(() => {}); },
  async list() { const ids = await run('readonly', s => s.getAllKeys()).catch(() => []); return Promise.all([...new Set([...ids.filter(k => !String(k).startsWith('about:')), ...[...mem].filter(([, x]) => !x.about.lent).map(([id]) => id)])].map(async id => ({ ...await this.about(id), src: `own:${id}`, loose: mem.has(id) }))); },
  async drop(src) { const id = key(src); mem.delete(id); await run('readwrite', s => { s.delete(id); s.delete(note(id)); }).catch(() => {}); },

  async shelf() { await after; if (this.guest) return []; try { const d = await late(pages(), WAIT), s = d && await late(d.collection('recordings').get(), WAIT); return s ? s.docs.map(x => ({ ...x.data(), src: `own:${x.id}` })) : []; } catch { return []; } },
  async erase(src, assets) { await this.withdraw(src, assets); await this.drop(src); },
  /** away from the page; this browser keeps it */
  async withdraw(src, assets) { const d = await this.online(src); if (d === undefined) throw new Error('no answer'); if (d && assets) await (await paper(src)).delete(); if (assets) for (const p of d?.parts || (await this.about(src))?.sent || []) await assets.delete(p).catch(() => {}); await this.note(src, { sent: [] }); },
  /** what the page knows about a sound that it keeps: {parts, name, seconds, ...}, null when it has none, undefined when it did not answer */
  async online(src) { await after; if (this.given.has(key(src))) return this.given.get(key(src)); if (this.guest) return null; try { const d = await paper(src); if (!d) return null; const s = await late(d.get(), WAIT); return s.exists ? s.data() : s.metadata?.fromCache ? undefined : null; } catch { return undefined; } },
  fetch(src) {
    const id = key(src); if (!coming.has(id)) coming.set(id, (async () => {
      const d = await this.online(src); if (d === undefined) return undefined; if (!d?.parts?.length) return null; const parts = []; for (const p of d.parts) { const r = await fetch(`/_blob/${encodeURIComponent(p)}`, { signal: AbortSignal.timeout(LONG) }); if (r.status === 404) return null; if (!r.ok) return undefined; parts.push(await raw((await r.json()).sound)); }
      const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let k = 0; for (const p of parts) { all.set(p, k); k += p.length; } if (await nameOf(all.buffer) !== id) { console.warn('a recording arrived damaged'); return null; }
      if (this.guest) { mem.set(id, { bytes: all.buffer, about: { seconds: d.seconds, rate: d.rate, channels: d.channels, lent: 1 } }); return all.buffer; }   // nothing of it stays behind in this browser
      await this.lay(id, all.buffer, { name: d.name, ...(d.sound === undefined ? {} : { sound: d.sound }), ...(d.spot ? { spot: d.spot } : {}), ...(d.draft ? { draft: true, week: d.week } : {}), seconds: d.seconds, rate: d.rate, channels: d.channels, at: d.at || Date.now() }); return all.buffer;
    })().catch(() => undefined).finally(() => coming.delete(id))); return coming.get(id);
  },
  /** the bytes as files of the page: their ids. had: those of an earlier try */
  async upload(bytes, assets, { id, had = [], on = () => {} } = {}) {
    id ||= await nameOf(bytes); const of = Math.ceil(bytes.byteLength / PART), parts = [...had];
    for (let i = parts.length; i < of; i++) { const file = new Blob([JSON.stringify({ studio: 'recording', id, part: i + 1, of, sound: await text(bytes.slice(i * PART, (i + 1) * PART)) })], { type: 'application/json' }); parts.push((await late(assets.upload(file, { type: 'application/json' }), LONG)).id); await on(parts, (i + 1) / of); } return parts;
  },
  /** give it to the page. assets: that service of the page; onProgress(0..1). Rejects with the service's own error. What has arrived is noted, so that another try goes on from there */
  async send(src, assets, onProgress = () => {}) {
    const bytes = await this.row(src), d = await paper(src), about = await this.about(src); if (!bytes || !d) throw { code: 'not_granted' }; const size = bytes.byteLength, { name = 'Recording', seconds = 0, rate = 0, channels = 1, at = Date.now(), spot, sound, draft, week } = about || {};
    const parts = await this.upload(bytes, assets, { id: key(src), had: about?.sent, on: async (parts, x) => { await this.note(src, { sent: parts }); onProgress(x); } });
    await late(d.set({ v: 1, ...(sound === undefined ? {} : { sound }), ...(spot ? { spot } : {}), ...(draft ? { draft: true, week } : {}), name, seconds, rate, channels, size, at, parts }), 60000); await this.note(src, { sent: [] });
  },
};
