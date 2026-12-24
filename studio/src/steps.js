import { checked, isOwn, pack, prepare, same } from './model.js';
import { squeeze, unsqueeze } from './takes/keep.js';

const STEPS = 60, AHEAD = 20, ROOM = 1.5e6, SONGS = 12;   // in characters of JSON
const known = new WeakMap(), apart = (step, next) => { const w = known.get(step); if (w?.next === next) return w.text; const text = JSON.stringify(squeeze(next, step.project)); known.set(step, { next, text }); return text; };
/** the steps on both sides of a project, each as its difference to the one nearer to it: nearest first, until the room is used up */
export function freeze({ project, past, future }) {
  let room = ROOM; const chain = (l, most) => { const out = []; let next = project; for (const s of l.slice(-most).reverse()) { const d = apart(s, next); if ((room -= d.length) < 0) break; out.push({ label: s.label, ...(s.take ? { take: s.take } : {}), ...(s.outside ? { outside: true } : {}), d }); next = s.project; } return out; };
  return { v: 1, past: chain(past, STEPS), future: chain(future, AHEAD) };
}
export function thaw(row, project) {
  const chain = l => { const out = []; let near = project; for (const { label, take, outside, d } of l) { near = unsqueeze(near, JSON.parse(d)); out.unshift({ project: near, label, ...(take ? { take } : {}), ...(outside ? { outside } : {}) }); } return out; };
  return { project, past: chain(row.past), future: chain(row.future) };
}

let db; const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('52songs-steps', 1); r.onupgradeneeded = () => r.result.createObjectStore('steps'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('steps', mode), r = fn(t.objectStore('steps')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };

/** Undo goes on after the page was closed: the last steps of each song stay in this browser, and nowhere else */
export function steps(app) {
  const { model } = app; let due = 0, mine = null, last = null;
  const put = () => {
    clearTimeout(due); due = 0; const line = last; last = null; if (!mine || !line?.project) return; const { original, project } = line;
    const now = isOwn(mine) ? { whole: pack(project) } : squeeze(original, project);   // for a song of one's own `original` is only the song as this visit began
    run('readwrite', s => s.put({ ...freeze(line), src: original.src, now: JSON.stringify(now), at: Date.now() }, mine)).catch(() => {});
  };
  const later = () => { last = { ...model.line, original: model.original }; clearTimeout(due); due = setTimeout(put, 900); };
  // 'replace' is another window's save: the steps are that window's to keep
  model.on(change => { if (change.kind === 'load') { put(); mine = null; } else if (mine && change.kind !== 'replace') later(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && due) put(); }); addEventListener('pagehide', () => { if (due) put(); });
  const prune = async () => { const keys = await run('readonly', s => s.getAllKeys()); if (keys.length <= SONGS) return; const rows = await Promise.all(keys.map(async k => [k, (await run('readonly', s => s.get(k)))?.at || 0])); const old = rows.sort((a, b) => b[1] - a[1]).slice(SONGS); await run('readwrite', s => { for (const [k] of old) s.delete(k); }); };
  /**
   * The kept steps go before those of this visit. An open take has a line of steps for each of its versions, and its own step can stand in the kept list, too.
   * A browser does not always finish writing when the page closes, so the song can be ahead of its list by a change or two: they come back as one step
   */
  const bring = row => {
    const d = JSON.parse(row.now), now = d.whole ? prepare(checked(d.whole)) : unsqueeze(model.original, d), take = app.takes?.open, own = take ? model.past.findIndex(s => s.take === take.id) + 1 : 0, rest = own + (own && model.past[own]?.lump ? 1 : 0);
    const began = model.past[rest]?.project ?? model.project, front = own ? model.past[own - 1].project : began, end = [began, front].find(p => same(p, now)); if (!end && row.src !== model.original.src) return;
    const old = thaw(row, end || now), k = take ? old.past.findIndex(s => s.take === take.id) : -1, inside = k >= 0, last = inside ? old.past[k].project : old.project;
    const before = [...inside ? old.past.slice(0, k) : old.past, ...same(last, front) ? [] : [{ project: last, label: 'last changes', outside: true }]], after = inside && end === began ? old.past.slice(k + 1) : [];
    if (take) take.lines = take.lines.map(l => ({ ...l, past: [...before, ...l.past], depth: l.depth + before.length }));
    const past = own ? [...before, ...model.past.slice(0, own), ...after.length ? after : model.past.slice(own, rest), ...model.past.slice(rest)] : [...before, ...model.past];
    model.swap({ project: model.project, past, future: model.past.length || end !== began ? model.future : old.future, depth: past.length }); app.takes?.mind?.(); app.tell(new Set(['project']));
  };
  return async week => {
    try { const row = await run('readonly', s => s.get(week)); if (app.state.week !== week) return; if (row?.v === 1 && (row.past.length || row.future.length)) bring(row); } catch { /* no storage, or steps of an older kind: Undo begins anew */ }
    if (app.state.week === week) { mine = week; if (model.canUndo) { later(); put(); } prune().catch(() => {}); }
  };
}
