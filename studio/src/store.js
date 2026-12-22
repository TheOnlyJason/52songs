// Saving: the person's version of each song goes to the page's database (one document per song, only its owner and
// editors may write), with a copy in this browser. Without a database the browser copy is all there is.
import { changes, pack, unpack } from './model.js';

const KEY = w => `52songs-studio/w${w}`, path = w => `songs/w${w}`;
const local = { get(w) { try { return JSON.parse(localStorage.getItem(KEY(w))); } catch { return null; } }, set(w, d) { try { d ? localStorage.setItem(KEY(w), JSON.stringify(d)) : localStorage.removeItem(KEY(w)); return true; } catch { return false; } } };

export class Store {
  constructor(app) {
    this.app = app; this.db = null; this.writable = null; this.known = {}; this.timer = 0; this.busy = false;
    this.ready = (async () => {
      const c = window.claude; if (!c || !c.use) return; const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]);
      this.db = db; this.writable = db ? await Promise.resolve(user?.can?.('data.write')).catch(() => null) ?? true : false;
    })().catch(() => {});
    app.model.on(ch => { if (ch.kind !== 'load' && !this.quiet) this.later(); });
    addEventListener('pagehide', () => this.keep()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.keep(); });
  }
  status(text) { this.app.set({ save: text }); }
  /** the saved version for this browser, if any: {project, at, src} */
  mine(week) { const d = local.get(week); return d && d.project ? { ...d, project: unpack(d.project) } : null; }

  /** a song was opened: look for a newer version in the database, now or when it answers */
  async open(week) {
    const mine = local.get(week); this.status(mine && mine.project ? 'Saved in this browser' : ''); this.off?.(); this.off = null; await this.ready; if (!this.db || this.app.state.week !== week) return;
    this.off = this.db.doc(path(week)).onSnapshot(s => this.arrived(week, s), () => this.status('Saved in this browser'));
  }
  arrived(week, snap) {
    if (this.app.state.week !== week || (snap.metadata && snap.metadata.fromCache && !snap.exists)) return;
    const d = snap.exists ? snap.data() : null, at = d ? d.at : 0, mine = local.get(week), seen = this.known[week] ?? mine?.seen ?? 0; this.known[week] = at;
    if (this.sending === at && at) return; const unsent = mine && mine.at > (mine.seen || 0) && (mine.project || mine.cleared);
    if (at === seen || !d) { if (unsent) this.later(0); else if (d) this.status(d.project ? 'Saved' : ''); return; }
    if (unsent && this.app.model.project !== this.app.model.original) {
      return this.app.say(`Another version of this song was saved ${new Date(at).toLocaleString()}.`, { label: 'Use that one', run: () => this.take(week, d) });
    }
    this.take(week, d);
  }
  /** show a version from the database (one undo brings the previous one back) */
  take(week, d) {
    let project = null; try { project = d.project ? unpack(JSON.parse(d.project)) : null; } catch { return this.status('The saved version could not be read'); }
    this.quiet = true; try { const m = this.app.model; if (!project) { if (m.changed) m.edit('saved version', () => m.original); } else if (project.src !== m.original.src) this.app.older?.(project, d.at); else m.edit('saved version', () => this.app.adopt(project)); } finally { this.quiet = false; }
    local.set(week, { at: d.at, seen: d.at, src: project?.src, project: project ? JSON.parse(d.project) : null }); this.status(project ? 'Saved' : '');
  }

  /** after an edit: keep a browser copy soon and send it to the database */
  later(ms = 1200) { this.status('Saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), ms); }
  keep() {
    const { model, state } = this.app, w = state.week; if (!w || !this.timer) return null; clearTimeout(this.timer); this.timer = 0; const changed = model.changed, at = Date.now(), seen = this.known[w] ?? local.get(w)?.seen ?? 0;
    const d = { at, seen, src: model.original.src, project: changed ? pack(model.project) : null, cleared: !changed }; this.kept = local.set(w, d); return { w, d, list: changed ? changes(model.original, model.project) : [] };
  }
  async save() {
    const k = this.keep(); if (!k) return; const { w, d, list } = k; await this.ready;
    if (!this.db || this.writable === false) return this.status(this.kept ? 'Saved in this browser' : 'Not saved: this browser keeps no data');
    if (this.busy) { this.timer = setTimeout(() => this.save(), 600); return; } this.busy = true;
    try {
      const text = d.project ? JSON.stringify(d.project) : ''; if (text.length > 245000) throw new Error('too large'); this.sending = d.at;
      await this.db.doc(path(w)).set({ v: 1, week: w, title: this.app.model.original.title, src: d.src, at: d.at, changes: list.slice(0, 200).map(x => x.slice(0, 300)), project: text });
      this.known[w] = d.at; const now = local.get(w); if (now && now.at === d.at) local.set(w, { ...now, seen: d.at }); if (!this.timer) this.status('Saved');
    } catch (e) { this.status(this.kept ? 'Saved in this browser only' : 'Not saved'); if (/permission|denied|forbidden/i.test(`${e.code} ${e.message}`)) this.writable = false; } finally { this.busy = false; }
  }
}
