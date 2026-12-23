// Saving: the person's version of each song goes to the page's database (one document per song; only the page's owner and
// editors may write there), with a copy in this browser. Without a database the browser's copy is all there is.
//
// The copy in the browser is {at, seen, src, project or null for the original}: at = time of the last edit here, seen = time stamp
// of the database version it builds on; at > seen means the database does not have it yet. Nothing is written to the database
// before it has answered once. A version that is about to be replaced (by one from another device, by the original, by a file, or
// because the song itself was revised) is kept beside it: songs/w01/versions/v<time>, the last ones also in this browser.
//
// Songs of one's own (rack/songs.js) are kept the same way, under songs/o<id>. They have no file of their own, so their project is always written, and `src` is their id.
// Deleted means marked: `gone` is the time, the project stays, and the song can be brought back on every device.
import { changes, checked, isOwn, pack, prepare, same } from './model.js';

const PATH = w => `songs/w${w}`, WAIT = 1200, LIMIT = 250000, SHELF = 5, bytes = x => new TextEncoder().encode(JSON.stringify(x)).length;
const local = {   // what: '' the copy, '/before' earlier versions, '/skip' an earlier version the person does not want to be asked about again
  get(w, what = '') { try { return JSON.parse(localStorage.getItem(`52songs-studio/w${w}${what}`)); } catch { return null; } },
  own() { try { return Object.keys(localStorage).map(k => /^52songs-studio\/w(o[a-z0-9]{6,12})$/.exec(k)?.[1]).filter(Boolean); } catch { return []; } },
  set(w, value, what = '') { try { localStorage.setItem(`52songs-studio/w${w}${what}`, JSON.stringify(value)); return true; } catch { return false; } },
};
const fresh = copy => Boolean(copy && copy.at > (copy.seen || 0)), shelf = w => { const l = local.get(w, '/before'); return Array.isArray(l) ? l.filter(d => d?.project) : []; };

const whole = (week, project, at, gone) => ({ v: 1, week, title: project.title, src: week, at, changes: [], project: JSON.stringify(pack(project)), ...(gone ? { gone } : {}) });

export class Store {
  static patience = 15000;   // a write that has no answer after this many ms: there is no connection
  constructor(app) {
    Object.assign(this, { app, db: null, week: null, seen: 0, live: false, refused: false, asking: false, dirty: false, kept: true, cut: false, broken: false, tries: 0, before: [], queue: new Map(), sent: new Set(), told: new Set(), online: new Set(), known: new Map() });   // known: the time stamps in the database of songs of one's own, as last read.   online: what the earlier versions in the database hold, as far as they were read
    this.ready = (async () => {
      const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]);
      this.db = db; this.refused = (await Promise.resolve(user?.can?.('data.write')).catch(() => null)) === false;
    })().catch(() => {});
    app.model.on(ch => { if (ch.kind !== 'load' && ch.kind !== 'replace' && !this.quiet) this.later(); });
    addEventListener('pagehide', () => this.keep()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('online', () => { this.tries = 0; this.hurry ? this.hurry() : this.send(); });
  }
  /** titles of the other songs that hold this text, or null when the page's own list did not answer */
  async holding(text) {
    const found = new Map(), look = (w, d) => { if (w !== this.week && d) { if (!d.gone && JSON.stringify(d).includes(text)) found.set(w, d.title || d.project?.title || (isOwn(w) ? 'another song' : `Week ${+w}`)); else found.delete(w); } }; let slow, sure = true;
    if (this.db) try { const s = await Promise.race([this.db.collection('songs').get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); sure = !s.metadata?.fromCache; for (const x of s.docs) look(x.id.slice(1), x.data()); } catch { sure = false; } finally { clearTimeout(slow); }
    try { for (const k of Object.keys(localStorage)) { const w = /^52songs-studio\/w(\d+|o[a-z0-9]{6,12})$/.exec(k)?.[1]; if (w) look(w, local.get(w)); } } catch { /* no local copies here */ } return sure ? [...found.values()] : null;
  }
  /** the line at the top right. trouble: the changes are not where they should be; `news`, if given, is said once in full */
  status(text, trouble = false, news = '') { if (this.week !== this.app.state.week) return; this.app.set({ save: text, trouble, news }); if (news && !this.told.has(news)) { this.told.add(news); this.app.say(news, null, 9000); } }
  /** the version kept in this browser, if it belongs to the song as it is now */
  mine(week, src) { const c = local.get(week); try { return c?.project && c.src === src ? checked(c.project) : null; } catch { return null; } }

  /** a song was opened: listen for its saved version */
  async open(week) {
    this.off?.(); const copy = local.get(week); let broken = false; try { if (copy?.project) checked(copy.project); } catch { broken = true; }   // a copy that cannot be read says nothing about what is the newest version
    const here = copy?.project && !broken ? 'Saved in this browser' : ''; Object.assign(this, { off: null, week, live: false, dirty: false, broken, loaded: copy, before: [], seen: (!broken && copy?.seen) || 0, sent: new Set(this.flying === PATH(week) ? [this.flyingAt] : []) });   // one of ours may still be on its way
    this.status(here);
    await this.ready; if (this.week !== week) return; if (!this.db) return broken ? this.unread({ v: 1, week, title: this.app.model.original.title, src: copy.src, at: copy.at || 1, changes: [], project: JSON.stringify(copy.project) }) : this.old(copy); const looking = 'Looking for your saved version'; if (!copy) { this.status(looking); setTimeout(() => { if (this.week === week && !this.live && this.app.state.save === looking) this.status(here); }, Store.patience); }
    this.off = this.db.doc(PATH(week)).onSnapshot(s => this.arrived(week, s), () => { this.live = false; if (this.app.state.save === looking) this.status(here); });
  }
  arrived(week, snap) {
    if (this.week !== week || snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) return; const first = !this.live, src = this.app.model.original.src, mine = first && !this.broken ? this.loaded : null, d = snap.exists ? snap.data() : null, at = d?.at || 0; this.live = true;   // `loaded`: the copy as this window knows it; another one may have changed it since
    if (d?.project && d.src !== src && !this.before.some(o => o.at === at)) this.before.push(d);
    const unsent = (this.asking && !first) || this.dirty || this.queue.has(PATH(week)) || this.flying === PATH(week) || (fresh(mine) && mine.src === src);
    if (!d || at === this.seen || at === mine?.at || this.sent.has(at)) {
      if (at && at < this.seen) return this.later(0);   // one of our own writes, held up on its way, came after a newer one
      if (!first) return; if (unsent) this.later(0); else if (mine?.src === src || !this.old(mine)) this.status(d?.project ? 'Saved' : ''); return;
    }
    if (unsent || at < this.seen) this.ask(week, d); else this.take(week, d);
  }
  /** two versions: until the person has chosen, nothing is written to the database; a still newer one from elsewhere takes the place of the one in question. The other one is kept */
  async ask(week, d) {
    this.found = d; this.queue.delete(PATH(week)); if (this.asking) return; this.asking = true; const other = await this.app.choose(d); this.asking = false; if (this.week !== week) return; d = this.found;
    if (other) { this.shelve(); return this.take(week, d) && this.later(0); }   // saved anew: a write of ours may have come after it
    this.before.push(d); this.seen = d.at; this.later(0);
  }
  /** go on with a version from the database; true if it is on the screen now */
  take(week, d) {
    const m = this.app.model; let p = null; this.seen = d.at; try { p = d.project ? checked(JSON.parse(d.project)) : null; } catch { return void this.unread(d); }
    if (p && d.src !== m.original.src) return void this.older(p, d.at);
    this.quiet = true; try { const next = p || m.original; if (!m.past.length) m.replace(next); else if (p || m.changed) m.edit('saved version', () => prepare(next), { whole: true }); } finally { this.quiet = false; }
    this.dirty = false; this.loaded = { at: d.at, seen: d.at, src: d.src, project: p && pack(prepare(p)), ...(d.gone ? { gone: d.gone } : {}) }; local.set(week, this.loaded); this.status(p ? 'Saved' : ''); if (d.gone) this.app.say('This song was deleted on another device. Change something here and it is kept.', null, 9000); return true;
  }
  /** a saved version that no longer makes sense: said, and kept among the earlier versions */
  unread(d) { this.before.push(d); this.status('The saved version could not be read', true, 'The saved version of this song could not be read. You see the original; a backup of the saved version is kept.'); }
  /** a copy in this browser from before the song was revised */
  old(copy) {
    if (!copy?.project || copy.src === this.app.model.original.src) return false; let p; try { p = checked(copy.project); } catch { return false; }
    if (!this.before.some(o => o.at === copy.at)) this.before.push({ v: 1, week: this.week, title: p.title, src: copy.src, at: copy.at, changes: [], project: JSON.stringify(copy.project) }); this.older(p, copy.at); return true;
  }
  /** offer it, once */
  older(p, at) { const week = this.week; this.status(''); if (local.get(week, '/skip') !== at) this.app.older(p, at, () => local.set(week, at, '/skip')); }

  // ---- earlier versions
  /** a version as the database keeps it */
  body(project, at) { const o = this.app.model.original; if (isOwn(this.week)) return whole(this.week, project, at); const changed = !same(o, project); return { v: 1, week: this.week, title: o.title, src: o.src, at, changes: (changed ? changes(o, project) : []).slice(0, 200).map(s => s.slice(0, 300)), project: changed ? JSON.stringify(pack(project)) : '' }; }
  /** what is on the screen now is about to be replaced as a whole: keep it */
  shelve() { this.aside(this.body(this.app.model.project, Date.now())); }
  aside(d) {
    if (!d?.project || this.online.has(d.project) || shelf(this.week).some(o => o.project === d.project)) return; const list = [d, ...shelf(this.week).filter(o => o.at !== d.at)].slice(0, SHELF); while (list.length && !local.set(this.week, list, '/before')) list.pop();
    if (this.live && !this.refused && bytes(d) <= LIMIT) { this.queue.set(`${PATH(this.week)}/versions/v${d.at}`, { week: this.week, body: { ...d } }); this.send(); }
  }
  /** all of this song, newest first: [{at, changes, src, project}] */
  async versions() {
    const week = this.week, found = new Map([...shelf(week), ...this.before].map(d => [d.at, d])); let slow;
    if (this.db) try { const s = await Promise.race([this.db.collection(`${PATH(week)}/versions`).get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); for (const x of s.docs) { const d = x.data(); if (d?.project && d.at) { found.set(d.at, d); this.online.add(d.project); } } } catch { /* those in this browser, then */ } finally { clearTimeout(slow); }
    return [...found.values()].sort((a, b) => b.at - a.at);
  }

  // ---- songs of one's own
  /** all of them, newest first: [{week, title, bpm, at, gone?}], from this browser and the database. What only this browser has goes to the database; if the database has something this browser has not seen, opening the song asks */
  async own() {
    const found = new Map(), docs = new Map(), add = (week, at, gone, p) => { if (!((found.get(week)?.at ?? -1) >= at)) found.set(week, { week, title: p.title, bpm: p.bpm, at, ...(gone ? { gone } : {}) }); }; for (const w of local.own()) { const c = local.get(w); if (c?.project?.title) add(w, c.at || 0, c.gone, c.project); }
    await this.ready; let slow; if (this.db) try {
      const s = await Promise.race([this.db.collection('songs').get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); for (const x of s.docs) { const w = x.id.slice(1), d = isOwn(w) && x.data(); if (d?.project) try { docs.set(w, d.at || 0); this.known.set(w, d.at || 0); add(w, d.at || 0, d.gone, JSON.parse(d.project)); } catch { /* not readable */ } }
      if (!s.metadata?.fromCache && !this.refused) { for (const w of local.own()) { const c = local.get(w), path = PATH(w); if (w !== this.week && c?.project && fresh(c) && (docs.get(w) ?? 0) === (c.seen || 0) && !this.queue.has(path)) try { this.queue.set(path, { week: w, body: whole(w, checked(c.project), c.at, c.gone), copy: c }); } catch { /* damaged here: what the database has stays */ } } this.send(); }
    } catch { /* the ones in this browser, then */ } finally { clearTimeout(slow); }
    return [...found.values()].sort((a, b) => b.at - a.at);
  }
  /** the project of one of them, or null: this browser's copy, else the database's. gone: also a deleted one, and the newer of the two */
  async load(week, gone = false) {
    const read = raw => { try { return raw ? checked(raw) : null; } catch { return null; } }, c = local.get(week), mine = c && (gone || !c.gone) ? read(c.project) : null; if (mine && !gone) return mine; await this.ready; if (!this.db) return mine; let slow;
    try { const s = await Promise.race([this.db.doc(PATH(week)).get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]), d = s.exists ? s.data() : null; if (d) this.known.set(week, d.at || 0); if (mine && (d?.at || 0) <= c.at) return mine; return (d?.project && (gone || !d.gone) ? read(JSON.parse(d.project)) : null) || mine; } catch { return mine; } finally { clearTimeout(slow); }
  }
  /** deleted (gone: the time) or brought back (0). The project stays where it is */
  mark(week, project, gone) {
    if (week === this.week) { clearTimeout(this.timer); this.dirty = false; } const at = Math.max(Date.now(), (local.get(week)?.at || 0) + 1, (this.known.get(week) || 0) + 1, week === this.week ? this.seen + 1 : 0), copy = { at, seen: Math.max(local.get(week)?.seen || 0, this.known.get(week) || 0, week === this.week ? this.seen : 0), src: week, project, ...(gone ? { gone } : {}) }, path = PATH(week); local.set(week, copy); if (week === this.week) this.loaded = copy;
    if (this.db && !this.refused) { this.queue.delete(path); this.queue.set(path, { week, body: whole(week, project, at, gone), copy }); this.send(); }
  }

  // ---- writing
  /** after an edit: soon, once the hands rest */
  later(ms = WAIT) { this.dirty = true; if (!this.app.state.trouble) this.status('Saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), ms); }
  /** the state now, into the browser's copy; and in line for the database, behind everything it replaces */
  keep() {
    clearTimeout(this.timer); if (!this.dirty || !this.week) return false; this.dirty = false; for (const d of this.before.splice(0)) this.aside(d);
    const c = local.get(this.week); if (c?.project && c.at !== this.loaded?.at) try { this.aside(this.body(prepare(checked(c.project)), c.at)); } catch { /* not readable: nothing to keep */ }   // another window has written its own version into this browser's copy
    const { model } = this.app, body = this.body(model.project, Math.max(Date.now(), this.seen + 1)), copy = { at: body.at, seen: this.seen, src: body.src, project: body.project ? pack(model.project) : null }, path = PATH(this.week); this.kept = local.set(this.week, copy); this.loaded = copy; this.broken = false;
    if (this.live && !this.refused && !this.asking) { this.queue.delete(path); this.queue.set(path, { week: this.week, body, copy }); } return true;
  }
  save() { if (this.keep() && !this.queue.has(PATH(this.week))) this.here(); this.send(); }
  /** the database is not there for this person or not reached yet: say where the changes are */
  here() {
    if (!this.kept) this.status('Not saved', true, 'Your changes are not being kept: this browser stores no data for the page. Save them to a file before you close it: Export, Project file only.');
    else this.status('Saved in this browser', false, this.refused ? 'You can try things out here. Your changes stay in this browser.' : '');
  }
  /** one write at a time, in line; an edit made meanwhile follows. Without a connection it keeps trying */
  async send() {
    if (this.busy || !this.queue.size) return; this.busy = true; clearTimeout(this.pause); const [path, job] = [...this.queue][0], { body, copy } = job, here = () => copy && job.week === this.week; this.queue.delete(path); this.flying = path; this.flyingAt = body.at; let again = 0, slow;
    try {
      if (bytes(body) > LIMIT) throw { code: 'too_large' }; if (copy) this.sent.add(copy.at);
      const write = (async () => {
        if (copy && this.cut) {   // after a time without a connection: has another device saved something meanwhile?
          const s = await this.db.doc(path).get(), d = s.exists && !s.metadata?.fromCache ? s.data() : null, theirs = d?.at && !this.sent.has(d.at) && d.at !== (here() ? this.seen : copy.seen); if (!s.metadata?.fromCache) this.cut = false;
          if (theirs && here()) { this.arrived(job.week, s); throw { code: 'newer' }; } if (theirs && d.project) await this.db.doc(`${path}/versions/v${d.at}`).set({ ...d });   // another song is open now: theirs is kept beside this one
        }
        await this.db.doc(path).set(body); this.stored(path, job);
      })();
      await Promise.race([write, new Promise((_, no) => { this.hurry = () => no({ code: 'unavailable' }); slow = setTimeout(this.hurry, Store.patience); })]);
    } catch (e) {
      if (e?.code === 'invalid_argument') { this.refused = true; this.queue.clear(); this.here(); }   // this person may look, but not write
      else if (e?.code === 'newer') { /* the person decides which version goes on */ }
      else if (e?.code === 'too_large') { if (here()) this.status(this.kept ? 'Too large to save online' : 'Not saved', true, 'This version is too large to be saved online. Keep it as a file: Export, Project file only.'); }
      else {
        this.cut = true; again = Math.min(1500 * 2 ** Math.min(this.tries++, 5), 30000) * (0.7 + 0.6 * Math.random()); if (!this.queue.has(path) && !(this.asking && here())) this.queue = new Map([[path, job], ...this.queue]);   // first in line again
        if (job.week === this.week) this.status(this.kept ? 'No connection: kept in this browser' : 'Not saved: no connection', true, this.tries > 1 ? 'There is no connection. Your changes are saved online as soon as it is back.' : '');
      }
    } finally { clearTimeout(slow); this.hurry = this.flying = null; this.busy = false; }
    if (this.queue.size) this.pause = setTimeout(() => this.send(), again);
  }
  /** the database has it */
  stored(path, job) {
    this.tries = 0; const { week, copy } = job; if (this.queue.get(path)?.body.at === job.body.at) this.queue.delete(path); if (!copy) return;
    const now = local.get(week); if (now?.at === copy.at) local.set(week, { ...now, seen: copy.at }); if (this.loaded === copy) this.loaded = { ...copy, seen: copy.at };
    if (week === this.week && copy.at > this.seen) { this.seen = copy.at; if (!this.dirty && !this.queue.has(path)) this.status('Saved'); else if (this.app.state.trouble) this.status('Saving'); }
  }
}
