import { nameOf } from '../naming.js';
import { icon, under } from '../ui.js';
import { lengthOf, same } from '../model.js';
import { ask, claude } from '../ask.js';
import { toText } from '../score.js';
import { best, read } from './cast.js';
import { isVoice, nextLength, plan, recast, secondsOf, sungAs } from './forms.js';
import { RESHAPES, arranged, asPlan, reshape } from './again.js';
import { build, energy, isOwn, left, sourceOf, voiceIn } from './build.js';
import { WAYS, waysOf } from './moves.js';
import { ENDS, HOW, readPlan } from './op.js';
import { EVENTS, possible } from './events.js';
import { formsFor, guideForm, threeReshapes, threeShapes, threeTakes } from './three.js';

const KINDS = [['intro', 'Intro'], ['verse', 'Verse'], ['pre', 'Build'], ['hook', 'Hook'], ['bridge', 'Bridge'], ['break', 'Breakdown'], ['outro', 'Outro']], MOST = 32;
const clock = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`, plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const el = (what, o = {}, ...inside) => { const [tag, ...cls] = what.split('.'), e = document.createElement(tag); if (cls.length) e.className = cls.join(' '); if (tag === 'button') e.type = 'button'; for (const k in o) if (k === 'text') e.textContent = o[k]; else if (k === 'data') Object.assign(e.dataset, o[k]); else if (k.startsWith('on') || k in e) e[k] = o[k]; else e.setAttribute(k, o[k]); e.append(...inside.filter(Boolean)); return e; };
export function spanOfClips(app) { const p = app.project, cs = p.clips.filter(c => app.state.sel.has(c.id)); if (!cs.length) return null; const a = Math.floor(Math.min(...cs.map(c => c.t)) / p.bar + 1e-3) * p.bar, z = Math.ceil(Math.max(...cs.map(c => c.t + c.len)) / p.bar - 1e-3) * p.bar; return [a, z]; }

export class Panel {
  constructor(app, host) {
    this.app = app; this.host = host; this.on = 0; this.base = null; this.made = null; this.busy = null; this.claude = false; this.draft = '';
    host.addEventListener('pointerdown', () => { const say = document.querySelector('#say.on:not(.stay)'); if (say) say.classList.remove('on'); });   // on a phone the message lies over the button below
    app.on(what => { if (what.has('project') && app.state.tool === 'arrange') this.look(); else if (what.has('project')) this.stale = true; if ((what.has('loop') || what.has('sel')) && this.chips) this.sources(); });
    claude().then(c => { this.claude = Boolean(c); if (c && this.plan) this.draw(); });
  }
  get forms() { return formsFor(this.app.brain?.guide); }
  shown() { this.look(); }
  look() {
    if (this.handing) return; const p = this.app.project, guide = this.app.brain?.guide?.at; if (guide !== this.guide) { this.guide = guide; if (this.plan) this.draw(); } const heard = p && this.versions?.find(v => p === v.seen || same(p, v.project)); if (heard) { heard.seen = this.made = p; this.edited = false; if (this.plan !== heard.plan) { this.plan = this.done = heard.plan; this.form = heard.plan.form; if (this.mode === 'song') this.shape = heard.plan.shape ?? this.shape; this.note = ''; this.draw(); } else this.state(); return; }
    if (this.base && this.versions && same(p, this.base)) { this.base = p; return this.state(); }
    if (!p || p === this.base || p === this.made) { this.stale = false; if (p && !this.plan) this.start(p); else this.state(); return; }
    if (this.made && this.base && p.week === this.base.week && same(p, this.made)) { this.made = p; return this.state(); } if (this.base && p.week === this.base.week && same(p, this.base)) { this.base = p; return this.state(); }
    if (this.made && p.week === this.base?.week && this.app.project.sections.length === this.made.sections.length && p.sections.every((s, i) => s.t === this.made.sections[i].t && s.name === this.made.sections[i].name)) { this.edited = true; return this.state(); }   // the person went on working on the arranged song: a new plan would throw away the one it was made from
    this.start(p);
  }
  start(p) {
    this.base = p; this.made = null; this.versions = null; this.event = undefined; this.voice = undefined; this.edited = false; this.on = -1; this.wrong = ''; this.note = ''; this.mode = arranged(p) ? 'song' : 'loop'; this.shape = null; const b = p.tracks.length && p.clips.length ? best(p) : null; this.take = b && [b.from, b.to]; this.form = undefined; this.seconds = undefined; this.again(true);
  }
  from(take) { if (!take) return; if (this.app.project !== this.base) this.start(this.app.project); this.mode = 'loop'; this.take = [take[0], Math.min(take[1], take[0] + MOST * this.base.bar)]; this.again(); }
  again() {
    this.wrong = ''; this.note = ''; this.on = -1; this.plan = null; const p = this.base;
    try { if (this.mode === 'song') this.plan = this.shape ? reshape(p, this.shape, this.shape === 'clip' ? this.seconds : undefined) : asPlan(p); else if (this.take) { this.plan = plan(p, { take: this.take, form: this.forms.find(f => f.id === this.form), seconds: this.seconds, extras: this.extras !== false, event: this.event, voice: this.voice }); this.form = this.plan.form; } else this.wrong = 'There is nothing to build from yet. Make a loop first.'; } catch (e) { this.wrong = e.message; }
    this.draw();
  }
  get result() { if (this.for !== this.plan) { this.for = this.plan; this.out = this.plan && build(this.base, this.plan); this.power = this.out && energy(this.out); } return this.out; }
  change(i, patch, redraw = true) { const sections = this.plan.sections.map((s, k) => { if (k !== i) return s; const n = { ...s, ...patch }; if (n.with && !Object.keys(n.with).length) delete n.with; return n; }); this.set(sections, redraw); }
  set(sections) { this.plan = { ...this.plan, sections }; this.note = ''; this.draw(); }

  draw() {
    const at = document.activeElement?.dataset?.k, top = this.host.scrollTop, p = this.base; this.host.replaceChildren(); if (!p) return; const song = arranged(p), box = el('div.arr');
    if (song) box.append(this.pick('What to do', [['loop', 'Song from a loop'], ['song', 'Rearrange']], this.mode, m => { this.mode = m; this.again(); }));
    if (this.mode === 'loop') box.append(this.take ? this.source() : '', ...(this.take ? [this.shapes(this.forms, this.form, id => { this.form = id; this.event = undefined; this.seconds = undefined; this.again(); })] : [])); else box.append(this.shapes([{ id: null, name: 'As it is', about: 'Change the order, lengths and instruments below' }, ...RESHAPES], this.shape, id => { this.shape = id; this.seconds = undefined; this.again(); }));
    if (this.wrong) box.append(el('p.warn', { text: this.wrong, role: 'status' })); if (this.plan) box.append(...this.overview(), ...(this.claude ? [this.asking()] : []), this.making()); this.host.append(box); this.sources(); this.state(); this.host.scrollTop = top; if (at) this.host.querySelector(`[data-k="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
  }
  reveal() { const r = this.host.querySelector(`.row[data-i="${this.on}"]`), foot = this.go?.parentElement; if (!r) return; const h = this.host.getBoundingClientRect(), b = r.getBoundingClientRect(), low = (getComputedStyle(foot).position === 'sticky' ? foot.getBoundingClientRect().top : h.bottom) - 6, over = b.bottom - low; if (b.top < h.top + 6 || over > 0) this.host.scrollTop += Math.min(over > 0 ? over : b.top - h.top - 6, b.top - h.top - 6); }
  pick(label, items, now, go) { return el('div.seg', { role: 'radiogroup', 'aria-label': label }, ...items.map(([id, name]) => el('button', { text: name, role: 'radio', 'aria-checked': String(id === now), data: { k: `pick-${id}` }, onclick: () => id !== now && go(id) }))); }
  step(name, value, down, up, key, off = [false, false]) { return el('div.step', { role: 'group', 'aria-label': name }, el('button', { innerHTML: icon('minus'), 'aria-label': `${name}: less`, disabled: off[0], onclick: down, data: { k: `${key}-` } }), el('output', { text: value }), el('button', { innerHTML: icon('plus'), 'aria-label': `${name}: more`, disabled: off[1], onclick: up, data: { k: `${key}+` } })); }
  source() {
    const p = this.base, a = Math.round(this.take[0] / p.bar), n = Math.round((this.take[1] - this.take[0]) / p.bar), total = Math.round(lengthOf(p) / p.bar), go = (x, k) => { this.take = [x * p.bar, (x + k) * p.bar]; this.again(); }, sizes = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32], M = read(p, this.take), who = M.own.filter(t => !isOwn(t.track)).map(t => t.name); this.chips = el('div.chips');
    return el('section.part', {}, el('h3', { text: 'Build from' }), el('div.line', {}, el('span', { text: 'From bar' }), this.step('First bar', String(a + 1), () => go(a - 1, n), () => go(a + 1, n), 'from', [a < 1, a + n >= total])), el('div.line', {}, el('span', { text: 'Length' }), this.step('Length', plural(n, 'bar'), () => go(a, sizes.filter(s => s < n).at(-1)), () => go(a, sizes.find(s => s > n)), 'len', [n <= 1, !sizes.some(s => s > n && a + s <= total)])), this.chips, el('p.dim', { text: who.length ? `Plays there: ${who.join(', ')}` : 'Nothing plays there' }), this.sung(M));
  }
  sung(M) {
    if (!M.own.some(isVoice)) return null; const now = this.plan?.voice || this.voice || sungAs(this.base, this.take);
    return el('div.sung', {}, el('div.line', {}, el('span', { text: 'What is sung there is' }), this.pick('What is sung there', [['verse', 'The verse'], ['hook', 'The hook']], now, v => { this.voice = v; this.again(); })), el('p.dim', { text: now === 'verse' ? 'It goes into the verses. The hook has no voice yet: sing one over it when the song is made.' : 'It goes into the hooks. The verses are free for you to sing.' }));
  }
  sources() {
    if (!this.chips?.isConnected) return; const { app } = this, p = this.base, near = t => t && this.take && Math.abs(t[0] - this.take[0]) < 0.01 && Math.abs(t[1] - this.take[1]) < 0.01, fresh = app.project === p, l = [], put = (name, t) => { if (t && t[1] - t[0] >= p.bar - 0.01) { const r = [Math.round(t[0] / p.bar) * p.bar, Math.min(Math.round(t[1] / p.bar), Math.round(t[0] / p.bar) + MOST) * p.bar]; if (!near(r)) l.push([name, r]); } };
    const h = best(p); put('The best bars', [h.from, h.to]); if (fresh) { put('Marked part', app.state.loop); put('Selected blocks', spanOfClips(app)); const c = app.index.clips.get(app.state.clip); if (c && !app.state.sel.has(c.id)) put('Open loop', [c.t, c.t + c.len]); }
    this.chips.replaceChildren(...l.map(([name, r]) => el('button', { text: name, title: `Bars ${r[0] / p.bar + 1} to ${r[1] / p.bar}`, data: { k: name }, onclick: () => this.from(r) })));
  }
  shapes(list, now, go) { const f = list.find(k => k.id === now); return el('section.part', {}, el('h3', { text: 'Shape' }), el('div.chips.forms', { role: 'radiogroup', 'aria-label': 'Shape' }, ...list.map(k => el('button', { text: k.name, role: 'radio', 'aria-checked': String(k.id === now), data: { k: `form-${k.id}` }, onclick: () => go(k.id) }))), f && el('p.dim', { text: f.about })); }
  overview() {
    const p = this.base, { sections } = this.plan, out = this.result, missing = left(p, out), power = this.power, secs = secondsOf(p, this.plan), canFit = this.mode === 'loop' || this.shape === 'clip', to = d => { const want = nextLength(secs, d, s => secondsOf(p, this.mode === 'song' ? reshape(p, this.shape, s) : plan(p, { take: this.take, form: this.forms.find(f => f.id === this.form), seconds: s, extras: this.extras !== false, event: this.event, voice: this.voice }))); if (!want) return this.app.say(`The song does not get ${d > 0 ? 'longer' : 'shorter'} than this`); this.seconds = want; this.again(); }; let bar = 1;
    const curve = el('div.curve', { role: 'group', 'aria-label': 'Energy of the sections' }, ...sections.map((s, i) => { const b = el('button', { 'aria-label': `${s.name}, ${plural(s.bars, 'bar')}, energy ${Math.round(power[i].energy * 100)} %`, 'aria-pressed': String(this.on === i), title: s.name, data: { kind: s.kind, k: `curve-${i}` }, onclick: () => { this.on = this.on === i ? -1 : i; this.draw(); this.reveal(); } }, el('i')); b.style.flexGrow = s.bars; b.firstChild.style.height = `${Math.max(power[i].energy * 100, 5)}%`; return b; }));
    const rows = sections.map((s, i) => { const first = bar; bar += s.bars; return this.row(s, i, first, out); }), M = this.mode === 'loop' && read(p, this.plan.take), lacks = M ? [!M.of('drums').length && 'drums', !M.of('bass').length && 'bass', !M.of('chords').length && !M.of('pad').length && 'chords'].filter(Boolean) : [];
    return [el('section.part', {}, el('div.line', {}, el('h3', { text: 'Plan' }), canFit ? this.step('Length of the song', clock(secs), () => to(-1), () => to(1), 'secs') : el('b', { text: clock(secs) })), curve, lacks.length && lacks.length < 3 ? el('p.dim', { text: `The loop has no ${lacks.join(' and no ')}. The song gets livelier when you add ${lacks.length > 1 ? 'them' : lacks[0] === 'drums' || lacks[0] === 'chords' ? 'them' : 'one'} first.` }) : null, M && sections.some(s => M.of('melody').some(t => (s.with?.[t.id] || []).some(w => ['verse', 'climb', 'other'].includes(w)))) ? el('p.dim', { text: `Your tune is kept for the hook. Verses and builds get tunes of their own made from it; choose "As it is" in a section to hear yours there.` }) : null, M ? this.special(M) : null, missing.length ? el('p.warn', { role: 'status', text: `Not in this song: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? ' and more' : ''}. Your song keeps ${missing.length > 1 ? 'them' : 'it'} if you take this back.` }) : null, this.note ? el('p.said', { text: this.note, role: 'status' }) : null, el('div.rows', {}, ...rows), el('div.line', {}, el('button', { text: 'Add a section', data: { k: 'add' }, onclick: e => under(e.currentTarget, KINDS.map(([kind, name]) => ({ label: name, run: () => this.add(kind, name) }))) }), this.mode === 'loop' ? el('label.check', {}, el('input', { type: 'checkbox', checked: this.plan.extras !== false, data: { k: 'extras' }, onchange: e => { this.extras = e.target.checked; this.plan = { ...this.plan, extras: this.extras }; this.draw(); } }), el('span', { text: 'Risers and cymbals' })) : null))].filter(Boolean);
  }
  special(M) {
    const now = this.plan.event || 'none', plain = plan(this.base, { take: this.plan.take, form: this.forms.find(f => f.id === this.plan.form), seconds: this.seconds, event: 'none' }).sections, can = EVENTS.filter(e => e.id === now || possible(M, plain, e.id)); if (!can.length) return null;
    return el('label.line', {}, el('span', { text: 'Once in the song' }), el('select', { 'aria-label': 'What happens once in the song', data: { k: 'event' }, onchange: e => { this.event = e.target.value; this.again(); } }, el('option', { value: 'none', text: 'Nothing special', selected: now === 'none' }), ...can.map(e => el('option', { value: e.id, text: e.name, selected: e.id === now }))));
  }
  row(s, i, first, out) {
    const p = this.base, open = this.on === i, tracks = p.tracks.filter(t => !isOwn(t) || s.same), M = sourceOf(p, this.plan, s), can = tracks.filter(t => M.tracks.get(t.id).notes.length), dots = el('span.dots', { 'aria-hidden': 'true' }, ...can.map(t => { const d = el('i', { title: t.name }); d.style.background = s.play.includes(t.id) ? t.color : ''; return d; }));
    const head = el('div.row-head', {}, el('button.name', { 'aria-expanded': String(open), data: { k: `row-${i}` }, onclick: () => { this.on = open ? -1 : i; this.draw(); this.reveal(); } }, el('i.kind'), el('b', { text: s.name }), el('small', { text: `${plural(s.bars, 'bar')}, from ${first}` }), dots), el('button.ic.hear', { innerHTML: icon('play'), 'aria-label': `Hear ${s.name}`, title: `Hear ${s.name}`, data: { k: `hear-${i}` }, onclick: () => this.hear(i) }));
    const r = el('div.row', { data: { i, kind: s.kind } }, head); if (!open) return r; const step = d => { const n = s.bars, by = d < 0 ? (n > 4 ? (n % 4 ? n % 4 : 4) : n > 2 ? n - 2 : 1) : n >= 4 ? 4 - n % 4 : n >= 2 ? 4 - n : 1, bars = Math.min(Math.max(n + d * by, 1), 64), T = s.take ? Math.round((s.take[1] - s.take[0]) / p.bar) : M.bars, rest = bars % T; const { at, order, ...own } = s; this.set(this.plan.sections.map((k, j) => j === i ? { ...own, bars, ...(order ? { order } : {}), ...(s.same ? (bars < T ? { take: [s.take[1] - bars * p.bar, s.take[1]] } : {}) : rest && !order && !['outro', 'hook', 'intro', 'verse'].includes(s.kind) ? { at: T - rest } : at && !rest ? { at } : {}) } : k)); };
    const move = d => { const l = [...this.plan.sections]; [l[i], l[i + d]] = [l[i + d], l[i]]; this.on = i + d; this.set(l); }, n = this.plan.sections.length;
    const body = el('div.row-body', {}, el('div.line', {}, el('span', { text: 'Length' }), this.step(`Length of ${s.name}`, plural(s.bars, 'bar'), () => step(-1), () => step(1), `bars-${i}`, [s.bars <= 1, s.bars >= 64])), ...can.map(t => this.player(s, i, t, M.tracks.get(t.id))), el('label.line', {}, el('span', { text: 'Ends with' }), this.ending(s, i)),
      el('button', { text: 'Three other takes on this section', disabled: this.app.readOnly, data: { k: `takes-${i}` }, onclick: () => this.takesOn(i) }), el('div.acts', {}, el('button', { text: 'Earlier', disabled: !i, data: { k: `up-${i}` }, onclick: () => move(-1) }), el('button', { text: 'Later', disabled: i === n - 1, data: { k: `down-${i}` }, onclick: () => move(1) }), el('button', { text: 'Copy', data: { k: `copy-${i}` }, onclick: () => { const l = [...this.plan.sections]; const { of, ...c } = s; l.splice(i + 1, 0, { ...c, name: this.free(s.name) }); this.set(l); } }), el('button', { text: 'Remove', disabled: n < 2, data: { k: `gone-${i}` }, onclick: () => { this.on = -1; this.set(this.plan.sections.filter((_, k) => k !== i)); } })));
    r.append(body); return r;
  }
  player(s, i, t, T) {
    const on = s.play.includes(t.id), ways = s.with?.[t.id] || [], now = ways.join('+'), list = [['', 'As it is'], ...(ways.length > 1 ? [[now, ways.map(w => WAYS[w]).join(', ')]] : []), ...waysOf(T).map(w => [w, WAYS[w]])], cap = x => x[0].toUpperCase() + x.slice(1);
    const sel = el('select', { 'aria-label': `How ${t.name} plays`, data: { k: `way-${i}-${t.id}` }, onchange: e => { const v = e.target.value, w = { ...s.with }; if (v === '-') return this.change(i, { play: s.play.filter(k => k !== t.id) }); if (v) w[t.id] = v.split('+'); else delete w[t.id]; this.change(i, { play: on ? s.play : [...s.play, t.id], with: w }); } }, el('option', { value: '-', text: 'Silent', selected: !on }), ...list.map(([v, name]) => el('option', { value: v, text: cap(name), selected: on && v === now }))), dot = el('i.dot'); dot.style.background = on ? t.color : ''; return el('label.line', {}, dot, el('span', { text: t.name }), sel);
  }
  ending(s, i) {
    const now = [s.end || []].flat().join('+'), usual = ['', 'fill', 'bigfill', 'stop', 'fill+stop', 'riser+stop', 'riser+fill+stop', 'riser+stabs', 'stabs', 'swell', 'ring'], all = usual.includes(now) ? usual : [...usual, now], name = v => { const w = v ? v.split('+').map(k => ENDS[k]).join(', ') : 'nothing special'; return w[0].toUpperCase() + w.slice(1); };
    return el('select', { 'aria-label': `How ${s.name} ends`, data: { k: `end-${i}` }, onchange: e => this.change(i, { end: e.target.value ? e.target.value.split('+') : [] }) }, ...all.map(v => el('option', { value: v, text: name(v), selected: v === now })));
  }
  free(name) { const base = name.replace(/ \(?\d+\)?$/, ''), used = new Set(this.plan.sections.map(s => s.name)); for (let k = 2; ; k++) if (!used.has(`${base} ${k}`)) return `${base} ${k}`; }
  add(kind, name) {
    const { sections } = this.plan, at = this.on >= 0 ? this.on + 1 : kind === 'intro' ? 0 : kind === 'outro' || sections.at(-1)?.kind !== 'outro' ? sections.length : sections.length - 1, b = best(this.base), l = [...sections]; l.splice(at, 0, { name: sections.some(s => s.name === name) ? this.free(name) : name, kind, bars: 8, play: [], ...(this.mode === 'song' ? { take: [b.from, b.to] } : {}) }); l[at] = recast(this.base, { ...this.plan, sections: l }, at); if (this.mode === 'song') l[at].take = [b.from, b.to]; this.on = at; this.set(l);
  }
  making() { this.go = el('button.main', { data: { k: 'make' }, onclick: () => this.make() }); this.trio = el('button', { text: this.mode === 'song' ? 'Three versions to compare' : 'Three shapes to compare', title: 'Hear three clearly different ones, one after the other or while they play', data: { k: 'three' }, onclick: () => this.three() }); this.hint = el('p.dim', { role: 'status' }); return el('div.make', {}, el('div.pair', {}, this.trio, this.go), this.hint); }
  get current() { return Boolean(this.made) && this.app.project === this.made && this.done === this.plan; }
  state() { if (!this.go?.isConnected) return; const off = this.app.readOnly, plain = this.mode === 'song' && !this.made && this.untouched; this.go.textContent = this.current ? 'Made' : this.made && this.app.project !== this.base ? 'Update the song' : 'Make the song'; this.go.disabled = off || this.current || plain; this.trio.disabled = off; this.hint.textContent = off ? 'This is the original. Switch to My version first.' : this.edited && !this.current ? 'You changed the song since it was made. A new one takes the place of these changes; Undo brings them back.' : plain ? 'Choose a shape or change a section.' : this.made ? '' : 'You can take it back afterwards.'; }
  get untouched() { const a = this.plan, b = asPlan(this.base); return JSON.stringify(a.sections) === JSON.stringify(b.sections); }
  hand(title, versions) {
    const base = this.base; let take; this.handing = true; try { take = this.app.takes.propose({ tool: 'arrange', title, about: voiceIn(versions[0].project).join('. ') || versions[0].project.sections.map(s => s.name).join(', '), versions: versions.map(({ title, note, project }) => { const gone = left(base, project); return { title, note: gone.length ? `${note ? `${note}. ` : ''}Without ${gone.slice(0, 4).join(', ')}` : note, project }; }) }); } finally { this.handing = false; } if (!take) return false;
    this.base = base; this.versions = versions.length > 1 ? versions : null; this.made = this.app.project; this.plan = this.done = versions[0].plan; this.form = this.plan.form; this.edited = false; return true;
  }
  make() {
    if (this.current) return true; const { app } = this, what = this.mode === 'song' ? RESHAPES.find(r => r.id === this.shape)?.name || 'Rearranged' : this.forms.find(f => f.id === this.plan.form)?.name || 'Song', secs = secondsOf(this.base, this.plan); if (this.untouched && this.mode === 'song' && !this.made) return true;
    if (!this.hand(`Arranger: ${what}, ${clock(secs)}`, [{ title: what, plan: this.plan, project: this.result }])) return false;
    app.brain?.learn?.('arrange', { form: this.plan.form, seconds: Math.round(secs) }); this.state(); return true;
  }
  three() {
    const { app, base } = this, song = this.mode === 'song', versions = song ? threeReshapes(base) : threeShapes(base, { take: this.take, form: this.forms.find(f => f.id === this.form), extras: this.extras !== false, guide: guideForm(app.brain?.guide), voice: this.voice });
    if (!this.hand(`Arranger: three ${song ? 'versions' : 'shapes'} to compare`, versions)) return; if (song) this.shape = 'short'; this.draw(); if (!app.player.playing) app.do.song.to(0, true);
  }
  takesOn(i) {
    const versions = threeTakes(this.base, this.plan, i), name = this.plan.sections[i].name; if (!versions.length) return this.app.say('There is nothing in this section that could be played differently');
    if (!this.hand(`Arranger: ${name}, played differently`, versions)) return; this.on = i; this.draw(); this.reveal(); const s = this.app.project.sections[i]; if (s && !this.app.player.playing) this.app.do.song.to(s.t, true);
  }
  hear(i) { if (!this.make()) return; const s = this.app.project.sections[i]; if (s) this.app.do.song.to(s.t, true); }

  asking() {
    const field = el('textarea', { rows: 2, placeholder: 'Like a festival build-up, more air before the hook …', 'aria-label': 'What Claude should do with the plan', value: this.draft, data: { k: 'wish' }, oninput: e => { this.draft = e.target.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.wish(); } } }), b = el('button', { text: this.busy ? 'Stop' : 'Ask Claude to arrange it', data: { k: 'ask' }, onclick: () => this.busy ? this.busy.abort() : this.wish() });
    return el('section.part', {}, el('h3', { text: 'Ask Claude' }), field, el('div.line', {}, b, this.busy ? el('span.dim', { text: 'Claude is thinking about the plan', role: 'status' }) : null));
  }
  question(wish) {
    const p = this.base, names = new Map(p.tracks.map(t => [t.id, t.name])), song = this.mode === 'song', M = read(p, song ? [best(p).from, best(p).to] : this.plan.take), own = M.own.filter(t => !isOwn(t.track)), notes = own.map(t => `${t.name}:\n${toText(p, t.id, [[M.from, M.to]]).join('\n')}`).join('\n').slice(0, 14000);
    const now = this.plan.sections.map(s => ({ name: s.name, bars: s.bars, ...(s.same ? { keep: p.sections.find(k => k.i === s.of?.i)?.name || s.name } : {}), ...(s.same ? {} : { play: s.play.map(k => names.get(k)), how: Object.fromEntries(Object.entries(s.with || {}).map(([k, w]) => [names.get(k), w])) }), end: s.end || [] }));
    return `You arrange a song for its maker. You get a loop, the plan for the song as it is now, and a wish. Answer with the whole new plan as JSON and nothing else:
{"say": "one short plain sentence to the maker: what you changed and why, no jargon", "sections": [{"name": "Verse 1", "bars": 16, "play": ["Bass"], "how": {"Bass": ["simple"]}, "end": ["fill"]}]}
Rules. The section's name says what it is: Intro, Verse, Pre-Chorus or Build, Hook, Chorus or Drop, Bridge, Breakdown, Outro. bars: whole rounds or halves of the loop. play: who plays, by these names only. how: ways an instrument plays there, from its own list; leave an instrument out of "how" when it plays the loop as it is. end: any of ${Object.entries(ENDS).map(([k, v]) => `${k} (${v})`).join(', ')}.${song ? ' keep: a section of the song taken over as it is, by its name; give name, bars and keep and nothing else for it. bars can be fewer than it has.' : ''}
The hook is fullest; energy rises and falls; the last section ends with "ring". Change what the wish asks for and leave the rest.
Ways: ${HOW}.
${own.map(t => `${t.name} can play: ${waysOf(t).join(' ')}`).join('\n')}

The song: ${nameOf(p) ? `"${nameOf(p)}"` : 'it has no name yet'}, ${p.genre || 'no style given'}, ${p.bpm} BPM, ${p.key}, ${p.meter}. One bar lasts ${(p.bar * 60 / p.bpm).toFixed(1)} seconds.${song ? `\nIts sections: ${asPlan(p).sections.map(s => `${s.name} (${s.bars} bars)`).join(', ')}` : ''}
The loop, bars ${M.from / p.bar + 1} to ${M.to / p.bar} (bar: position pitch length):
${notes}

The plan now: ${JSON.stringify(now)}

The wish: ${wish}`;
  }
  async wish() {
    const wish = this.draft.trim(); if (this.busy) return; if (!wish) return this.app.say('Write what the song should be like first'); const base = this.base, stop = this.busy = new AbortController(); this.draw();
    try {
      const a = await ask(this.question(wish), { json: true, signal: stop.signal }); if (this.base !== base) return; const p = readPlan(base, { sections: a?.sections, ...(this.mode === 'song' ? {} : { from: `${this.plan.take[0] / base.bar + 1}-${this.plan.take[1] / base.bar}`, form: this.plan.form, seconds: this.seconds }), extras: this.plan.extras !== false }); build(base, p);
      this.plan = p; this.on = -1; this.note = String(a.say || 'Claude changed the plan.').slice(0, 300); this.draft = '';
    } catch (e) { if (e.gone) this.claude = false; if (!e.stopped) this.app.say(e.name === 'AskError' || e.code ? e.message : 'Claude sent a plan that does not work with this loop. Try to say it differently.', null, 6000); } finally { this.busy = null; this.draw(); }
  }
}
