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
/** a take without the page's objects, and back. projects: [before, version 1, ...], as they are now and as they came; pairs: of every version {piece id: [the song with it, without it]} */
export function freeze(take) { const { projects, came, pairs = [], ...about } = take, [a] = came; return { ...about, v: 1, pairs: pairs.map(o => Object.fromEntries(Object.entries(o).map(([id, l]) => [id, l.map(p => squeeze(a, p))]))), before: pack(a), came: came.slice(1).map(p => squeeze(a, p)), now: projects.map((p, i) => p === came[i] ? 0 : squeeze(a, p)) }; }
export function thaw(row) {
  if (row?.v !== 1) throw new Error('not a take'); const { before, came, now, v, pairs = [], ...about } = row, a = prepare(checked(before)), all = [a, ...came.map(d => unsqueeze(a, d))]; return { ...about, came: all, pairs: came.map((_, i) => Object.fromEntries(Object.entries(pairs[i] || {}).map(([id, l]) => [id, l.map(d => unsqueeze(a, d))]))), projects: now.map((d, i) => d ? unsqueeze(a, d) : all[i]) };
}

const KEY = w => `52songs-studio/w${w}/take/`, SONG = w => `52songs-studio/w${w}`, json = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** the takes that are open in this song, each under its number: another window can have one of its own */
export const opened = {
  /** the newest first */
  all(week) { try { return Object.keys(localStorage).filter(k => k.startsWith(KEY(week))).map(k => { const r = json(k); if (r?.id && k === KEY(week) + r.id) return r; localStorage.removeItem(k); return null; }).filter(Boolean).sort((a, b) => b.saved - a.saved); } catch { return []; } },
  /** false: no room. What was there is older then and goes, too */
  set(week, id, row) { try { localStorage.setItem(KEY(week) + id, JSON.stringify(row)); return true; } catch { this.drop(week, id); return false; } },
  drop(week, id) { try { localStorage.removeItem(KEY(week) + id); } catch { /* no store */ } },
  /** when the song itself was last saved in this browser (store.js) */
  song: week => json(SONG(week))?.at || 0,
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
