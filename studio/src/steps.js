import { checked, pack, prepare } from './model.js';
import { squeeze, unsqueeze } from './takes/keep.js';

const STEPS = 60, AHEAD = 20, ROOM = 1.5e6, SONGS = 12;   // in characters of JSON
const known = new WeakMap(), apart = (step, next) => { const w = known.get(step); if (w?.next === next) return w.text; const text = JSON.stringify(squeeze(next, step.project)); known.set(step, { next, text }); return text; };
/** the steps on both sides of a project, each as its difference to the one nearer to it: nearest first, until the room is used up */
export function freeze({ project, past, future }) {
  let room = ROOM; const chain = (l, most) => { const out = []; let next = project; for (const s of l.slice(-most).reverse()) { const d = apart(s, next); if ((room -= d.length) < 0) break; out.push({ label: s.label, ...(s.take ? { take: s.take } : {}), d }); next = s.project; } return out; };
  return { v: 2, past: chain(past, STEPS), future: chain(future, AHEAD) };
}
export function thaw(row, project) {
  const chain = l => { const out = []; let near = project; for (const { label, take, d } of l) { near = unsqueeze(near, JSON.parse(d)); out.unshift({ project: near, label, ...(take ? { take } : {}) }); } return out; };
  return { project, past: chain(row.past), future: chain(row.future) };
}

/** which state the steps belong to: all of it, never as a difference to another state, which may have moved on when the song is loaded again */
const print = p => JSON.stringify(pack(p)), sign = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return `${s.length}.${a >>> 0}.${b >>> 0}`; };
const NOTE = '52songs-studio/left';
let db; const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('52songs-steps', 1); r.onupgradeneeded = () => r.result.createObjectStore('steps'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('steps', mode), r = fn(t.objectStore('steps')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };

/** Undo goes on after the page was closed: the last steps of each song stay in this browser, and nowhere else */
export function steps(app) {
  const { model } = app; let due = 0, mine = null, kept = 0; const put = () => { clearTimeout(due); due = 0; if (!mine || mine !== app.state.week || !model.project) return; const row = { ...freeze(model.line), now: print(model.project), at: Date.now() }; const week = mine; run('readwrite', s => s.put(row, week)).then(() => { if (mine === week) kept = row.at; }, () => {}); };
  // a page that closes may not finish writing the steps. This note is written at once: it says that the song was left like this, right after the steps that are kept
  const leave = () => { if (!due) return; try { localStorage.setItem(NOTE, JSON.stringify({ week: mine, at: kept, now: sign(print(model.project)) })); } catch { /* no storage */ } put(); };
  model.on(change => { if (change.kind === 'load') { clearTimeout(due); due = 0; mine = null; kept = 0; } else if (mine) { clearTimeout(due); due = setTimeout(put, 900); } }); document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); }); addEventListener('pagehide', leave);
  const prune = async () => { const keys = await run('readonly', s => s.getAllKeys()); if (keys.length <= SONGS) return; const rows = await Promise.all(keys.map(async k => [k, (await run('readonly', s => s.get(k)))?.at || 0])); const old = rows.sort((a, b) => b[1] - a[1]).slice(SONGS); await run('readwrite', s => { for (const [k] of old) s.delete(k); }); };
  return async week => {
    try {
      const row = await run('readonly', s => s.get(week)); if (app.state.week !== week) return; if (row?.v === 2 && !model.past.length && !model.future.length && !app.takes?.open) {
        const now = print(model.project), note = JSON.parse(localStorage.getItem(NOTE)); let line = null; if (row.now === now) line = thaw(row, model.project);
        else if (note?.week === week && note.at === row.at && note.now === sign(now)) { const was = thaw(row, prepare(checked(JSON.parse(row.now)))); line = { project: model.project, past: [...was.past, { project: was.project, label: 'last changes' }], future: [] }; }
        if (line && line.past.length + line.future.length) { model.swap(line); app.tell(new Set(['project'])); } if (line) kept = row.at;
      }
    } catch { /* no storage, or steps of an older kind: Undo begins anew */ } if (app.state.week === week) { mine = week; if (model.canUndo) put(); prune().catch(() => {}); }
  };
}
