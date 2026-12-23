// The places where the tools live. A tool says what it is and gets a place; it never touches the page around it.
//   side(tool)   a panel at the right edge:            {id, name, short?, icon, order, help?, open(host) -> {shown?(), hidden?()}}
//   desk(panel)  a panel in the place of the piano roll: {id, name, short?: the name on a phone on its side, order, help?, open(host) -> view}, see class Board
//   helps        a Map name -> one or two sentences for the help window; `help` above goes there, a tool without a panel sets its own
//   stage(what)  the whole window, for a while:         {name, open(host) -> {closed?()}}
import { $, icon } from './ui.js';

/** What the page expects of a panel in the place of the piano roll. A panel made of ordinary buttons and lists extends this; one drawn on a canvas extends View (view.js), which has all of it. */
export class Board {
  constructor(host, app) { this.host = this.scroll = host; this.app = app; this.zx = 1; this.drag = null; host.tabIndex = host.tabIndex < 0 ? 0 : host.tabIndex; }
  /** it was shown, or its size changed */
  fit() {}
  /** the playhead moved, sound started or stopped */
  ask() {}
  lettering() {}
  /** a key while this panel has the keyboard; true: taken */
  key(e) { return false; }
  zoom() {}
  stop() { this.drag = null; }
  home() {}
}

export class Shell {
  constructor(app) {
    this.app = app; this.tools = new Map(); this.desks = new Map([['notes', { id: 'notes', name: 'Notes', order: 10, el: $('#notes') }]]); this.on = null; this.helps = new Map();
    $('#rail').addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; const b = [...$('#rail').children]; b[(b.indexOf(document.activeElement) + d + b.length) % b.length]?.focus(); e.preventDefault(); e.stopPropagation(); });
    app.on(what => { if (what.has('tool')) this.turn(); if (what.has('desk') || what.has('panel')) this.lay(); });
  }
  side(tool) { if (tool.help) this.helps.set(tool.name, tool.help); this.tools.set(tool.id, { order: 50, ...tool }); this.rail(); let last = null; try { last = localStorage.getItem('52songs-studio/tool'); } catch { /* fine */ } if (last === tool.id && !this.app.state.tool && innerWidth >= 1100) this.show(tool.id); }
  desk(panel) {
    const el = document.createElement('section'); el.id = `desk-${panel.id}`; el.className = 'low'; el.hidden = true; el.setAttribute('aria-label', panel.name); $('main').append(el); if (panel.help) this.helps.set(panel.name, panel.help);
    this.desks.set(panel.id, { order: 50, ...panel, el }); for (const ev of ['pointerdown', 'focusin']) el.addEventListener(ev, () => this.app.set({ panel: panel.id })); this.tabs(); return el;
  }
  /** open a tool at the side. Its content is made the first time */
  show(id) { const t = this.tools.get(id); if (!t) return null; this.app.set({ tool: id }); return t.live; }
  hide() { this.app.set({ tool: null }); }
  toggle(id) { this.app.state.tool === id ? this.hide() : this.show(id); }
  /** a panel in the place of the piano roll, by name */
  go(id) { if (this.desks.has(id)) this.app.set({ desk: id, panel: id }); }
  turn() {
    const id = this.app.state.tool, t = this.tools.get(id), box = $('#tool'), was = this.tools.get(this.on); if (was && was !== t) { was.el.hidden = true; was.live?.hidden?.(); }
    this.on = t ? id : null; box.hidden = !t; document.body.classList.toggle('sided', Boolean(t)); if (t) {
      if (!t.el) { t.el = document.createElement('div'); t.el.className = `tool ${t.id}`; $('#tool-body').append(t.el); t.live = t.open(t.el) || {}; }
      t.el.hidden = false; $('#tool-name').textContent = t.name; box.setAttribute('aria-label', t.name); if (was !== t) t.live?.shown?.();
    }
    this.rail(); try { if (t) localStorage.setItem('52songs-studio/tool', id); else localStorage.removeItem('52songs-studio/tool'); } catch { /* fine */ }
  }
  lay() {
    const { desk, panel } = this.app.state; for (const d of this.desks.values()) { const mine = d.id === desk; d.el.hidden = !mine; if (mine && d.open && !d.view) { d.view = d.open(d.el); this.app.views[d.id] = d.view; } }
    if (panel !== 'song' && panel !== desk) return this.desks.has(panel) ? this.app.set({ desk: panel }) : this.app.set({ panel: desk }); this.tabs(); requestAnimationFrame(() => this.app.views[desk]?.fit());
  }
  sorted(map) { return [...map.values()].sort((a, b) => a.order - b.order); }
  rail() {
    const el = $('#rail'), now = this.app.state.tool, all = this.sorted(this.tools); el.hidden = !all.length; document.body.classList.toggle('railed', all.length > 0);
    el.replaceChildren(...all.map(t => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = t.id; b.innerHTML = icon(t.icon || t.id); const s = document.createElement('span'); s.textContent = t.short || t.name; b.append(s); b.title = t.name; b.setAttribute('aria-pressed', String(t.id === now)); b.onclick = () => this.toggle(t.id); return b; }));
  }
  tabs() {
    const all = this.sorted(this.desks), { desk, panel } = this.app.state, strip = $('#desks'); strip.hidden = all.length < 2;
    const tab = (d, on, go) => { const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.dataset.v = d.id; b.textContent = d.name; if (d.short) { b.dataset.short = d.short; b.setAttribute('aria-label', d.name); } b.setAttribute('aria-selected', String(on)); b.setAttribute('aria-controls', d.el?.id || d.id); b.tabIndex = on ? 0 : -1; b.onclick = go; return b; };
    strip.replaceChildren(...all.map(d => tab(d, d.id === desk, () => this.go(d.id)))); $('#tabs').replaceChildren(tab({ id: 'song', name: 'Song' }, panel === 'song', () => this.app.set({ panel: 'song' })), ...all.map(d => tab(d, panel === d.id, () => this.go(d.id))));
  }
  /** the whole window for one thing; returns a function that closes it */
  stage({ name, open }) {
    const d = document.createElement('dialog'); d.className = 'stage'; d.setAttribute('aria-label', name); document.body.append(d); d.showModal(); const live = open(d) || {};
    const shut = () => { if (d.open) d.close(); }; d.addEventListener('close', () => { live.closed?.(); d.remove(); }, { once: true }); return shut;
  }
}
