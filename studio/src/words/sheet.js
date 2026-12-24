import { Board } from '../shell.js';
import { index } from '../model.js';
import { facts } from '../brain/facts.js';
import { linesOf } from '../score.js';
import { icon, under } from '../ui.js';
import { beats, fit, lay, mark, sectionOf, textOf, told } from './fit.js';
import { rhymeOf, rhyming, split } from './sound.js';
import * as Ask from './claude.js';
import { roomIn, tunesFor } from './tunes.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const button = (text, run, cls = '', title = '') => { const b = el('button', cls, text); if (title) b.title = title; b.onclick = e => { e.stopPropagation(); run(e); }; return b; }, touch = () => matchMedia('(pointer: coarse)').matches, HUES = ['#f0bf55', '#7cc6fe', '#9be08a', '#f59ac0', '#c3a6ff', '#ffab7a'];
const keyOf = l => `${l.track}@${Math.round(l.from * 100)}`, list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`, end = s => s.trim().split(/\s+/).at(-1)?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || '';

export class Sheet extends Board {
  constructor(host, app) {
    super(host, app); host.classList.add('words'); this.voice = null; this.cur = null; this.editing = false; this.told = null; this.way = 0; this.lit = [];
    this.bar = el('div', 'tools'); this.page = el('div', 'page'); this.page.tabIndex = -1; host.append(this.bar, this.page); this.scroll = this.page;
    this.sung = button('', e => under(e.currentTarget, this.voices()), 'field sung', 'Which instrument sings'); this.verse = button('Write a verse', e => under(e.currentTarget, this.verses()), 'claude', 'Claude writes the words of a whole section, to hear before you keep them'); this.verse.hidden = true; this.copy = button('Copy the text', () => this.copied()); this.bar.append(this.sung, el('span', 'gap'), this.verse, this.copy);
    app.on(what => { if (what.has('week')) { this.voice = this.cur = this.told = null; this.editing = false; } if (!this.quiet && (what.has('project') || what.has('week') || what.has('side'))) { if (this.told && !this.quiet && app.model.last?.merge !== this.told.merge) this.told = null; this.host.hidden ? this.stale = true : this.draw(); } });
    this.page.addEventListener('pointerdown', e => { if (e.target === this.page || e.target.matches('.sec, .sec > header')) this.leave(); }); for (const ev of ['wheel', 'touchmove', 'mousemove']) this.page.addEventListener(ev, () => { this.moved = performance.now(); }, { passive: true });
    Ask.able().then(ok => { this.claude = ok; this.verse.hidden = !ok; if (ok) this.draw(); });
  }
  get p() { return this.app.project; }
  get touch() { return touch(); }

  /** the instrument whose tune the words go onto: one that sings, or the one that plays the tune */
  get singer() {
    const p = this.p, can = p.tracks.filter(t => t.kind === 'notes' && index(p).lanes.get(t.id)?.length), chosen = can.find(t => t.id === this.voice); if (chosen) return chosen; const sings = new Map(); for (const l of linesOf(p)) sings.set(l.track, (sings.get(l.track) || 0) + 1); const most = [...sings].sort((a, b) => b[1] - a[1])[0]?.[0];
    return can.find(t => t.id === most) || can.find(t => t.role === 'vocal') || can.find(t => t.role === 'lead') || can.find(t => /melod|tune|voice|vocal/i.test(t.name)) || (id => can.find(t => t.id === id))(facts(p).tracks.find(f => f.part === 'lead')?.id) || null;
  }
  voices() { const p = this.p, now = this.singer?.id; return [{ title: 'The words are sung by' }, ...p.tracks.filter(t => t.kind === 'notes' && t.role !== 'bass' && index(p).lanes.get(t.id)?.length).map(t => ({ label: t.name, on: t.id === now, run: () => { this.leave(); this.voice = t.id; this.draw(); } }))]; }
  lines() {
    const p = this.p, s = this.singer, own = s ? linesOf(p, 0, Infinity, { track: s.id, tune: true }) : [], seen = new Set(own.map(keyOf)); return [...own, ...linesOf(p).filter(l => l.track !== s?.id && !seen.has(keyOf(l)))].sort((a, b) => a.from - b.from);
  }

  fit() { if (this.host.clientWidth && (this.stale || !this.drawn)) this.draw(); this.ask(); }
  home() { this.draw(); }
  draw() {
    const { app, p } = this; if (!p || !this.host.clientWidth) { this.stale = true; return; } this.stale = false; this.drawn = true; const top = this.page.scrollTop, typed = this.editing && this.field && this.of === this.cur ? { text: this.field.value, a: this.field.selectionStart, b: this.field.selectionEnd } : null, had = this.host.contains(document.activeElement) && document.activeElement !== this.page; this.quiet = true;
    this.all = this.lines(); this.rows = new Map(); this.lit = []; const singer = this.singer; this.sung.replaceChildren(el('span', '', singer ? `Sung by ${singer.name}` : 'No tune yet')); this.sung.disabled = !singer; if (this.cur && !this.all.some(l => keyOf(l) === this.cur) && !this.cur.startsWith('new ')) { this.cur = null; this.editing = false; }
    const secs = p.sections.map(() => []); for (const l of this.all) secs[sectionOf(p, l)].push(l); const out = [];
    if (!this.all.some(l => l.text)) out.push(el('p', 'first', !singer ? 'Write the first line below. Three tunes for it come with it.' : `This tune has no words yet. ${this.touch ? 'Tap' : 'Click'} a line, write what comes to mind and press Enter: every syllable gets a note.`));
    p.sections.forEach((s, i) => { const l = secs[i], box = el('section', 'sec'); box.dataset.i = i; if (s.hook) box.classList.add('hook'); const a = Math.floor(s.t / p.bar + 1e-6) + 1, z = Math.max(Math.ceil((s.t + s.len) / p.bar - 1e-6), a), head = el('header'), name = el('h3', '', s.name), more = button('', e => under(e.currentTarget, this.secMenu(i, l)), 'ic more'); more.innerHTML = icon('more'); more.setAttribute('aria-label', `More for ${s.name}`); head.append(name, el('small', '', a === z ? `bar ${a}` : `bars ${a}–${z}`), el('span', 'gap'), more); box.append(head); this.colour(l); for (const x of l) box.append(this.row(x)); if (!app.readOnly && (this.cur === `new ${i}` || !l.length || roomIn(p, singer?.id, i))) box.append(this.newRow(i, !l.length)); out.push(box); });
    this.page.replaceChildren(...out); this.page.scrollTop = top; this.quiet = false; if (this.editing && this.field) { if (typed) { this.field.value = typed.text; } this.grow(); this.preview(); if (had || typed) { this.field.focus({ preventScroll: true }); if (typed) this.field.setSelectionRange(typed.a, typed.b); } } else if (had && this.field && !this.touch) this.field.focus({ preventScroll: true }); this.shine(true); this.ask();
  }
  /** lines of a section that rhyme get the same colour */
  colour(lines) { const by = new Map(); for (const l of lines) { l.hue = null; const k = l.text && rhymeOf(l.text); if (k) by.set(k, [...(by.get(k) || []), l]); } let i = 0; for (const l of by.values()) if (new Set(l.map(x => end(x.text).toLowerCase())).size > 1) { for (const x of l) x.hue = HUES[i % HUES.length]; i++; } }
  /** da da DUM: long and strong notes are said with weight */
  beat(line) { const l = line.notes.map(e => ({ e, t: e.t, l: e.l, n: Math.max(...e.all.map(h => h.n)) })), b = beats(this.p, l); return l.map(({ e }, i) => ({ e, ...b[i] })); }

  row(line) {
    const key = keyOf(line), now = key === this.cur, row = el('div', `ln${now ? ' cur' : ''}${line.text ? '' : ' bare'}`); row.dataset.k = key; this.rows.set(key, { line, row }); const play = button('', () => this.play(line), 'ic go'); play.innerHTML = icon('play'); play.setAttribute('aria-label', `Play from “${line.text || 'this line'}”`); play.title = 'Play from here'; const body = el('div', 'body'), show = el('p', 'show');
    line.spans = []; if (line.text) line.words.forEach((w, k) => { const s = el('span', 'w'); s.dataset.w = k; w.syl.forEach(i => { const x = el('span', 's', line.syl[i].w); line.spans[i] = x; s.append(x); }); if (line.hue && k === line.words.length - 1) { s.classList.add('rh'); s.style.setProperty('--rh', line.hue); s.title = 'Same colour: these lines rhyme'; } show.append(s, ' '); });
    else { const b = this.beat(line); line.syl.forEach((s, i) => { const m = b[i], x = el('span', `s${m?.strong ? ' dum' : ''}`, m?.strong ? 'DUM' : 'da'); line.spans[i] = x; show.append(x, ' '); }); show.setAttribute('aria-label', `No words yet: ${line.syl.length} notes`); }
    body.append(show); const singer = this.p.tracks.find(t => t.id === line.track); if (line.track !== this.singer?.id) body.append(el('small', 'who', singer.name)); const open = line.syl.filter(s => !s.w).length; if (line.text && open) body.append(el('small', 'who', `${open} ${open === 1 ? 'note' : 'notes'} without a word`)); else if (!line.text) body.append(el('small', 'who', `${line.syl.length} ${line.syl.length === 1 ? 'note' : 'notes'}`)); row.append(play, body);
    if (this.told?.key === key && !(now && this.editing)) body.append(this.message()); if (now && !this.app.readOnly) this.edit(row, body, line); row.onclick = e => { if (!e.target.closest('button, textarea')) this.click(line, e); }; row.ondblclick = e => { if (!e.target.closest('button, textarea')) this.write(line, e.target.closest('.w')?.dataset.w); }; return row;
  }
  newRow(i, empty) {
    const key = `new ${i}`, row = el('div', 'ln new'); if (this.cur === key) { row.classList.add('cur'); const body = el('div', 'body'), show = el('p', 'show'); body.append(show); row.append(el('span', 'go'), body); this.rows.set(key, { line: null, row }); this.edit(row, body, null, i); return row; }
    const b = button(empty ? 'Nothing is sung here. Add a line' : 'Add a line', () => { this.leave(); this.cur = key; this.editing = true; this.draw(); this.field?.focus(); this.see(); }, 'plus'); row.append(b); return row;
  }

  // ---------------------------------------------------------------- the line one is at
  click(line, e) { const key = keyOf(line); if (this.app.readOnly) return this.play(line); if (e.detail > 1) return; if (this.cur === key && this.touch) return this.write(line, e.target.closest('.w')?.dataset.w); this.leave(); if (!line.text) return this.write(line); this.cur = key; this.editing = false; this.told = this.told?.key === key ? this.told : null; this.draw(); if (!this.touch) this.field?.focus({ preventScroll: true }); this.play(line); }
  play(line) { this.moved = performance.now(); this.app.do.song.to(line.from, true); }
  write(line, word) {
    if (this.app.readOnly) return this.app.edit(); const key = keyOf(line); if (this.cur !== key) this.leave(); this.cur = key; this.editing = true; this.way = 0; if (this.told?.key === key) this.told = null; this.draw(); const f = this.field; if (!f) return; f.focus({ preventScroll: true }); if (word !== undefined && line.words[word]) { const a = line.words.slice(0, +word).reduce((n, w) => n + w.text.length + 1, 0); f.setSelectionRange(a, a + line.words[word].text.length); } else f.setSelectionRange(f.value.length, f.value.length); this.see();
  }
  see() { const r = this.rows.get(this.cur)?.row; if (!r) return; const a = r.getBoundingClientRect(), b = this.page.getBoundingClientRect(), under = a.bottom - b.bottom + 8, over = a.top - b.top - 6; if (under > 0) this.page.scrollTop += Math.min(under, over); else if (over < 0) this.page.scrollTop += over; }
  /** not scrollIntoView: that moves the panel under its own bar, too */
  bring(r, at) { const a = r.getBoundingClientRect(), b = this.page.getBoundingClientRect(); this.page.scrollTop += a.top - b.top - (at ? (b.height - Math.min(a.height, b.height)) * at : 0); }
  /** what was typed is sung, and nothing is being written any more */
  leave() { if (this.editing) this.sing(); this.cur = null; this.editing = false; }
  reveal({ section, line, write } = {}) {
    if (!this.drawn || this.stale) this.draw(); if (!this.all) return; let to = null; if (line) to = this.all.find(l => l.track === line.track && l.from <= line.from + 1e-3 && l.to > line.from) || null; else if (section !== undefined) to = this.all.find(l => sectionOf(this.p, l) === section) || null; if (line && !to) { this.voice = line.track; this.draw(); to = this.all.find(l => l.track === line.track && l.from <= line.from + 1e-3 && l.to > line.from) || null; }
    this.moved = performance.now(); if (to && write && !this.app.readOnly && (line || !to.text)) this.write(to); const box = to && line ? this.rows.get(keyOf(to))?.row : this.page.querySelector(`.sec[data-i="${section ?? (to ? sectionOf(this.p, to) : 0)}"]`); if (box) this.bring(box, line ? 0.5 : 0); if (!(to && write)) this.page.focus({ preventScroll: true });
  }

  edit(row, body, line, section) {
    const f = this.field = el('textarea', 'field-in'); Object.assign(f, { rows: 1, value: line?.text || '', maxLength: 400, spellcheck: false, autocapitalize: 'sentences', enterKeyHint: 'enter' }); f.setAttribute('aria-label', line ? line.text ? `Words of this line, now “${line.text}”. Type to replace them, Enter sings it` : `Words for ${line.syl.length} notes. Enter sings it` : 'A new line. Enter gives it a tune'); f.placeholder = line ? line.text ? '' : this.beat(line).map(b => b.strong ? 'DUM' : 'da').join(' ') : 'Write a line, a tune comes with it'; body.insertBefore(f, body.children[1] || null); this.line = line; this.section = section; this.of = this.cur; row.classList.toggle('typing', this.editing);
    this.marks = el('div', 'marks'); this.marks.setAttribute('aria-hidden', 'true'); this.said = el('p', 'said'); this.said.setAttribute('role', 'status'); this.acts = el('div', 'acts'); if (this.editing) body.append(this.marks, this.said, this.acts); else if (line) body.append(this.picked(line)); this.buttons(line);
    f.addEventListener('beforeinput', e => { if (this.editing || !/^insert|^delete/.test(e.inputType)) return; f.value = /^delete/.test(e.inputType) ? line?.text || '' : ''; this.begin(row, body); });
    f.oninput = () => { if (/\n/.test(f.value)) return this.pasted(f.value); this.grow(); this.preview(); }; f.onkeydown = e => this.typed(e, line); f.onblur = () => { if (this.quiet || !this.editing || this.field !== f) return; setTimeout(() => { if (this.field === f && this.editing && document.activeElement !== f && !row.contains(document.activeElement) && !document.querySelector('#menu:not([hidden])') && !document.hidden) { this.leave(); this.draw(); } }, 120); };
  }
  begin(row, body) { this.editing = true; this.way = 0; this.told = null; row.classList.add('typing'); body.querySelector('.told')?.remove(); body.querySelector('.picked')?.remove(); body.append(this.marks, this.said, this.acts); this.buttons(this.line); }
  picked(line) { const box = el('div', 'picked acts'); box.append(button('Change it', () => this.write(line), 'main', 'Enter, or just type'), button('Hear it over and over', () => this.app.do.song.over(line.from, Math.max(line.to, line.from + 1), 'This line')), button('More', e => under(e.currentTarget, this.lineMenu(line)))); return box; }
  typed(e, line) {
    e.stopPropagation(); if (e.isComposing) return; const { app } = this, k = e.key, mod = e.metaKey || e.ctrlKey, at = [...this.rows.keys()].filter(x => !x.startsWith('new ')), i = at.indexOf(this.cur), step = d => { const n = this.rows.get(at[i + d])?.line; if (!n) return; const was = this.editing; this.leave(); this.cur = keyOf(n); this.editing = was; if (!was) this.told = null; this.draw(); this.field?.focus({ preventScroll: true }); this.see(); }, stop = fn => { e.preventDefault(); fn(); };
    if (mod && k.toLowerCase() === 'z' && (!this.editing || this.field.value === (line?.text || ''))) return stop(() => e.shiftKey ? app.redo() : app.undo());
    if (!this.editing) { if (k === ' ') return stop(app.do.song.play); if (k === 'Enter' || k === 'F2') return stop(() => this.write(line)); if (k === 'Escape') return stop(() => { this.cur = null; this.draw(); this.page.focus(); }); if (k === 'ArrowLeft' || k === 'ArrowRight') return stop(() => this.play(this.rows.get(at[i + (k === 'ArrowLeft' ? -1 : 1)])?.line || line)); if (k === 'ContextMenu') return stop(() => under(this.field.parentNode.querySelector('.picked button:last-child'), this.lineMenu(line), true)); }
    if (k === 'Enter') return stop(() => e.shiftKey ? this.other() : this.enter()); if (k === 'Escape') return stop(() => { const typed = this.field.value; if (typed.trim() && typed.trim() !== (line?.text || '')) app.say(line?.text ? 'The line stays as it was' : 'Not kept', { label: 'Take what I typed', now: true, run: () => { const now = line && this.all.find(l => keyOf(l) === keyOf(line)); if (now) this.write(now); else { this.cur = `new ${this.section}`; this.editing = true; this.draw(); } if (this.field) { this.field.value = typed; this.field.focus(); this.grow(); this.preview(); } } }); this.editing = false; if (!line) this.cur = null; this.draw(); }); if (k === 'ArrowUp') return stop(() => step(-1)); if (k === 'ArrowDown') return stop(() => step(1));
    if (k === 'Tab' && this.editing && !e.shiftKey && !mod && this.field.value.trim() && (this.offers || !this.ended)) return stop(() => this.offers ? this.take(0) : this.endings()); if (this.offers && mod && /^[123]$/.test(k)) stop(() => this.take(+k - 1));
  }
  grow() { const f = this.field; if (!f) return; f.style.height = 'auto'; f.style.height = `${f.scrollHeight}px`; }
  until(line) { const n = this.all.find(l => l.track === line.track && l.from > line.to - 0.3 && l.from > line.from + 1e-3); return n ? n.from : Infinity; }
  /** how the line will lie on the tune, while it is typed */
  preview() {
    const { line, field, p } = this; if (!field || !this.editing) return; const text = field.value.trim(); if (text !== this.asked) { this.offers = null; this.ended = false; this.asked = text; } if (!line) { this.marks.replaceChildren(); this.said.textContent = text ? 'Enter gives it a tune, three to choose from' : ''; return this.buttons(line); }
    const f = this.now = fit(p, line, text, { way: this.way, until: this.until(line) }), base = this.beat(line), strong = new Map(base.map(b => [b.e.all, b.strong])), open = f.kind === 'fewer' && !this.way, cells = (open ? this.going(f, base) : f.notes).map((n, i, all) => { const next = all[i + 1], c = el('span', `m${n.w === '~' ? ' held' : n.w ? ' on' : ''}${n.sp ? ' split' : ''}${strong.get(n.e.all) && !n.sp ? ' dum' : ''}`); c.style.flexGrow = Math.max(Math.min((next?.t ?? n.t + n.l) - n.t, 2), 0.25); c.append(el('i'), el('b', '', n.w === '~' ? '' : n.w || (strong.get(n.e.all) ? 'DUM' : 'da'))); return c; }); this.marks.replaceChildren(...cells);
    const m = f.m, n = f.n; this.said.textContent = !m ? `${n} ${n === 1 ? 'note' : 'notes'} to sing` : open ? `${n - m} ${n - m === 1 ? 'note' : 'notes'} still free. Enter now, and ${list(f.held.slice(0, 2).map(w => `“${w}”`))} ${f.held.length === 1 ? 'is' : 'are'} held` : told(f) || `${m} ${m === 1 ? 'syllable' : 'syllables'}, ${n} ${n === 1 ? 'note' : 'notes'}${f.lean.length ? `. The beat falls on ${list(f.lean.slice(0, 2).map(w => `“${w}”`))}` : ': it fits'}`; this.said.classList.toggle('off', m > 0 && f.kind !== 'even' && f.kind !== 'none' && !open || f.lean.length > 0 && m > 0 && !open); this.said.classList.toggle('full', f.full); this.buttons(line); this.see();
  }
  /** while somebody types, the words fall onto the notes one by one and the rest waits */
  going(f, base) { const w = f.notes.filter(n => n.w && n.w !== '~').map(n => n.w); return base.map(({ e }, i) => ({ e, t: e.t, l: e.l, sp: 0, w: w[i] || '' })); }
  buttons(line) {
    const box = this.acts, text = this.field.value.trim(), add = []; if (!this.editing) return;
    const act = (label, run, key = '', cls = '') => { const b = button('', run, cls); b.append(el('span', '', label)); if (key && !this.touch) b.append(el('kbd', '', key)); b.onpointerdown = e => e.preventDefault(); add.push(b); return b; };
    if (this.offers) { this.offers.forEach((o, i) => act(o.text, () => this.take(i), i ? `${navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl'} ${i + 1}` : 'Tab', 'offer')); act('None of these', () => { this.offers = null; this.buttons(line); }); }
    else {
      act(line ? 'Put it on the tune' : 'Give it a tune', () => this.enter(), 'Enter', 'main'); if (line && this.now?.ways.length > 1 && text) act('Fit it another way', () => this.other(), 'Shift Enter');
      if (this.wait) act('Stop asking Claude', () => this.wait.abort()); else if (this.claude && text) act('Three ways to go on', () => this.endings(), 'Tab', 'claude'); const back = this.rhymeWith(); if (back) { const l = this.rhymes(back.word); if (l.length) { const b = act(`Rhymes with “${back.word}”`, e => under(e.currentTarget, l.map(w => ({ label: w, hint: `${split(w).length}`, run: () => this.put(w) })))); b.setAttribute('aria-haspopup', 'menu'); } }
      if (line) act('Hear it over and over', () => this.app.do.song.over(line.from, Math.max(line.to, line.from + 1), 'This line'));
    } box.replaceChildren(...add);
  }
  /** the word that this line could rhyme with: the end of the line before the last one, or of the last one */
  rhymeWith() { const { line } = this, here = this.section ?? (line ? sectionOf(this.p, line) : 0), l = this.all.filter(x => sectionOf(this.p, x) === here && x.text && (!line || x.from < line.from - 1e-3)), ends = l.map(x => ({ word: end(x.text), key: rhymeOf(x.text) })).filter(e => e.word); if (!ends.length) return null; const a = ends.at(-1), b = ends.at(-2), c = ends.at(-3); return b && c && b.key === c.key ? a : b && a.key !== b.key && ends.length % 2 === 0 ? b : ends.length % 2 && b && a.key === b.key ? null : a; }
  rhymes(word) { return rhyming(word, 24); }
  put(word) { const f = this.field; if (!f) return; const t = f.value; f.value = `${t}${!t || /\s$/.test(t) ? '' : ' '}${word}`; f.focus(); f.setSelectionRange(f.value.length, f.value.length); this.grow(); this.preview(); }
  other() { const l = this.now?.ways; if (!l || l.length < 2) return; this.way = l[(l.indexOf(this.now.way) + 1) % l.length]; this.preview(); }

  // ---------------------------------------------------------------- singing it
  enter() { if (!this.line) return this.compose(); const line = this.line, went = this.sing(); this.editing = false; const l = this.lines(), next = l[l.findIndex(x => keyOf(x) === keyOf(line)) + 1]; this.cur = keyOf(next && !next.text && sectionOf(this.p, next) === sectionOf(this.p, line) ? next : line); this.editing = this.cur !== keyOf(line); this.way = 0; this.draw(); this.field?.focus({ preventScroll: true }); this.see(); return went; }
  sing(where = 'usual') {
    const { line, app, p } = this; if (!line || !this.field) return false; const text = this.field.value.trim().replace(/\s+/g, ' '), way = this.way; this.way = 0; if ((text === line.text && !way) || app.readOnly) return false; return this.done(p, line, text, way, where);
  }
  done(base, line, text, way, where, again = false) {
    const { app } = this, r = lay(base, line, text, { way, where }); this.quiet = true; this.editing = false; let went; try { went = app.edit(text ? 'words of a line' : 'take the words away', () => r.project, { merge: this.told && again ? this.told.merge : (this.turns = (this.turns || 0) + 1, `words ${this.turns}`), long: true, quiet: true }); } finally { this.quiet = false; }
    const names = l => [...new Set(l.filter(x => keyOf(x) !== keyOf(line)).map(x => base.sections[sectionOf(base, x)].name))]; this.told = { key: keyOf(line), base, line, text, way: r.fit.way, ways: r.fit.ways, what: told(r.fit), full: r.fit.full, off: r.fit.kind === 'more' || r.fit.kind === 'fewer', where, also: names(r.at), could: names(r.twins.all.filter(l => !r.at.includes(l))), merge: `words ${this.turns}` }; return went;
  }
  /** what happened to the line that was sung last, and what can be done about it */
  message() {
    const t = this.told, box = el('div', `told${t.off ? ' off' : ''}`), again = (way, where) => { if (this.app.model.last?.merge !== t.merge) { this.told = null; this.app.say('The song has changed since. Type the line again.'); return this.draw(); } this.done(t.base, t.line, t.text, way, where, true); this.draw(); }; const what = [t.what, t.also.length ? `Also sung in ${list(t.also)}` : t.where === 'here' && t.could.length ? 'Only here' : ''].filter(Boolean).join('. '); if (!what && !t.could.length) return box; box.append(el('span', '', what || 'Sung')); box.setAttribute('role', 'status');
    if (t.ways.length > 1 && t.text) box.append(button('Another way', () => again(t.ways[(t.ways.indexOf(t.way) + 1) % t.ways.length], t.where))); if (t.also.length) box.append(button('Only here', () => again(t.way, 'here'))); else if (t.could.length) box.append(button(`In ${t.could.length > 2 ? `${t.could.length} more places` : list(t.could)}, too`, () => again(t.way, 'all'))); return box;
  }
  /** several lines at once go onto the lines of the tune, one after the other; a heading jumps to its section */
  pasted(text) {
    const { app } = this, p = this.p, rows = text.split(/\n+/).map(s => s.trim()).filter(Boolean), plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); if (rows.length < 2) { this.field.value = rows[0] || ''; if (/\n\s*$/.test(text) && this.touch) return this.enter(); this.grow(); return this.preview(); }
    if (!this.line) { this.field.value = rows.join(' '); this.grow(); return this.preview(); } let q = p, at = this.line.from - 1e-3, n = 0; const track = this.line.track, left = []; for (const r of rows) {
      const head = plain(r.replace(/^[[(#*\s]+|[\])*:\s]+$/g, '')), s = p.sections.findIndex(x => plain(x.name) === head || plain(x.name.replace(/\(.*\)/, '')) === head); if (s >= 0) { at = p.sections[s].t - p.bar / 2; continue; } if (/^[[#].*|^\(.*\)$/.test(r) || /^(verse|chorus|hook|pre-?chorus|bridge|intro|outro)\s*\d*:?$/i.test(r)) continue;
      const line = linesOf(q, 0, Infinity, { track, tune: true }).find(l => l.from > at); if (!line) { left.push(r); continue; } q = lay(q, line, r, { where: 'here' }).project; at = line.from + 1e-3; n++;
    }
    this.editing = false; this.quiet = true; this.told = null; app.edit('words of several lines', () => q, { quiet: true }); this.quiet = false; { const l = this.lines(), next = l.find(x => x.track === track && !x.text && x.from >= at); this.cur = next ? keyOf(next) : null; this.editing = Boolean(next); } this.draw(); this.field?.focus({ preventScroll: true }); this.see(); app.say(`${n} lines are sung now${left.length ? `. No tune was left for ${left.length === 1 ? `“${left[0]}”` : `${left.length} more lines, from “${left[0]}” on`}` : ''}`, { label: 'Undo', now: true, run: () => app.undo() });
  }
  /** a line that has no tune yet gets three */
  compose(line = null, text = this.field?.value.trim()) {
    const { app, p } = this; if (!text) { this.cur = null; this.editing = false; return this.draw(); } const r = tunesFor(p, text, { track: line?.track ?? this.singer?.id, section: this.section, line }); if (!r) return app.say(line ? 'This line has no room for another tune' : `There is no free bar left in ${p.sections[this.section].name}. Add a copy of the section, or write over a line that is there.`); this.quiet = true; this.editing = false; this.cur = null; this.quiet = false;
    const take = app.takes?.propose({ tool: 'words', title: `Three tunes for “${text.slice(0, 40)}”`, versions: r.versions }); if (take) app.do.song.to(r.from, true); this.draw(); { const l = this.all?.find(x => x.track === r.track && x.from >= r.from - 1e-3); if (l) this.bring(this.rows.get(keyOf(l)).row, 0.5); }
  }

  // ---------------------------------------------------------------- menus
  lineMenu(line) {
    const { app } = this, off = app.readOnly, p = this.p, own = this.all.filter(l => l.track === line.track), next = own[own.findIndex(l => l === line) + 1], joins = next && next.q === line.q && next.k === line.k && next.c === line.c; return [{ label: 'Play from here', run: () => this.play(line) }, { label: 'Hear it over and over', run: () => app.do.song.over(line.from, Math.max(line.to, line.from + 1), 'This line') }, '-', { label: 'Change it', off, run: () => this.write(line) }, line.text && { label: 'Three tunes for this line', off, run: () => this.compose(line, textOf(line)) }, line.words.length > 1 && { label: 'Make two lines of it', off, sub: () => [{ title: 'The second one begins with' }, ...line.words.slice(1).map((w, k) => ({ label: w.text, run: () => this.cut(line, k + 1) }))] }, joins && { label: 'Join it with the next line', off, run: () => app.edit('join two lines', q => mark(q, next, false), { quiet: true }) }, '-', { label: 'Show its notes', run: () => { app.select([line.c.id], line.c.id); app.set({ notes: new Set(line.syl.map(s => s.i)) }); app.shell.go('notes'); app.views.notes.seek?.(true); } }, line.text && { label: 'Take the words away', off, run: () => { this.leave(); this.done(p, line, '', 0, 'usual'); this.draw(); } }].filter(Boolean);
  }
  cut(line, k) { const s = line.syl[line.words[k].syl[0]]; this.app.edit('make two lines', q => mark(q, line, true, s.i), { quiet: true }); }
  secMenu(i, lines) {
    const { app, p } = this, s = p.sections[i], off = app.readOnly, base = n => n.replace(/\s*\(.*\)|\s*\d+/g, '').trim().toLowerCase(), like = p.sections.map((x, k) => ({ x, k })).filter(({ x, k }) => k !== i && base(x.name) === base(s.name) && this.all.some(l => l.text && sectionOf(p, l) === k)); return [{ label: 'Play from here', run: () => app.do.song.to(s.t, true) }, { label: 'Hear only this section, over and over', run: () => app.do.sections.loop(i) }, '-', this.claude && lines.length > 0 && { label: lines.some(l => l.text) ? 'New words from Claude' : 'Words from Claude', off, run: () => this.write_(i) }, ...like.map(({ x, k }) => ({ label: `The words of ${x.name} here`, off: off || !lines.length, run: () => this.same(i, k) })), { label: 'Copy the text', off: !lines.some(l => l.text), run: () => this.copied(i) }, { label: 'Take all words away', off: off || !lines.some(l => l.text), run: () => app.edit(`words of ${s.name} away`, q => { for (const l of lines) { const now = linesOf(q, 0, Infinity, { track: l.track, tune: true }).find(x => Math.abs(x.from - l.from) < 1e-3); if (now?.text) q = lay(q, now, '', { where: 'here' }).project; } return q; }, { quiet: true }) }].filter(Boolean);
  }
  same(i, k) { const { p, app } = this, of = n => this.all.filter(l => sectionOf(p, l) === n && l.track === this.singer.id), from = of(k).filter(l => l.text), to = of(i); app.edit(`words of ${p.sections[k].name}`, q => { to.forEach((l, j) => { if (!from[j]) return; const now = linesOf(q, 0, Infinity, { track: l.track, tune: true }).find(x => Math.abs(x.from - l.from) < 1e-3); if (now) q = lay(q, now, textOf(from[j]), { where: 'here' }).project; }); return q; }, { quiet: true }); }
  verses() { const p = this.p; return [{ title: 'Claude writes the words of' }, ...p.sections.map((s, i) => ({ s, i, l: this.all.filter(l => l.track === this.singer?.id && sectionOf(p, l) === i) })).filter(o => o.l.length).map(({ s, i, l }) => ({ label: s.name, hint: l.some(x => x.text) ? 'new words' : `${l.length} ${l.length === 1 ? 'line' : 'lines'}`, off: this.app.readOnly || Boolean(this.wait), run: () => this.write_(i) }))]; }
  text(i) { const p = this.p, out = []; p.sections.forEach((s, k) => { if (i !== undefined && k !== i) return; const l = this.all.filter(x => x.text && sectionOf(p, x) === k); if (l.length) out.push(`${s.name}\n${l.map(x => x.text).join('\n')}`); }); return out.join('\n\n'); }
  async copied(i) { const t = this.text(i); if (!t) return this.app.say('There are no words yet'); try { await navigator.clipboard.writeText(t); this.app.say('The text is copied'); } catch { this.app.say('This browser does not let the page copy'); } }

  // ---------------------------------------------------------------- Claude
  async endings() {
    const { line, app } = this, text = this.field.value.trim(); if (this.wait || !text) return; if (!this.claude) { const b = [...this.acts.children].find(x => x.getAttribute('aria-haspopup')); b?.click(); return; } const stop = this.wait = new AbortController(); this.said.textContent = 'Claude looks for three ways to go on…'; this.buttons(line);
    try { const l = await Ask.endings(this.p, { line, text, section: this.section ?? sectionOf(this.p, line), rhyme: this.rhymeWith(), lines: this.all }, stop.signal); this.wait = null; if (this.field?.value.trim() !== text || !this.editing) return; this.preview(); this.ended = true; if (l.length) { this.offers = l; this.buttons(line); } else this.said.textContent = 'Nothing that fits came back. Try it with another beginning.'; } catch (e) { this.wait = null; if (this.editing) this.preview(); if (e.gone) { this.claude = false; this.verse.hidden = true; } if (!e.stopped) app.say(e.message); }
  }
  take(i) { const o = this.offers?.[i]; if (!o) return; this.offers = null; this.field.value = o.text; this.asked = o.text; this.ended = true; this.grow(); this.preview(); this.field.focus(); this.field.setSelectionRange(o.text.length, o.text.length); }
  async write_(i) {
    const { app } = this; if (this.wait) return; this.leave(); this.draw(); const p = this.p, name = p.sections[i].name, lines = this.all.filter(l => l.track === this.singer.id && sectionOf(p, l) === i), stop = this.wait = new AbortController(); app.say(`Claude writes the words of ${name}. That can take a minute.`, { label: 'Stop', now: true, run: () => stop.abort() }, 120000);
    try { const text = await Ask.verse(p, { section: i, lines, all: this.all }, stop.signal); if (this.p !== p) return app.say('The song changed while Claude was writing. Ask again for the new one.'); let q = p; lines.forEach((l, k) => { if (!text[k]) return; const now = linesOf(q, 0, Infinity, { track: l.track, tune: true }).find(x => Math.abs(x.from - l.from) < 1e-3); if (now) q = lay(q, now, text[k], { where: p.sections[i].hook ? 'usual' : 'here' }).project; }); if (app.takes.propose({ tool: 'words', title: `Words for ${name}`, versions: [{ project: q }] })) { app.say(`${name} has words from Claude. They are yours to change.`); app.do.song.to(lines[0].from, true); } } catch (e) { if (e.gone) { this.claude = false; this.verse.hidden = true; } app.say(e.stopped ? 'Stopped' : e.message); } finally { this.wait = null; }
  }

  // ---------------------------------------------------------------- running along
  ask() { cancelAnimationFrame(this.tick); if (this.host.hidden || !this.p || !this.all) return; this.shine(); if (this.app.player.playing) this.tick = requestAnimationFrame(() => this.ask()); }
  shine(fresh = false) {
    const { app } = this, on = app.player.playing && app.spot !== null, at = on ? app.spot : -1, now = []; if (on) for (const l of this.all) { if (l.from > at + 1e-3) break; if (l.to <= at) continue; const k = l.syl.findLastIndex(s => s.t <= at + 1e-3); if (k >= 0 && at < l.syl[k].t + l.syl[k].l + 0.05) now.push([l, k]); }
    const same = !fresh && now.length === this.lit.length && now.every(([l, k], i) => l === this.lit[i][0] && k === this.lit[i][1]); if (same) return; for (const [l, k] of this.lit) { l.spans?.[k]?.classList.remove('lit'); if (!now.some(n => n[0] === l)) this.rows.get(keyOf(l))?.row.classList.remove('now'); } for (const [l, k] of now) { l.spans[k]?.classList.add('lit'); this.rows.get(keyOf(l))?.row.classList.add('now'); }
    const line = now[0]?.[0]; if (line && line !== this.ran && !this.editing && app.state.follow && performance.now() - (this.moved || -1e9) > 4000) { this.ran = line; const r = this.rows.get(keyOf(line)).row, a = r.getBoundingClientRect(), b = this.page.getBoundingClientRect(); if (a.top < b.top + 30 || a.bottom > b.bottom - b.height * 0.3) this.page.scrollTo({ top: this.page.scrollTop + a.top - b.top - b.height * 0.3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } this.lit = now;
  }
  /** typing without a line: it goes to the first one in sight that has no words, never to the shortcuts of the song */
  letter(k) {
    if (!this.all || this.app.readOnly || k === '/' || k === '?') return false; const box = this.page.getBoundingClientRect(), seen = l => { const r = this.rows.get(keyOf(l))?.row.getBoundingClientRect(); return r && r.bottom > box.top + 10 && r.top < box.bottom - 10; }, free = this.all.filter(l => !l.text), line = (this.cur && this.rows.get(this.cur)?.line) || free.find(seen) || (this.all.some(l => l.text) ? null : free[0]);
    if (!line) { this.app.say(this.all.length ? 'Click the line you want to change, then type' : 'Click “Add a line”, then type'); return true; } this.write(line); if (this.field) { this.field.value = k; this.field.setSelectionRange(k.length, k.length); this.grow(); this.preview(); } return true;
  }
  key(e) { if (!this.cur && /^Arrow(Up|Down)$/.test(e.key) && this.all?.length) { const at = this.app.spot ?? 0, l = this.all.find(x => x.to > at) || this.all[0]; this.cur = keyOf(l); this.editing = false; this.draw(); this.field?.focus({ preventScroll: true }); this.see(); return true; } return false; }
}
