import { index, trackOf } from '../model.js';
import { announce, CMD, hush, icon } from '../ui.js';
import { coarse } from '../view.js';
import { atOnce, meantBy, onlySounds, usual } from './atonce.js';
import { labelOf, press } from './press.js';
import { mentions } from './mention.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (text, run, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };

/** the small field at the selection. chat(): the panel, or null where Claude cannot be asked */
export class Spot {
  constructor(app, chat) { this.app = app; this.chat = chat; this.box = null; app.on(what => { if (!this.box) return; if (what.has('week')) this.close(); else if (what.has('project') || what.has('sel') || what.has('notes') || what.has('loop')) this.label(); }); }
  /** the section whose name was clicked last, as long as nothing else was selected since */
  clicked(i) { const s = this.app.project?.sections[i]; if (s) this.touched = { section: i, name: s.name, mark: this.mark() }; }
  mark() { const s = this.app.state; return `${s.week}|${[...s.sel].join()}|${[...s.notes].join()}|${s.pattern}|${s.loop?.join()}`; }
  open(about = null) {
    if (!about && this.touched?.mark === this.mark() && this.app.project?.sections[this.touched.section]?.name === this.touched.name) about = { section: this.touched.section };
    const { app } = this, s = about?.section === undefined ? null : app.project?.sections[about.section]; if (!app.project) return; this.close(); hush(); this.chat()?.deafen(); this.about = s ? { name: s.name, k: s.k || 0 } : about; this.last = null; this.back = document.activeElement; const box = this.box = el('form', 'spot'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Say what you want');
    this.what = el('div', 'spot-what'); const shut = button('', () => this.close(), 'ic'); shut.innerHTML = icon('close'); shut.setAttribute('aria-label', 'Close'); const top = el('div', 'spot-top'); top.append(this.what, shut);
    this.field = el('input'); this.field.type = 'text'; this.field.maxLength = 1000; this.field.autocomplete = 'off'; this.field.placeholder = 'What should be different?'; this.field.setAttribute('aria-label', 'What should be different?'); const go = el('button', 'main', 'Do it'); go.type = 'submit'; const row = el('div', 'spot-row'); row.append(mentions(this.field, () => app.project), this.field, go);
    this.said = el('p', 'spot-said'); this.said.hidden = true; this.quick = el('div', 'spot-quick'); box.append(top, row, this.said, this.quick); box.onsubmit = e => { e.preventDefault(); this.run(this.field.value); };
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); this.close(); } }); document.body.append(box); this.outside = e => { if (!box.contains(e.target)) this.close(false); }; setTimeout(() => { if (this.box === box) addEventListener('pointerdown', this.outside, true); });
    this.label(); this.place(); this.field.focus({ preventScroll: true });
  }
  /** the section or instrument from the menu, wherever it is by now; null once it is gone */
  place_(about = this.about) { const { app } = this; if (about?.name !== undefined) { const i = app.project.sections.findIndex(x => x.name === about.name && (x.k || 0) === about.k); return i < 0 ? null : { section: i }; } return about?.track && !app.index.tracks.has(about.track) ? null : about; }
  label() {
    if (this.last?.changed && this.app.model.project !== this.last.changed) { this.last = null; this.said.querySelectorAll('button').forEach(b => b.remove()); }   // something else has happened since: neither can be undone on its own any more
    this.meant = meantBy(this.app, this.place_()); this.what.textContent = this.meant.a.kind === 'song' ? 'The whole song' : this.meant.a.label;
    this.quick.replaceChildren(...usual(this.app, this.meant).map(t => button(t, () => this.run(t))));
  }
  /** under what is meant, or above it, and always where it can be seen */
  place() {
    const { app, box } = this, { a, sel } = this.meant, song = app.views.song, notes = app.views.notes, w = Math.min(380, innerWidth - 16); box.style.width = `${w}px`; let x = innerWidth / 2 - w / 2, top = 90, foot = 90;
    const at = (view, l, y0, y1) => { const r = view.stick.getBoundingClientRect(); if (!view.W || !view.host.offsetParent) return; x = r.left + Math.min(Math.max(l, view.gutter), view.W - 60); top = r.top + Math.min(Math.max(y0, 0), view.H); foot = r.top + Math.min(Math.max(y1, view.top), view.H); };
    if (sel.kind === 'notes' && notes?.open) { const o = notes.open, l = o.q.notes.filter(n => sel.notes.includes(n.i)), rows = l.map(n => notes.rowOf(o, n)); at(notes, notes.x(Math.min(...l.map(n => n.t))), notes.y(Math.min(...rows)), notes.y(Math.max(...rows) + 1)); }
    else if (sel.kind === 'blocks') { const x_ = index(app.project), l = sel.ids.map(id => x_.clips.get(id)), rows = l.map(c => app.project.tracks.indexOf(trackOf(app.project, c.id))); at(song, song.x(Math.min(...l.map(c => c.t))), song.y(Math.min(...rows)), song.y(Math.max(...rows) + 1)); }
    else if (sel.kind === 'track') { const r = app.project.tracks.findIndex(t => t.id === sel.tracks[0]); at(song, 0, song.y(r), song.y(r + 1)); } else if (a.spans.length) at(song, song.x(a.spans[0][0]), 0, song.top); else at(song, song.gutter, 0, song.top);
    const h = box.offsetHeight, high = coarse() ? Math.max(innerHeight * 0.55, h + 16) : innerHeight, y = foot + 8 + h <= high - 8 ? foot + 8 : top - 8 - h >= 8 ? Math.min(top - 8 - h, high - h - 8) : high - h - 8; Object.assign(box.style, { left: `${Math.min(Math.max(x, 8), innerWidth - w - 8)}px`, top: `${Math.max(y, 8)}px` });   // the keyboard of a phone takes the lower half
  }
  run(words) {
    words = words.trim(); if (!words) return; const { app } = this, chat = this.chat(), about = this.about; this.last = null; const done = atOnce(app, words, this.meant); if (!done) return this.ask(words); hush(); this.last = { changed: done.changed, words }; chat?.record(words, done);
    this.field.value = ''; const say = el('span', '', done.said); this.said.replaceChildren(say); done.later?.then(text => { if (this.box && say.isConnected) { say.textContent = text; this.place(); if (app.takes?.open && !this.field.value) this.field.blur(); } if (text) announce(text); }); this.said.hidden = false; const { changed } = done, twice = e => e.detail > 1, back = () => { this.last = null; if (changed) { app.back('undo'); this.about = about; this.label(); } };   // a double click on a wish must not press what comes up under it
    for (const o of done.buttons || []) this.said.append(button(labelOf(o), () => { this.close(false); app.say(press(app, o).said, null, 6000); }));
    if (changed) this.said.append(button('Undo', e => { if (twice(e)) return; back(); this.told('Undone'); }));
    if (chat && !chat.dead) this.said.append(button('Ask Claude instead', e => { if (twice(e)) return; if (chat.busy) { app.say('Claude is still working on your last wish.'); return; } back(); this.ask(words); })); announce(done.said); this.place(); this.field.focus({ preventScroll: true });
  }
  told(text) { this.said.replaceChildren(el('span', '', text)); announce(text); this.field.focus({ preventScroll: true }); }
  ask(words) {
    const chat = this.chat(); if (!chat || chat.dead) { this.said.hidden = false; this.told('That is not one of the simple wishes, and Claude cannot be asked here. Try one of these, or "make the chords fit my voice":'); this.place(); return; }
    if (chat.busy) { this.said.hidden = false; this.told('Claude is still working on your last wish.'); return; } const about = this.place_(); this.close(false); chat.point(about); chat.send(words, false, true);
  }
  close(focus = true) { if (!this.box) return; removeEventListener('pointerdown', this.outside, true); this.box.remove(); this.box = null; if (focus && this.back?.isConnected) this.back.focus({ preventScroll: true }); }
}

export function install(app, chat) {
  const spot = app.spotField = new Spot(app, chat), item = about => [{ label: 'Say what you want', key: 'Ctrl K', run: () => spot.open(about) }], name = `Say what you want (${CMD} K)`;
  // Not in app.keys: those are silent while somebody types, and after a question the cursor stays in the panel's field.
  addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'k' || document.querySelector('dialog[open], #menu:not([hidden])')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) spot.open(); }, true);
  for (const v of [app.views.song, app.views.notes]) v?.host?.addEventListener('pointerdown', () => { spot.touched = null; chat()?.unmean(); }, true);   // whoever clicks elsewhere has left the section
  app.model.on(c => { if (c.kind === 'swap' && spot.last?.changed === c.prev && onlySounds(c.prev, app.model.project)) spot.last.changed = app.model.project; });
  app.pointed = i => { spot.clicked(i); chat()?.mean(i); };   // told by the timeline when the menu really opens: "Find anything" lists the menus of all sections as well
  app.adds.section.push(i => item({ section: i })); app.adds.block.push(() => app.state.sel.size ? item(null) : []); app.adds.notes.push(() => app.state.notes.size ? item(null) : []); app.adds.track.push(id => item({ track: id }));
  for (const [id, where] of [['#new-loop', 'before'], ['#note-act', 'prepend']]) { const b = button('', () => spot.open(), 'ic spot-open'); b.innerHTML = icon('chat'); b.title = name; b.setAttribute('aria-label', name); document.querySelector(id)?.[where](b); }
}
