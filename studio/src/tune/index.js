import { more } from './notes.js';
import { icon } from '../ui.js';
import * as M from '../model.js';
import * as P from './plan.js';
import * as B from '../bend.js';
import { noteName } from '../theory.js';
import { Form, h } from './form.js';
import { Lines, WAYS, able, cannot, wayOf } from './lines.js';
import { Bands } from './bands.js';
import { Time } from './time.js';
import { Voicing } from './voicing.js';
import { Sheet } from './sheet.js';
import { Tuning } from './tuning.js';
import './ops.js';

const round = (x, k = 1000) => Math.round(x * k) / k || 0, many = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`;
const line = fn => (p, id, which, v) => M.bendNotes(p, id, which, (s, n) => fn(s, n.l, v, n));
export const READY = [
  { id: 'next', name: 'Into the next note', label: 'slide into the next note', pic: [[0, 0], [0.55, 0], [1, 7]], next: true, take: ['Time for the slide', 0.25], make: (p, id, which, { take }) => M.slideNotes(p, id, which, { take }) },
  { id: 'join', name: 'One gliding note', label: 'join notes to one that glides', pic: [[0, 0], [0.3, 0], [0.42, 7], [0.65, 7], [0.77, 3]], join: true, take: ['Time for each slide', 0.25], make: (p, id, which, { take }) => M.joinNotes(p, id, which, { take })[0] },
  { id: 'scoop', name: 'Scoop up', label: 'scoop', pic: [[0, -5], [0.35, 0]], up: ['Starts away by', -2], take: ['Time to arrive', 0.25], make: line((s, l, v) => B.SHAPES.start(s, l, { by: v.up, take: v.take })) },
  { id: 'fall', name: 'Fall off', label: 'fall', pic: [[0, 0], [0.55, 0], [1, -8, 2]], up: ['Falls by', -7], take: ['Time for the fall', 0.5], make: line((s, l, v) => B.SHAPES.end(s, l, { by: v.up, take: v.take, curve: 2 })) },
  { id: 'bend', name: 'Bend and back', label: 'bend', pic: [[0, 0], [0.2, 0], [0.5, 6], [0.8, 0]], up: ['Bends by', 2], take: ['Time there and back', 1], make: line((s, l, v) => B.SHAPES.peak({ ...s, p: undefined }, l, { by: v.up, take: Math.min(v.take, l) })) },
  { id: 'shake', name: 'Vibrato', label: 'vibrato', pic: [[0, 0]], v: [0.25, 3], make: line((s, l) => B.SHAPES.shake(s, l)) },
  { id: 'none', name: 'Straight', label: 'straight notes', pic: [[0, 0]], make: line(() => undefined) },
];
function picture({ pic, v }) {
  const W = 72, H = 30, y = up => 15 - up * 1.4, pts = Array.from({ length: 49 }, (_, i) => { const x = i / 48, w = v ? Math.min(Math.max(x - v[0], 0) * 3, 1) * v[1] * Math.sin((x - v[0]) * 34) * (x > v[0]) : 0; return `${(4 + x * (W - 8)).toFixed(1)},${y(B.line({ p: pic }, x) + w).toFixed(1)}`; });
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect x="4" y="10" width="${W - 8}" height="10" rx="2"/><polyline points="${pts.join(' ')}"/></svg>`;
}

class Slides extends Form {
  constructor(host, app, lines) {
    super(); Object.assign(this, { host, app, lines, last: null, v: {} });
    this.info = h('p', { className: 'tn-info' }); this.go = h('button', { type: 'button', className: 'tn-wide', onclick: () => { app.shell.go('notes'); if (innerWidth < 1100) app.shell.hide(); } }, 'Go to the notes');
    this.draw = h('button', { type: 'button', className: 'tn-wide tn-draw', onclick: () => slide(app, !app.state.slide, true) }); this.draw.innerHTML = icon('tune'); this.draw.append(h('span', {}, 'Draw slides on the notes'));
    this.free = h('input', { type: 'checkbox', onchange: () => app.set({ slideFree: !this.free.checked }) }); this.how = h('p', { className: 'tn-dim' });
    this.grid = h('div', { className: 'tn-ready' }, ...READY.map(r => { const b = h('button', { type: 'button', onclick: () => this.use(r) }); b.dataset.v = r.id; b.innerHTML = picture(r); b.append(h('span', {}, r.name)); return b; }));
    this.nums = h('div', { className: 'tn-nums' }); this.points = h('div', { className: 'tn-points' });
    host.append(this.info, this.go, this.grid, this.nums, this.draw, h('label', { className: 'tn-check' }, this.free, h('span', {}, 'Keep to the grid and whole semitones')), this.how, this.points);
    app.on(what => { if (!this.busy && host.offsetParent && ['project', 'notes', 'pattern', 'clip', 'side', 'slide', 'slideFree', 'week', 'lock'].some(k => what.has(k))) this.show(); }); this.show();
  }
  shown() { this.show(); }
  get about() { const { app } = this, x = app.project && app.index, q = x?.pats.get(app.state.pattern), t = q && x.tracks.get(q.track); return t && t.kind !== 'audio' ? { q, t, notes: q.notes.filter(n => app.state.notes.has(n.i)) } : null; }
  show() {
    const { app } = this, a = this.about, S = app.state, one = a?.t.kind === 'drums' ? 'hit' : 'note', can = a ? able(app.project, a.t, a.notes) : 'none', some = Boolean(a?.notes.length), locked = app.readOnly;
    this.info.textContent = !a ? 'Select a block of an instrument, then a note in it.' : locked ? 'This is the original. Switch to My version to change it.' : can === 'none' ? cannot(a.t) : !some ? `Select notes of ${a.t.name} below, then choose how they slide.` : `${many(a.notes.length, one)} of ${a.t.name} selected.${can === 'some' ? ' Some of these sounds have no pitch that could move; they stay as they are.' : ''}`;
    this.info.classList.toggle('tn-warn', Boolean(a) && can === 'none' && !locked); this.go.hidden = some || !a || S.panel === 'notes' && innerWidth >= 1100;
    const off = !some || can === 'none' || locked; for (const b of this.grid.children) { const r = READY.find(k => k.id === b.dataset.v); b.disabled = off || (r.join && a.notes.length < 2) || (a.t.kind === 'drums' && Boolean(r.join || r.next)); b.setAttribute('aria-pressed', String(this.last?.id === r.id && this.fits())); }
    this.draw.disabled = !a || a.t.kind === 'drums' || can === 'none' || locked; this.draw.setAttribute('aria-pressed', String(Boolean(S.slide))); this.free.checked = !S.slideFree;
    this.how.textContent = a?.t.kind === 'drums' ? 'Hits have no room for a line in their grid: use the buttons and numbers here.' : S.slide ? 'Take a note where the slide shall begin and pull to where it shall arrive. Pull the round points and the small diamonds to change it. Twice on a line adds a point, twice on a point deletes it.' : '';
    this.how.hidden = !this.how.textContent; this.numbers(off); this.list(a, off);
  }
  /** the numbers belong to what was chosen last, as long as the same notes are selected and nothing else has happened to them */
  fits() { const l = this.last, a = this.about; return Boolean(l && a && l.project === this.app.project && l.notes === [...this.app.state.notes].join() && l.q === a.q.id); }
  use(r, again = false) {
    const { app } = this, a = this.about; if (!a) return; const v = this.v[r.id] ||= { up: r.up?.[1], take: r.take?.[1] }, which = new Set(app.state.notes);
    if (r.next && !again && !a.notes.some(n => { const m = M.nextNote(a.q, n); return m && Math.abs(m.n - n.n) > 0.01; })) return app.say(a.notes.some(n => M.nextNote(a.q, n)) ? 'The next note has the same pitch: there is nowhere to slide to' : 'No note follows in this loop');
    if (r.join && !again) { const [p, i] = M.joinNotes(app.project, a.q.id, which, v); if (i === null || p === app.project) return app.say(a.notes.length > B.MOST / 4 ? 'These are too many notes for one' : 'Only notes that follow each other can become one'); }
    const from = again ? this.last.from : app.project;
    let keep; this.busy = true; const done = app.edit(r.label, p => { const base = again ? { ...p, patterns: p.patterns.map(q => q.id === a.q.id ? from.patterns.find(k => k.id === q.id) : q) } : p, next = r.make(base, a.q.id, again ? new Set(this.last.which) : which, v); keep = next; return next; });
    if (!done && !again) app.say(r.id === 'none' ? 'These notes are straight already' : 'Nothing to change here'); const which0 = again ? this.last.which : [...which]; if (keep && r.join) { const q = keep.patterns.find(k => k.id === a.q.id), i = which0.find(k => q.notes.some(n => n.i === k)); if (i !== undefined) app.set({ notes: new Set([i]) }); }
    this.busy = false; this.last = done || again ? { id: r.id, from, which: which0, project: app.project, notes: [...app.state.notes].join(), q: a.q.id } : null; this.show(); app.hear();
  }
  numbers(off) {
    const r = this.fits() ? READY.find(k => k.id === this.last.id) : null, v = r && this.v[r.id], set = k => x => { v[k] = x; this.use(r, true); };
    this.fresh(this.nums, r && !off ? [r.up && this.field(r.up[0], v.up, 'semitones', { step: 0.5, min: -B.FAR, max: B.FAR, set: set('up') }), r.take && this.field(r.take[0], v.take, 'beats', { step: 0.05, min: 0.02, max: 64, set: set('take') })].filter(Boolean) : []);
  }
  list(a, off) {
    const n = a?.notes.length === 1 ? a.notes[0] : null, held = n && this.raw?.project === this.app.project && this.raw.i === n.i && this.raw.q === a.q.id ? this.raw.s : null, s = n && !off ? held || B.lineOf(a.t.voices[n.x || 0], n) : null;   // held: with points that make no difference just now, as long as they are being worked on
    this.points.hidden = !s; if (!s) return this.fresh(this.points, []); const { app } = this, up = (this.app.index.clips.get(app.state.clip)?.tr || 0) + (a.t.tr || 0);
    const change = (label, fn) => { const next = fn(s); this.busy = true; app.edit(label, p => M.bendNotes(p, a.q.id, new Set([n.i]), () => next)); this.busy = false; this.raw = { project: app.project, i: n.i, q: a.q.id, s: next }; this.show(); app.hear(); }, put = (k, at, v) => change('pitch line', q => ({ ...q, p: q.p.map((x, j) => j === k ? at === 2 && v === undefined ? x.slice(0, 2) : Object.assign([...x], { [at]: v }) : x) }));
    const rows = (s.p || []).map(([t, y, c], k) => {
      const way = h('select', { onchange: e => put(k, 2, WAYS[e.target.selectedIndex][1]), 'aria-label': `The way to point ${k + 1}` }, ...WAYS.map(([w]) => h('option', { selected: w === wayOf(c) }, w))), away = h('button', { type: 'button', className: 'ic', onclick: () => change('delete a point of the pitch line', q => ({ ...q, p: q.p.filter((_, j) => j !== k) })), title: 'Delete this point', 'aria-label': `Delete point ${k + 1}` }); away.innerHTML = icon('close'); if (!k) way.disabled = true;
      const lo = k ? s.p[k - 1][0] + 0.01 : 0, hi = k < s.p.length - 1 ? s.p[k + 1][0] - 0.01 : n.l, num = (v, o) => { const f = this.field('', v, '', o), i = f.querySelector('input'); i.setAttribute('aria-label', o.name); return i; };
      return h('div', { className: 'tn-point' }, num(round(t), { step: 0.05, min: round(lo), max: round(hi), name: `Point ${k + 1}, beats after the start of the note`, set: v => put(k, 0, v) }), num(round(y), { step: 1, min: -B.FAR, max: B.FAR, name: `Point ${k + 1}, semitones from the note`, set: v => put(k, 1, v) }), h('output', {}, a.t.kind === 'drums' ? '' : noteName(Math.round(n.n + y + up), app.key)), way, away);
    });
    const v = s.v, shake = i => x => change('vibrato', q => ({ ...q, v: q.v.map((y, j) => j === i ? x : y) }));
    this.fresh(this.points, [...(rows.length ? [h('h3', {}, 'The line of this note'), h('div', { className: 'tn-point tn-heads', 'aria-hidden': 'true' }, h('span', {}, 'Beat'), h('span', {}, 'Semitones'), h('span', {}), h('span', {}, 'Way to it'), h('span', {})), ...rows] : []),
      ...(v ? [h('h3', {}, 'Vibrato'), this.field('How far', round(v[1] * 100, 1), 'hundredths of a semitone', { step: 5, min: 1, max: 1200, set: x => shake(1)(x / 100) }), this.field('How fast', v[2], 'times a second', { step: 0.1, min: 0.5, max: 14, set: shake(2) }), this.field('Begins after', round(v[0]), 'beats', { step: 0.05, min: 0, max: round(n.l - 0.02), set: shake(0) }), this.field('Grows for', round(v[3]), 'beats', { step: 0.05, min: 0, max: 64, set: shake(3) }), h('button', { type: 'button', className: 'tn-wide', onclick: () => change('no vibrato', q => ({ ...q, v: undefined })) }, 'Take the vibrato away')] : [])]);
  }
}

class Panel {
  constructor(host, app, lines, voice) {
    const pages = [['slides', 'Slides', el => new Slides(el, app, lines)], ['time', 'Time effects', el => new Time(el, app)], ['voice', 'Voice', el => new Tuning(el, app, voice, () => app.shell.go('voice'))]], tabs = h('div', { className: 'seg tn-tabs', role: 'tablist' }); this.pages = new Map(); host.append(tabs);
    for (const [id, name, make] of pages) { const el = h('div', { id: `tn-${id}`, role: 'tabpanel', hidden: true }), b = h('button', { type: 'button', role: 'tab', id: `tn-tab-${id}`, 'aria-controls': el.id, onclick: () => this.open(id) }, name); el.setAttribute('aria-labelledby', b.id); tabs.append(b); host.append(el); this.pages.set(id, { b, el, make }); }
    tabs.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const l = [...tabs.children], b = l[(l.indexOf(document.activeElement) + d + l.length) % l.length]; b.focus(); b.click(); }; this.app = app; this.open(voice.now ? 'voice' : app.state.times.length || app.state.panel === 'song' ? 'time' : 'slides');
  }
  open(id) { this.on = id; for (const [k, p] of this.pages) { p.el.hidden = k !== id; p.b.setAttribute('aria-selected', String(k === id)); p.b.tabIndex = k === id ? 0 : -1; if (k === id) { p.live ||= p.make(p.el); (p.live.shown || p.live.show).call(p.live); } } }
  shown() { const l = this.pages.get(this.on).live; (l.shown || l.show).call(l); }
}
function slide(app, on, show) {
  if (on && app.readOnly) return app.say('This is the original. Switch to My version to change it.'); const o = app.views.notes?.open; if (on && o?.drums) return app.say('Hits slide with the buttons in Pitch and time'); if (on && o && able(app.project, o.t) === 'none') return app.say(cannot(o.t));
  app.set({ slide: on, ...(!on && app.views.notes.kept ? { draw: true } : {}), ...(on ? { draw: false, ...(show ? { panel: 'notes', desk: 'notes' } : {}) } : {}) }); if (on && show && innerWidth < 1100) app.shell.hide(); if (on) app.say(matchMedia('(pointer: coarse)').matches ? 'Pull a note up or down to make it slide' : 'Slide: pull a note up or down from where the slide shall begin', { label: 'Done', run: () => slide(app, false) }, 5000);
}
function voiceBar(app, voice) {
  const id = () => voice.now?.c?.id, fix = h('button', { type: 'button', className: 'tn-go', onclick: () => voice.some ? app.views.voice.fix(voice.x || P.USUAL) || app.say('It is like this already') : voice.tune(voice.x || P.USUAL) }), step = (d, name, sign) => h('button', { type: 'button', 'aria-label': name, title: name, onclick: () => voice.move(id(), d) }, sign), how = h('output', {}), sit = h('button', { type: 'button', title: 'In tune, in time and at a level in front of the band', onclick: () => voice.offer([id()]) }, 'Make it sit in the song'), box = h('div', { className: 'tn-bar' }, fix, sit, h('span', { className: 'tn-dim' }, 'Whole voice'), h('div', { className: 'step', role: 'group', 'aria-label': 'The whole voice higher or lower' }, step(-1, 'The whole voice a semitone down', '−'), how, step(1, 'The whole voice a semitone up', '+')));
  const show = () => { const ready = voice.state === 'ready' && voice.now, n = voice.some ? voice.sel.size : 0; box.hidden = !ready; if (!ready) return; fix.textContent = n ? `Fix ${n > 1 ? `${n} notes` : 'this note'}` : `Fix it to ${app.project.key}`; how.textContent = voice.up > 0 ? `+${voice.up}` : String(voice.up).replace('-', '−'); for (const b of box.querySelectorAll('button')) b.disabled = app.readOnly || (b !== fix && !id()); }; voice.on(show); app.on(what => { if (what.has('project') || what.has('side')) show(); }); show(); return box;
}
export function install(app) {
  app.state.slide = false; app.state.slideFree = false; app.state.times = []; const lines = new Lines(app); app.views.notes.layers.push(lines);
  const b = h('button', { id: 'slide', type: 'button', className: 'ic', title: 'Slide: pull a note to another pitch (G)', 'aria-label': 'Slide: pull notes to another pitch', onclick: () => slide(app, !app.state.slide) }); b.innerHTML = icon('tune'); document.querySelector('#draw').after(b);
  app.on(what => {
    const o = app.views.notes.open; if (app.state.slide && ((what.has('draw') && app.state.draw) || app.readOnly || !o || o.drums || able(app.project, o.t) === 'none')) return app.set({ slide: false }); if (what.has('slide') || what.has('slideFree')) app.views.notes.redraw();
    b.setAttribute('aria-pressed', String(Boolean(app.state.slide))); b.disabled = Boolean(!o || o.drums || app.readOnly);
  });
  app.keys.push(e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || app.state.panel !== 'notes') return false; if (e.key.toLowerCase() === 'g' && !e.shiftKey) { slide(app, !app.state.slide); return true; } if (e.key === 'Escape' && app.state.slide && !app.state.notes.size && !app.views.notes.drag) { app.set({ slide: false }); return true; } return false; });
  const voice = new Voicing(app);
  let panel; app.shell.side({ id: 'tune', name: 'Pitch and time', short: 'Pitch', icon: 'tune', order: 75, help: touch => `Lets notes glide, bend or tremble: choose a slide for the selected notes, or ${touch ? 'switch on Slide beside the pencil' : 'press G'} and pull a note to where it shall arrive. Time effects: stutter, half speed, tape stop, scratch, backwards, gates and pumps, on a block, a section or any stretch. Voice: recordings in tune and in time.`, open: host => (panel = new Panel(host, app, lines, voice)) });
  const show = id => { app.shell.show('tune'); panel?.open(id); return panel?.pages.get(id).live; }; app.tune = { show, slide: () => slide(app, !app.state.slide) };
  app.adds.notes.push(() => app.readOnly ? [] : [{ label: 'Slides and vibrato', hint: '', off: !app.state.notes.size, run: () => show('slides') }]);
  new Bands(app, show); app.tune.voice = voice; app.tune.fix = (clip, x) => voice.fix(clip, x); app.tune.finish = (clip, x) => voice.offer([clip].flat(), x); app.tune.settle = (clip, x, tell, how) => voice.finish(clip, x, tell, how); app.tune.move = (clip, d) => voice.move(clip, d); app.tune.up = clip => voice.upOf(clip); app.adds.notes.push(() => more(app));
  const sung = () => Boolean(app.project?.tracks.some(t => t.kind === 'audio')); let had; app.on(what => { if ((what.has('project') || what.has('week') || what.has('side')) && had !== sung()) { had = sung(); app.shell.tabs(); } });
  app.shell.desk({ id: 'voice', when: sung, name: 'Voice', order: 15, help: touch => `The sung notes of a recording, with the pitch as it was sung. Pull a note up or down to another pitch, sideways to another time; ${touch ? 'tap twice' : 'double-click'} to cut it. "Fix it to the key" above does it for all of them, and the plus and minus beside it move the whole voice.`, open: host => { host.classList.add('tn-sheet'); const box = h('div'), top = voiceBar(app, voice); host.append(top, box); const sheet = new Sheet(box, app, voice, () => show('voice')); voice.open_ = true; voice.load(); return sheet; } });
  app.adds.block.push(() => { const c = app.index.clips.get(app.state.clip), q = c && app.index.pats.get(c.p); return q && app.index.tracks.get(q.track).kind === 'audio' ? [{ label: 'Make it sit in the song', hint: '', run: () => voice.offer([c.id]) }, { label: 'Fix it to the key', hint: '', run: () => voice.fix(c.id) }, { label: 'Tune this recording', hint: '', run: () => { app.shell.go('voice'); if (innerWidth >= 1100) show('voice'); } }] : []; });
  app.adds.block.push(() => app.readOnly ? [] : [{ label: 'Time effects', hint: '', off: !app.state.sel.size, run: () => show('time').where('block') }]);
  app.adds.section.push(i => app.readOnly ? [] : [{ label: 'Time effects', hint: '', run: () => show('time').where(`section ${i}`) }]);
}
