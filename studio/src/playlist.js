import { blockText } from './shown.js';
import { colorOf } from './clip/colors.js';
import { CARRIED, carried, carries } from './sounds/hand.js';
import { FONT, View, box, coarse, low, mix, short, tag } from './view.js';
import * as M from './model.js';
import { autoBeats, barBeat, gridBeats, snapBar, snapDown, snapTo } from './theory.js';
import { dialog, esc, icon } from './ui.js';
import { STEPS, onWave, waveOf } from './record/waves.js';
import { answer } from './tune/plan.js';
import { face, leadOf, rowsOf } from './sing/one.js';

const INK = '#161d22', PANEL = '#38444c', GO = '#f59d4c';
const ranges = new WeakMap(), signed = v => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;

export class Playlist extends View {
  constructor(host, app) {
    super(host, app, { gutter: 172, top: 68, label: 'Song timeline. Comma and full stop go to the previous and next block, Alt with up and down to the other instruments, arrow keys move the block and change its pitch, the menu key opens its menu.' });
    this.heads = document.createElement('div'); this.heads.className = 'heads'; this.heads.append(document.createElement('div')); this.stick.append(this.heads);
    this.heads.addEventListener('focusin', e => { const el = e.target.closest('.head'); if (el && e.target.matches(':focus-visible')) this.revealRow([...this.heads.firstChild.children].indexOf(el)); });
    app.on(what => { if (what.has('project') || what.has('week') || what.has('voices')) { this.rowsFit(); this.head(); this.measure(); } else this.redraw(); }); onWave(() => this.redraw()); this.dropping();
  }
  get beats() { return this.app.project ? this.app.length + this.app.project.bar * 2 : 16; }
  get tracks() { const { app } = this; return rowsOf(app.project, app.state.voices); }
  get rows() { return this.app.project ? this.tracks.length + this.extra.length : 1; }
  /** a row that is out of sight stands in the one of the voice it was made from */
  rowOfTrack(id) { const l = this.tracks, i = l.findIndex(t => t.id === id); return i < 0 && this.app.index.tracks.has(id) ? l.findIndex(t => t.id === leadOf(this.app.project)) : i; }
  /** groups and the whole mix, once a curve is drawn there: rows of their own below the instruments */
  get extra() { return this.app.curves?.extra || []; }
  minZoom() { return Math.max(0.2, (this.W - this.gutter - 4) / this.beats); }
  resized() { this.rowsFit(); this.head(); if (this.waiting) this.home(this.waiting); }
  rowsFit() {
    const touch = coarse(), small = low(); [this.mini, this.parts, this.bars] = short() ? [16, 27, 20] : touch ? [24, 34, 26] : small ? [18, 21, 19] : [24, 23, 21]; this.top = this.mini + this.parts + this.bars;
    this.gutter = this.host.clientWidth < 560 ? 92 : 172; this.rowH = Math.min(Math.max((this.H - this.top - this.bottom) / this.rows, touch ? 46 : innerHeight < 760 ? 26 : innerHeight < 860 ? 28 : 30), 64); this.strip = this.rowH < 28 ? 13 : this.rowH < 36 ? 15 : 17;
  }
  get grid() { const { app } = this, { snap } = app.state; return snap === 'auto' ? autoBeats(app.project, this.zx, coarse() ? 14 : 10) : gridBeats(app.project, snap); }
  home(part) { if (!this.settle(part)) return; const p = this.app.project, n = (this.W - this.gutter) / (coarse() ? 26 : 23); this.zoomTo(Math.max(part.t - p.bar * 2, 0), part.t + Math.max(n - 2, 6) * p.bar); this.app.state.clip && this.revealRow(this.rowOfClip(this.app.state.clip)); }
  show(ids) { const cs = ids.map(i => this.app.index.clips.get(i)).filter(Boolean); if (!cs.length) return; this.reveal(Math.min(...cs.map(c => c.t)), Math.max(...cs.map(c => c.t + c.len))); this.revealRow(this.rowOfClip(cs[0].id)); }
  rowOfClip(id) { return this.rowOfTrack(M.trackOf(this.app.project, id)?.id); }

  head() {
    const p = this.app.project, box = this.heads.firstChild, act = this.app.do; if (!p || !this.H) return; const seen = this.tracks.map(t => face(p, t, this.app.state.voices));
    Object.assign(this.heads.style, { top: `${this.top}px`, width: `${this.gutter}px`, height: `${this.H - this.top - this.bottom}px` }); this.heads.classList.toggle('small', this.gutter < 140);
    const extra = this.extra.map(id => [id, this.app.curves.title(id)]), ids = `${p.week} ${seen.map(t => `${t.id} ${t.name} ${t.color}`)} ${extra}`; if (this.headIds !== ids) {
      this.headIds = ids; box.replaceChildren(...seen.map(t => {
        const el = document.createElement('div'); el.className = 'head'; el.style.setProperty('--c', t.color);
        el.innerHTML = `<i></i><button type="button" class="name" id="track-${esc(t.id)}" title="Volume, pitch and more"><span>${esc(t.name)}</span><b></b></button><input type="range" id="vol-${esc(t.id)}" min="0" max="1.6" step="0.01" aria-label="${esc(t.name)}: volume"><button type="button" class="m" id="mute-${esc(t.id)}" aria-label="Mute ${esc(t.name)}" title="Mute">M</button><button type="button" class="s" id="solo-${esc(t.id)}" aria-label="Solo ${esc(t.name)}" title="Solo: hear only this. With Shift: add it to the others">S</button>`;
        const [, name, vol, m, s] = el.children; name.onclick = () => this.trackPanel(t.id); vol.oninput = () => act.tracks.volume(t.id, +vol.value); vol.ondblclick = () => act.tracks.volume(t.id, 1); m.onclick = () => act.tracks.mute(t.id); s.onclick = e => act.tracks.solo(t.id, e.shiftKey);
        el.oncontextmenu = e => { e.preventDefault(); this.trackPanel(t.id); }; return el;
      }), ...extra.map(([id, name]) => { const el = document.createElement('div'), b = document.createElement('button'); el.className = 'head only'; b.type = 'button'; b.className = 'name'; b.title = 'Its curves over the song'; const s = document.createElement('span'); s.textContent = name; b.append(s); b.onclick = () => this.app.curves.enter(id); el.append(document.createElement('i'), b); return el; }));
    }
    for (const el of [...box.children].slice(seen.length)) el.style.height = `${this.rowH}px`; const solo = p.tracks.some(t => t.solo); this.leds = [];
    seen.forEach((t, i) => {
      const el = box.children[i], [led, name, vol, m, s] = el.children, v = t.vol ?? 1; el.style.height = `${this.rowH}px`; this.leds.push(led); el.classList.toggle('off', Boolean(t.mute || (solo && !t.solo)));
      name.lastChild.textContent = [t.tr ? signed(t.tr) : '', this.gutter < 140 && t.mute ? 'M' : '', this.gutter < 140 && t.solo ? 'S' : ''].filter(Boolean).join(' '); if (document.activeElement !== vol) vol.value = v; vol.title = `Volume ${Math.round(v * 100)} %`; vol.setAttribute('aria-valuetext', `${Math.round(v * 100)} %`); vol.style.setProperty('--v', `${v / 1.6 * 100}%`);
      m.setAttribute('aria-pressed', String(Boolean(t.mute))); s.setAttribute('aria-pressed', String(Boolean(t.solo))); for (const k of [vol, m, s]) k.disabled = this.app.readOnly;
    });
  }
  trackPanel(id) {
    const { app } = this, act = app.do, get = () => { const t = app.index.tracks.get(id); return t && face(app.project, t, app.state.voices); }, el = document.createElement('div'); el.className = 'panel';
    el.innerHTML = `<label class="wide"><span>Volume</span><input id="panel-vol" type="range" min="0" max="1.6" step="0.01"><output></output></label><div class="wide"><span>Pitch of the whole track</span><div class="step"><button type="button" id="panel-down" aria-label="Pitch down">${icon('minus')}</button><output></output><button type="button" id="panel-up" aria-label="Pitch up">${icon('plus')}</button></div></div><p><button type="button" id="panel-mute">Mute</button> <button type="button" id="panel-solo">Solo</button> <button type="button" id="panel-all">Select all its blocks</button></p>`;
    const [vol, tr] = el.querySelectorAll('output'), range = el.querySelector('input'), show = () => { const t = get(); if (!t) return; range.value = t.vol ?? 1; vol.textContent = `${Math.round((t.vol ?? 1) * 100)} %`; range.setAttribute('aria-valuetext', vol.textContent); tr.textContent = t.tr ? signed(t.tr) : '0'; el.querySelector('#panel-mute').setAttribute('aria-pressed', String(Boolean(t.mute))); el.querySelector('#panel-solo').setAttribute('aria-pressed', String(Boolean(t.solo))); for (const b of el.querySelectorAll('input, button:not(#panel-all)')) b.disabled = app.readOnly; };
    range.oninput = () => act.tracks.volume(id, +range.value); const on = (k, fn) => { el.querySelector(k).onclick = fn; }; on('#panel-down', () => act.tracks.pitch(id, -1)); on('#panel-up', () => act.tracks.pitch(id, 1)); on('#panel-mute', () => act.tracks.mute(id)); on('#panel-solo', () => act.tracks.solo(id)); on('#panel-all', () => { act.blocks.track(id); d.close(); });
    const more = [...(leadOf(app.project) === id ? [{ label: app.state.voices ? 'Show my voice as one row' : 'Show doubles and echo as rows', run: () => app.set({ voices: !app.state.voices }) }] : []), ...app.extra('track', id)].filter(i => i.run); if (more.length) { const row = document.createElement('p'); row.append(...more.map(i => { const b = document.createElement('button'); b.type = 'button'; b.textContent = i.label; b.onclick = () => { d.close(); i.run(); }; return b; })); el.append(row); }
    show(); const off = app.on(show), d = dialog(get().name, el, [], { light: true }); d.addEventListener('close', off, { once: true });
  }

  paint(g) {
    const { app, W, H, gutter: G, top: T, rowH, zx } = this, p = app.project; if (!p) return;
    const rows = this.tracks, S = app.state, x = app.index, len = app.length, X = b => Math.round(this.x(b)), a = this.from, b = this.to, solo = p.tracks.some(t => t.solo), end = Math.min(X(len), W);
    this.heads.firstChild.style.transform = `translateY(${-this.scroll.scrollTop}px)`; g.textBaseline = 'middle';
    g.fillStyle = '#273138'; g.fillRect(G, T, W - G, H - T); g.fillStyle = '#313c44'; if (end > G) g.fillRect(G, T, end - G, H - T);
    const four = p.bar * 4; g.fillStyle = '#ffffff09'; for (let t = Math.floor(a / four / 2) * 2 * four + four; t < Math.min(b, len); t += 2 * four) g.fillRect(X(t), T, X(Math.min(t + four, len)) - X(t), H - T);
    const every = p.bar * zx >= 11 ? 1 : 4, line = (t, c) => { g.fillStyle = c; g.fillRect(X(t), T, 1, H - T); };
    if (zx >= 13) for (let t = Math.ceil(a); t < Math.min(b, len); t++) if (t % p.bar) line(t, '#2b353c'); for (let n = Math.floor(a / p.bar / every) * every; n * p.bar < Math.min(b, len); n += every) line(n * p.bar, n % 4 ? '#262f36' : '#1d252a');
    rows.forEach((t, r) => { const y = Math.round(this.y(r + 1)); if (y > T && y < H + 2) { g.fillStyle = '#20282e'; g.fillRect(G, y - 1, W - G, 1); } });
    const moving = this.drag && !this.drag.copy ? this.drag.ids : null;
    for (const sel of [false, true]) rows.forEach((t, r) => {
      const y = Math.round(this.y(r)); if (y > H || y + rowH < T) return; const quiet = Boolean(t.mute || (solo && !t.solo));
      for (const c of x.lanes.get(t.id)) if (S.sel.has(c.id) === sel && c.t + c.len > a && c.t < b) { g.globalAlpha = moving && moving.has(c.id) ? 0.3 : 1; this.block(g, c, t, y, { sel, quiet, open: c.id === S.clip }); g.globalAlpha = 1; }
    });
    rows.forEach((t, r) => { const y = Math.round(this.y(r)); if (y > H || y + rowH < T) return; let last = -1; for (const c of x.lanes.get(t.id)) { if (c.mute) continue; const e = Math.min(last, c.t + c.len); if (c.t < e - 1e-3 && e > a && c.t < b) { const l = Math.max(X(c.t), G), w = Math.min(X(e), W) - l; g.fillStyle = '#141b20'; g.fillRect(l, y + rowH - 7, w, 5); g.fillStyle = '#fff'; for (let d = 0; d < w; d += 8) g.fillRect(l + d, y + rowH - 7, Math.min(4, w - d), 5); } last = Math.max(last, c.t + c.len); } });
    if (S.loop && S.looping) { g.fillStyle = '#10151866'; const l = Math.max(X(S.loop[0]), G), r = Math.min(X(S.loop[1]), W); if (l > G) g.fillRect(G, T, l - G, H - T); if (r < W) g.fillRect(Math.max(r, G), T, W - Math.max(r, G), H - T); }
    this.strips(g, X, len);
  }
  block(g, c, t, y, { sel, quiet, open } = {}) {
    const q = this.app.index.pats.get(c.p), X = Math.round(this.x(c.t)), w = Math.max(Math.round(this.x(c.t + c.len)) - X - 1, 2), Y = y + 1, h = this.rowH - 4, off = quiet || c.mute, base = off ? mix(t.color, '#3b474f', 0.7) : t.color, G = this.gutter, l = Math.max(X, G), r = Math.min(X + w, this.W);
    box(g, X, Y, w, h, 4); g.fillStyle = sel ? mix(base, '#ffffff', 0.38) : base; g.fill();
    const strip = Math.min(this.strip, h); g.beginPath(); g.roundRect(X, Y, w, strip, [Math.min(4, w / 2), Math.min(4, w / 2), 0, 0]); g.fillStyle = sel ? '#ffffff66' : off ? '#10181d40' : '#ffffff36'; g.fill();
    if (t.kind === 'audio') this.wave(g, c, t, q, { X, Y, w, h, l, r, strip, off, sel }); else {
    let rg = ranges.get(q.notes); if (!rg) { let lo = 200, hi = -1; for (const n of q.notes) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); } const m = (lo + hi) / 2, s = Math.max(hi - lo, 9); ranges.set(q.notes, rg = [m + s / 2, s]); }
    const y0 = Y + strip + 2, hh = Y + h - y0 - 2, drums = t.kind === 'drums', nr = drums ? Math.max(t.rows.length - 1, 1) : rg[1], nh = Math.max(1.5, Math.min(3.5, hh / (nr + 1))); g.fillStyle = off ? '#1a222899' : '#141b20c4';
    if (hh > 4) for (let k = 0; k * q.len - (c.off || 0) < c.len - 1e-4; k++) for (const n of q.notes) {
      const s = k * q.len - (c.off || 0) + n.t; if (s < -1e-4 || s > c.len - 1e-4 || n.t > q.len - 1e-4) continue; const nx = this.x(c.t + s); if (nx > r) break; const nw = drums ? 2.5 : Math.max(Math.min(n.l, c.len - s) * this.zx - 1, 1.5); if (nx + nw < l) continue;
      g.fillRect(nx, y0 + (drums ? M.rowOf(t, n) / nr : (rg[0] - n.n) / nr) * (hh - nh), nw, nh);
    }
    g.fillStyle = '#10181d73'; for (let b = q.len - (c.off || 0); b < c.len - 1e-3; b += q.len) { const px = Math.round(this.x(c.t + b)); if (px > l && px < r) { g.fillRect(px, Y, 1, h); g.beginPath(); g.moveTo(px - 4, Y); g.lineTo(px + 5, Y); g.lineTo(px + 0.5, Y + 5); g.fill(); } } }
    if (c.mute) { g.save(); box(g, X, Y, w, h, 4); g.clip(); g.strokeStyle = '#141b2055'; g.lineWidth = 2; g.beginPath(); for (let d = l - h - ((l - X) % 9); d < r; d += 9) { g.moveTo(d, Y + h); g.lineTo(d + h, Y); } g.stroke(); g.restore(); }
    this.label(g, c, t, y, { sel, off });
    if (sel) { box(g, X + 0.75, Y + 0.75, w - 1.5, h - 1.5, 3.5); g.strokeStyle = open ? '#ffffff' : '#ffffffaa'; g.lineWidth = 1.5; g.stroke(); }
  }
  label(g, c, t, y, { sel, off, over }) {
    const q = this.app.index.pats.get(c.p), X = Math.round(this.x(c.t)), w = Math.max(Math.round(this.x(c.t + c.len)) - X - 1, 2), l = Math.max(X, this.gutter), r = Math.min(X + w, this.W), strip = Math.min(this.strip, this.rowH - 4), Y = y + 1, Z = Y + strip / 2 + 0.5; if (r - l <= 20) return; let right = r - 4; g.font = `600 13px ${FONT}`; g.textAlign = 'left';
    const loud = Math.round((c.g ?? 1) * 100), sung = t.kind === 'audio' && t.role === 'vocal' ? answer(this.app.project.samples[t.voices[q.notes[0]?.x || 0]?.layers[0].y.slice(1)]) : '';
    for (const s of [sung, c.tk?.at.length > 1 ? `Take ${c.tk.k + 1}/${c.tk.at.length}` : '', c.tr ? signed(c.tr) : '', sel && loud !== 100 ? `${loud} %` : '']) if (s) { const tw = g.measureText(s).width + 8; if (right - l > tw + 4) { right -= tw + 2; box(g, right + 2, Y + 1.5, tw, strip - 3, 3); g.fillStyle = '#141b20'; g.fill(); g.fillStyle = '#fff'; g.fillText(s, right + 6, Z); } }
    const mid = c.t + c.len / 2, s = this.app.project.sections.find(s => mid >= s.t && mid < s.t + s.len), name = this.clipText(g, blockText(q.name || '', t.name, s?.name), right - l - 6); if (over) { g.strokeStyle = over; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeText(name, l + 5, Z); } g.fillStyle = off && !sel ? '#dfe7eb' : INK; g.fillText(name, l + 5, Z);
  }
  /** the names of a row once more, in front of the curve that runs through them */
  names(g, r) {
    const { app } = this, t = this.tracks[r], S = app.state, moving = this.drag && !this.drag.copy ? this.drag.ids : null; if (!t) return; const quiet = t.mute || (app.project.tracks.some(k => k.solo) && !t.solo), y = Math.round(this.y(r));
    for (const c of app.index.lanes.get(t.id)) if (c.t + c.len > this.from && c.t < this.to && !moving?.has(c.id)) { const sel = S.sel.has(c.id), off = quiet || c.mute, base = off ? mix(t.color, '#3b474f', 0.7) : t.color; this.label(g, c, t, y, { sel, off, over: sel ? mix(base, '#ffffff', 0.62) : off ? mix(base, '#10181d', 0.25) : mix(base, '#ffffff', 0.21) }); }
  }
  /** a soft recording is drawn a little larger than it is, so that one can see where to cut */
  wave(g, c, t, q, { X, Y, w, h, l, r, strip, off, sel }) {
    const la = t.voices[q.notes[0]?.x || 0]?.layers[0], s = this.app.project.samples[la?.y.slice(1)], v = s?.src && waveOf(s.src), y0 = Y + strip, hh = h - strip, m = y0 + hh / 2, top = hh / 2 - 1.5, ink = off ? '#1a222899' : '#141b20d0'; if (!s || hh < 5) return;
    const spb = 60 / this.app.project.bpm, rate = 2 ** (((c.tr || 0) + (t.tr || 0) + (q.notes[0]?.n ?? 60) - 60) / 12), fi = M.fadeIn(c) * this.zx, fo = M.fadeOut(c) * this.zx, dim = b => M.fadeAt(c, b), faint = c.fi || c.fo, rest = coarse() ? 24 : 5;
    if (v.state === 'ready') {
      const per = spb * rate * STEPS / this.zx, a = (c.off || 0) * spb * rate * STEPS, once = M.goesRound(this.app.project, t, q) ? q.len * spb * rate * STEPS : Infinity, loud = v.top * (c.g ?? 1) * la.amp / 1.4142, up = []; g.fillStyle = ink; g.beginPath();
      for (let x = l; x < r; x++) { const at = (a + (x - X) * per) % once, i = Math.floor(at), j = Math.min(Math.max(Math.floor(at + per), i + 1), v.n); let lo = 0, hi = 0; for (let k = Math.max(i, 0); k < j; k++) { if (v.lo[k] < lo) lo = v.lo[k]; if (v.hi[k] > hi) hi = v.hi[k]; } const f = (faint ? dim((x - X) / this.zx) : 1) * loud / 127, z = e => Math.min(Math.abs(e * f) ** 0.7, 1) * top; up.push(x, m - Math.max(z(hi), 0.5), m + Math.max(z(lo), 0.5)); }
      for (let k = 0; k < up.length; k += 3) g.rect(up[k], up[k + 1], 1, up[k + 2] - up[k + 1]); g.fill(); g.fillStyle = '#10181d73'; for (let b = q.len - (c.off || 0); once < Infinity && b < c.len - 1e-3; b += q.len) { const px = Math.round(this.x(c.t + b)); if (px > l && px < r) g.fillRect(px, Y, 1, h); }
    } else {
      g.save(); box(g, X, y0, w, hh, 3); g.clip(); if (v.state !== 'loading') { g.strokeStyle = '#8c2f1f99'; g.lineWidth = 3; g.beginPath(); for (let d = l - hh - ((l - X) % 12); d < r; d += 12) { g.moveTo(d, y0 + hh); g.lineTo(d + hh, y0); } g.stroke(); }
      const words = { loading: 'Looking for the sound', missing: 'Recording not found', offline: 'Not here yet', broken: 'Cannot be read' }[v.state]; g.font = `600 13px ${FONT}`; const k = this.clipText(g, words, r - l - 14); if (k && hh > 14) { const n = g.measureText(k).width; g.fillStyle = '#141b20'; box(g, l + 4, m - 9, n + 8, 18, 3); g.fill(); g.fillStyle = '#fff'; g.fillText(k, l + 8, m + 0.5); } g.restore();
    }
    for (const [size, x0, d, at] of [[fi, X, 1, v => v], [fo, X + w, -1, v => c.len - v]]) if (size > 1) { const a = y0 + hh * (1 - dim(at(0))), b = y0 + hh * (1 - dim(at(size / this.zx))); g.fillStyle = '#10181d4d'; g.beginPath(); g.moveTo(x0, a); g.lineTo(x0, y0); g.lineTo(x0 + d * size, y0); g.lineTo(x0 + d * size, b); g.fill(); g.strokeStyle = '#ffffffcc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, a); g.lineTo(x0 + d * size, b); g.stroke(); }
    if (sel && w > 30 && !this.app.readOnly && w > 3.4 * rest) for (const x of [X + Math.max(fi, rest), X + w - Math.max(fo, rest)]) { g.beginPath(); g.arc(x, y0 + 3, 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#141b20'; g.stroke(); }
  }
  strips(g, X, len) {
    const { app, W, H, gutter: G, top: T, zx } = this, p = app.project, S = app.state, x = app.index, full = W - G, mx = b => G + b / this.beats * full, a = this.from, b = this.to;
    const own = colorOf(p.key, p.bpm).map(Math.round), hook = `rgb(${own})`, lit = `rgb(${own.map(v => Math.round(v + (255 - v) * 0.35))})`;   // that of its cover: with one yellow for all, ten songs were one picture
    g.fillStyle = '#20282e'; g.fillRect(G, 0, W - G, this.mini); const mh = (this.mini - 8) / this.tracks.length; this.tracks.forEach((t, r) => { g.fillStyle = t.color; g.globalAlpha = t.mute ? 0.25 : 0.85; for (const c of x.lanes.get(t.id)) g.fillRect(mx(c.t), 2 + r * mh, Math.max(c.len / this.beats * full - 0.6, 0.8), Math.max(mh - 0.5, 1)); }); g.globalAlpha = 1; g.fillStyle = hook; for (const s of p.sections) if (s.hook) g.fillRect(mx(s.t) + 0.5, this.mini - 4, Math.max(s.len / this.beats * full - 1, 1), 3);
    if (this.zx > this.minZoom() * 1.02) { const l = mx(a), r = mx(Math.min(b, this.beats)); g.fillStyle = '#12181cb0'; g.fillRect(G, 0, l - G, this.mini); g.fillRect(r, 0, W - r, this.mini); g.strokeStyle = '#e8eef1'; g.lineWidth = 1; g.strokeRect(l + 0.5, 0.5, Math.max(r - l - 1, 6), this.mini - 2); }
    const y1 = this.mini, y2 = this.mini + this.parts; g.fillStyle = '#2b353c'; g.fillRect(G, y1, W - G, this.parts + this.bars); g.font = `600 13px ${FONT}`; g.textAlign = 'left';
    p.sections.forEach((s, i) => { const l = X(s.t), r = X(s.t + s.len); if (r < G || l > W) return; const on = this.hover?.kind === 'section' && this.hover.i === i, L = Math.max(l, G); box(g, l + 1, y1 + 2, r - l - 2, this.parts - 4, 3); g.fillStyle = s.hook ? on ? lit : hook : on ? '#7d909c' : i % 2 ? '#54646e' : '#5f707b'; g.fill(); g.fillStyle = s.hook ? INK : '#ffffff'; g.fillText(this.clipText(g, s.name, Math.min(r, W) - L - 10), L + 6, y1 + this.parts / 2 + 0.5); });
    if (S.loop) { const l = X(S.loop[0]), r = X(S.loop[1]); g.fillStyle = S.looping ? '#f59d4c' : '#7a8a94'; g.globalAlpha = S.looping ? 0.42 : 0.3; g.fillRect(l, y2, r - l, this.bars); g.globalAlpha = 1; for (const e of [l, r]) g.fillRect(e - 1.5, y2, 3, this.bars); }
    const pace = [1, 2, 4, 8, 16, 32].find(k => k * p.bar * zx > 34) || 64; g.fillStyle = '#c4d0d7'; g.font = `500 13px ${FONT}`; for (let n = Math.max(Math.floor(a / p.bar / pace) * pace, 0); n * p.bar < Math.min(b, len); n += pace) { const l = X(n * p.bar); g.fillStyle = '#5d6e79'; g.fillRect(l, y2 + 3, 1, this.bars - 3); g.fillStyle = '#c4d0d7'; g.fillText(String(n + 1), l + 4, y2 + this.bars / 2 + 1.5); }
    g.fillStyle = '#1b2126'; g.fillRect(G, T - 1, W - G, 1); g.fillStyle = PANEL; g.fillRect(0, 0, G, H); g.fillStyle = '#1b2126'; g.fillRect(G - 1, 0, 1, H); g.fillStyle = '#c4d0d7'; g.textAlign = 'right'; ['Whole song', 'Sections', 'Bars'].forEach((s, i) => g.fillText(this.clipText(g, s, G - 14), G - 8, [this.mini / 2, y1 + this.parts / 2, y2 + this.bars / 2][i] + 1)); g.textAlign = 'left';
  }
  front(g) {
    const { app, W, H, gutter: G, top: T } = this, p = app.project, d = this.drag, S = app.state, v = app.player; if (!p) return;
    this.leds?.forEach((el, i) => { const k = v.playing ? Math.round(v.light(this.tracks[i]?.id) * 20) / 20 : 0; if (el.k !== k) { el.k = k; el.style.opacity = 0.5 + 0.5 * Math.min(k, 1); el.style.boxShadow = k > 0.15 ? `0 0 ${Math.round(k * 9)}px ${p.tracks[i].color}` : ''; } });
    g.save(); g.beginPath(); g.rect(G, 0, W - G, H); g.clip();
    if (d?.ids) {
      g.save(); g.beginPath(); g.rect(G, T, W - G, H - T); g.clip(); const next = d.kind === 'size' && M.index(d.preview(p));
      for (const id of d.ids) { const c = app.index.clips.get(id), t = (d.kind === 'move' && app.index.tracks.get(d.to)) || M.trackOf(p, id); if (c) this.block(g, next ? next.clips.get(id) || c : { ...c, t: c.t + d.dt }, t, Math.round(this.y(p.tracks.indexOf(t))), { sel: true, open: id === d.lead }); }
      g.restore();
    }
    if (d?.kind === 'box') { const l = this.x(Math.min(d.a, d.b)), r = this.x(Math.max(d.a, d.b)), t = this.y(Math.min(d.r, d.s)), b = this.y(Math.max(d.r, d.s)); g.fillStyle = '#ffffff1f'; g.fillRect(l, Math.max(t, T), r - l, b - Math.max(t, T)); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(l + 0.5, Math.max(t, T) + 0.5, r - l, b - Math.max(t, T)); }
    if (this.landing?.t != null && !d) { const { t, track } = this.landing, x = Math.round(this.x(t)), r = track && (track.kind === 'audio' || /^New (sound|drum)/.test(this.landing.text)) ? this.tracks.indexOf(track) : -1, y = r < 0 ? T : Math.round(this.y(r)); g.fillStyle = '#ffffff2e'; g.fillRect(x, y, W - x, r < 0 ? H - T : this.rowH); g.fillStyle = '#fff'; g.fillRect(x - 1, T, 2, H - T); tag(g, this.landing.text || `${r < 0 ? 'New track' : track.name}, bar ${barBeat(t, p)}`, this.last.x, this.last.y, W, H, G); }
    if (d?.kind === 'region') { const l = this.x(d.a), r = this.x(d.b); g.fillStyle = '#f59d4c66'; g.fillRect(l, this.mini + this.parts, r - l, this.bars); g.fillStyle = '#f59d4c1c'; g.fillRect(l, T, r - l, H - T); }
    const pos = app.spot ?? -1; if (S.mode !== 'loop' && v.sounding && S.follow) this.follow(pos);
    if (pos >= 0) { const x = Math.round(this.x(pos)), full = W - G; g.fillStyle = GO; if (x >= G - 6 && x <= W + 6) { g.fillRect(x - 1, T - 4, 2, H); g.beginPath(); g.moveTo(x - 7, T - this.bars + 6); g.lineTo(x + 7, T - this.bars + 6); g.lineTo(x, T - 3); g.fill(); } g.fillRect(G + pos / this.beats * full - 1, 0, 2, this.mini); }
    g.restore(); if (d?.text && this.last) tag(g, d.text, this.last.x, this.last.y, W, H, G);
  }

  hit(p) {
    const { app, gutter: G, top: T } = this, q = app.project; if (!q || p.x < G) return null; const S = app.state;
    if (p.y < this.mini) return { kind: 'mini' }; if (p.y < this.mini + this.parts) { const i = q.sections.findIndex(s => p.beat >= s.t && p.beat < s.t + s.len); return i < 0 ? null : { kind: 'section', i }; }
    if (p.y < T) { const near = S.loop && S.loop.map(b => Math.abs(this.x(b) - p.x)); return near && Math.min(...near) < (p.touch ? 16 : 7) ? { kind: 'edge', side: near[0] < near[1] ? 0 : 1 } : { kind: 'ruler' }; }
    const r = Math.floor(p.row), t = this.tracks[r]; if (!t) return { kind: 'none' }; const z = p.touch ? 18 : 8, more = p.touch ? 10 : 0, here = [];
    for (const c of app.index.lanes.get(t.id)) { const l = this.x(c.t), e = this.x(c.t + c.len), sel = S.sel.has(c.id), m = sel ? more : 0; if (p.x < l - m || p.x >= e + m) continue; const w = e - l, k = Math.min(z, w / 4), rest = p.touch ? 24 : 5, sound = t.kind === 'audio' && w > 30 && w > 3.4 * rest && (sel || !p.touch), y = this.y(r) + 1 + this.strip, near = p.touch ? 17 : 9, high = p.y < y + (p.touch ? Math.max(this.rowH * 0.32, 10) : Math.min((this.rowH - this.strip) * (this.rowH < 30 ? 0.3 : 0.4), 10)), fade = sound && high && p.y > y - (p.touch ? 14 : 3) && [['fi', l + Math.max(M.fadeIn(c) * this.zx, rest)], ['fo', e - 1 - Math.max(M.fadeOut(c) * this.zx, rest)]].map(([s, x]) => [s, Math.abs(p.x - x)]).sort((a, b) => a[1] - b[1]).find(f => f[1] < near)?.[0], edge = fade ? null : p.x > e - k ? 'r' : p.x < l + k && w > 36 ? 'l' : null; here.push({ ...(fade ? { fade } : {}), kind: 'clip', id: c.id, edge, track: t.id, r, sel, out: p.x < l || p.x >= e }); }
    const top = here.filter(h => h.sel).at(-1) || here.at(-1); return top ? { ...top, all: here.filter(h => !h.out).map(h => h.id) } : { kind: 'lane', track: t.id, r };
  }
  grabs(h) { return Boolean(h && (/mini|ruler|edge/.test(h.kind) || (h.kind === 'clip' && this.app.state.sel.has(h.id)))); }
  cursor(h) { return !h ? 'default' : h.kind === 'clip' ? h.edge || h.fade ? 'ew-resize' : 'grab' : { mini: 'grab', section: 'pointer', ruler: 'pointer', edge: 'ew-resize' }[h.kind] || 'default'; }
  over_(h) { const same = h?.kind === this.hover?.kind && h?.i === this.hover?.i && h?.id === this.hover?.id; if (same) return; const part = h?.kind === 'section' || this.hover?.kind === 'section'; this.hover = h; const c = h?.kind === 'clip' && this.app.index.clips.get(h.id), t = c ? `${this.app.index.pats.get(c.p).name}, bar ${barBeat(c.t, this.app.project)}${h.all?.length > 1 ? `. ${h.all.length} blocks play together here: click again for the one beneath` : ''}` : h?.kind === 'section' ? `${this.app.project.sections[h.i].name}: hear, copy, move or remove it` : h?.kind === 'lane' && !this.app.readOnly ? 'Double-click for a new loop' : h?.kind === 'ruler' ? 'Click: playhead here. Double-click: play from here. Drag: repeat this part' : ''; this.over.title = t; if (part) this.redraw(); }

  snap(b, free) { return free ? b : snapTo(b, this.grid); }
  aim(p) { const g = this.grid, b = p.free ? p.beat : g >= this.app.project.bar ? snapDown(p.beat + 4 / this.zx, g) : snapTo(p.beat, g); return Math.min(Math.max(b, 0), this.app.length); }
  press(h, p) {
    const { app } = this, S = app.state; if (!h) return null;
    if (h.kind === 'mini') { const go = q => { this.scroll.scrollLeft = ((q.x - this.gutter) / (this.W - this.gutter) * this.beats) * this.zx - (this.W - this.gutter) / 2; }; return { still: true, move: go }; }
    if (h.kind === 'section') return null;
    if (h.kind === 'ruler' || h.kind === 'edge') {
      const g = b => b.free ? 1 : app.project.bar, edge = h.kind === 'edge', fix = edge ? S.loop[1 - h.side] : p.beat, e = 3 / this.zx;
      const d = { kind: 'region', sideways: true, a: edge ? S.loop[0] : p.beat, b: edge ? S.loop[1] : p.beat, move: q => {
        const u = g(q), v = Math.min(Math.max(q.beat, 0), app.length), l = Math.min(fix, edge ? snapTo(v, u) : v), r = Math.max(fix, edge ? snapTo(v, u) : v); d.a = edge ? l : Math.floor((l + e) / u) * u; d.b = edge ? r : Math.min(Math.ceil((r - e) / u) * u, app.length); d.text = d.b > d.a ? `Repeat ${this.words(d.b - d.a)}` : '';
      }, end: q => { if (!edge && Math.abs(q.x - p.x) < 8) return this.click(h, q); if (d.b - d.a > 0.05) app.set({ loop: [d.a, d.b], looping: true, mode: 'song' }); else app.do.song.once(); } }; return d;
    }
    if (h.kind === 'lane' || h.kind === 'none') { const d = { kind: 'box', a: p.beat, b: p.beat, r: p.row, s: p.row, move: q => { d.b = q.beat; d.s = Math.min(Math.max(q.row, 0), this.rows); }, end: q => { const [a, b, r, s] = [Math.min(d.a, d.b), Math.max(d.a, d.b), Math.min(d.r, d.s), Math.max(d.r, d.s)], got = this.tracks.flatMap((t, i) => i + 1 > r && i < s ? app.index.lanes.get(t.id).filter(c => c.t < b && c.t + c.len > a).map(c => c.id) : []); app.select(q.shift || p.shift ? [...S.sel, ...got] : got); } }; return d; }
    if (app.readOnly) { app.edit(); return null; }
    if (!S.sel.has(h.id)) app.select(p.ctrl ? [...S.sel, h.id] : [h.id], h.id); else if (S.clip !== h.id) app.select(S.sel, h.id);
    const x = app.index, ids = new Set(app.state.sel), c0 = x.clips.get(h.id), q0 = x.pats.get(c0.p); this.redraw(); return h.fade ? this.fading(h, p, ids, c0) : h.edge ? this.sizing(h, p, ids, c0, q0) : this.moving(h, p, ids, c0, q0);
  }
  moving(h, p, ids, c0) {
    const { app } = this, pr = app.project, own = [...ids].map(i => app.index.clips.get(i)), first = Math.min(...own.map(c => c.t)), lanes = new Set([...ids].map(i => M.trackOf(pr, i).id)), from = app.index.tracks.get(h.track), free = lanes.size === 1 && from.kind !== 'drums';
    const d = { kind: 'move', ids, lead: h.id, dt: 0, to: null, copy: p.copy, move: q => {
      const by = q.beat - p.beat, bars = Math.round(by / pr.bar) * pr.bar, close = !q.free && app.state.snap === 'auto' && c0.len >= pr.bar - 0.01, whole = close && bars && (this.grid >= pr.bar || snapBar(by, pr.bar, this.zx) !== null), line = close && !whole ? snapBar(c0.t + by, pr.bar, this.zx) : null;   // whole bars come first: a loop with an upbeat keeps its place in the bar
      d.dt = M.round(Math.max(whole ? bars : line === null ? this.snap(by, q.free) : line - c0.t, -first)); d.copy = q.copy; const rows = this.tracks, t = rows[Math.min(Math.max(Math.floor(q.row), 0), rows.length - 1)]; d.to = free && t !== from && t.kind === from.kind ? t.id : null;
      const n = d.dt / pr.bar; d.text = [d.copy ? 'Copy to' : 'Bar', `${d.copy ? 'bar ' : ''}${barBeat(c0.t + d.dt, pr)}`, d.dt && !d.copy && !(d.to && this.W < 560) ? `(${this.words(Math.abs(d.dt))} ${n < 0 ? 'earlier' : 'later'})` : '', d.to ? from.kind === 'audio' ? `, on ${t.name}` : `, played by ${t.name}` : t !== from && !free ? lanes.size > 1 ? '' : ', drums stay on their row' : ''].filter(Boolean).join(' ').replace(' ,', ','); if (d.was !== d.copy) { d.was = d.copy; this.redraw(); }
    }, end: () => {
      if (!d.dt && !d.to) return; let made = [...ids]; const many = ids.size > 1 ? 'blocks' : 'block', under = d.copy ? [] : M.beneath(pr, ids).map(c => c.id);
      app.edit(d.copy ? `copy ${many}` : `move ${many}`, q => { let r = q; if (d.copy) { const [u, m] = M.duplicateClips(q, ids, d.dt); r = u; made = m; } else r = app.do.blocks.tight(M.moveClips(q, ids, d.dt), ids); return !d.to ? r : from.kind === 'audio' ? M.rowClips(r, made, d.to)[0] : M.retrackClips(r, made, d.to); }); app.select(made, d.copy ? made[0] : h.id); if (d.to) app.hear?.();
      if (!app.do.blocks.landed(made, under) && d.to && from.kind !== 'audio') app.say(`Now played by ${app.index.tracks.get(d.to).name}`, { label: 'Undo', now: true, run: () => app.undo() });
    } }; return d;
  }
  fading(h, p, ids, c0) {
    const { app } = this, side = h.fade, own = side === 'fi' ? M.fadeIn(c0) : M.fadeOut(c0), spb = 60 / app.project.bpm; let to = own;
    const d = { kind: 'size', sideways: true, ids, lead: h.id, preview: q => M.fadeClips(q, ids, side, to), move: q => {
      const raw = own + (q.beat - p.beat) * (side === 'fi' ? 1 : -1), g = Math.min(this.grid, 1); to = Math.min(Math.max(q.free ? raw : Math.round(raw / g) * g, 0), c0.len); d.text = to > 0.001 ? `Fade ${side === 'fi' ? 'in' : 'out'}: ${+to.toFixed(2)} beat${Math.abs(to - 1) < 1e-3 ? '' : 's'}, ${(to * spb).toFixed(1)} s` : `No fade ${side === 'fi' ? 'in' : 'out'}`;
    }, end: () => { app.edit(side === 'fi' ? 'fade in' : 'fade out', d.preview); } }; return d;
  }
  dropping() {
    const el = this.host, at = e => { const p = this.local(e), { app } = this, over = app.project && p.x >= this.gutter; return { t: over ? Math.min(Math.max((app.state.snap === 'auto' && !e.altKey ? snapBar(p.beat, app.project.bar, this.zx) : null) ?? snapTo(p.beat, this.grid), 0), app.length) : null, track: over && p.y >= this.top ? this.tracks[Math.floor(p.row)] : null }; };
    el.addEventListener('dragover', e => { if (!carries(e) || !this.app.project || !this.app.takeFiles) return; e.preventDefault(); e.dataTransfer.dropEffect = this.app.readOnly ? 'none' : 'copy'; this.last = this.local(e); this.landing = at(e); const s = carried(); if (s && !s.own && !s.file) this.landing.text = this.app.sounds.overWords(this.app.project, s, this.landing.track); this.ask(); });
    el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) { this.landing = null; this.ask(); } });
    el.addEventListener('drop', e => { if (!carries(e) || !this.app.takeFiles) return; e.preventDefault(); const { t, track } = at(e), near = this.app.state.snap === 'auto' && !e.altKey; this.landing = null; this.ask(); if (e.dataTransfer.types.includes(CARRIED)) { if (carried()) this.app.sounds.dropOver(this.app, carried(), { t, track, near }); return; } this.app.takeFiles([...e.dataTransfer.files], { t: t ?? undefined, near, track: track?.kind === 'audio' ? track.id : undefined }); });
  }
  sizing(h, p, ids, c0, q0) {
    const { app } = this, r = h.edge === 'r', at = r ? c0.t + c0.len : c0.t, start = c0.t - (c0.off || 0);
    const d = { kind: 'size', sideways: true, ids, lead: h.id, by: 0, preview: pr => [...ids].reduce((u, i) => { const c = M.index(u).clips.get(i); return M.resizeClip(u, i, h.edge, (r ? c.t + c.len : c.t) + d.by); }, pr), move: q => {
      const raw = at + q.beat - p.beat, least = q.free ? 0 : Math.min(this.grid, c0.len); let b = this.snap(raw, q.free); b = r ? Math.max(b, c0.t + least) : Math.min(b, c0.t + c0.len - least); if (r && !q.free) { const k = start + Math.max(Math.round((raw - start) / q0.len), 1) * q0.len; if (Math.abs(k - raw) <= Math.abs(b - raw) + 0.15) b = k; } d.by = b - at; const c = M.index(d.preview(app.project)).clips.get(h.id), n = c.len / q0.len; d.text = `${this.words(c.len)}${n > 1.01 ? `, loop plays ${+n.toFixed(2)} times` : ''}`;
    }, end: () => { const under = M.beneath(app.project, ids).map(c => c.id); if (d.by && app.edit(r ? 'block length' : 'block start', d.preview)) app.do.blocks.landed(ids, under); } }; return d;
  }
  words(b) { const p = this.app.project, n = b / p.bar; return n >= 0.999 && Math.abs(n - Math.round(n * 2) / 2) < 1e-3 ? `${+n.toFixed(1)} bar${n > 1.01 ? 's' : ''}` : `${+b.toFixed(2)} beat${Math.abs(b - 1) < 1e-3 ? '' : 's'}`; }

  click(h, p) {
    const { app } = this, S = app.state; if (!h) return;
    if (h.kind === 'mini') this.press(h, p).move(p); else if (h.kind === 'section') this.menu(h, p);
    else if (h.kind === 'ruler' || h.kind === 'edge') { app.do.song.to(this.aim(p)); }
    else if (h.kind === 'clip') {
      if (p.shift || p.ctrl || S.many) { const s = new Set(S.sel); s.has(h.id) ? s.delete(h.id) : s.add(h.id); return app.select(s); }
      const n = h.all.length, next = n > 1 && S.sel.size === 1 && S.sel.has(h.id) ? h.all[(h.all.indexOf(h.id) - 1 + n) % n] : h.id; this.was = next === h.id ? null : { id: h.id, at: Date.now() }; app.select([next], next);
    } else if (!S.many) app.set({ sel: new Set() });
  }
  dbl(h, p) { if (!h) return; if (h.kind === 'clip') this.app.do.blocks.open(this.was && Date.now() - this.was.at < 600 ? this.was.id : h.id); else if (h.kind === 'lane') this.menu(h, p); else if (h.kind === 'ruler') this.app.do.song.to(this.aim(p), true); }
  menu(h, p) {
    const { app } = this, act = app.do, x = app.index, pr = app.project, at = [p.ev.clientX, p.ev.clientY]; if (!h) return;
    if (h.kind === 'clip' && app.flKeys?.fl && !p.ctrl && !p.touch && !app.readOnly) { app.select([h.id], h.id); return act.blocks.remove(); }
    if (h.kind === 'clip') { if (!app.state.sel.has(h.id)) app.select([h.id], h.id); else if (app.state.clip !== h.id) app.select(app.state.sel, h.id); return app.menu(app.blockMenu(p.touch), ...at); }
    if (h.kind === 'section') app.pointed?.(h.i); if (h.kind === 'section') return app.menu(this.sectionMenu(h.i), ...at);
    const t = Math.min(Math.max(snapDown(p.beat, pr.bar), 0), app.length);
    if (h.kind === 'ruler' || h.kind === 'edge') return app.menu([{ label: 'Play from here', run: () => act.song.to(this.aim(p), true) }, { label: 'Repeat the marked part', on: app.state.looping, run: act.song.repeat }, { label: 'Paste blocks here', off: app.readOnly || !act.blocks.canPaste, run: () => act.blocks.paste(p.beat) }], ...at);
    if (h.kind === 'lane') app.menu(this.laneMenu(h.track, t), ...at);
  }
  sectionMenu(i) {
    const { app } = this, act = app.do.sections, pr = app.project, s = pr.sections[i], S = app.state, on = S.looping && S.loop && S.loop[0] === s.t && S.loop[1] === s.t + s.len, off = app.readOnly;
    return [{ label: on ? 'Stop repeating it' : 'Hear only this section, over and over', run: () => act.loop(i) }, { label: 'Play from here', run: () => app.do.song.to(s.t, true) }, app.sing?.item(i), '-', { label: 'Add a copy right after it', off, run: () => act.repeat(i) }, { label: 'Move it earlier', off: off || i === 0, run: () => act.move(i, -1) }, { label: 'Move it later', off: off || i === pr.sections.length - 1, run: () => act.move(i, 1) }, { label: 'Length', hint: this.words(s.len), off, sub: () => this.lengths(i) }, { label: 'Remove it from the song', off: off || pr.sections.length < 2, run: () => act.remove(i) }, ...app.extra('section', i)];
  }
  lengths(i) {
    const { app } = this, now = +(app.project.sections[i].len / app.project.bar).toFixed(2), to = n => () => app.do.sections.length(i, n), say = n => `${n} bar${n === 1 ? '' : 's'}`;
    return [{ title: `Length of ${app.project.sections[i].name}` }, { label: 'One bar longer', off: now >= 32, run: to(Math.floor(now) + 1) }, { label: 'One bar shorter', off: now <= 1, run: to(Math.ceil(now) - 1) }, '-', ...[1, 2, 3, 4, 6, 8, 12, 16, 24, 32].map(n => ({ label: say(n), on: n === now, run: to(n) }))];
  }
  laneMenu(track, t) {
    const { app } = this, act = app.do.blocks, x = app.index, off = app.readOnly, seen = new Set(), loops = x.lanes.get(track).map(c => x.pats.get(c.p)).filter(q => !seen.has(q.id) && seen.add(q.id)), bar = barBeat(t, app.project).replace(/\.1$/, '');
    if (x.tracks.get(track).kind === 'audio') return [...(app.audioAt?.(t, track) || []), { label: 'Paste blocks here', off: off || !act.canPaste, run: () => act.paste(t) }, { label: `Select all blocks of ${x.tracks.get(track).name}`, run: () => act.track(track) }, '-', { label: 'Remove this row', off: off || app.project.tracks.length < 2, run: () => app.edit(`remove ${x.tracks.get(track).name}`, q => M.removeTrack(q, track)) }];
    return [{ label: `New empty loop at bar ${bar}`, off, run: () => act.create(track, t) }, { label: 'Paste blocks here', off: off || !act.canPaste, run: () => act.paste(t) }, { label: `Select all blocks of ${x.tracks.get(track).name}`, run: () => act.track(track) }, '-', ...(loops.length ? [{ title: 'Or play one of its loops here' }] : []), ...loops.map(q => ({ label: q.name, hint: this.words(q.len), off, run: () => act.place(q.id, t) }))];
  }
  get here() { const { app } = this; return app.spot ?? app.index.clips.get(app.state.clip)?.t ?? 0; }
  newMenu() { const { app } = this, pr = app.project, t = Math.min(Math.max(snapDown(this.here, pr.bar), 0), Math.max(app.length - pr.bar, 0)); return [{ title: `New, empty loop at bar ${barBeat(t, pr).replace(/\.1$/, '')} for` }, ...pr.tracks.filter(k => k.kind !== 'audio').map(k => ({ label: k.name, off: app.readOnly, run: () => app.do.blocks.create(k.id, t) })), ...(app.audioAt ? ['-', { title: 'Or a recording' }, ...app.audioAt(t)] : [])]; }
  menuKey() {
    const { app } = this, c = app.state.sel.has(app.state.clip) && app.index.clips.get(app.state.clip); if (!app.project) return;
    if (c) { const r = this.rowOfClip(c.id); this.show([c.id]); this.revealRow(r); const e = this.spot(this.x(c.t) + 14, this.y(r) + this.rowH); return app.menu(app.blockMenu(), e.clientX, e.clientY, null, true); }
    const b = this.here, i = app.project.sections.findIndex(s => b >= s.t && b < s.t + s.len), e = this.spot(this.x(b), this.top + 6); app.menu([{ label: 'New loop at the playhead', off: app.readOnly, sub: () => this.newMenu() }, { label: 'Paste blocks at the playhead', off: app.readOnly || !app.do.blocks.canPaste, run: () => app.do.blocks.paste() }, ...(i < 0 ? [] : [{ label: `Section ${app.project.sections[i].name}`, sub: () => { app.pointed?.(i); return this.sectionMenu(i); } }])], e.clientX, e.clientY, null, true);
  }

  key(e) {
    const f = { '[': ['fi', 1], '{': ['fi', -1], ']': ['fo', 1], '}': ['fo', -1] }[e.key]; if (f && this.app.fade) return this.app.fade(...f);
    const { app } = this, p = app.project, d = { ',': -1, '.': 1 }[e.key], v = e.altKey && { ArrowUp: -1, ArrowDown: 1 }[e.key]; if ((!d && !v) || !p) return false; const c = app.index.clips.get(app.state.clip), lane = t => app.index.lanes.get(t.id) || []; let to;
    if (!c) to = p.tracks.map(lane).find(l => l.length)?.[0]; else if (d) { const l = lane(M.trackOf(p, c.id)); to = l[l.indexOf(c) + d]; } else for (let r = this.rowOfClip(c.id) + v; r >= 0 && r < this.tracks.length && !to; r += v) to = [...lane(this.tracks[r])].sort((a, b) => Math.abs(a.t - c.t) - Math.abs(b.t - c.t))[0];
    if (to) { app.select([to.id], to.id); this.show([to.id]); this.revealRow(this.rowOfClip(to.id)); const q = app.index.pats.get(to.p); app.announce(`${M.trackOf(p, to.id).name}, ${q.name}, bar ${barBeat(to.t, p)}, ${this.words(to.len)}${to.tr ? `, ${M.step(to.tr)}` : ''}`); } return true;
  }
}
