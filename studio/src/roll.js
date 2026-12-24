import { FONT, View, box, coarse, low, mix, tag, short } from './view.js';
import * as M from './model.js';
import { chordAt } from './brain/harmony.js';
import { pulled, roll } from './rack/detail.js';
import { kindOf } from './rack/groove.js';
import { sounding } from './score.js';
import { barBeat, belongs, gridBeats, inKey, isBlack, noteName, snapDown, snapTo, stepInKey } from './theory.js';

const HIGH = 108, LOW = 21, RULER = 24, FULL = 1.6, INK = '#161d22', GO = '#f59d4c', signed = v => `${v > 0 ? '+' : '−'}${Math.abs(v)}`, many = (k, one) => `${+k.toFixed(2)} ${one}${+k.toFixed(2) === 1 ? '' : 's'}`;

export class Roll extends View {
  constructor(host, app) {
    super(host, app, { gutter: 60, top: RULER, bottom: 62, label: 'Notes. Comma and full stop go to the previous and next note, up and down change the pitch, left and right the time, Alt with left and right the length, Alt with up and down the level, N adds a note, the menu key opens the menu.' });
    this.slow = 0.25; this.lastLen = 1; this.drum = 0; this.auto = null; this.fold = null; try { this.kept = localStorage.getItem('52songs-studio/pencil') === 'on'; } catch { this.kept = false; }
    app.on(what => { const o = this.open, id = o && `${app.state.week} ${o.q.id}`; if (id !== this.shown) { this.shown = id; this.drum = o?.drums && o.q.notes.length ? this.rowOf(o, o.q.notes.filter(n => n.t >= (o.c?.off || 0) - 1e-3).sort((a, b) => a.t - b.t)[0] || o.q.notes[0]) : 0; if (this.auto && this.auto !== o?.q.id) { this.auto = null; app.set({ draw: this.kept }); } if (this.kept && app.views?.notes === this && !app.state.draw && !app.state.slide) app.set({ draw: true }); this.home(); this.span = this.reached(); } else if (what.has('project') || what.has('clip') || what.has('week')) { this.shape(); this.measure(); this.trail(); } else { if (what.has('notes')) this.span = this.reached(); this.redraw(); } if (what.has('notes') && o?.drums) { const r = new Set(this.picked(o).map(n => this.rowOf(o, n))); if (r.size === 1) this.drum = [...r][0]; } });
  }
  get open() { const { app } = this; if (!app.project) return null; const x = app.index, q = x.pats.get(app.state.pattern); if (!q) return null; const t = x.tracks.get(q.track); if (t.kind === 'audio') return null; const c = x.clips.get(app.state.clip), own = c && c.p === q.id ? c : null; return { q, t, c: own, drums: t.kind === 'drums', shift: (own?.tr || 0) + (t.tr || 0), base: own ? own.t - (own.off || 0) : 0 }; }
  get beats() { const o = this.open, d = this.drag; if (!o) return 16; const len = d?.kind === 'end' ? Math.max(d.len, o.q.len) : o.q.len; return len + Math.max(this.app.project.bar, len * 0.06, ...this.layers.map(l => l.beats?.(this) || 0)); }
  get whole() { return this.open?.q.len || 0; }
  get rows() { const o = this.open; return o?.drums ? o.t.rows.length : HIGH - LOW + 1; }
  rowOf(o, n) { return o.drums ? M.rowOf(o.t, n) : Math.min(Math.max(HIGH - Math.round(n.n + o.shift), 0), HIGH - LOW); }
  get grid() { return gridBeats(this.app.project, this.app.state.rsnap); }
  get hitW() { return Math.min(Math.max(this.zx * Math.min(this.grid || 0.25, 0.25) - 2, 7), 26); }
  picked(o) { const S = this.app.state.notes; return S.size ? o.q.notes.filter(n => S.has(n.i)) : []; }
  strong(o) { if (!o.drums) return o.q.notes; const sel = this.picked(o), rows = new Set(sel.map(n => this.rowOf(o, n))); return rows.size > 1 ? sel : o.q.notes.filter(n => this.rowOf(o, n) === this.drum); }
  shape() {
    const o = this.open, touch = coarse(), room = this.H - this.top - this.bottom, fit = Math.floor(room / (this.reach(o) + 0.4)), [least, usual, most] = touch ? [19, 22, 22] : [12, 14, 16]; this.gutter = o?.drums ? (this.host.clientWidth < 560 ? 92 : 124) : touch ? 52 : 60;
    const now = `${o?.q.id} ${room} ${o?.drums}`; if (o && !o.drums && now === this.shaped) return; this.shaped = now;   // rows of another height at every new pitch would move the notes away from under the pointer
    this.rowH = o?.drums ? Math.min(Math.max(room / o.t.rows.length, touch ? 36 : 20), 44) : fit >= least ? Math.min(fit, most) : usual;
  }
  reach(o) { const r = o ? o.q.notes.map(n => this.rowOf(o, n)) : []; return r.length ? Math.max(...r) - Math.min(...r) + 1 : 12; }
  resized() {
    const mid = this.room > 0 && (this.scroll.scrollTop + this.room / 2) / this.rowH; this.folded = this.fold ?? (low() || short() || this.H < 210); this.bottom = this.folded ? 19 : Math.round(Math.min(Math.max(this.H * 0.17, 42), 66)); this.shape(); this.room = this.H - this.top - this.bottom;
    if (this.waiting) this.home(); else if (mid) { this.measure(); this.scroll.scrollTop = mid * this.rowH - this.room / 2; }
  }
  home() {
    this.shaped = null;
    this.waiting = null; this.fit(); if (!this.settle()) return; const o = this.open; this.shape(); if (!o) return this.measure(); const p = this.app.project, c = o.c, touch = coarse(), from = c ? c.off || 0 : 0;
    const most = o.drums && touch ? (this.W - this.gutter - 16) / 18 * (this.grid || 0.25) : Math.max(p.bar * (touch ? 2 : 8), 4), fits = len => len <= most * (o.drums && touch ? 1.02 : 1.25), whole = fits(o.q.len), more = Math.max(0, ...this.layers.map(l => l.room?.(this) || 0)); this.zoomTo(whole ? 0 : from, whole ? o.q.len + (fits(o.q.len + more) ? more : 0) : from + most);   // a drum cell has to be wide enough for a thumb
    const rows = o.q.notes.map(n => this.rowOf(o, n)), mid = rows.length ? (Math.min(...rows) + Math.max(...rows)) / 2 : o.drums ? 0 : HIGH - this.usual(o); this.scroll.scrollTop = (mid + 0.5) * this.rowH - (this.H - this.top - this.bottom) / 2; this.redraw();
  }
  usual(o) { const l = this.app.project.patterns.filter(q => q.track === o.t.id).flatMap(q => q.notes.map(n => n.n)).sort((a, b) => a - b); return Math.round((l.length ? l[l.length >> 1] : /^(bass|sub)$/.test(o.t.role) ? 33 : 60) + o.shift); }
  reached() { const o = this.open; if (!o || o.drums) return null; const S = this.app.state.notes, r = o.q.notes.filter(n => !S.size || S.has(n.i)).map(n => this.rowOf(o, n)); return r.length ? [Math.min(...r), Math.max(...r)] : null; }
  trail() {
    const was = this.span, now = this.span = this.reached(); if (this.drag || !was || !now || (was[0] === now[0] && was[1] === now[1])) return; if (!this.scroll.clientWidth) return void this.settle(); this.waiting = null; const h = this.H - this.top - this.bottom;
    if ((now[1] - now[0] + 1) * this.rowH > h) this.scroll.scrollTop = ((now[0] + now[1] + 1) / 2) * this.rowH - h / 2; else { this.revealRow(now[1]); this.revealRow(now[0]); }
  }
  /** what is selected comes into view, no closer than now: a chosen part fills it when `near` */
  seek(near) {
    const o = this.open, l = o && this.picked(o); if (!l?.length) return; const a = Math.min(...l.map(n => n.t)), z = Math.max(...l.map(n => n.t + n.l)), rows = l.map(n => this.rowOf(o, n)), hi = Math.min(...rows), lo = Math.max(...rows), room = this.H - this.top - this.bottom; this.waiting = null;
    if (near) { const pad = Math.max((z - a) * 0.08, 0.25); this.zoomTo(Math.max(a - pad, 0), z + pad); } else this.reveal(a, z); if (near || (lo - hi + 1) * this.rowH > room) this.scroll.scrollTop = (hi + lo + 1) / 2 * this.rowH - room / 2; else { this.revealRow(lo); this.revealRow(hi); } this.redraw();
  }
  show() { this.home(); if (this.app.state.panel === 'notes') this.scroll.focus({ preventScroll: true }); }

  paint(g) {
    const { app, W, H, gutter: G, top: T, rowH, zx } = this, o = this.open, p = app.project, S = app.state, foot = H - this.bottom; g.textBaseline = 'middle';
    g.fillStyle = '#273138'; g.fillRect(0, 0, W, H); if (!o) { if (p) { g.fillStyle = '#9fb0b9'; g.font = `500 16px ${FONT}`; g.textAlign = 'center'; g.fillText(app.index.tracks.get(app.index.pats.get(S.pattern)?.track)?.kind === 'audio' ? app.flips?.of(S.clip) ? 'Its notes sleep beneath it, in the muted blocks' : app.loops?.of(S.clip) ? 'A loop is changed in its block: tempo, key, and cutting it into pads' : 'What is sung in a recording is in the panel Voice' : 'Select a block above to see its notes', W / 2, H / 2 - 10); g.textAlign = 'left'; } return; }
    const { q, t, c, drums, base } = o, key = app.key, X = b => Math.round(this.x(b)), l = Math.max(X(0), G), r = Math.min(X(q.len), W), r0 = Math.max(Math.floor(this.rowAt(T)), 0), r1 = Math.min(Math.ceil(this.rowAt(foot)), this.rows);
    g.save(); g.beginPath(); g.rect(G, T, W - G, foot - T); g.clip();
    for (let i = r0; i < r1; i++) { const y = Math.round(this.y(i)), h = Math.round(this.y(i + 1)) - y, n = HIGH - i; g.fillStyle = drums ? i % 2 ? '#313c44' : '#36424a' : (n - key.tonic) % 12 === 0 ? '#46555f' : inKey(n, key) ? '#394650' : '#262f35'; g.fillRect(l, y, r - l, h); g.fillStyle = !drums && n % 12 === 0 ? '#1f272d' : '#29333a'; g.fillRect(l, y + h - 1, r - l, 1); }
    // grid lines lie on the song's bars and beats, wherever in the bar the loop begins; in the drum grid every second beat is lighter, as on a step sequencer
    const step = this.grid || 1, line = (b, col, w = 1) => { const x = X(b - base); if (x >= l && x <= r) { g.fillStyle = col; g.fillRect(x, T, w, foot - T); } }, a = base + Math.max(this.from, 0), z = base + Math.min(this.to, q.len);
    if (t.role === 'bass') for (const at of this.kicks(o)) { const x = X(at); if (x >= l && x <= r) { g.fillStyle = '#e8755f55'; g.fillRect(x - 1, T, 3, foot - T); } }
    if (drums && zx >= 5) { g.fillStyle = '#ffffff0d'; for (let b = Math.floor(a); b < z; b++) if (Math.round(b % p.bar) % 2) { const x = Math.max(X(b - base), l); g.fillRect(x, T, Math.min(X(b + 1 - base), r) - x, foot - T); } }
    if (step * zx >= 7 && step < 1) for (let k = Math.ceil(a / step - 1e-6); k * step <= z; k++) if (Math.abs(k * step - Math.round(k * step)) > 1e-3) line(k * step, drums ? '#28323a' : '#2e383f');
    if (zx >= 5) for (let b = Math.ceil(a - 1e-6); b <= z; b++) if (Math.abs(b / p.bar - Math.round(b / p.bar)) > 1e-4) line(b, '#242d33'); for (let n = Math.ceil(a / p.bar - 1e-6); n * p.bar <= z; n++) line(n * p.bar, '#161c20', 2);
    if (c) { const s = c.off || 0, e = s + c.len; g.fillStyle = '#1b2227a8'; if (s > 1e-3) g.fillRect(l, T, Math.max(X(s) - l, 0), foot - T); if (e < q.len - 1e-3) g.fillRect(Math.max(X(e), l), T, r - Math.max(X(e), l), foot - T); }
    if (S.ghosts && !drums && c) this.others(g, o, l, r);
    const busy = this.drag?.which, hide = busy && !this.drag.copy;
    for (const sel of [false, true]) for (const n of q.notes) if (S.notes.has(n.i) === sel) { g.globalAlpha = hide && busy.has(n.i) ? 0.25 : 1; this.note(g, o, n, this.rowOf(o, n), n.t, n.l, sel); } g.globalAlpha = 1;
    if (!q.notes.length && !this.drag) { const s = app.readOnly ? 'No notes in this loop' : drums ? 'Click into the grid to add a hit' : S.draw ? 'Click to add a note, pull to make it longer' : 'Double-click to add a note, or take the pencil'; g.font = `500 16px ${FONT}`; g.textAlign = 'center'; const m = (l + r) / 2, y = T + (foot - T) / 2, w = g.measureText(s).width + 24; g.fillStyle = '#1b2227cc'; box(g, m - w / 2, y - 16, w, 32, 6); g.fill(); g.fillStyle = '#eaf0f3'; g.fillText(coarse() ? s.replace('Click into', 'Tap into').replace(/^Click/, 'Tap').replace('Double-click', 'Tap twice') : s, m, y + 1); g.textAlign = 'left'; }
    g.restore(); this.levels(g, o, X); this.keys(g, o, r0, r1); this.ruler(g, o, X, l, r);
  }
  note(g, o, n, row, t, len, sel, hot) {
    const { drums, t: track, shift } = o, X = this.x(t), y = Math.round(this.y(row)), h = this.rowH - 2, w = drums ? this.hitW : Math.max(len * this.zx - 1.5, 3); if (X > this.W || X + w < this.gutter || y > this.H || y + h < this.top) return;
    const v = Math.min(n.v ?? 1, 1.3), base = mix(mix(track.color, '#39454d', drums ? 0.5 * (1 - Math.min(v, 1)) : 0.35 * (1 - Math.min(v, 1))), '#ffffff', hot ? 0.55 : sel ? 0.42 : 0); box(g, X, y + 1, w, h - 1, 3); g.fillStyle = base; g.fill(); g.lineWidth = sel ? 2 : 1; g.strokeStyle = sel ? '#ffffff' : '#141b20'; g.stroke();
    if (drums) { const by = n.n - this.composed(o, n); if (Math.abs(by) > 0.4 && w > 20 && M.tunable(track, n)) this.text(g, signed(Math.round(by)), X + 4, y + h / 2 + 1, w - 5); return; }
    if (h >= 10 && !n.s) this.text(g, n.w ? n.w.replace(/-$/, '') : noteName(n.n + shift, this.app.key), X + 4, y + h / 2 + 0.5, w - 6);
    if (w > 16) { g.fillStyle = '#141b2055'; g.fillRect(X + w - 4, y + 4, 1.5, h - 6); }
    if (!belongs(n.n + shift, this.app.key)) { g.save(); g.beginPath(); g.rect(X + 1, y + 1, w - 2, h - 1); g.clip(); g.strokeStyle = '#141b2070'; g.lineWidth = 2; g.beginPath(); for (let k = X + Math.max(w - 26, 0); k < X + w + h; k += 6) { g.moveTo(k, y + h + 1); g.lineTo(k + h, y); } g.stroke(); g.restore(); }
  }
  /** the pitch a drum hit had in the song as composed; in a loop of its own, that of the loop its block played there. A new hit: its own, where the song has this sound at this pitch somewhere, or 60, the sound as it is */
  composed(o, n) {
    const f = this.app.first, q = f.pats.get(o.q.id) || f.pats.get(f.clips.get(o.c?.id.replace(/~.*$/, ''))?.p), name = m => `${this.rowOf(o, m)}/${m.n}`;
    if (this.came?.f !== f || this.came.q !== q || this.came.t !== o.t.id) this.came = { f, q, t: o.t.id, at: new Map(q?.notes.map(m => [m.i, m.n])), all: new Set([...f.pats.values()].flatMap(k => k.track === o.t.id ? k.notes.map(name) : [])) };
    return this.came.at.get(n.i) ?? (this.came.all.has(name(n)) ? n.n : 60);
  }
  text(g, s, x, y, w) { g.font = `600 13px ${FONT}`; const c = this.clipText(g, s, w); if (c) { g.fillStyle = INK; g.fillText(c, x, y); } }
  others(g, o, l, r) {
    const p = this.app.project, x = this.app.index, from = o.base + this.beatAt(l), to = o.base + this.beatAt(r); const names = [];
    for (const t of p.tracks) { if (t.kind === 'drums' || t.kind === 'audio' || t.id === o.t.id || t.mute) continue; g.fillStyle = g.strokeStyle = t.color; g.lineWidth = 1; let first = null; for (const c of x.lanes.get(t.id)) { if (c.mute || c.t > to || c.t + c.len < from) continue; const q = x.pats.get(c.p), sh = (c.tr || 0) + (t.tr || 0); for (let k = 0; k * q.len - (c.off || 0) < c.len - 1e-4; k++) for (const n of q.notes) { const s = k * q.len - (c.off || 0) + n.t; if (s < -1e-4 || s > c.len - 1e-4 || n.t > q.len - 1e-4) continue; const X = this.x(c.t + s - o.base), w = Math.min(n.l, c.len - s) * this.zx - 1; if (X > r || X + w < l) continue; const y = this.y(HIGH - Math.round(n.n + sh)); const a = Math.max(X, l), z = Math.min(X + w, r) - a; g.globalAlpha = 0.16; g.fillRect(a, y + 2, z, this.rowH - 4); g.globalAlpha = 0.6; g.strokeRect(a + 0.5, y + 2.5, Math.max(z - 1, 1), this.rowH - 5); if (z > 40 && y > this.top && y < this.H - this.bottom - this.rowH && (!first || a < first[0])) first = [a, y, z]; } } g.globalAlpha = 1; if (first) names.push([t.name, t.color, ...first]); }
    g.font = `500 13px ${FONT}`; g.textAlign = 'left'; const at = []; for (const [name, color, a, y, z] of names) { if (at.some(([u, v]) => Math.abs(u - a) < 90 && Math.abs(v - y) < 12)) continue; at.push([a, y]); const s = this.clipText(g, name, z - 6); if (s) { g.fillStyle = color; g.fillText(s, a + 4, y + this.rowH / 2 + 0.5); } }
  }
  /** where the kick plays under a bass, in beats of its loop */
  kicks(o) {
    const { project: p } = this.app, key = `${o.q.id} ${o.base}`; if (this.kicked?.p === p && this.kicked.key === key) return this.kicked.at; const at = new Set();
    for (const t of p.tracks) if (t.kind === 'drums' && !t.mute) for (const h of sounding(p, t.id, Math.max(o.base, 0), o.base + o.q.len)) if (kindOf(t.rows[h.row]) === 'kick') at.add(M.round(h.t - o.base)); this.kicked = { p, key, at: [...at] }; return this.kicked.at;
  }
  levels(g, o, X) {
    const { W, H, gutter: G } = this, y0 = H - this.bottom, h = this.bottom - 9, S = this.app.state, d = this.drag?.v, Y = v => H - 5 - Math.min(v, FULL) / FULL * h; g.fillStyle = '#222b31'; g.fillRect(G, y0, W - G, this.bottom); g.fillStyle = '#161c20'; g.fillRect(0, y0, W, 1); if (!this.folded) { g.fillStyle = '#3a4750'; g.fillRect(G, Math.round(Y(1)), W - G, 1); }
    g.save(); g.beginPath(); g.rect(G, y0, W - G, this.bottom); g.clip();
    if (!this.folded) for (const sel of [false, true]) for (const n of this.strong(o)) if (S.notes.has(n.i) === sel) { const v = d?.get(n.i) ?? n.v ?? 1, x = X(n.t), y = Y(v); if (x < G - 6 || x > W + 6) continue; g.fillStyle = sel ? '#ffffff' : o.t.color; g.fillRect(x, y, 2, H - 5 - y); box(g, x - 2, y - 3, 8, 6, 2); g.fill(); } g.restore();
  }
  keys(g, o, r0, r1) {
    const { W, H, gutter: G, top: T, rowH } = this, foot = H - this.bottom; g.save(); g.beginPath(); g.rect(0, T, G, foot - T); g.clip(); g.fillStyle = '#38444c'; g.fillRect(0, T, G, foot - T); g.font = `600 13px ${FONT}`;
    for (let i = r0; i < r1; i++) {
      const y = Math.round(this.y(i)), h = Math.round(this.y(i + 1)) - y, on = this.lit === i;
      if (o.drums) { g.fillStyle = on ? GO : i % 2 ? '#3d4a53' : '#44525b'; g.fillRect(0, y, G - 1, h - 1); g.fillStyle = on ? INK : '#eaf0f3'; g.textAlign = 'left'; g.fillText(this.clipText(g, o.t.rows[i], G - 16), 8, y + h / 2 + 0.5); continue; }
      const n = HIGH - i, black = isBlack(n); g.fillStyle = '#dbe3e7'; g.fillRect(0, y, G - 1, h); if (black) { g.fillStyle = on ? GO : '#20282d'; g.fillRect(0, y, G * 0.6, h); g.fillStyle = '#9fb0b9'; g.fillRect(G * 0.6, y + h / 2, G * 0.4 - 1, 1); } else if (on) { g.fillStyle = GO; g.fillRect(0, y, G - 1, h); } if (n % 12 === 0 || n % 12 === 5) { g.fillStyle = '#9fb0b9'; g.fillRect(0, y + h - 1, G - 1, 1); }
      if (n % 12 === 0 || on) { g.fillStyle = on && black ? INK : '#2a343b'; g.textAlign = 'right'; g.fillText(noteName(n, this.app.key), G - 6, y + h / 2 + 0.5); g.textAlign = 'left'; }
    }
    g.restore(); g.fillStyle = '#1b2126'; g.fillRect(G - 1, 0, 1, H); g.fillStyle = '#38444c'; g.fillRect(0, foot + 1, G - 1, this.bottom); g.fillStyle = '#b1bec6'; g.font = `500 13px ${FONT}`; const which = o.drums && !this.folded && this.bottom > 40 && this.app.state.notes.size < 2, y = foot + this.bottom / 2 - (which ? 8 : 0), k = this.folded ? -1 : 1; g.fillText('Level', 8, y + 0.5); if (which) { g.fillStyle = '#eaf0f3'; g.font = `600 13px ${FONT}`; g.fillText(this.clipText(g, o.t.rows[this.drum] || '', G - 14), 8, y + 16.5); g.fillStyle = '#b1bec6'; } g.font = `500 13px ${FONT}`; const q = Math.round(8 + g.measureText('Level').width) + 5; g.beginPath(); g.moveTo(q, y - 2 * k); g.lineTo(q + 8, y - 2 * k); g.lineTo(q + 4, y + 3 * k); g.fill();
  }
  ruler(g, o, X, l, r) {
    const { app, W, gutter: G, zx } = this, p = app.project, { q, base } = o; g.fillStyle = '#2b353c'; g.fillRect(G, 0, W - G, RULER); g.fillStyle = '#4a5862'; g.fillRect(l, 0, Math.max(r - l, 0), RULER); g.fillStyle = '#38444c'; g.fillRect(0, 0, G - 1, RULER); g.font = `500 13px ${FONT}`; g.fillStyle = '#b1bec6'; g.fillText('Bar', 8, RULER / 2 + 1);
    const a = base + Math.max(this.from, 0), z = base + Math.min(this.to, q.len), sub = zx > (o.drums ? 44 : 74), every = sub ? 1 : p.bar * ([1, 2, 4, 8].find(k => k * p.bar * zx > 32) || 16); g.save(); g.beginPath(); g.rect(G, 0, r - G, RULER); g.clip();
    for (let k = Math.ceil(a / every - 1e-6); k * every < z - 1e-3; k++) { const b = k * every, x = X(b - base), bar = Math.abs(b / p.bar - Math.round(b / p.bar)) < 1e-4; g.fillStyle = '#7a8a94'; g.fillRect(x, bar ? 4 : 13, 1, RULER); g.fillStyle = bar ? '#ffffff' : '#c9d4da'; const no = bar ? barBeat(b, p).replace(/\.1$/, '') : barBeat(b, p); if (bar || sub) g.fillText(no, x + 4, RULER / 2 + 1); if (o.drums || !(bar || sub) || every * zx < 74) continue; const c = chordAt(p, b); if (c?.name && c.sure > 0.2 && Math.abs(c.at - b) < 1e-3) { const at = x + 10 + g.measureText(no).width; g.fillStyle = '#f5c98f'; g.fillText(this.clipText(g, c.name, every * zx - (at - x) - 4), at, RULER / 2 + 1); } } g.restore();
    const e = X(this.drag?.kind === 'end' ? this.drag.len : q.len); if (e >= G - 2 && e < W + 12) { g.fillStyle = GO; g.fillRect(e - 1, 0, 2, this.H - this.bottom); g.beginPath(); g.moveTo(e, 3); g.lineTo(e, RULER - 3); g.lineTo(e - 10, RULER / 2); g.fill(); if (W - e > 86) { g.fillStyle = '#9fb0b9'; g.fillText('End of loop', e + 7, RULER / 2 + 1); } } g.fillStyle = '#161c20'; g.fillRect(0, RULER - 1, W, 1);
  }
  front(g) {
    const { app, W, H, gutter: G, top: T } = this, o = this.open, d = this.drag, v = app.player; if (!o) return; const { q } = o, foot = H - this.bottom, pos = app.within ?? -1;
    g.save(); g.beginPath(); g.rect(G, 0, W - G, H); g.clip();
    if (v.sounding && pos >= 0) { if (app.state.follow) this.follow(pos); if (!d) { g.save(); g.beginPath(); g.rect(G, T, W - G, foot - T); g.clip(); for (const n of q.notes) if (n.t <= pos && pos < n.t + Math.max(o.drums ? 0.2 : n.l, 0.12)) this.note(g, o, n, this.rowOf(o, n), n.t, n.l, false, true); g.restore(); } }
    if (d?.which && d.at) { g.save(); g.beginPath(); g.rect(G, T, W - G, foot - T); g.clip(); for (const n of q.notes) if (d.which.has(n.i)) { const m = d.at(n); this.note(g, o, n, m.row, m.t, m.l, true); } g.restore(); }
    if (d?.kind === 'new') { g.save(); g.beginPath(); g.rect(G, T, W - G, foot - T); g.clip(); for (const m of d.made) this.note(g, o, m, m.row, m.t, m.l, true); g.restore(); }
    if (d?.kind === 'box') { const l = this.x(Math.min(d.a, d.b)), r = this.x(Math.max(d.a, d.b)), t = Math.max(this.y(Math.min(d.r, d.s)), T), b = Math.min(this.y(Math.max(d.r, d.s)), foot); g.fillStyle = '#ffffff1f'; g.fillRect(l, t, r - l, b - t); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(l + 0.5, t + 0.5, r - l, b - t); }
    if (pos >= 0) { const x = Math.round(this.x(pos)); g.fillStyle = GO; g.fillRect(x - 1, RULER - 4, 2, H); g.beginPath(); g.moveTo(x - 6, 4); g.lineTo(x + 6, 4); g.lineTo(x, RULER - 3); g.fill(); }
    g.restore(); if (d?.text && this.last) tag(g, d.text, this.last.x, this.last.y, W, H, G);
  }

  hit(p) {
    const o = this.open, { gutter: G, top: T, H } = this; if (!o) return null; const foot = H - this.bottom, near = p.touch ? 18 : 7;
    if (p.x >= G && p.y < T) return Math.abs(this.x(o.q.len) - p.x) < near + 5 ? { kind: 'end' } : { kind: 'ruler' }; const S = this.app.state; let found = null;
    if (p.y >= foot) { if (p.x < G || this.folded) return { kind: 'fold' }; let d = p.touch ? 26 : 14; for (const n of this.strong(o)) { const e = Math.abs(this.x(n.t) + 1 - p.x) - (S.notes.has(n.i) ? 0.5 : 0); if (e < d) { d = e; found = n; } } return { kind: 'level', i: found?.i }; } if (p.y < T) return null;
    const row = Math.floor(p.row); if (row < 0 || row >= this.rows) return null; if (p.x < G) return { kind: 'key', row };
    if (o.drums) {   // the hit in this cell; the finger has to be nearer to it than to the next cell
      const w = this.hitW, more = p.touch ? Math.min(Math.max(((this.grid || 0.25) * this.zx - w) / 2, 0), 8) : 1; for (const n of o.q.notes) { if (this.rowOf(o, n) !== row) continue; const off = Math.abs(p.x - this.x(n.t) - w / 2) - w / 2 - (S.notes.has(n.i) ? 0.5 : 0); if (off <= more && (!found || off < found.off)) found = { kind: 'note', i: n.i, row, off }; }
    } else {
      const more = p.touch ? 7 : 0; for (const n of o.q.notes) { const y = this.y(this.rowOf(o, n)), x = this.x(n.t), w = Math.max(n.l * this.zx, 6); if (p.y < y - more || p.y >= y + this.rowH + more || p.x < x - more || p.x >= x + w + more) continue; const inside = p.y >= y && p.y < y + this.rowH, score = (inside ? 2 : 0) + (S.notes.has(n.i) ? 1 : 0); if (!found || score >= found.score) found = { kind: 'note', i: n.i, row, score, edge: p.x > x + w - Math.min(p.touch ? 14 : 7, w / 3) }; }
    }
    return found || { kind: p.beat < o.q.len ? 'empty' : 'out', row };
  }
  grabs(h) { const S = this.app.state; return Boolean(h && (/end|level/.test(h.kind) || (h.kind === 'note' && S.notes.has(h.i)) || (h.kind === 'empty' && S.draw && !this.app.readOnly))); }
  cursor(h) { return !h ? 'default' : h.kind === 'note' ? h.edge ? 'ew-resize' : 'grab' : { end: 'ew-resize', empty: this.app.state.draw && !this.app.readOnly ? 'crosshair' : 'default', key: 'pointer', fold: 'pointer', ruler: 'pointer', level: h.i === undefined ? 'default' : 'ns-resize' }[h.kind] || 'default'; }
  over_(h) { const row = h && h.row !== undefined ? h.row : null; if (row !== this.lit) { this.lit = row; this.redraw(); } }
  hear(n) { const o = this.open; if (o && !this.app.player.playing) this.app.player.audition(o.c, { ...n, t: n.t || 0 }, o.t.id); }
  down(h) {
    const o = this.open; if (!h || !o) return; if (h.kind === 'note') { const n = o.q.notes.find(m => m.i === h.i); this.hear(n); if (!o.drums) this.lastLen = n.l; }
    if (h.kind === 'key') { const like = o.drums ? o.q.notes.find(n => this.rowOf(o, n) === h.row) || { x: o.t.voices.findIndex(v => (v.row ?? 0) === h.row), l: 0.5, n: 60 } : { ...(o.q.notes[0] || {}), n: HIGH - h.row - o.shift, l: 1 }; this.hear({ ...like, t: like.t || 0 }); this.lit = this.drum = h.row; this.redraw(); }
  }

  press(h, p) {
    const { app } = this, S = app.state, o = this.open; if (!h || !o) return null; const { q, base } = o, g = this.grid, snap = (b, free) => free || !g ? b : snapTo(b, g);
    if (h.kind === 'empty' && S.draw && !p.ctrl && !app.readOnly) return this.drawing(h, p, o);
    if (h.kind === 'empty' || h.kind === 'out') { const d = { kind: 'box', a: p.beat, b: p.beat, r: p.row, s: p.row, move: m => { d.b = m.beat; d.s = Math.min(Math.max(m.row, 0), this.rows); }, end: m => { const [a, b, r, s] = [Math.min(d.a, d.b), Math.max(d.a, d.b), Math.min(d.r, d.s), Math.max(d.r, d.s)], got = q.notes.filter(n => { const k = this.rowOf(o, n); return k + 1 > r && k < s && n.t < b && n.t + (o.drums ? 0.1 : n.l) > a; }).map(n => n.i); app.set({ notes: new Set(m.shift || p.shift ? [...S.notes, ...got] : got) }); } }; return d; }
    if (/ruler|key|fold/.test(h.kind)) return null; if (app.readOnly) { app.edit(); return null; }
    if (h.kind === 'end') { const d = { kind: 'end', sideways: true, len: q.len, move: m => { const s = g || 0.25; d.len = M.round(Math.max(snapTo(m.beat, s), s)); d.text = `Loop of ${many(d.len / app.project.bar, 'bar')}`; this.measure(); }, end: () => { this.measure(); app.do.notes.length(d.len); }, cancel: () => this.measure() }; return d; }
    if (h.kind === 'level') return this.leveling(h, p, o);
    if (!S.notes.has(h.i)) app.set({ notes: new Set(p.ctrl ? [...S.notes, h.i] : [h.i]) }); const which = new Set(app.state.notes), own = q.notes.filter(n => which.has(n.i)), n0 = q.notes.find(n => n.i === h.i), [left, right] = M.room(q, own); this.redraw();
    if (h.edge) { const d = { kind: 'size', sideways: true, which, by: 0, at: n => ({ row: this.rowOf(o, n), t: n.t, l: Math.max(n.l + d.by, 0.05) }), move: m => { const e = base + n0.t + n0.l, raw = e + m.beat - p.beat; d.by = Math.max(snap(raw, m.free), base + n0.t + (g || 0.05)) - e; d.text = `${many(n0.l + d.by, 'beat')} long`; }, end: () => { if (d.by) app.edit('note length', r => M.resizeNotes(r, q.id, which, d.by)); this.lastLen = M.round(n0.l + d.by); } }; return d; }
    const row0 = this.rowOf(o, n0), key = app.key, rows = own.map(n => this.rowOf(o, n)), top = Math.min(...rows), low = Math.max(...rows);
    const climb = dr => { if (!S.lock || o.drums) return { n: n => n.n - dr }; let k = 0; const from = n0.n + o.shift, to = from - dr; if (dr < 0) while (stepInKey(from, k + 1, key) <= to + 0.5) k++; else while (stepInKey(from, k - 1, key) >= to - 0.5) k--; return { n: n => k ? stepInKey(n.n + o.shift, k, key) - o.shift : n.n }; };
    const d = { kind: 'move', which, dt: 0, dr: 0, copy: p.copy, up: { n: n => n.n }, at: n => ({ row: o.drums ? this.rowOf(o, n) + d.dr : this.rowOf(o, { n: d.up.n(n) }), t: n.t + d.dt, l: n.l }), move: m => {
      d.dt = M.round(Math.max(Math.min(snap(m.beat - p.beat, m.free), right), left)); const dr = Math.min(Math.max(Math.floor(m.row) - Math.floor(p.row), -top), this.rows - 1 - low), was = d.up.n(n0), copy = m.copy; if (copy !== d.copy) { d.copy = copy; this.redraw(); }
      if (dr !== d.dr) { d.dr = dr; d.up = climb(dr); if (o.drums) { const like = q.notes.find(n => this.rowOf(o, n) === row0 + dr) || { x: o.t.voices.findIndex(v => (v.row ?? 0) === row0 + dr), l: 0.5, n: 60 }; this.hear({ ...like, t: n0.t }); } else if (d.up.n(n0) !== was) this.hear({ ...n0, n: d.up.n(n0) }); this.lit = row0 + dr; this.redraw(); }
      const n = d.up.n(n0), by = M.round(n - n0.n); d.text = `${o.drums ? o.t.rows[row0 + dr] : noteName(n + o.shift, key)}${!o.drums && by ? ` (${signed(by)})` : ''}${o.drums || belongs(n + o.shift, key) ? '' : `, not in ${app.project.key}`}, ${barBeat(base + n0.t + d.dt, app.project)}${d.copy ? ', copy' : ''}`;
    }, end: () => {
      if (!d.dt && !d.dr) return; let made = which; const { dt, dr, up, copy } = d;
      app.edit(copy ? 'copy notes' : own.length > 1 ? 'move notes' : 'move note', r => { let u = r, w = which; if (copy) { const [v, m] = M.duplicateNotes(r, q.id, which, dt); u = v; w = made = new Set(m); } else u = M.moveNotes(r, q.id, which, dt, 0); return !dr ? u : o.drums ? M.rowNotes(u, q.id, w, dr) : M.pitchNotes(u, q.id, w, v => up.n({ n: v })); }); if (copy) app.set({ notes: new Set(made) });
    } }; return d;
  }
  fitting(row, exact = row + 0.5) {
    const { key } = this.app, o = this.open; if (!this.app.state.lock || o.drums) return row; let best = row, d = 99; for (const r of [row - 1, row, row + 1]) if (r >= 0 && r < this.rows && inKey(HIGH - r, key) && Math.abs(r + 0.5 - exact) < d) { d = Math.abs(r + 0.5 - exact); best = r; } return best;
  }
  drawing(h, p, o) {
    const { app } = this, { q, base } = o, g = this.grid || 0.05, t = this.cell(o, p.beat); let last = p.beat;
    if (o.drums) {
      const taken = b => q.notes.some(n => this.rowOf(o, n) === h.row && Math.abs(n.t - b) < g / 2), d = { kind: 'new', sideways: true, made: [], move: m => { if (o.c && this.grid && (d.roll || d.made.length < 2) && (d.roll || Math.abs(m.y - p.y) > Math.abs(m.x - p.x))) { const how = pulled(m.x - p.x, p.y - m.y, o.t.rows[h.row]); if (how) { d.roll = how; d.text = `${o.t.rows[h.row]}: ${how.text}`; d.made = Array.from({ length: how.hits }, (_, j) => ({ n: 60, v: 1, t: t + j * g / how.hits, l: g / how.hits, row: h.row })); this.redraw(); return; } if (d.roll) { d.roll = null; d.made = []; } } const step = Math.max(g, 0.125), k = Math.ceil(Math.abs(m.beat - last) / step * 2); for (let i = 0; i <= k; i++) { const b = this.cell(o, last + (m.beat - last) * (k ? i / k : 1)); if (b >= 0 && b < q.len - 1e-3 && !taken(b) && !d.made.some(x => Math.abs(x.t - b) < step / 2)) d.made.push({ n: 60, v: 1, t: b, l: 0.25, row: h.row }); } last = m.beat; d.text = `${o.t.rows[h.row]}: ${d.made.length} hit${d.made.length === 1 ? '' : 's'}`; this.redraw(); },
        end: () => { if (d.roll) { app.edit(`roll on ${o.t.rows[h.row]}`, r => roll(r, o.t.id, h.row, M.round(base + t), g, d.roll)); return; } const made = []; if (d.made.length && app.edit('draw hits', r => { let u = r; for (const m of d.made) { const [v, i] = M.addNote(u, q.id, { t: m.t, row: h.row }); u = v; made.push(i); } return u; })) { this.drew(made); this.hear(this.open.q.notes.find(n => n.i === made[0])); } } }; return d;
    }
    const first = this.fitting(h.row, p.row), note = { n: HIGH - first - o.shift, v: 1, t, l: g, row: first }, d = { kind: 'new', made: [note], move: m => {
      const e = m.free ? m.beat : snapTo(base + m.beat, g) - base; note.l = M.round(Math.min(Math.max(e - t, g), q.len - t)); const row = this.fitting(Math.min(Math.max(Math.floor(m.row), 0), this.rows - 1), m.row); if (row !== note.row) { note.row = this.lit = row; note.n = HIGH - row - o.shift; this.hear({ ...(q.notes[0] || {}), ...note }); this.redraw(); } d.text = `${noteName(HIGH - row, app.key)}${inKey(HIGH - row, app.key) ? '' : `, not in ${app.project.key}`}, ${many(note.l, 'beat')} long`;
    }, end: () => { let made; if (app.edit('add note', r => { const [u, i] = M.addNote(r, q.id, { t: note.t, n: note.n, l: note.l }); made = i; return u; })) { this.lastLen = note.l; this.drew([made]); } } }; this.hear({ ...(q.notes[0] || {}), ...note }); return d;
  }
  cell(o, beat) { const g = this.grid; return M.round(Math.max(g ? (o.drums ? snapTo(o.base + beat - g * 0.35, g) : snapDown(o.base + beat, g)) - o.base : beat, 0)); }
  leveling(h, p, o) {
    const { app } = this, { q } = o, S = app.state, v = new Map(), foot = this.bottom - 9, val = m => Math.min(Math.max((this.H - 5 - m.y) / foot * FULL, 0.02), FULL), group = h.i !== undefined && S.notes.has(h.i), n0 = q.notes.find(n => n.i === h.i); let last = p, across = false;
    const d = { kind: 'level', sideways: true, still: true, v, move: m => {
      const turn = !across && group && this.strong(o).some(n => S.notes.has(n.i) && Math.abs(n.t - n0.t) > 0.01 && (this.x(n.t) + 1 - p.x) * (this.x(n.t) + 1 - m.x) < 0); if (turn) { across = true; v.clear(); last = { ...last, x: p.x }; } if (group && !across) { const f = val(m) / (n0.v ?? 1); for (const n of q.notes) if (S.notes.has(n.i)) v.set(n.i, Math.min(Math.max((n.v ?? 1) * f, 0.02), FULL)); if (Math.abs(m.x - p.x) < 6) last = m; } else { const [a, b] = [Math.min(last.x, m.x) - 5, Math.max(last.x, m.x) + 5], only = S.notes.size > 1, on = x => { const f = Math.abs(m.x - last.x) < 1 ? 1 : Math.min(Math.max((x - last.x) / (m.x - last.x), 0), 1); return last.y + (m.y - last.y) * f; }; for (const n of this.strong(o)) { const x = this.x(n.t) + 1; if (x >= a && x <= b && (!only || S.notes.has(n.i))) v.set(n.i, val({ y: on(x) })); } if (!v.size && n0) v.set(n0.i, val(m)); last = m; }
      d.text = `${Math.round(val(m) * 100)} %`; this.redraw();
    }, end: () => { if (v.size) app.edit('note level', r => M.velocity(r, q.id, new Set(v.keys()), (w, n) => v.get(n.i) ?? w)); } }; return d;
  }

  click(h, p) {
    const { app } = this, S = app.state, o = this.open; if (!h || !o) return;
    if (h.kind === 'fold') { this.fold = !this.folded; this.resized(); return this.home(); }
    if (h.kind === 'note') { if (p.shift || p.ctrl || S.many) { const s = new Set(S.notes); s.has(h.i) ? s.delete(h.i) : s.add(h.i); app.set({ notes: s }); } else app.set({ notes: new Set([h.i]) }); }
    else if (h.kind === 'level' && h.i !== undefined && !app.readOnly) { const d = this.leveling(h, p, o); d.move(p); d.end(); } else if (h.kind === 'key') { if (o.drums) app.set({ notes: new Set(o.q.notes.filter(n => this.rowOf(o, n) === h.row).map(n => n.i)) }); }
    else if (h.kind === 'ruler') { const b = Math.max(this.grid ? snapTo(o.base + p.beat, this.grid) - o.base : p.beat, 0); if (S.mode === 'loop') app.player.seek(Math.min(b, o.q.len)); else app.do.song.to(o.base + b); } else if (h.kind === 'empty' && (o.drums || S.draw) && !S.many) this.add(h, p); else if (!S.many) app.set({ notes: new Set() });
  }
  /** what was drawn is selected, so that one can go on with it; nobody has chosen it */
  drew(ids) { this.drawn = new Set(ids); this.app.set({ notes: this.drawn }); }
  add(h, p) {
    const { app } = this, o = this.open, { bar } = app.project, t = this.cell(o, p.beat), len = t < o.q.len - 1e-3 ? 0 : (Math.floor(t / bar + 1e-6) + 1) * bar; let made;
    if (app.edit(o.drums ? 'add hit' : 'add note', r => { const [u, i] = M.addNote(len ? M.setPatternLength(r, o.q.id, len, app.do.notes.before) : r, o.q.id, o.drums ? { t, row: h.row } : { t, n: HIGH - this.fitting(h.row, p.row) - o.shift, l: Math.min(this.lastLen, (len || o.q.len) - t) }); made = i; return u; })) { this.fresh = { i: made, at: Date.now() }; this.drew([made]); this.hear(this.open.q.notes.find(n => n.i === made)); if (len) app.say(`The loop is ${many(len / bar, 'bar')} long now`, { label: 'Undo', now: true, run: () => app.undo() }); }
  }
  dbl(h, p) {
    const { app } = this; if (!h) return; if (h.kind === 'note' && !app.readOnly && this.open.c && this.open.q.notes.find(n => n.i === h.i)?.w && app.words?.word(this.open.c.id, h.i)) return; if (h.kind === 'note') { if (p.touch || (this.fresh?.i === h.i && Date.now() - this.fresh.at < 700)) return this.click(h, p); app.set({ notes: new Set([h.i]) }); app.do.notes.remove(); }   // a finger needs Delete; a quick second click on a new note is no wish to remove it
    else if (h.kind === 'out' || (h.kind === 'empty' && !this.open.drums)) this.add(h, p); else if (h.kind === 'empty') this.click(h, p); else if (h.kind === 'ruler') app.player.play(app.player.rest).catch(() => {});
  }
  menu(h, p) {
    const { app } = this, o = this.open; if (!h || !o) return; const S = app.state; if (h.kind === 'note' && (S.draw || app.flKeys?.fl) && !p.ctrl && !p.touch && !app.readOnly) { app.set({ notes: new Set([h.i]) }); return app.do.notes.remove(); }   // the one under the hand, also when it is one of many: what was just doubled is all selected
    if (h.kind === 'note' && !S.notes.has(h.i)) app.set({ notes: new Set([h.i]) });
    app.menu([...(p.touch || app.readOnly ? [] : [{ label: 'Always draw: left click adds, right click deletes', on: this.kept, run: () => this.keep(!this.kept) }, '-']), ...(h.kind === 'empty' ? [{ label: o.drums ? `Add ${o.t.rows[h.row]} here` : `Add a note here (${noteName(HIGH - h.row, app.key)})`, off: app.readOnly, run: () => this.add(h, p) }, '-'] : []), ...(app.readOnly ? [] : app.noteMenu(p.touch))], p.ev.clientX, p.ev.clientY);
  }
  /** the pencil for good: the left button draws, the right one deletes */
  keep(on) { this.kept = on; this.auto = null; try { localStorage.setItem('52songs-studio/pencil', on ? 'on' : 'off'); } catch { /* only as long as the page is open */ } this.app.set({ draw: on, ...(on ? { slide: false } : {}) }); }
  menuKey() { const { app } = this, o = this.open; if (!o || app.readOnly) return; const n = this.picked(o)[0], e = n ? this.spot(this.x(n.t) + 10, this.y(this.rowOf(o, n)) + this.rowH) : this.spot(this.gutter + 20, this.top + 10); app.menu(app.noteMenu(), e.clientX, e.clientY, null, true); }
  insert() {
    const { app } = this, o = this.open; if (!o || app.readOnly) return; const sel = this.picked(o), last = sel.at(-1), g = this.grid || 0.25, at = last ? last.t + (o.drums ? g : Math.max(last.l, g)) : app.within ?? 0, row = last ? this.rowOf(o, last) : o.drums ? this.drum : HIGH - this.usual(o);
    const well = b => this.grid ? b + g * 0.35 : b, t = Math.max(Math.min(this.cell(o, well(at)), M.round(snapDown(o.base + o.q.len - 1e-3, g) - o.base)), 0);   // well inside the step, whatever a rounded third of a beat has lost
    if (o.q.notes.some(n => this.rowOf(o, n) === row && Math.abs(n.t - t) < g / 2 - 1e-3)) return app.say(o.drums ? 'There is a hit here already' : 'There is a note here already'); this.add({ row }, { beat: well(t) }); app.do.notes.tell();
  }

  key(e) {
    const { app } = this, o = this.open, d = { ',': -1, '.': 1 }[e.key]; if (!d || !o || e.altKey) return false; const l = o.q.notes, at = l.findIndex(n => app.state.notes.has(n.i)), n = l[at < 0 ? 0 : Math.min(Math.max(at + d, 0), l.length - 1)]; if (!n) return true;
    app.set({ notes: new Set([n.i]) }); this.reveal(n.t, n.t + (o.drums ? 0.2 : n.l)); this.revealRow(this.rowOf(o, n)); this.hear(n); app.announce(`${o.drums ? o.t.rows[this.rowOf(o, n)] : noteName(n.n + o.shift, app.key)}${n.w ? `, ${n.w.replace(/-$/, '')}` : ''}, ${barBeat(o.base + n.t, app.project)}`); return true;
  }
}
