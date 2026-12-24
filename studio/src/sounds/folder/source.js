// What a folder is to the rest: {name, list(), handle?}. list() gives {path, size, time, open()} one after the other; open() resolves with a File or Blob.
const SOUND = /\.(wav|wave|aif|aiff|flac|mp3|ogg|m4a)$/i, hidden = path => /(^|\/)(\.|__MACOSX\/)/.test(path);
export const isSoundFile = path => SOUND.test(path) && !hidden(path);

export function fromFiles(files) {
  const name = files[0]?.webkitRelativePath?.split('/')[0] || 'My samples';   // taken one by one: a list of thousands spread at once holds the page up for seconds
  return { name, async *list() { for (let i = 0; i < files.length; i++) { const f = files[i], path = (f.webkitRelativePath || f.name).split('/').slice(f.webkitRelativePath ? 1 : 0).join('/'); if (isSoundFile(path)) yield { path, size: f.size, time: f.lastModified, open: async () => f }; } } };
}
/** what a browser gives for a folder that is dropped. Its files are asked for one by one, and a list comes in parts of 100 */
export function fromEntry(dir) {
  const parts = d => { const r = d.createReader(); return async () => new Promise((ok, no) => r.readEntries(ok, no)); }, file = e => new Promise((ok, no) => e.file(ok, no));
  async function* walk(d, at) { const next = parts(d); for (let l; (l = await next()).length;) for (const e of l) { const path = at + e.name; if (e.isDirectory) { if (!hidden(path)) yield* walk(e, `${path}/`); } else if (isSoundFile(path)) { const f = await file(e).catch(() => null); if (f) yield { path, size: f.size, time: f.lastModified, open: () => file(e) }; } } }
  return { name: dir.name, list: () => walk(dir, '') };
}
/** a folder the browser may open again on the next visit */
export function fromHandle(handle) {
  async function* walk(d, at) { for await (const e of d.values()) { const path = at + e.name; if (e.kind === 'directory') { if (!hidden(path)) yield* walk(e, `${path}/`); } else if (isSoundFile(path)) { const f = await e.getFile().catch(() => null); if (f) yield { path, size: f.size, time: f.lastModified, open: () => e.getFile() }; } } }
  return { name: handle.name, handle, list: () => walk(handle, '') };
}
/** has to be called at once in the drop itself: afterwards the browser empties what was dropped */
export function dropped(transfer) {
  const items = [...transfer.items || []].filter(i => i.kind === 'file'), entries = items.map(i => i.webkitGetAsEntry?.()), handles = items.map((i, k) => entries[k]?.isDirectory && i.getAsFileSystemHandle ? i.getAsFileSystemHandle().catch(() => null) : null);
  return entries.some(e => e?.isDirectory) ? Promise.all(entries.map(async (e, k) => { if (!e?.isDirectory) return null; const h = await handles[k]; return h?.kind === 'directory' ? fromHandle(h) : fromEntry(e); })).then(l => l.filter(Boolean)) : null;
}
