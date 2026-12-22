// Saving: the person's version of each song goes to the page's database (one document per song; only the page's owner and
// editors may write there), with a copy in this browser. Without a database the browser's copy is all there is.
//
// The copy in the browser is {at, seen, src, project or null for the original}: at = time of the last edit here, seen = time stamp
// of the database version it builds on; at > seen means the database does not have it yet. Nothing is written to the database
// before it has answered once, and a version that would be overwritten without having been seen here is kept beside it
// (songs/w01/versions/v<time>).
import { changes, pack, prepare, unpack } from './model.js';

const KEY = w => `52songs-studio/w${w}`, PATH = w => `songs/w${w}`, WAIT = 1200, LIMIT = 250000;
const local = {
  get(w) { try { return JSON.parse(localStorage.getItem(KEY(w))); } catch { return null; } },
  set(w, copy) { try { localStorage.setItem(KEY(w), JSON.stringify(copy)); return true; } catch { return false; } },
};
const fresh = copy => Boolean(copy && copy.at > (copy.seen || 0));

export class Store {
  constructor(app) {
    Object.assign(this, { app, db: null, week: null, seen: 0, live: false, refused: false, dirty: false, kept: true, tries: 0 });
    this.ready = (async () => {
      const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]);
      this.db = db; this.refused = (await Promise.resolve(user?.can?.('data.write')).catch(() => null)) === false;
    })().catch(() => {});
    app.model.on(ch => { if (ch.kind !== 'load' && ch.kind !== 'replace' && !this.quiet) this.later(); });
    addEventListener('pagehide', () => this.keep()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }
  status(text) { if (this.week === this.app.state.week) this.app.set({ save: text }); }
  /** the version kept in this browser, if it belongs to the song as it is now */
  mine(week, src) { const c = local.get(week); return c?.project && c.src === src ? unpack(c.project) : null; }

  /** a song was opened: listen for its saved version */
  async open(week) {
    this.off?.(); Object.assign(this, { off: null, week, live: false, dirty: false, other: null }); const copy = local.get(week); this.seen = copy?.seen || 0; this.status(copy?.project ? 'Saved in this browser' : '');
    await this.ready; if (this.week !== week) return; if (!this.db) return this.old(copy);
    this.off = this.db.doc(PATH(week)).onSnapshot(s => this.arrived(week, s), () => { this.live = false; });
  }
  arrived(week, snap) {
    if (this.week !== week || snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) return; const first = !this.live, src = this.app.model.original.src, copy = local.get(week), d = snap.exists ? snap.data() : null, at = d?.at || 0; this.live = true;
    const unsent = this.dirty || (fresh(copy) && copy.src === src);
    if (!d || at === this.seen || at === this.sending) { if (!first) return; if (unsent) this.later(0); else if (copy?.src === src || !this.old(copy)) this.status(d?.project ? 'Saved' : ''); return; }
    if (unsent) this.ask(week, d); else this.take(week, d);
  }
  async ask(week, d) { const other = await this.app.choose(d); if (this.week !== week) return; if (other) return this.take(week, d); this.other = d; this.seen = d.at; this.later(0); }
  /** go on with a version from the database */
  take(week, d) {
    const m = this.app.model; let p = null; this.seen = d.at; try { p = d.project ? JSON.parse(d.project) : null; } catch { this.other = d; return this.status('The saved version could not be read'); }
    if (p && d.src !== m.original.src) { this.other = d; this.app.older(unpack(p), d.at); return; }
    this.quiet = true; try { const next = p ? unpack(p) : m.original; if (!m.past.length) m.replace(next); else if (p || m.changed) m.edit('saved version', () => prepare(next)); } finally { this.quiet = false; }
    this.dirty = false; local.set(week, { at: d.at, seen: d.at, src: d.src, project: p }); this.status(p ? 'Saved' : '');
  }
  /** a copy in this browser from before the song was updated */
  old(copy) { if (!copy?.project || copy.src === this.app.model.original.src) return false; this.app.older(unpack(copy.project), copy.at); return true; }

  /** after an edit: soon, once the hands rest */
  later(ms = WAIT) { this.dirty = true; this.status('Saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), ms); }
  /** the state now, into the browser's copy */
  keep() {
    clearTimeout(this.timer); if (!this.dirty || !this.week) return false; this.dirty = false; const { model } = this.app, changed = model.changed;
    const copy = { at: Math.max(Date.now(), this.seen + 1), seen: this.seen, src: model.original.src, project: changed ? pack(model.project) : null }; this.kept = local.set(this.week, copy);
    this.next = { week: this.week, copy, body: { v: 1, week: this.week, title: model.original.title, src: copy.src, at: copy.at, changes: (changed ? changes(model.original, model.project) : []).slice(0, 200).map(s => s.slice(0, 300)), project: changed ? JSON.stringify(copy.project) : '' } }; return true;
  }
  save() { if (!this.keep()) return; if (this.live && !this.refused) this.send(); else { this.next = null; this.status(this.kept ? 'Saved in this browser' : 'Not saved: this browser keeps no data'); } }
  /** one write at a time; an edit made meanwhile follows */
  async send() {
    if (this.busy || !this.next) return; this.busy = true; const job = this.next, { week, copy, body } = job; this.next = null; let again = 0;
    try {
      if (new TextEncoder().encode(JSON.stringify(body)).length > LIMIT) throw { code: 'too_large' };
      if (this.other && week === this.week) { await this.db.doc(`${PATH(week)}/versions/v${this.other.at}`).set({ ...this.other }); this.other = null; }
      this.sending = copy.at; await this.db.doc(PATH(week)).set(body); this.tries = 0; const now = local.get(week); if (now?.at === copy.at) local.set(week, { ...now, seen: copy.at }); if (week === this.week) { this.seen = copy.at; if (!this.dirty && !this.next) this.status('Saved'); }
    } catch (e) {
      if (e?.code === 'invalid_argument') this.refused = true;   // this person may look, but not write
      else if (/unavailable|resource_exhausted/.test(e?.code) && this.tries < 5) { again = 1500 * 2 ** this.tries++ * (0.7 + 0.6 * Math.random()); this.next ||= job; }
      this.status(this.kept ? 'Saved in this browser only' : 'Not saved');
    } finally { this.busy = false; }
    if (this.next) again ? setTimeout(() => this.send(), again) : this.send();
  }
}
