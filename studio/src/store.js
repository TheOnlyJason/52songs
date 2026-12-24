import { placed } from './ui.js';
import { changes, checked, isOwn, pack, prepare, same } from './model.js';
import { opened, pathOf } from './shared.js';
import { blobs } from './blobs.js';

const HOME = '52songs-studio/home', PATH = w => `songs/w${w}`, WAIT = 1200, LIMIT = 250000, SHELF = 5, FORMAT = 4, bytes = x => new TextEncoder().encode(JSON.stringify(x)).length;
const local = {
  get(w, what = '') { try { return JSON.parse(localStorage.getItem(`52songs-studio/w${w}${what}`)); } catch { return null; } },
  own() { try { return Object.keys(localStorage).map(k => /^52songs-studio\/w(o[a-z0-9]{6,12})$/.exec(k)?.[1]).filter(Boolean); } catch { return []; } },
  full: false,
  set(w, value, what = '') { try { localStorage.setItem(`52songs-studio/w${w}${what}`, JSON.stringify(value)); return true; } catch (e) { this.full = e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED'; return false; } },
  // the page writes down more than songs, which one was open last for example
  room() { const k = '52songs-studio/room'; try { localStorage.setItem(k, 'x'.repeat(20000)); return true; } catch { return false; } finally { try { localStorage.removeItem(k); } catch { /* nothing there */ } } },
  // the song somebody works on goes before older versions of others, before the chat's way back, and before copies of other songs that are safe online; its own older versions go last
  keep(w, value) {
    if (this.set(w, value)) return true; if (!this.full) return false; const older = [], back = [], safe = [];
    for (const k of Object.keys(localStorage)) {
      const s = /^52songs-studio\/w([a-z0-9]+)\/before$/.exec(k)?.[1], other = /^52songs-studio\/w([a-z0-9]+)$/.exec(k)?.[1]; if (s) older.push([s === w ? Infinity : this.get(s, '/before')?.[0]?.at || 0, k]); else if (/^52songs-studio\/chat\/w[a-z0-9]+\/back$/.test(k)) back.push(k); else if (other && other !== w) { const c = this.get(other); if (c?.at && c.seen === c.at) safe.push([c.at, k]); }
    }
    for (const l of [older, safe]) l.sort((a, b) => a[0] - b[0]); const own = older.at(-1)?.[0] === Infinity ? [older.pop()] : []; let kept = false; for (const k of [...older.map(o => o[1]), ...back, ...safe.map(o => o[1]), ...own.map(o => o[1])]) { if (kept && k === own[0]?.[1]) break; localStorage.removeItem(k); kept ||= this.set(w, value); if (kept && this.room()) break; } return kept;
  },
};
const fresh = copy => Boolean(copy && copy.at > (copy.seen || 0)), shelf = w => { const l = local.get(w, '/before'); return Array.isArray(l) ? l.filter(d => d?.project) : []; };

// two windows can put something aside in the same millisecond, so the time alone does not name a version
const name = d => { const text = d.project || ''; let h = 5381; for (let i = 0; i < text.length; i++) h = h * 33 + text.charCodeAt(i) >>> 0; return `v${d.at}-${h.toString(36)}`; };
// FORMAT grows with every field that an older page refuses. A page that is still open must not save over what it cannot read: the page that wrote it can
const whole = (week, project, at, gone) => ({ v: 1, f: FORMAT, week, title: project.title, src: week, at, changes: [], project: JSON.stringify(pack(project)), ...(gone ? { gone } : {}) });

export class Store {
  static patience = 15000;
  constructor(app) {
    Object.assign(this, { app, db: null, week: null, seen: 0, live: false, refused: false, asking: false, dirty: false, kept: true, cut: false, broken: false, tries: 0, before: [], queue: new Map(), sent: new Set(), told: new Set(), online: new Set(), known: new Map(), guest: false, linked: null, link: null, sent_: new Map() });
    this.ready = (async () => {
      const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]);
      const ask = async fn => { try { return await fn(); } catch { return null; } }, may = await ask(() => user?.can?.('data.write')), edits = may === null || may === undefined ? await ask(() => user?.canEdit?.()) : may; this.db = db; this.editor = edits === true;
      // Where the platform knows nothing, can() is null and canEdit() false: for people from outside, and for the owner in a visit that went wrong. Whoever has worked here in this browser is no guest then: they would be given the copy that was sent in place of their song
      let home = false; try { if (this.editor) localStorage.setItem(HOME, '1'); else if (may === false) localStorage.removeItem(HOME); home = localStorage.getItem(HOME) === '1'; } catch { /* storage can be blocked */ } this.refused = may === false || edits === false && !home; this.guest = this.refused;
    })().catch(() => {}); blobs.after(this.ready.then(() => { blobs.guest = this.guest; }));
    app.model.on(ch => { if (ch.kind === 'undo' && ch.outside && this.aside(this.body(ch.prev, Date.now()))) this.laid = ch.prev; if (ch.kind !== 'load' && ch.kind !== 'replace' && !this.quiet) this.later(); });
    addEventListener('pagehide', () => this.keep()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('online', () => { this.tries = 0; this.hurry ? this.hurry() : this.send(); });
  }
  /** The page's database for the songs themselves. Whoever is only sent a link reads nothing there, not even where the rules would let them: they get what was sent */
  get shelf() { return this.guest ? null : this.db; }
  /** what somebody sent with the link that has this key: {week, title, sent, project}; null when nothing is there (any more), undefined when the page did not answer */
  given(key) {
    if (!this.sent_.has(key)) { const job = (async () => {
      let slow; try {
        await Promise.race([this.ready, new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); clearTimeout(slow); if (!this.db) return null;
        const s = await Promise.race([pathOf(key).then(path => this.db.doc(path).get()), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); if (!s.exists) { if (!s.metadata?.fromCache) return null; throw 0; }
        const d = await opened(key, s.data()), project = checked(JSON.parse(d.project)); for (const id in d.recordings) blobs.given.set(id, d.recordings[id]); return { week: project.week, title: d.title, sent: d.sent, project };
      } catch { this.sent_.delete(key); return undefined; } finally { clearTimeout(slow); }
    })(); this.sent_.set(key, job); blobs.after(job); } return this.sent_.get(key);
  }
  /** the page was opened through a link: which song it is for */
  async follow(key) { this.link = key; const g = await this.given(key); if (g === undefined) this.silent = true; return g?.week || null; }
  /** the key of the link through which a guest has this song */
  keyOf(week) { return week === this.linked && (this.link || this.came) || local.get(week)?.lent || null; }
  /** a song that was begun in this browser */
  begun(week) { const c = local.get(week); return Boolean(c?.project && !c.lent && !c.seen); }
  /** a song that somebody else made and sent */
  foreign(week) { return this.guest && Boolean(this.keyOf(week)); }
  /** this browser's copy is somebody else's song, not one that was begun here */
  lent(week) { const c = local.get(week); return Boolean(c && (c.lent || (this.guest && c.seen))); }
  /** the song a guest came for, or tried something in: as it was sent, whatever this browser still has of it */
  async sentTo(week) { const key = this.keyOf(week); if (!key) return null; await this.ready; return this.guest || !isOwn(week) && !this.editor && key === this.link && await this.only(week) ? this.given(key) : null; }
  /** the page could not say who this is, and only the copy is there for them */
  async only(week) { let slow; try { const s = await Promise.race([this.db.doc(PATH(week)).get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); if (s.exists || s.metadata?.fromCache || !await this.given(this.link)) return false; this.guest = this.refused = blobs.guest = true; return true; } catch { return false; } finally { clearTimeout(slow); } }
  /** titles of the other songs that hold this text, or null when the page's own list did not answer */
  async holding(text) {
    const found = new Map(), look = (w, d) => { if (w !== this.week && d) { if (!d.gone && JSON.stringify(d).includes(text)) found.set(w, d.title || d.project?.title || (isOwn(w) ? 'another song' : `Week ${+w}`)); else found.delete(w); } }; let slow, sure = true;
    if (this.shelf) try { const s = await Promise.race([this.db.collection('songs').get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); sure = !s.metadata?.fromCache; for (const x of s.docs) look(x.id.slice(1), x.data()); } catch { sure = false; } finally { clearTimeout(slow); }
    try { for (const k of Object.keys(localStorage)) { const w = /^52songs-studio\/w(\d+|o[a-z0-9]{6,12})$/.exec(k)?.[1]; if (w) look(w, local.get(w)); } } catch { /* no local copies here */ } return sure ? [...found.values()] : null;
  }
  status(text, trouble = false, news = '') { if (this.week !== this.app.state.week) return; this.app.set({ save: placed(text), trouble, news: placed(news) }); if (news && !this.told.has(news)) { this.told.add(news); this.app.say(news, null, 9000); } }
  /** whether this browser's copy was written after a moment, by another window for example */
  newer(week, moment) { return (local.get(week)?.at || 0) > moment; }
  mine(week, src) { const c = local.get(week); try { return c?.project && c.src === src && (this.guest || !c.lent) ? checked(c.project) : null; } catch { return null; } }

  async open(week) {
    this.off?.(); let copy = local.get(week), broken = false; try { if (copy?.project) checked(copy.project); } catch { broken = true; }   // a copy that cannot be read says nothing about what is the newest version
    const here = copy?.project && !broken ? 'Saved in this browser' : ''; Object.assign(this, { off: null, week, live: false, dirty: false, broken, ahead: false, loaded: copy, before: [], top: 0, from: [], seen: (!broken && copy?.seen) || 0, sent: new Set([...Array.isArray(copy?.sent) ? copy.sent : [], ...copy?.at ? [copy.at] : [], ...this.flying === PATH(week) ? [this.flyingAt] : []]) });   // one of ours may still be on its way, also from the visit before
    this.status(here);
    await this.ready; if (this.week !== week) return; if (this.guest) return this.visit(week, copy);
    // what was tried in the copy of a link is not a version of the song
    if (copy?.lent) { try { this.aside(this.body(prepare(checked(copy.project)), copy.at)); } catch { /* not readable: nothing to keep */ } copy = null; Object.assign(this, { loaded: null, seen: 0, sent: new Set() }); }
    if (!this.db) return broken ? this.unread({ v: 1, week, title: this.app.model.original.title, src: copy.src, at: copy.at || 1, changes: [], project: JSON.stringify(copy.project) }) : this.old(copy); const looking = 'Looking for your saved version'; if (!copy) { this.status(looking); setTimeout(() => { if (this.week === week && !this.live && this.app.state.save === looking) this.status(here); }, Store.patience); }
    this.listen(week, () => { if (this.app.state.save === looking) this.status(here); });
  }
  /** a guest's song: nothing is listened to and nothing written. What they tried in it the last time is kept beside it */
  async visit(week, copy) {
    const g = await this.sentTo(week); if (this.week !== week) return; this.lending = g ? this.keyOf(week) : null; let tried = null; try { tried = copy?.project && checked(copy.project); } catch { /* not readable */ }
    if (g && tried && !same(prepare(g.project), prepare(tried))) this.aside({ v: 1, f: FORMAT, week, title: g.title, src: copy.src, at: copy.at || 1, changes: [], project: JSON.stringify(copy.project) }), this.tried = tried; else this.tried = null; if (this.app.booted) this.greet(); this.status(g || !tried ? '' : 'Saved in this browser');
  }
  /** the first thing a guest reads in the studio about somebody else's song */
  greet() {
    const { tried, app } = this, m = app.model; if (!this.foreign(this.week)) return; this.tried = null; if (!tried) return app.say('This is a copy. Nothing you do changes your friend’s song.', null, 9000);
    app.say('This is the song as it was sent to you. What you tried is kept.', { label: 'Go on with it', run: () => m.edit('what I tried', () => prepare(tried), { whole: true }) }, 15000);
  }
  // a listener that reports an error says nothing any more: without a new one nothing would go online for the rest of the visit
  listen(week, lost, tries = 0) {
    this.off = this.db.doc(PATH(week)).onSnapshot(s => { tries = 0; this.arrived(week, s); }, () => {
      if (this.week !== week) return; this.live = false; lost(); clearTimeout(this.relisten); this.relisten = setTimeout(() => { if (this.week === week) this.listen(week, lost, tries + 1); }, Math.min(3000 * 2 ** tries, 60000));
    });
  }
  arrived(week, snap) {
    if (this.week !== week || snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) return; const first = !this.live, src = this.app.model.original.src, mine = first && !this.broken ? this.loaded : null, d = snap.exists ? snap.data() : null, at = d?.at || 0; this.live = true;   // not read anew: another window may have changed the copy since
    if (d?.project && d.src !== src && !this.before.some(o => o.at === at)) this.before.push(d);
    const unsent = (this.asking && !first) || this.dirty || this.queue.has(PATH(week)) || this.flying === PATH(week) || (fresh(mine) && mine.src === src);
    const held = at && at < Math.max(this.seen, this.top); this.top = Math.max(this.top, at); this.there = at;
    if (!d || at === this.seen || at === mine?.at || this.sent.has(at)) {
      if (first) this.from = d?.from || []; if (held) return this.later(0);   // one of our own writes, held up on its way, came after a newer one
      if (!first) return; if (unsent) this.later(0); else if (mine?.src === src || !this.old(mine)) this.status(d?.project ? 'Saved' : ''); return;
    }
    // every open window makes a fitted loop or a tuned voice for itself: two versions that differ in nothing else are one song, and nobody has to choose
    if (unsent || at < this.seen) { if (this.asking || !this.twin(d)) return void this.ask(week, d); if (at < this.seen) return this.later(0); clearTimeout(this.timer); this.queue.delete(PATH(week)); return void this.take(week, d); }
    // two windows can save in the same moment: then the later version was made without knowing ours, and ours must not end with it
    const beside = this.sent.has(this.seen) && d.over && ![...d.from || [], ...d.over].includes(this.seen) && this.shelve(); if (this.take(week, d) && beside) this.app.say('Another window or device saved this song, too. Your version is kept: Export, Earlier versions.', null, 9000);
  }
  twin(d) { const m = this.app.model; try { return d.src === m.original.src && same(m.project, d.project ? prepare(checked(JSON.parse(d.project))) : m.original); } catch { return false; } }
  async ask(week, d) {
    this.found = d; this.queue.delete(PATH(week)); if (this.asking) return; this.asking = true; const other = await this.app.choose(d); this.asking = false; if (this.week !== week) return; d = this.found;
    if (other && d.gone) return this.take(week, d) && this.mark(week, pack(this.app.model.project), Date.now());
    if (other) { this.shelve(); return this.take(week, d) && this.later(0); }   // a write of ours may have come after it
    this.before.push(d); this.seen = d.at; this.later(0);
  }
  take(week, d) {
    const m = this.app.model; let p = null; this.seen = d.at; this.from = [...d.from || [], d.at].slice(-8); try { p = d.project ? checked(JSON.parse(d.project)) : null; } catch { return void this.unread(d); }
    if (p && d.src !== m.original.src) return void this.older(p, d.at);
    this.quiet = true; try { const next = p || m.original; if (same(m.project, prepare(next))) { /* it is on the screen already: a step for it would undo nothing */ } else if (!m.past.length) m.replace(next); else if (p || m.changed) m.edit('saved version', () => prepare(next), { whole: true, outside: true, merge: 'saved version', long: true }); } finally { this.quiet = false; }
    const c = local.get(week); if (c?.project && fresh(c) && c.at !== this.loaded?.at && c.at !== d.at) try { this.aside(this.body(prepare(checked(c.project)), c.at)); } catch { /* not readable: nothing to keep */ }   // a window that was closed without a connection left it here
    this.dirty = false; this.loaded = { at: d.at, seen: d.at, src: d.src, project: p && pack(prepare(p)), ...(d.gone ? { gone: d.gone } : {}) }; local.set(week, this.loaded); this.status(p ? 'Saved' : ''); if (d.gone) this.app.say('This song was deleted on another device. Change something here and it is kept.', null, 9000); return true;
  }
  unread(d) {
    if (d.f > FORMAT) { this.ahead = true; this.status('Load the page again', true); return this.app.say('This song was saved with a newer version of the studio. Load the page again to go on with it. Until then nothing is saved over it.', { label: 'Load the page again', run: () => location.reload() }, 60000); }
    this.before.push(d); this.status('The saved version could not be read', true, 'The saved version of this song could not be read. You see the original; a backup of the saved version is kept.');
  }
  old(copy) {
    if (!copy?.project || copy.src === this.app.model.original.src) return false; let p; try { p = checked(copy.project); } catch { return false; }
    if (!this.before.some(o => o.at === copy.at)) this.before.push({ v: 1, week: this.week, title: p.title, src: copy.src, at: copy.at, changes: [], project: JSON.stringify(copy.project) }); this.older(p, copy.at); return true;
  }
  older(p, at) { const week = this.week; this.status(''); if (local.get(week, '/skip') !== at) this.app.older(p, at, () => local.set(week, at, '/skip')); }

  body(project, at) { const o = this.app.model.original; if (isOwn(this.week)) return whole(this.week, project, at); const changed = !same(o, project); return { v: 1, f: FORMAT, week: this.week, title: o.title, src: o.src, at, changes: (changed ? changes(o, project) : []).slice(0, 200).map(s => s.slice(0, 300)), project: changed ? JSON.stringify(pack(project)) : '' }; }
  /** puts a version under Earlier versions. False when there was no place for it */
  shelve() { return this.aside(this.body(this.app.model.project, Date.now())); }
  aside(d) {
    if (!d?.project || this.online.has(d.project) || shelf(this.week).some(o => o.project === d.project)) return true; const list = [d, ...shelf(this.week)].slice(0, SHELF); while (list.length && !local.set(this.week, list, '/before')) list.pop();
    const goes = this.live && !this.refused && bytes(d) <= LIMIT; if (goes) { this.queue.set(`${PATH(this.week)}/versions/${name(d)}`, { week: this.week, body: { ...d } }); this.send(); } return list.length > 0 || goes;
  }
  async versions() {
    const week = this.week, found = new Map([...shelf(week), ...this.before].map(d => [name(d), d])); let slow;
    if (this.shelf) try { const s = await Promise.race([this.db.collection(`${PATH(week)}/versions`).get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); for (const x of s.docs) { const d = x.data(); if (d?.project && d.at) { found.set(name(d), d); this.online.add(d.project); } } } catch { } finally { clearTimeout(slow); }
    return [...found.values()].sort((a, b) => b.at - a.at);
  }

  // never over something in the database that this browser has not seen: opening the song asks about that
  async own() {
    const found = new Map(), docs = new Map(), add = (week, at, gone, p) => { if (!((found.get(week)?.at ?? -1) >= at)) found.set(week, { week, title: p.title, bpm: p.bpm, sketch: p.sketch, year: p.year, idea: p.idea, done: p.done, since: p.since, at, ...(gone ? { gone } : {}) }); }; for (const w of local.own()) { const c = local.get(w); if (c?.project?.title) add(w, c.at || 0, c.gone, c.project); }
    await this.ready; let slow; if (this.shelf) try {
      const s = await Promise.race([this.db.collection('songs').get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]); for (const x of s.docs) { const w = x.id.slice(1), d = isOwn(w) && x.data(); if (d?.project) try { docs.set(w, d.at || 0); this.known.set(w, d.at || 0); add(w, d.at || 0, d.gone, JSON.parse(d.project)); } catch { } }
      if (!s.metadata?.fromCache && !this.refused) { for (const w of local.own()) { const c = local.get(w), path = PATH(w); if (w !== this.week && c?.project && fresh(c) && (docs.get(w) ?? 0) === (c.seen || 0) && !this.queue.has(path)) try { this.queue.set(path, { week: w, body: whole(w, checked(c.project), c.at, c.gone), copy: c }); } catch { /* damaged here: what the database has stays */ } } this.send(); }
    } catch { } finally { clearTimeout(slow); }
    return [...found.values()].sort((a, b) => b.at - a.at);
  }
  /** all songs of the person, with what is in them: {songs: [{week, at, project}], far}. far: what the page's database said, asked for once a visit */
  async everything(far) {
    const found = new Map(), add = (week, d, project) => { if (d?.project && !((found.get(week)?.at ?? -1) >= (d.at || 0))) found.set(week, { week, at: d.at || 0, gone: d.gone, project }); };
    try { for (const k of Object.keys(localStorage)) { const w = /^52songs-studio\/w(\d+|o[a-z0-9]{6,12})$/.exec(k)?.[1], c = w && local.get(w); if (c) add(w, c, c.project); } } catch { /* no local copies here */ }
    if (!far) { await this.ready; let slow; if (this.shelf) try { const s = await Promise.race([this.db.collection('songs').get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]), l = []; for (const x of s.docs) { const d = x.data(); if (d?.project) try { l.push([x.id.slice(1), { at: d.at, gone: d.gone, project: JSON.parse(d.project) }]); } catch { /* damaged */ } } if (!s.metadata?.fromCache) far = l; } catch { /* only what is here, then */ } finally { clearTimeout(slow); } }
    for (const [w, d] of far || []) add(w, d, d.project); return { songs: [...found.values()].filter(s => !s.gone).sort((a, b) => b.at - a.at), far };
  }
  async load(week, gone = false) {
    const read = raw => { try { return raw ? checked(raw) : null; } catch { return null; } }, c = local.get(week), mine = c && (gone || !c.gone) ? read(c.project) : null, visits = week === this.linked; if (mine && !gone && !visits && !c.lent) return mine;
    const sent = async () => { const key = this.keyOf(week), g = key ? await this.given(key) : null; if (g === undefined) this.silent = true; return g?.project || null; };
    await this.ready; if (this.guest) return this.lent(week) || visits && !mine ? sent() : mine; if (!this.db) return visits && c && (c.lent || c.seen) ? null : mine; let slow, none = false;
    try { const s = await Promise.race([this.db.doc(PATH(week)).get(), new Promise((_, no) => { slow = setTimeout(no, Store.patience); })]), d = s.exists ? s.data() : null; none = !d && !s.metadata?.fromCache; if (d) this.known.set(week, d.at || 0); if (!(none && visits && (c?.lent || !mine))) return mine && !c.lent && (d?.at || 0) <= c.at ? mine : (d?.project && (gone || !d.gone) ? read(JSON.parse(d.project)) : null) || mine; } catch { this.silent = true; return mine; } finally { clearTimeout(slow); }
    const p = await sent(); if ((p || c?.lent) && !this.editor) { this.guest = this.refused = blobs.guest = true; try { localStorage.setItem('52songs-studio/guest', '1'); } catch { /* asked again the next time */ } } return p;   // the page could not say who this is, but only the copy is there for them
  }
  mark(week, project, gone) {
    if (week === this.week) { clearTimeout(this.timer); this.dirty = false; } const at = Math.max(Date.now(), (local.get(week)?.at || 0) + 1, (this.known.get(week) || 0) + 1, week === this.week ? this.seen + 1 : 0), copy = { at, seen: Math.max(local.get(week)?.seen || 0, this.known.get(week) || 0, week === this.week ? this.seen : 0), src: week, project, ...(gone ? { gone } : {}) }, path = PATH(week); local.set(week, copy); if (week === this.week) this.loaded = copy;
    if (this.db && !this.refused) { this.queue.delete(path); this.queue.set(path, { week, body: whole(week, project, at, gone), copy }); this.send(); }
  }

  later(ms = WAIT) { this.dirty = true; if (!this.app.state.trouble) this.status('Saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), ms); }
  keep() {
    clearTimeout(this.timer); if (!this.dirty || !this.week || this.ahead) return false; this.dirty = false; for (const d of this.before.splice(0)) this.aside(d);
    // what cannot be read again must never take the place of what can
    try { checked(pack(this.app.model.project)); } catch (e) { console.error(`not kept: ${e.message}`); this.status('Not saved', true, 'The last change made something that cannot be saved. Take it back with Undo: then saving goes on. The version before it is safe.'); return false; }
    const c = local.get(this.week); if (c?.project && c.at !== this.loaded?.at) try { this.aside(this.body(prepare(checked(c.project)), c.at)); } catch { /* not readable: nothing to keep */ }   // another window has written its own version into this browser's copy
    const { model } = this.app, body = this.body(model.project, Math.max(Date.now(), this.seen + 1)), copy = { at: body.at, seen: this.seen, src: body.src, project: body.project ? pack(model.project) : null, ...(this.lending ? { lent: this.lending } : {}), sent: [...this.sent, ...this.flying === PATH(this.week) ? [this.flyingAt] : []].slice(-12) }, path = PATH(this.week); this.kept = local.keep(this.week, copy); this.loaded = copy; this.broken = false;
    Object.assign(body, { from: this.from, over: [this.seen, ...[...this.sent].slice(-4)] });   // the versions it grew from: other people's that were taken over here, and this window's own last ones
    if (this.live && !this.refused && !this.asking) { this.queue.delete(path); this.queue.set(path, { week: this.week, body, copy }); } return true;
  }
  save() { if (this.failed && this.dirty && Date.now() - this.failed > 3000) this.refused = this.failed = this.why = false; if (this.keep() && !this.queue.has(PATH(this.week))) this.here(); this.send(); }
  here() {
    const { week } = this; if (!this.kept && this.db && !this.live && !this.refused) { this.status('Saving'); clearTimeout(this.doubt); this.doubt = setTimeout(() => { if (this.week === week && !this.live && !this.kept) this.stands(); }, Store.patience / 3); return; }   // the page's database has not answered yet: it may still take the song
    this.stands();
  }
  stands() {
    if (!this.kept) this.status('Not saved', true, `Your changes are not being kept: this browser ${local.full ? 'has no room left for the page' : 'stores no data for the page'}. Save them to a file before you close it: Export, Project file only.`);
    else this.status('Saved in this browser', false, this.why ? this.why : this.failed ? 'Saving online did not work. Your changes are kept in this browser, and the next change tries again.' : this.refused ? 'You can try things out here. Your changes stay in this browser.' : '');
  }
  async send() {
    if (this.busy || !this.queue.size) return; this.busy = true; clearTimeout(this.pause); const [path, job] = [...this.queue][0], { body, copy } = job, here = () => copy && job.week === this.week; this.queue.delete(path); this.flying = path; this.flyingAt = body.at; let again = 0, slow;
    try {
      if (bytes(body) > LIMIT) throw { code: 'too_large' }; if (copy) this.sent.add(copy.at);
      const write = (async () => {
        if (copy && this.cut) {   // another device may have saved something while there was no connection
          const s = await this.db.doc(path).get(), d = s.exists && !s.metadata?.fromCache ? s.data() : null, theirs = d?.at && !this.sent.has(d.at) && d.at !== (here() ? this.seen : copy.seen); if (!s.metadata?.fromCache) this.cut = false;
          if (theirs && here()) { this.arrived(job.week, s); throw { code: 'newer' }; } if (theirs && d.project) await this.db.doc(`${path}/versions/${name(d)}`).set({ ...d });   // another song is open now, so nobody can be asked: theirs is kept beside this one
        }
        await this.db.doc(path).set(body); this.stored(path, job);
      })();
      await Promise.race([write, new Promise((_, no) => { this.hurry = () => no({ code: 'unavailable' }); slow = setTimeout(this.hurry, Store.patience); })]);
    } catch (e) {
      const full = /^(quota_exceeded|resource_exhausted)$/.test(e?.code), shut = /^(revoked|not_granted|permission_denied|not_declared|capability_disabled|capability_removed)$/.test(e?.code);
      if (e?.code === 'invalid_argument' || full || shut) { this.refused = this.failed = Date.now(); this.why = full ? 'The page has no more room online. Your changes are kept in this browser. Save the song as a file to be safe: Export, Project file only.' : shut ? 'This page may not save online any more. Your changes are kept in this browser. Save the song as a file to be safe: Export, Project file only.' : ''; this.queue.clear(); this.here(); }   // perhaps this person may look, but not write; perhaps it was this one version
      else if (e?.code === 'newer') { /* the person decides which version goes on */ }
      else if (e?.code === 'too_large') { if (here()) this.status(this.kept ? 'Too large to save online' : 'Not saved', true, 'This version is too large to be saved online. Keep it as a file: Export, Project file only.'); }
      else {
        this.cut = true; again = Math.min(1500 * 2 ** Math.min(this.tries++, 5), 30000) * (0.7 + 0.6 * Math.random()); if (!this.queue.has(path) && !(this.asking && here())) this.queue = new Map([[path, job], ...this.queue]);
        if (job.week === this.week) this.status(this.kept ? 'No connection: kept in this browser' : 'Not saved: no connection', true, this.tries > 1 ? 'There is no connection. Your changes are saved online as soon as it is back.' : '');
      }
    } finally { clearTimeout(slow); this.hurry = this.flying = null; this.busy = false; }
    if (this.queue.size) this.pause = setTimeout(() => this.send(), again);
  }
  stored(path, job) {
    this.tries = 0; const { week, copy } = job; if (this.queue.get(path)?.body.at === job.body.at) this.queue.delete(path); if (!copy) return;
    const now = local.get(week); if (now?.at === copy.at) local.set(week, { ...now, seen: copy.at }); if (this.loaded === copy) this.loaded = { ...copy, seen: copy.at };
    if (week !== this.week || copy.at <= this.seen) return; this.seen = copy.at; if (!this.dirty && !this.queue.has(path)) this.status('Saved'); else if (this.app.state.trouble) this.status('Saving');
    // an older write that was held up can land on top of this one, and be told before this one is confirmed
    clearTimeout(this.echo); this.echo = setTimeout(() => { if (this.week === week && this.seen === copy.at && !this.dirty && !this.queue.has(path) && this.flying !== path && this.there < copy.at && this.sent.has(this.there)) this.later(0); }, 4000);
  }
}
