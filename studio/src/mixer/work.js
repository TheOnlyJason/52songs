// Compressor and "make room": their settings, and a picture of the last seconds of what they take away.
import * as F from './effects.js';
import { chooser, el, slider } from './panel.js';

const SPAN = 5, DEEP = 18, clamp = (x, a, b) => Math.min(Math.max(x, a), b), dbOf = v => 20 * Math.log10(Math.max(v, 1e-4)), whole = d => `${Math.round(d)} dB`;
const K = [['Works from', { lo: -40, hi: 0 }, v => F.signedDb(v, false)], ['How strongly', { lo: 1, hi: 12, curve: 'log' }, v => `${v.toFixed(1)} to 1`], ['Attack', { lo: 0.5, hi: 100, curve: 'log' }, v => `${v < 10 ? v.toFixed(1) : Math.round(v)} ms`], ['Release', { lo: 20, hi: 1000, curve: 'log' }, v => `${Math.round(v)} ms`], ['Louder afterwards', { lo: 0, hi: 18 }, v => F.signedDb(v)]];
const deep = { lo: 1, hi: 24 }, long = { lo: 40, hi: 1000, curve: 'log' };

export class Work {
  constructor(m, comp, duck) {
    this.m = m; this.past = []; this.views = {}; const strip = patch => p => F.setStrip(p, m.id, patch);
    this.views.comp = this.view(comp, 'How far the compressor turns it down, over the last five seconds'); this.amount = slider('Amount', x => m.edit('compressor', strip({ comp: F.squeeze(x) }), `comp ${m.id}`)); this.warm = slider('Warmth', x => m.edit('warmth', strip({ drive: x > 0.01 ? Math.round(x * 100) / 100 : undefined }), `drive ${m.id}`)); this.warm.title = 'Soft saturation in front of the compressor';
    this.more = K.map(([name, r], k) => slider(name, x => { const c = [...(this.c.strip?.comp || F.squeeze(0.4))]; c[k] = Math.round(F.valueAt(r, x) * 10) / 10; m.edit('compressor', strip({ comp: c }), `comp ${m.id} ${k}`); })); this.off = el('button', 'flat', 'Switch off'); this.off.onclick = () => m.edit('compressor off', strip({ comp: undefined })); comp.append(this.amount, this.warm, ...this.more, this.off);
    this.by = chooser('Steps back for', () => this.others(), v => { const [by, row] = v ? v.split('|') : []; const { id } = m, now = this.c.duck; m.edit('make room', p => F.setChannel(p, id, { duck: v ? { by, ...(row ? { row: +row } : {}), db: now?.db ?? 8, ms: now?.ms ?? 200 } : undefined })); }); this.note = el('p', 'none', 'Every time the other one plays, this one gets quieter for a moment. That keeps kick and bass, or voice and chords, out of each other’s way.');
    const set = o => p => F.setChannel(p, m.id, { duck: { ...F.channelOf(p, m.id).duck, ...o } }); this.db = slider('How far', x => m.edit('make room', set({ db: Math.round(F.valueAt(deep, x)) }), `duck ${m.id} db`)); this.ms = slider('For how long', x => m.edit('make room', set({ ms: Math.round(F.valueAt(long, x) / 5) * 5 }), `duck ${m.id} ms`)); duck.append(this.by); this.views.duck = this.view(duck, 'How far it steps back, over the last five seconds'); duck.append(this.db, this.ms, this.note);
  }
  get c() { return F.channelOf(this.m.p, this.m.id) || {}; }
  view(page, label) { const c = el('canvas', 'past'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); page.append(c); return c; }
  /** what it can step back for: every other instrument, and the single drums of a kit */
  others() { return [['Nothing', ''], ...this.m.p.tracks.filter(t => t.id !== this.m.id && t.kind !== 'audio').flatMap(t => t.kind === 'drums' && t.rows.length > 1 ? [...t.rows.map((r, k) => [`${t.name}: ${r}`, `${t.id}|${k}`]), [`${t.name}: every hit`, t.id]] : [[t.name, t.id]])]; }
  draw(tab) {
    const c = this.c; if (tab === 'comp') { const s = c.strip || {}, on = Boolean(s.comp), v = s.comp || F.squeeze(0.4); this.amount.show(F.squeezed(s.comp), on ? `${Math.round(F.squeezed(s.comp) * 100)} %` : 'off'); this.warm.show(s.drive || 0, s.drive ? `${Math.round(s.drive * 100)} %` : 'off'); this.more.forEach((r, k) => { r.hidden = !on; r.show(F.share(K[k][1], v[k]), K[k][2](v[k])); }); this.off.hidden = !on; return; }
    const d = c.duck, key = d ? `${d.by}${d.row === undefined ? '' : `|${d.row}`}` : ''; this.by.show(key, this.others().find(([, k]) => k === key)?.[0] ?? 'Nothing'); this.db.hidden = this.ms.hidden = this.views.duck.hidden = !d; this.note.hidden = Boolean(d); if (d) { this.db.show(F.share(deep, d.db), whole(d.db)); this.ms.show(F.share(long, d.ms), `${Math.round(d.ms)} ms`); }
  }
  size() { for (const c of Object.values(this.views)) if (c.offsetWidth) { const d = Math.min(devicePixelRatio || 1, 2); c.width = c.clientWidth * d; c.height = c.clientHeight * d; } }
  paint(dt = 0) {
    const { m } = this, pl = m.app.player, tab = m.tab, c = this.views[tab]; if (this.whose !== m.id) { this.past = []; this.whose = m.id; } const now = performance.now() / 1000, g = pl.gain, live = g && performance.now() - g.t < 200; if (dt && pl.playing) { this.past.push({ t: now, comp: live ? -dbOf(g.comp) : 0, duck: live ? -dbOf(g.dip) : 0 }); while (this.past[0]?.t < now - SPAN) this.past.shift(); }
    if (!c?.offsetWidth) return; if (!c.dataset.on) { this.size(); c.dataset.on = 1; } const x = c.getContext('2d'), d = Math.min(devicePixelRatio || 1, 2), w = c.width / d, h = c.height / d, end = this.past.at(-1)?.t ?? now, y = v => clamp(v / DEEP, 0, 1) * (h - 2) + 1; x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#1a2025'; x.fillRect(0, 0, w, h); x.font = '500 13px Barlow Semi Condensed, Arial Narrow, sans-serif'; x.strokeStyle = '#2f3b43'; x.lineWidth = 1; for (const v of [6, 12]) { x.beginPath(); x.moveTo(0, Math.round(y(v)) + 0.5); x.lineTo(w, Math.round(y(v)) + 0.5); x.stroke(); }
    const l = this.past; if (l.length > 1) { const at = e => w - (end - e.t) / SPAN * w; x.beginPath(); x.moveTo(at(l[0]), 0); for (const e of l) x.lineTo(at(e), y(e[tab])); x.lineTo(w, 0); x.fillStyle = '#f59d4c55'; x.fill(); x.beginPath(); l.forEach((e, k) => k ? x.lineTo(at(e), y(e[tab])) : x.moveTo(at(e), y(e[tab]))); x.strokeStyle = '#f59d4c'; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = '#b1bec6'; for (const v of [6, 12]) x.fillText(`−${v}`, 4, y(v) - 3); const on = tab === 'comp' ? this.c.strip?.comp : this.c.duck, last = l.at(-1)?.[tab]; x.textAlign = 'right'; x.fillStyle = '#eaf0f3'; x.fillText(!on ? 'Off' : !pl.playing ? 'Press Play to see it work' : `${F.signedDb(-(last || 0))}`, w - 6, h - 7); x.textAlign = 'left';
  }
}
