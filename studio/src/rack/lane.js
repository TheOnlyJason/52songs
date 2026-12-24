import * as M from '../model.js';
import * as D from './detail.js';
import * as R from './steps.js';
import { dialog, say } from '../ui.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const signed = x => `${x > 0 ? '+' : '−'}${Math.abs(x)}`;
const WORDS = { level: x => `${Math.round(x * 100)} %`, pitch: x => Math.round(x) ? `${signed(Math.round(x))} semitone${Math.abs(Math.round(x)) === 1 ? '' : 's'}` : 'its own pitch', side: x => Math.abs(x) < 0.05 ? 'middle' : `${Math.round(Math.abs(x) * 100)} % ${x < 0 ? 'left' : 'right'}`, late: (x, ms) => Math.abs(x) < 0.025 ? 'on the beat' : `${Math.round(Math.abs(x) * ms)} ms ${x < 0 ? 'early' : 'late'}` };
const ENDS = { level: ['loud', 'soft'], pitch: ['high', 'low'], side: ['right', 'left'], late: ['late', 'early'] };

/** Level, pitch, side and place in time of every hit of the chosen row, drawn over all steps with one pull */
export class Lane {
  constructor(rack) {
    this.rack = rack; this.what = null; this.at = 0; this.host = el('div', 'lane'); this.bar = el('div', 'lane-bar'); this.words = el('div', 'seg'); this.words.setAttribute('role', 'group'); this.words.setAttribute('aria-label', 'Draw over the steps'); this.note = el('output', 'lane-note'); this.hands = el('button', '', 'Hands'); this.hands.title = 'Looser, flam, thinner: the row or the whole kit as hands would play it'; this.hands.onclick = () => this.byHand();
    this.tabs = Object.entries(D.LANES).map(([id, l]) => { const b = el('button', '', l.name); b.title = `Draw the ${l.name === 'Late' ? 'place in time, early or late,' : l.name.toLowerCase()} of every hit`; b.onclick = () => { this.what = this.what === id ? null : id; this.rack.draw(); if (this.what) this.rack.rows.find(r => r.track === this.row?.t.id && r.row === this.row.row)?.el.scrollIntoView({ block: 'nearest' }); }; b.dataset.v = id; return b; });
    this.words.append(...this.tabs); this.bar.append(this.words, this.note, this.hands); this.face = el('canvas', 'lane-face'); this.face.tabIndex = 0; this.face.setAttribute('role', 'slider'); this.host.append(this.bar, this.face); this.listen();
  }
  get row() { const r = this.rack.row; return r?.t.kind === 'drums' && r.row !== null ? r : null; }
  get hits() { const r = this.row; return r ? D.hitsIn(this.rack.p, r.t.id, r.row, this.rack.view) : []; }
  spell(h, x) { return WORDS[this.what](x, this.rack.view.step * 60000 / this.rack.p.bpm); }

  listen() {
    const { face } = this, { app } = this.rack; let pull = null;
    const spot = e => { const b = face.getBoundingClientRect(), l = D.LANES[this.what], y = Math.min(Math.max((e.clientY - b.top - 5) / (b.height - 10), 0), 1); return { x: (e.clientX - b.left - this.left) / this.size, v: l.hi - y * (l.hi - l.lo) }; };
    const sweep = to => {
      const r = this.row, from = pull.last, [a, z] = [Math.min(from.x, to.x), Math.max(from.x, to.x)], own = this.hits.filter(h => h.x < z + 1e-6 && h.x + h.w > a - 1e-6), list = own.map(h => { const x = Math.min(Math.max(h.x + h.w / 2, a), z), f = to.x === from.x ? 1 : (x - from.x) / (to.x - from.x); return [h, from.v + (to.v - from.v) * f]; }); pull.last = to; if (!list.length || !r) return;
      if (!app.edit(`${this.what === 'late' ? 'timing' : this.what} of ${r.t.rows[r.row]}`, p => D.put(p, r.t.id, r.row, this.rack.view, this.what, list), { merge: pull.key, long: true })) return; const [h] = list.at(to.x < from.x ? 0 : -1); this.at = this.hits.findIndex(k => k.id === h.id); this.tell(); this.heard(h.id);
    };
    face.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); face.focus({ preventScroll: true }); if (!this.hits.length) return say(this.row ? 'This row has no steps yet: click some first' : 'Choose a drum first'); face.setPointerCapture(e.pointerId); pull = { id: e.pointerId, key: `lane${Date.now()}`, last: spot(e) }; this.told = null; sweep(pull.last); });
    face.addEventListener('pointermove', e => { if (pull?.id !== e.pointerId) return; for (const m of e.getCoalescedEvents?.() || []) if (m.clientX || m.clientY) sweep(spot(m)); sweep(spot(e)); }); for (const ev of ['pointerup', 'pointercancel']) face.addEventListener(ev, e => { if (pull?.id === e.pointerId) pull = null; });
    face.addEventListener('dblclick', e => { const x = spot(e).x, h = this.hits.find(k => x >= k.x && x < k.x + k.w); if (h) this.set(h, D.LANES[this.what].rest); });
    face.addEventListener('keydown', e => {
      const l = this.hits, i = Math.min(Math.max(this.at, 0), l.length - 1), h = l[i], side = { ArrowLeft: -1, ArrowRight: 1 }[e.key], up = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!h || e.ctrlKey || e.metaKey || e.altKey || (!side && !up)) return; e.preventDefault(); e.stopPropagation();
      if (side) { this.at = Math.min(Math.max(i + side, 0), l.length - 1); this.paint(); this.tell(); } else this.set(h, h[this.what] + up * { level: 0.1, pitch: 1, side: 0.1, late: 0.05 }[this.what]);
    });
  }
  set(h, x) { const r = this.row; this.at = this.hits.findIndex(k => k.id === h.id); if (this.rack.app.edit(`${this.what === 'late' ? 'timing' : this.what} of ${r.t.rows[r.row]}`, p => D.put(p, r.t.id, r.row, this.rack.view, this.what, [[h, x]]), { merge: `lane ${h.id} ${this.what}` })) { this.told = null; this.heard(h.id); } this.tell(); }
  heard(id) { const { player } = this.rack.app, h = !player.playing && id !== this.told && this.hits.find(k => k.id === id); if (h) player.audition(h.c, h.m, this.row.t.id); this.told = id; }
  tell(text) { const r = this.row, h = this.hits[this.at]; this.note.textContent = text ?? (this.what && r && h ? `${r.t.rows[r.row]}, step ${h.k + 1}: ${this.spell(h, h[this.what])}` : r ? r.t.rows[r.row] : 'Choose a drum'); if (h && this.what) { this.face.setAttribute('aria-valuetext', this.note.textContent); this.face.setAttribute('aria-valuenow', String(M.round(h[this.what]))); } }

  draw() {
    const { rack } = this, kit = rack.p.tracks.some(t => t.kind === 'drums'), off = rack.app.readOnly; this.host.hidden = !kit || Boolean(rack.pads?.open) || !this.row; rack.host.classList.toggle('drawing', !this.host.hidden && Boolean(this.what)); if (this.host.hidden) return;
    for (const b of this.tabs) b.setAttribute('aria-pressed', String(b.dataset.v === this.what)); this.hands.disabled = off; this.face.hidden = !this.what; if (this.what) { const l = D.LANES[this.what]; this.face.setAttribute('aria-label', `${l.name} of every hit: left and right choose one, up and down change it`); this.face.setAttribute('aria-valuemin', l.lo); this.face.setAttribute('aria-valuemax', l.hi); } this.at = Math.min(this.at, Math.max(this.hits.length - 1, 0)); this.paint(); this.tell();
  }
  paint() {
    if (!this.what || !this.row) return; const { face, rack } = this, W = face.clientWidth, H = face.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!W || !H) return; if (face.width !== Math.round(W * d) || face.height !== Math.round(H * d)) { face.width = Math.round(W * d); face.height = Math.round(H * d); }
    const line = !rack.narrow && rack.rows.find(r => r.kind === 'drum' && r.track === this.row.t.id && r.row === this.row.row)?.line.getBoundingClientRect(), own = face.getBoundingClientRect(), n = rack.view.count; this.left = line ? line.left - own.left : 44; this.size = (line ? line.width + 2 : W - 50) / n;
    const g = face.getContext('2d'), l = D.LANES[this.what], Y = v => 5 + (H - 10) * (l.hi - Math.min(Math.max(v, l.lo), l.hi)) / (l.hi - l.lo), X = x => this.left + x * this.size, group = rack.grid.group, zero = Y(l.rest); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    for (let k = 0; k < n; k++) { g.fillStyle = Math.floor(k / group) % 2 ? '#2d3840' : '#333f47'; g.fillRect(X(k), 0, this.size - 2, H); } g.fillStyle = '#5d6e79'; g.fillRect(this.left, Math.round(zero), n * this.size - 2, 1);
    this.hits.forEach((h, i) => { const x = X(h.x) + 1, w = Math.max(h.w * this.size - 4, 2), y = Y(h[this.what]), base = this.what === 'level' ? H - 5 : zero; g.fillStyle = this.row.t.color; g.globalAlpha = 0.55; g.fillRect(x, Math.min(y, base), w, Math.max(Math.abs(base - y), 1)); g.globalAlpha = 1; g.fillStyle = i === this.at && document.activeElement === face ? '#ffb066' : '#f5f8f9'; g.fillRect(x, y - 1.5, w, 3); });
    g.font = '500 13px Barlow, sans-serif'; g.textAlign = 'right'; g.fillStyle = '#b1bec6'; g.clearRect(0, 0, this.left - 2, H); const [top, low] = ENDS[this.what]; g.textBaseline = 'top'; g.fillText(top, this.left - 7, 4); g.textBaseline = 'bottom'; g.fillText(low, this.left - 7, H - 3);
  }

  byHand() {
    const { rack } = this, r = this.row, at = r && R.blockAt(rack.p, r.t.id, rack.view.from); if (!at?.q.notes.length) return say('Nothing plays here yet: click some steps first'); hands(rack.app, at.q.id, [[r.t.rows[r.row], r.row], [`All of ${r.t.name}`, undefined]]);
  }
}

/** Sliders that start from the loop as it is now: every move counts from there, and all of them together are one step to undo. who: [[name, what byHand() takes for it], ...] */
export function hands(app, id, who) {
  const start = app.project, { index } = M, drums = index(start).tracks.get(index(start).pats.get(id).track).kind === 'drums', key = `hands${Date.now()}`, set = {}, box = el('div', 'panel rack-hands'); let [[, which]] = who;
  const go = () => app.edit('played by hand', p => M.setNotes(p, id, D.byHand(start, id, set, which)), { merge: key, long: true }), per = v => v ? `${Math.round(v * 100)} %` : 'off', ms = v => `${Math.round(Math.abs(v) * 1000)} ms`;
  const line = (name, what, min, max, words) => { const l = el('label', 'wide'), i = el('input'), o = el('output'), show = () => { o.textContent = words(+i.value); i.setAttribute('aria-valuetext', o.textContent); }; Object.assign(i, { type: 'range', min, max, step: (max - min) / 100, value: 0 }); i.oninput = () => { set[what] = Math.abs(+i.value) < 1e-6 ? 0 : +i.value; show(); go(); }; show(); l.append(el('span', '', name), i, o); return l; };
  const seg = el('div', 'seg'), show = () => { for (const [k, b] of [...seg.children].entries()) { const on = who[k][1] === which; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } }; seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'What it changes'); seg.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...seg.children], b = l[(l.findIndex(x => x.tabIndex === 0) + d + l.length) % l.length]; b.click(); b.focus(); };
  seg.append(...who.map(([name, w]) => { const b = el('button', '', name); b.setAttribute('role', 'radio'); b.onclick = () => { which = w; show(); if (Object.values(set).some(Boolean)) go(); }; return b; })); show(); if (who.length > 1) box.append(seg);
  box.append(line('Looser', 'looser', 0, 1, per), ...(drums ? [line('Flam', 'flam', 0, 0.045, v => v ? ms(v) : 'off')] : [line('Strum', 'strum', -0.05, 0.05, v => Math.abs(v) < 5e-4 ? 'off' : `${ms(v)} ${v < 0 ? 'down' : 'up'}`), line('Joined', 'joined', 0, 1, per)]), line('Thinner', 'thinner', 0, 1, per), el('p', '', 'Let it play while you pull. It changes this loop, in every place where it plays.')); dialog('Hands', box, [], { light: true });
}
