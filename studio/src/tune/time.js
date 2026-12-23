// The panel for time effects (../times.js): where, which one, how exactly, and the curve to draw. On the timeline they are shown and moved by bands.js.
import { icon } from '../ui.js';
import * as M from '../model.js';
import * as T from '../times.js';
import { barBeat } from '../theory.js';
import { Curve } from './curve.js';
import { Form, h } from './form.js';
import { away, beats, listen } from './bands.js';

const r5 = x => Math.round(x * 1e5) / 1e5 || 0, DEMO = { half: 8, gate: 1, trance: 4, pump: 3, back: 3, turn: 4, scratch: 2, cuts: 2, roll: 4, stutter: 1 };
const STEPS = [[8, '8 beats'], [4, '4 beats'], [2, '2 beats'], [1, '1 beat'], [0.5, '1/2 beat'], [1 / 3, '1/3 beat'], [0.25, '1/4 beat'], [1 / 6, '1/6 beat'], [0.125, '1/8 beat'], [0.0625, '1/16 beat']], stepName = d => STEPS.find(s => Math.abs(s[0] - d) < 1e-3)?.[1] || beats(d);
/** a small picture of an effect, made from its curves: the way through the sound, or the level as a surface */
function picture(k) {
  const W = 72, H = 30, e = { k, t: 0, len: DEMO[k] || 1 }, move = Boolean(T.curves(e).p), n = 96, l = Array.from({ length: n }, (_, i) => T.heard(e, (i + 0.5) / n * e.len)).map(q => move ? q.beat : q.level), lo = move ? Math.min(...l) : 0, hi = move ? Math.max(...l) : 1, pt = l.map((y, i) => `${(4 + i / (n - 1) * (W - 8)).toFixed(1)},${(26 - (y - lo) / (hi - lo || 1) * 22).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${move ? `<polyline class="tn-was" points="4,26 ${W - 4},4"/><polyline points="${pt.join(' ')}"/>` : `<polygon points="4,26 ${pt.join(' ')} ${W - 4},26"/>${Math.max(...l) ? '' : `<polyline points="4,25 ${W - 4},25"/>`}`}</svg>`;
}
const option = (value, text) => h('option', { value }, text);
export class Time extends Form {
  constructor(host, app) {
    super(); Object.assign(this, { host, app, place: null, on: T.WHOLE, much: null, spots: new Map(), view: 'p' });
    const pick = (label, onchange) => { const s = h('select', { onchange: () => { onchange(s.value); if (app.state.times.length) app.set({ times: [] }); this.show(); } }), l = h('label', { className: 'tn-pick' }, h('span', {}, label), s); l.s = s; return l; };
    this.at = pick('Where', v => { this.place = v; }); this.how = pick('How much', v => { this.much = +v; }); this.who = pick('Sound', v => { this.on = v; }); this.info = h('p', { className: 'tn-dim' });
    this.grid = h('div', { className: 'tn-ready' }, ...Object.entries(T.KINDS).filter(([, k]) => !k.hidden).map(([id, k]) => { const b = h('button', { type: 'button', title: k.does, onclick: () => this.use(id) }); b.dataset.v = id; b.innerHTML = picture(id); b.append(h('span', {}, k.name)); return b; }));
    this.box = h('div', { className: 'tn-one' }); this.title = h('h3', {}); this.does = h('p', { className: 'tn-dim' }); this.nums = h('div', { className: 'tn-nums' });
    const go = h('button', { type: 'button', className: 'tn-wide', onclick: () => { const f = this.chosen[0]; if (f) listen(app, f.t); } }, 'Listen'), gone = h('button', { type: 'button', className: 'tn-wide', onclick: () => { away(app); this.at.s.focus(); } }, 'Delete'); this.gone = gone;
    this.views = h('div', { className: 'seg tn-tabs', role: 'radiogroup', 'aria-label': 'What the curve shows' }, ...[['p', 'Which moment is heard'], ['v', 'How loud']].map(([id, name]) => { const b = h('button', { type: 'button', role: 'radio', onclick: () => { this.view = id; this.show(); } }, name); b.dataset.v = id; return b; }));
    this.views.onkeydown = e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); e.stopPropagation(); this.view = this.view === 'p' ? 'v' : 'p'; this.show(); this.views.querySelector('[aria-checked=true]').focus(); } };
    this.curve = new Curve((l, what, cy) => { const c = T.curves(this.chosen[0].e); this.change('draw a time effect', e => ({ ...e, ...(c.p ? { p: c.p } : {}), ...(c.v ? { v: c.v } : {}), cy, [what]: l })); });
    this.hint = h('p', { className: 'tn-dim' }, 'Draw your own way across the curve, or pull its points. Twice on the curve adds a point, twice on a point deletes it.'); this.plain = h('button', { type: 'button', className: 'tn-wide', onclick: () => this.change('ready-made curve', ({ p, v, cy, ...e }) => e) }, 'Back to the ready-made curve');
    this.box.append(this.title, this.does, h('div', { className: 'tn-two' }, go, gone), this.nums, this.views, this.curve.el, this.hint, this.plain); this.listed = h('div', { className: 'tn-list' }); host.append(this.at, this.how, this.who, this.info, this.grid, this.box, this.listed);
    app.on(what => { if (what.has('week')) { this.place = null; this.much = null; this.on = T.WHOLE; this.spots.clear(); } if (what.has('sel') && app.state.sel.size && this.place && !/^(block|end)$/.test(this.place)) this.place = null; if (what.has('loop') && app.state.loop && !app.state.loop[2]) this.place = 'marked'; if (!this.busy && host.offsetParent && ['project', 'sel', 'loop', 'side', 'week', 'times'].some(k => what.has(k))) this.show(); });
  }
  /** choose a place from outside: a menu */
  where(place) { this.place = place; if (this.app.state.times.length) this.app.set({ times: [] }); this.show(); this.at.s.focus({ preventScroll: true }); }
  get chosen() { return this.app.state.times.map(k => T.find(this.app.project, k)).filter(Boolean); }
  get blocks() { return [...this.app.state.sel].map(id => this.app.index.clips.get(id)).filter(Boolean); }
  /** the places there are, by name */
  places() {
    const { app } = this, p = app.project, b = this.blocks, l = app.state.loop, out = []; if (b.length) { const name = b.length > 1 ? `${b.length} selected blocks` : `${app.index.pats.get(b[0].p).name}, bar ${barBeat(b[0].t, p)}`; out.push(['end', `The end of ${b.length > 1 ? `the ${name}` : `the block ${name}`}`], ['block', `${b.length > 1 ? `The ${name}` : `The block ${name}`}, all of it`]); }
    if (l && !l[2]) out.push(['marked', `The marked part, bar ${barBeat(l[0], p)} to ${barBeat(l[1], p)}`]); p.sections.forEach((s, i) => { if (s.t > 0) out.push([`before ${i}`, `Just before ${s.name}, bar ${barBeat(s.t, p)}`]); }); p.sections.forEach((s, i) => out.push([`section ${i}`, `${s.name}, all of it`])); return out;
  }
  /** what to begin with: the selected block, the marked part, or right before the hook */
  usual(list) { const p = this.app.project, i = p.sections.findIndex(s => s.hook && s.t > 0), b = i > 0 ? `before ${i}` : p.sections.length > 1 ? 'before 1' : ''; return list.some(l => l[0] === 'end') ? 'end' : list.some(l => l[0] === 'marked') ? 'marked' : list.some(l => l[0] === b) ? b : list[0]?.[0]; }
  /** the stretches meant: [{t, len, clip?}] */
  stretches() {
    const p = this.app.project, much = this.much ?? p.bar, [what, i] = String(this.place).split(' '), s = p.sections[+i], l = this.app.state.loop; if (what === 'block') return this.blocks.map(c => ({ t: 0, len: c.len, clip: c.id })); if (what === 'end') return this.blocks.map(c => { const len = Math.min(much, c.len); return { t: r5(c.len - len), len, clip: c.id }; });
    if (what === 'marked' && l) return [{ t: l[0], len: r5(l[1] - l[0]) }]; if (!s) return []; if (what === 'before') { const len = Math.min(much, s.t); return [{ t: r5(s.t - len), len }]; } return [{ t: s.t, len: s.len }];
  }
  /** the part of a stretch that this kind takes: what happens once is no longer than two bars */
  part(kind, s) { const { bar } = this.app.project; if (!T.KINDS[kind].fit || s.len <= 2 * bar + 1e-3) return s; return { ...s, t: kind === 'start' ? s.t : r5(s.t + s.len - bar), len: bar }; }
  use(kind) {
    const { app } = this, now = this.chosen, k = T.KINDS[kind]; if (app.readOnly) return; let keys = []; this.busy = true;
    if (now.length) { app.edit(`time effect: ${k.name.toLowerCase()}`, p => now.reduce((q, f) => T.change(q, f.key, e => { const spot = this.spots.get(f.key), was = spot && this.part(e.k, spot), s = this.part(kind, was && Math.abs(was.t - e.t) + Math.abs(was.len - e.len) < 1e-3 ? spot : { t: e.t, len: e.len });   // the stretch it was put on, as long as it is still there
      return { t: s.t, len: s.len, k: kind, id: e.id, ...(e.track ? { track: e.track } : {}) }; }), p)); keys = now.map(f => f.key); }
    else { const l = this.stretches().filter(s => s.len > 0.02); this.busy = false; if (!l.length) return app.say('Choose where first'); this.busy = true; app.edit(`time effect: ${k.name.toLowerCase()}`, p => { keys = []; let q = p; for (const s of l) { const a = this.part(kind, s), e = { t: a.t, len: a.len, k: kind, ...(s.clip || this.on === T.WHOLE ? {} : { track: this.on }) }; let key; [q, key] = s.clip ? T.putOn(q, s.clip, e) : T.put(q, e); keys.push(key); this.spots.set(key, s); } return q; }); }
    this.busy = false; app.set({ times: keys }); this.show(); const f = this.chosen[0]; if (f && !now.length) { const v = app.views.song; v.reveal?.(f.t, f.t + f.len); app.say(`${k.name} at bar ${barBeat(f.t, app.project)}`, { label: 'Listen', run: () => listen(app, f.t) }, 3500); }
  }
  change(label, fn, opts) { const l = this.app.state.times; this.app.edit(label, p => l.reduce((q, k) => T.change(q, k, fn), p), opts); this.show(); }
  show() {
    const { app } = this, p = app.project; if (!p) return; const off = app.readOnly, list = this.places(), one = this.chosen, f = one[0]; if (!list.some(l => l[0] === this.place)) this.place = this.usual(list);
    const fill = (l, items, v) => { const key = JSON.stringify(items); if (l.key !== key) { l.key = key; l.s.replaceChildren(...items.map(i => option(...i))); } l.s.value = String(v); l.s.disabled = off; }, block = /^(block|end)$/.test(this.place), part = /^(before|end)/.test(this.place), { bar } = p, compound = /^\s*(6|9|12)\/8/.test(p.meter || '');
    const much = this.much ??= bar; fill(this.at, list, this.place); fill(this.how, [[1, 'The last beat'], [2, 'The last 2 beats'], [bar, 'The last bar'], [2 * bar, 'The last 2 bars']].filter(([x], i, l) => l.findIndex(o => o[0] === x) === i), much); this.how.hidden = !part; if (this.on !== T.WHOLE && !p.tracks.some(t => t.id === this.on)) this.on = T.WHOLE;
    fill(this.who, [[T.WHOLE, 'The whole song'], ...p.tracks.map(t => [t.id, t.name])], this.on); this.who.hidden = block; this.info.textContent = off ? 'This is the original. Switch to My version to change it.' : app.state.mode === 'loop' ? 'Only the open loop plays now. Time effects are heard when the whole song plays.' : f ? 'Another picture changes the chosen effect.' : 'Choose an effect. It is put there and can be heard at once.';
    for (const b of this.grid.children) { b.disabled = off || (!f && !this.stretches().length); b.setAttribute('aria-pressed', String(Boolean(f) && one.every(o => o.e.k === b.dataset.v))); }
    this.box.hidden = !f; if (f) this.one(one, f, off, compound); const all = T.all(p), name = o => { const e = o.e, t = o.clip ? app.index.pats.get(o.clip.p).name : e.track ? app.index.tracks.get(e.track)?.name : 'Whole song'; return [`${T.KINDS[e.k].name}`, `Bar ${barBeat(o.t, p)}, ${beats(o.len)}, ${t}`]; };
    this.fresh(this.listed, all.length ? [h('h3', {}, 'In this song'), ...all.map(o => { const [a, b] = name(o), on = app.state.times.includes(o.key), e = h('button', { type: 'button', className: `tn-item${on ? ' on' : ''}`, onclick: () => { app.set({ times: on ? [] : [o.key], ...(on ? {} : { sel: new Set() }) }); if (!on) { const v = app.views.song; v.reveal?.(o.t, o.t + o.len); } } }, h('b', {}, a), h('span', {}, b)); e.setAttribute('aria-pressed', String(on)); return e; })] : []);
  }
  /** the chosen effect: its numbers and its curve */
  one(all, f, off, compound) {
    const { app } = this, p = app.project, k = T.KINDS[f.e.k], { d, a } = T.settings(f.e), hand = Boolean(f.e.p || f.e.v), start = f.clip ? f.clip.t : 0, many = all.length > 1; this.title.textContent = many ? `${k.name}, ${all.length} times` : `${k.name}, bar ${barBeat(f.t, p)}`; this.does.textContent = `${k.does}.${T.reach(f.e) * 60 / p.bpm > T.LONGEST ? ' It looks back further than the 16 seconds that are kept: make it shorter.' : ''}`; this.gone.disabled = off;
    const pick = (label, items, v, set) => { const i = Math.max(items.findIndex(o => Math.abs(o[0] - v) < 1e-3), 0), s = h('select', { disabled: off, onchange: e => set(items[e.target.selectedIndex][0]) }, ...items.map((o, j) => h('option', { value: String(j) }, o[1]))); s.value = String(i); return h('label', { className: 'tn-pick' }, h('span', {}, label), s); }, sorted = l => [...new Set(l)].sort((x, y) => y - x);
    const kids = []; if (!hand && k.d) { const l = sorted([...k.d.filter(x => x <= f.e.len + 1e-3 || x === d), d]); kids.push(pick(k.fit ? 'Step' : 'Comes round every', l.map(x => [x, stepName(x)]), d, x => this.change('step of a time effect', e => ({ ...e, d: x })))); }
    if (hand) { const cy = T.curves(f.e).cy, l = sorted([f.e.len, cy, ...STEPS.map(s => s[0]).filter(x => x >= 0.25 && x < f.e.len)]); kids.push(pick('Comes round every', l.map(x => [x, Math.abs(x - f.e.len) < 1e-3 ? `${beats(x)}: once` : stepName(x)]), cy, x => this.change('step of a time effect', e => T.paced(e, x)))); }
    if (!hand && k.a) kids.push(this.field('Strength', Math.round(a * 100), 'per cent', { step: 5, min: 5, max: 100, off, set: x => this.change('strength of a time effect', e => ({ ...e, a: x / 100 })) }));
    if (!many) { const hi = f.clip ? f.clip.len : app.length, bar0 = Math.floor(f.t / p.bar + 1e-6), move = (label, fn) => this.change(label, e => { const n = fn(e); return n.t + n.len > hi + 1e-4 ? { ...n, len: r5(Math.max(hi - n.t, 0.03)) } : n; });
      const to = b => { const t = Math.min(Math.max(b - start, 0), hi - 0.05); this.spots.delete(f.key); move('move a time effect', e => ({ ...e, t: r5(t) })); }; kids.push(this.field('Begins in bar', bar0 + 1, '', { step: 1, min: 1, max: Math.ceil(app.length / p.bar), off, set: x => to((Math.round(x) - 1) * p.bar + f.t - bar0 * p.bar) }), this.field('at beat', +(f.t - bar0 * p.bar + 1).toFixed(3), `of ${+p.bar.toFixed(2)}`, { step: compound ? 0.333 : 0.25, min: 1, max: p.bar + 0.999, off, set: x => to(bar0 * p.bar + x - 1) }), this.field('Lasts', +f.len.toFixed(3), 'beats', { step: compound ? 0.333 : 0.25, min: 0.05, max: +(hi - f.e.t).toFixed(3), off, set: x => { this.spots.delete(f.key); move('length of a time effect', e => T.sized(e, r5(x))); } })); }
    this.fresh(this.nums, kids); for (const b of this.views.children) { const on = b.dataset.v === this.view; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } this.curve.set(f.e, this.view, off, p.bar); this.plain.hidden = !hand || f.e.k === 'own' || off; this.hint.hidden = off;
  }
}
