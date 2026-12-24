const HOME = new URL('./', import.meta.url), WAITS = [0, 400, 1200, 3000], STUCK = 8000, LIMIT = 45000, NET = /dynamically imported module|importing a module|failed to fetch|load failed|networkerror|did not arrive/i;
const here = new Map(), again = new Set(); let turn = 0;
export const SORRY = 'This could not be loaded. Is the connection working?';
/** nothing is lost by it: the song is saved when the page goes */
export const RELOAD = { label: 'Load the page again', run: () => location.reload() };
export class Lost extends Error { constructor(what, cause) { super(SORRY, { cause }); this.name = 'Lost'; this.what = what; } }

/** `ask(k)` until one try works: the next begins when one has failed, or beside one that gives no answer */
function patient(what, ask, { limit = LIMIT, stuck = STUCK, waits = WAITS } = {}) {
  return new Promise((ok, no) => {
    let k = 0, open = 0, next = 0, over = false; const end = (fn, x) => { if (over) return; over = true; clearTimeout(next); clearTimeout(most); fn(x); }, most = setTimeout(() => end(no, new Lost(what, new Error('no answer'))), limit);
    const go = () => { if (over) return; const mine = k++; open++; if (k < waits.length) next = setTimeout(go, stuck); ask(mine).then(x => end(ok, x), e => { open--; if (e?.final) return end(no, e.final); if (over) return; if (k < waits.length) { clearTimeout(next); next = setTimeout(go, waits[k]); } else if (!open) end(no, new Lost(what, e)); }); }; go();
  });
}
const tell = e => { if (e.name === 'Lost') globalThis.dispatchEvent?.(new CustomEvent('studio:lost', { detail: e.what })); throw e; };
/**
 * A module of the page, by its path from src. Safari remembers a failed import as long as the page is open and never asks again: the later tries go to another address.
 * A module that another one imports by its plain address, and that must not be there twice, needs `same`.
 * What fails for good is told to the person by main.js, unless `quiet`. A module that arrived and is broken throws its own error at once.
 */
export function bring(path, { quiet = false, same = false, ...how } = {}) {
  if (!here.has(path)) { const at = new URL(path, HOME).href, job = patient(path, k => import(same || k < 2 && !again.has(path) ? at : `${at}?again=${++turn}`).catch(e => { throw NET.test(e?.message) || e instanceof SyntaxError ? e : { final: e }; }), how); here.set(path, job); job.catch(() => { here.delete(path); again.add(path); }); }
  const p = here.get(path); return quiet ? p : p.catch(tell);
}
/** a file of the page, read by `read(response)`; the same patience, and no other address: a failed fetch is not remembered */
export const fetched = (url, read, { quiet = false, ...how } = {}) => { const p = patient(String(url), () => fetch(url).then(r => { if (!r.ok) throw new Error('did not arrive'); return read(r); }), how); return quiet ? p : p.catch(tell); };
