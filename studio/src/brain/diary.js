// Where the habits are kept: in this browser, and in the page's database at data/users/<id>/habits, which only the person can read, not even the owner of the page.
import { cleared, empty, forgotten, habitsOf, mended, merged, noted, sentence, stated, tasteOf } from './habits.js';

const KEY = '52songs-studio/habits', WAIT = 4000;
export class Diary {
  constructor(tell = () => {}, wait = WAIT) {
    Object.assign(this, { tell, wait, doc: null, busy: false, again: false }); this.d = this.here(); this.ready = this.reach().catch(() => {}); globalThis.addEventListener?.('pagehide', () => this.store()); globalThis.document?.addEventListener?.('visibilitychange', () => { if (document.hidden && this.timer) this.send(); });
    globalThis.addEventListener?.('storage', e => { if (e.key === KEY) { this.d = merged(this.d, this.here()); this.fresh(); } });   // another window of the studio
  }
  here() { try { return mended(JSON.parse(localStorage.getItem(KEY))); } catch { return empty(); } }
  store() { try { localStorage.setItem(KEY, JSON.stringify(merged(this.d, this.here()))); } catch { /* then only the database has it */ } }
  async reach() {
    const c = globalThis.window?.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]), id = await user?.id?.(); if (!db || !id) return; this.doc = db.doc(`data/users/${id}/habits`); await this.send();
  }
  /** what the database has and what is here, together, in both places. One at a time; without an answer the browser keeps it until the next time */
  async send() {
    clearTimeout(this.timer); this.timer = 0; this.store(); if (!this.doc) return; if (this.busy) { this.again = true; return; } this.busy = true; const slow = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer')), 15000); })]).finally(() => clearTimeout(t)); };
    try { const s = await slow(this.doc.get()); if (s.metadata?.fromCache) return; const there = s.exists ? mended(s.data()) : empty(), all = merged(this.d, there), text = JSON.stringify(all); this.d = all; this.store(); this.fresh(); if (text !== JSON.stringify(there)) await slow(this.doc.set(JSON.parse(text))); }
    catch { /* later */ } finally { this.busy = false; if (this.again) { this.again = false; this.later(); } }
  }
  later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.send(), this.wait); }
  fresh() { this.list = null; this.tell(); }
  change(d) { if (d === this.d) return; this.d = d; this.store(); this.fresh(); this.later(); }
  learn(event, data, opts) { this.change(noted(this.d, event, data, opts)); }
  forget(id, never) { this.change(forgotten(this.d, id, { never })); }
  state(text) { this.change(stated(this.d, text)); }
  /** everything, in the browser and in the database */
  clear() { this.change(cleared(this.d)); }
  get habits() { return this.list ||= habitsOf(this.d); }
  sentences() { return this.habits.map(sentence); }
  taste(what) { return tasteOf(this.d, what); }
}
