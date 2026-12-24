import { $, icon } from './ui.js';

export class Board {
  constructor(host, app) { this.host = this.scroll = host; this.app = app; this.zx = 1; this.drag = null; host.tabIndex = host.tabIndex < 0 ? 0 : host.tabIndex; }
  fit() {}
  ask() {}
  lettering() {}
  key(e) { return false; }
  zoom() {}
  stop() { this.drag = null; }
  home() {}
}

// what somebody wants to do, in the order a song is made. A tool that is not named here comes after them, by its own order and short name
const RAIL = [['', { chat: 'Claude', brain: 'Brain' }], ['Make', { sounds: 'Sounds', play: 'Play', jam: 'Jam', feed: 'Styles' }], ['Bring in', { record: 'Record', split: 'Stems' }], ['Shape', { arrange: 'Arrange', tune: 'Pitch' }], ['Finish', { doctor: 'Doctor', takes: 'Changes', clip: 'Clip' }]], NAMES = Object.assign({}, ...RAIL.map(g => g[1])), PLACES = Object.keys(NAMES), group = id => { const i = RAIL.findIndex(g => id in g[1]); return i < 0 ? RAIL.length : i; };
const ONE = 46, GAP = 7;   // a button in one column, and the space before a group (style.css)

export class Shell {
  constructor(app) {
    this.app = app; this.tools = new Map(); this.desks = new Map([['notes', { id: 'notes', name: 'Notes', order: 10, el: $('#notes') }]]); this.on = null; this.helps = new Map(); this.expect = 13; try { this.expect = +localStorage.getItem('52songs-studio/tools') || 13; } catch { /* as many as there are now */ } this.last = null; try { this.last = localStorage.getItem('52songs-studio/tool'); } catch { /* storage can be blocked */ }
    $('#rail').addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; const b = [...$('#rail').querySelectorAll('button')]; b[(b.indexOf(document.activeElement) + d + b.length) % b.length]?.focus(); e.preventDefault(); e.stopPropagation(); }); $('#rail').addEventListener('scroll', () => this.edges(), { passive: true }); new ResizeObserver(() => this.edges()).observe($('#rail'));
    $('#desks').addEventListener('keydown', e => { const l = [...$('#desks').children].map(b => b.dataset.v), at = l.indexOf(this.app.state.desk), to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: l.length - 1 }[e.key]; if (to === undefined) return; const id = l[(to + l.length) % l.length]; this.go(id); $(`#desks [data-v="${id}"]`)?.focus(); e.preventDefault(); e.stopPropagation(); });
    app.on(what => { if (what.has('tool')) this.turn(); if (what.has('desk') || what.has('panel')) this.lay(); });
  }
  side(tool) { if (tool.help) this.helps.set(tool.name, tool.help); this.tools.set(tool.id, { order: 50, ...tool }); this.rail(); if (this.last === tool.id && !this.app.state.tool && innerWidth >= 1100) this.show(tool.id); }
  desk(panel) {
    const el = document.createElement('section'); el.id = `desk-${panel.id}`; el.className = 'low'; el.hidden = true; el.setAttribute('aria-label', panel.name); $('main').append(el); if (panel.help) this.helps.set(panel.name, panel.help);
    this.desks.set(panel.id, { order: 50, ...panel, el }); for (const ev of ['pointerdown', 'focusin']) el.addEventListener(ev, () => this.app.set({ panel: panel.id })); this.tabs(); return el;
  }
  /** what comes up by itself takes no press for a moment: the finger was on its way to what is behind it */
  settle(el) { let was = el.hidden, calm = 0; new MutationObserver(() => { if (was && !el.hidden) { el.classList.add('fresh'); clearTimeout(calm); calm = setTimeout(() => el.classList.remove('fresh'), 500); } was = el.hidden; }).observe(el, { attributes: true, attributeFilter: ['hidden'] }); }
  /** a panel that is no longer needed goes, with its tab */
  drop(id) { const d = this.desks.get(id); if (!d?.el || id === 'notes') return; this.desks.delete(id); if (this.app.state.desk === id) this.app.set({ desk: 'notes', ...(this.app.state.panel === id ? { panel: 'notes' } : {}) }); delete this.app.views[id]; d.el.remove(); this.tabs(); }
  show(id) { const t = this.tools.get(id); if (!t) return null; this.app.set({ tool: id }); return t.live; }
  hide() { this.app.set({ tool: null }); }
  toggle(id) { this.app.state.tool === id ? this.hide() : this.show(id); }
  go(id) { if (!this.desks.has(id)) return; this.app.set({ desk: id, panel: id }); this.app.sheet?.clear(); }
  turn() {
    const id = this.app.state.tool, t = this.tools.get(id), box = $('#tool'), was = this.tools.get(this.on); if (was && was !== t) { was.el.hidden = true; was.live?.hidden?.(); }
    this.on = t ? id : null; box.hidden = !t; document.body.classList.toggle('sided', Boolean(t)); if (t) {
      if (!t.el) { t.el = document.createElement('div'); t.el.className = `tool ${t.id}`; $('#tool-body').append(t.el); t.live = t.open(t.el) || {}; }
      t.el.hidden = false; $('#tool-name').textContent = t.name; box.setAttribute('aria-label', t.name); if (was !== t) t.live?.shown?.();
    }
    this.rail(); if (t || was) { this.last = null; try { if (t) localStorage.setItem('52songs-studio/tool', id); else localStorage.removeItem('52songs-studio/tool'); } catch { /* storage can be blocked */ } }   // a song that opens before the tools are in says nothing about them
  }
  lay() {
    const { desk, panel } = this.app.state; document.body.classList.toggle('starting', desk === 'start'); for (const d of this.desks.values()) { const mine = d.id === desk; d.el.hidden = !mine; if (mine && d.open && !d.view) { d.view = d.open(d.el); this.app.views[d.id] = d.view; } }
    if (panel !== 'song' && panel !== desk) return this.desks.has(panel) ? this.app.set({ desk: panel }) : this.app.set({ panel: desk }); this.tabs(); requestAnimationFrame(() => this.app.views[desk]?.fit());
  }
  sorted(map) { return [...map.values()].sort((a, b) => a.order - b.order); }
  get railed() { const at = t => PLACES.includes(t.id) ? PLACES.indexOf(t.id) : 100 + t.order; return [...this.tools.values()].sort((a, b) => at(a) - at(b)); }
  rail() {
    const el = $('#rail'), now = this.app.state.tool, all = this.railed, old = new Map([...el.querySelectorAll('button')].map(b => [b.dataset.v, b]));
    const list = all.map((t, i) => {
      let b = old.get(t.id); if (!b) { b = document.createElement('button'); b.type = 'button'; b.dataset.v = t.id; b.innerHTML = icon(t.icon || t.id); const s = document.createElement('span'); s.textContent = NAMES[t.id] || t.short || t.name; b.append(s); b.title = t.name; b.onclick = () => this.toggle(t.id); }
      b.classList.toggle('new', i > 0 && group(t.id) !== group(all[i - 1].id)); b.setAttribute('aria-pressed', String(t.id === now)); return b;
    });
    const nodes = list.flatMap((b, i) => { const g = RAIL[group(all[i].id)]?.[0]; if (!g || (i && group(all[i].id) === group(all[i - 1].id))) return [b]; const cap = [...el.querySelectorAll('small')].find(c => c.textContent === g) || Object.assign(document.createElement('small'), { textContent: g }); return [cap, b]; });
    if (nodes.length !== el.children.length || nodes.some((b, i) => el.children[i] !== b)) el.replaceChildren(...nodes); this.edges(); const on = now && list.find(b => b.dataset.v === now); if (on && now !== this.seen) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); this.seen = now;
  }
  /** a strip that is longer than its place fades out where it goes on */
  edges() { const el = $('#rail'), there = el.querySelectorAll('button').length, n = this.all ? there : Math.max(there, this.expect), two = innerWidth >= 700 && innerHeight > 500 && el.clientHeight > 0 && n * ONE + 4 * GAP + 12 > el.clientHeight; if (this.all && there !== this.expect) { this.expect = there; try { localStorage.setItem('52songs-studio/tools', there); } catch { /* counted anew next time */ } } if (document.body.classList.contains('two-rows') !== two) { document.body.classList.toggle('two-rows', two); this.app.views && requestAnimationFrame(() => { for (const v of Object.values(this.app.views)) v.fit?.(); }); }
    const row = el.scrollWidth > el.clientWidth + 2, at = row ? el.scrollLeft : el.scrollTop, left = row ? el.scrollWidth - el.clientWidth - at : el.scrollHeight - el.clientHeight - at; el.classList.toggle('before', at > 2); el.classList.toggle('after', left > 2); el.classList.toggle('row', row); }
  tabs() {
    const { desk, panel } = this.app.state, all = this.sorted(this.desks).filter(d => d.id === desk || !d.when || d.when()), strip = $('#desks');
    const tab = (d, on, go) => { const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.dataset.v = d.id; b.textContent = d.name; if (d.short) { b.dataset.short = d.short; b.setAttribute('aria-label', d.name); } b.setAttribute('aria-selected', String(on)); b.setAttribute('aria-controls', d.el?.id || d.id); b.tabIndex = on ? 0 : -1; b.onclick = go; return b; };
    strip.replaceChildren(...all.map(d => tab(d, d.id === desk, () => this.go(d.id)))); $('#tabs').replaceChildren(tab({ id: 'song', name: 'Song' }, panel === 'song', () => this.app.set({ panel: 'song' })), ...all.map(d => tab(d, panel === d.id, () => this.go(d.id))));
  }
  stage({ name, open }) {
    dispatchEvent(new Event('studio:covered')); const d = document.createElement('dialog'); d.className = 'stage'; d.setAttribute('aria-label', name); document.body.append(d); d.showModal(); const live = open(d) || {};
    const shut = () => { if (d.open) d.close(); }; d.addEventListener('close', () => { live.closed?.(); d.remove(); }, { once: true }); return shut;
  }
}
