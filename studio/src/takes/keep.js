import { checked, pack, prepare } from '../model.js';
import { alike } from './diff.js';

const LISTS = ['tracks', 'patterns', 'clips'], has = (o, k) => Object.hasOwn(o, k);
export function squeeze(a, b) {
  const p = pack(b), was = pack(a), out = { set: {}, gone: Object.keys(was).filter(k => !has(p, k)), lists: {} };
  for (const k in p) {
    if (!LISTS.includes(k)) { if (!alike(p[k], was[k])) out.set[k] = p[k]; continue; } if (a[k] === b[k]) continue;
    const old = new Map(was[k].map((o, i) => [o.id, [o, a[k][i]]])), items = p[k].filter((o, i) => { const w = old.get(o.id); return !w || (w[1] !== b[k][i] && !alike(w[0], o)); }); out.lists[k] = { ids: p[k].map(o => o.id), items };
  }
  return out;
}
export function unsqueeze(a, d) {
  const was = pack(a), p = { ...was, ...d.set }, same = {}; for (const k of d.gone) delete p[k];
  for (const k in d.lists) { const old = new Map(was[k].map(o => [o.id, o])), now = new Map(d.lists[k].items.map(o => [o.id, o])); same[k] = new Set(d.lists[k].ids.filter(id => !now.has(id))); p[k] = d.lists[k].ids.map(id => now.get(id) || old.get(id)); }
  const q = prepare(checked(p)); for (const k of LISTS) { if (!d.lists[k]) q[k] = a[k]; else { const mine = new Map(a[k].map(o => [o.id, o])); q[k] = q[k].map(o => same[k].has(o.id) ? mine.get(o.id) : o); } } return q;
}
export function freeze(take) { const { projects, came, pairs = [], ears, ...about } = take, [a] = came; return { ...about, v: 1, ...(ears ? { ears: ears.map(c => c && { ...c, steps: c.steps.map(p => squeeze(a, p)) }) } : {}), pairs: pairs.map(o => Object.fromEntries(Object.entries(o).map(([id, l]) => [id, l.map(p => squeeze(a, p))]))), before: pack(a), came: came.slice(1).map(p => squeeze(a, p)), now: projects.map((p, i) => p === came[i] ? 0 : squeeze(a, p)) }; }
export function thaw(row, whole) {
  if (row?.v !== 1) throw new Error('not a take'); const { before, came, now, v, pairs = [], ears, ...about } = row, a = whole || prepare(checked(before)), all = [a, ...came.map(d => unsqueeze(a, d))]; return { ...about, came: all, ...(ears ? { ears: ears.map(c => c && { ...c, steps: c.steps.map(d => unsqueeze(a, d)) }) } : {}), pairs: came.map((_, i) => Object.fromEntries(Object.entries(pairs[i] || {}).map(([id, l]) => [id, l.map(d => unsqueeze(a, d))]))), projects: now.map((d, i) => d ? unsqueeze(a, d) : all[i]) };
}

const KEY = w => `52songs-studio/w${w}/take/`, SONG = w => `52songs-studio/w${w}`, json = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
// one key for each take: another window can have an open one of its own
export const opened = {
  all(week) { try { return Object.keys(localStorage).filter(k => k.startsWith(KEY(week))).map(k => { const r = json(k); if (r?.id && k === KEY(week) + r.id) return r; localStorage.removeItem(k); return null; }).filter(Boolean).sort((a, b) => b.saved - a.saved); } catch { return []; } },
  // without room the older copy goes, too: read later, it would undo work
  set(week, id, row) { try { localStorage.setItem(KEY(week) + id, JSON.stringify(row)); return true; } catch { this.drop(week, id); return false; } },
  drop(week, id) { try { localStorage.removeItem(KEY(week) + id); } catch { /* no store */ } },
  song: week => json(SONG(week))?.at || 0,
};
let db; const open = () => db ||= new Promise((ok, no) => { try { const r = indexedDB.open('52songs-takes', 1); r.onupgradeneeded = () => r.result.createObjectStore('takes'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); } catch (e) { no(e); } });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('takes', mode), r = fn(t.objectStore('takes')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const range = week => IDBKeyRange.bound(`${week}/`, `${week}/\uffff`);
export const shelf = {
  put: (week, id, row) => run('readwrite', s => s.put(row, `${week}/${id}`)).then(() => true, () => false),
  all: week => run('readonly', s => s.getAll(range(week))).catch(() => []),
  get: (week, id) => run('readonly', s => s.get(`${week}/${id}`)).catch(() => null),
  drop: (week, id) => run('readwrite', s => s.delete(`${week}/${id}`)).catch(() => {}),
};
