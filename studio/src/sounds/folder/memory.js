const open = () => new Promise((ok, no) => { try { const r = indexedDB.open('52songs-samples', 1); r.onupgradeneeded = () => { r.result.createObjectStore('folders'); r.result.createObjectStore('sounds'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); } catch (e) { no(e); } });
let db; const run = async (store, mode, fn) => { const d = await (db ||= open()); return new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const within = folder => IDBKeyRange.bound(`${folder}\n`, `${folder}\n\uffff`), quiet = p => p.catch(() => null);
/** what is known about the files of a folder, never the files. Without storage it lasts as long as the page is open */
export const memory = {
  async folders() { const names = await quiet(run('folders', 'readonly', s => s.getAllKeys())), all = await quiet(run('folders', 'readonly', s => s.getAll())); return (names || []).map((name, i) => ({ name, ...all[i] })); },
  sounds: async folder => await quiet(run('sounds', 'readonly', s => s.getAll(within(folder)))) || [],
  async keep(name, handle) { return await quiet(run('folders', 'readwrite', s => s.put({ at: Date.now(), ...(handle ? { handle } : {}) }, name)).then(() => true)) || await quiet(run('folders', 'readwrite', s => s.put({ at: Date.now() }, name)).then(() => true)) || false; },
  write: (folder, list) => quiet(run('sounds', 'readwrite', s => { for (const x of list) s.put(x, `${folder}\n${x.path}`); })),
  forget: (folder, paths) => quiet(run('sounds', 'readwrite', s => { for (const p of paths) s.delete(`${folder}\n${p}`); })),
  async drop(folder) { await quiet(run('sounds', 'readwrite', s => s.delete(within(folder)))); await quiet(run('folders', 'readwrite', s => s.delete(folder))); },
};
