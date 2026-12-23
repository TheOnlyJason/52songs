// Where takes are kept: the open one in the browser's quick store (written at once, also when the page is closed), all of them in a database of the browser.
// A take is kept whole: the song before as it is saved elsewhere, too, and of every version only what is different from it.
import { checked, pack, prepare } from '../model.js';
import { alike } from './diff.js';

const LISTS = ['tracks', 'patterns', 'clips'], has = (o, k) => Object.hasOwn(o, k);
/** b as its difference from a, both as in the page; made for JSON */
export function squeeze(a, b) {
  const p = pack(b), was = pack(a), out = { set: {}, gone: Object.keys(was).filter(k => !has(p, k)), lists: {} };
  for (const k in p) {
    if (!LISTS.includes(k)) { if (!alike(p[k], was[k])) out.set[k] = p[k]; continue; } if (a[k] === b[k]) continue;
    const old = new Map(was[k].map((o, i) => [o.id, [o, a[k][i]]])), items = p[k].filter((o, i) => { const w = old.get(o.id); return !w || (w[1] !== b[k][i] && !alike(w[0], o)); }); out.lists[k] = { ids: p[k].map(o => o.id), items };
  }
  return out;
}
/** the other way round; parts that did not change are shared with a. Throws when it makes no sense */
export function unsqueeze(a, d) {
  const was = pack(a), p = { ...was, ...d.set }, same = {}; for (const k of d.gone) delete p[k];
  for (const k in d.lists) { const old = new Map(was[k].map(o => [o.id, o])), now = new Map(d.lists[k].items.map(o => [o.id, o])); same[k] = new Set(d.lists[k].ids.filter(id => !now.has(id))); p[k] = d.lists[k].ids.map(id => now.get(id) || old.get(id)); }
  const q = prepare(checked(p)); for (const k of LISTS) { if (!d.lists[k]) q[k] = a[k]; else { const mine = new Map(a[k].map(o => [o.id, o])); q[k] = q[k].map(o => same[k].has(o.id) ? mine.get(o.id) : o); } } return q;
}
/** a take without the page's objects, and back. projects: [before, version 1, ...], as they are now and as they came */
export function freeze(take) { const { projects, came, ...about } = take, [a] = came; return { ...about, v: 1, before: pack(a), came: came.slice(1).map(p => squeeze(a, p)), now: projects.map((p, i) => p === came[i] ? 0 : squeeze(a, p)) }; }
export function thaw(row) {
  if (row?.v !== 1) throw new Error('not a take'); const { before, came, now, v, ...about } = row, a = prepare(checked(before)), all = [a, ...came.map(d => unsqueeze(a, d))]; return { ...about, came: all, projects: now.map((d, i) => d ? unsqueeze(a, d) : all[i]) };
}

const KEY = w => `52songs-studio/w${w}/take`;
/** the take that is open in this song */
export const opened = {
  get(week) { try { return JSON.parse(localStorage.getItem(KEY(week))); } catch { return null; } },
  set(week, row) { try { if (row) localStorage.setItem(KEY(week), JSON.stringify(row)); else localStorage.removeItem(KEY(week)); return true; } catch { return false; } },
};
let db; const open = () => db ||= new Promise((ok, no) => { try { const r = indexedDB.open('52songs-takes', 1); r.onupgradeneeded = () => r.result.createObjectStore('takes'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); } catch (e) { no(e); } });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('takes', mode), r = fn(t.objectStore('takes')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const range = week => IDBKeyRange.bound(`${week}/`, `${week}/\uffff`);
/** all takes of a song, in this browser */
export const shelf = {
  put: (week, id, row) => run('readwrite', s => s.put(row, `${week}/${id}`)).then(() => true, () => false),
  all: week => run('readonly', s => s.getAll(range(week))).catch(() => []),
  drop: (week, id) => run('readwrite', s => s.delete(`${week}/${id}`)).catch(() => {}),
};
