import * as M from '../model.js';
import { Preview } from './preview.js';
import { METERS, STYLES, build, styleOf } from './styles.js';
import { another, mark, memory } from '../fresh/next.js';
import { chooser } from '../fresh/options.js';
import { dialog, say } from '../ui.js';
import { sized } from '../sized.js';
import { bring } from '../arrive.js';
import { blobs } from '../blobs.js';
import { likeSong } from '../sounds/bag.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const TONICS = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] }, tidy = s => s.replace(/\s+/g, ' ').trim().slice(0, 60);
let last = 0;
// two songs can be made in the same millisecond
export const newId = () => { last = Math.max(Date.now(), last + 1); return `o${last.toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`; };
const day = at => new Date(at).toLocaleDateString([], { dateStyle: 'medium' });

export class Songs {
  constructor(app, { open, fall, finished }) { Object.assign(this, { app, open, fall, finished, all: [] }); this.preview = new Preview(app, () => this.shown?.()); }
  get store() { return this.app.store; }
  get here() { return M.isOwn(this.app.state.week); }
  look() { return this.looked = this.store.own().then(l => { this.all = l; }, () => {}).then(() => this.all); }
  get live() { return this.all.filter(s => !s.gone); }
  get gone() { return this.all.filter(s => s.gone); }

  menu() {
    const now = this.app.state.week, l = this.live.map(s => s.week === now ? { ...s, title: this.app.project.title, bpm: this.app.project.bpm, sketch: this.app.project.sketch, year: this.app.project.year, idea: this.app.project.idea, done: this.app.project.done, since: this.app.project.since } : s); if (this.here && !l.some(s => s.week === now)) l.unshift({ week: now, title: this.app.project.title, bpm: this.app.project.bpm, sketch: this.app.project.sketch, year: this.app.project.year, idea: this.app.project.idea, done: this.app.project.done, since: this.app.project.since }); const theirs = l.filter(s => this.store.foreign(s.week)), own = l.filter(s => !theirs.includes(s)), sketches = own.filter(s => s.sketch), lent = this.store.foreign(now);
    const row = s => ({ label: s.title, hint: `${s.bpm} BPM`, on: s.week === now, run: () => s.week !== now && this.open(s.week) });
    return [{ label: 'New song', run: () => this.begin() }, ...(l.length ? [{ label: 'New song like', hint: 'Same instruments', sub: () => [{ title: 'Same kit, sounds, mixer, tempo and key' }, ...l.slice(0, 30).map(s => ({ label: s.title, hint: `${s.bpm} BPM`, run: () => this.like(s) }))] }] : []), ...(this.here ? [!lent && { label: 'Rename this song', run: () => this.rename() }, { label: lent ? 'Make it a song of my own' : 'Copy this song', run: () => this.copy() }, !lent && { label: 'Delete this song', run: () => this.remove() }] : []), this.gone.length && { label: 'Deleted songs', hint: String(this.gone.length), sub: () => [{ title: 'Bring back' }, ...this.gone.slice(0, 30).map(s => ({ label: s.title, hint: day(s.gone), run: () => this.restore(s) }))] }, sketches.length && '-', sketches.length && { title: 'Sketches' }, ...sketches.slice(0, 20).map(row), sketches.length > 20 && { label: 'Older sketches', hint: String(sketches.length - 20), sub: () => sketches.slice(20).map(row) }, own.length > sketches.length && '-', own.length > sketches.length && { title: 'My songs' }, ...own.filter(s => !s.sketch).slice(0, 60).map(row), theirs.length && '-', theirs.length && { title: 'From a friend' }, ...theirs.map(row), '-', { title: 'Finished songs' }];
  }
  free(title) { const used = new Set(this.live.map(s => s.title)); let t = title, k = 2; while (used.has(t)) t = `${title} ${k++}`; return t; }

  begin() {
    let style = STYLES[1], own = {}, heard = false; const { preview } = this, before = memory.all(), shown = [], songs = new Map(), next = s => { const song = another(s, [...before, ...shown], Math.floor(Math.random() * 4294967296), undefined, chooser(this.app)); if (song) shown.push(mark(song)); songs.set(s.id, song); return song; }, songFor = s => songs.has(s.id) ? songs.get(s.id) : next(s); const box = el('div', 'newsong'), field = (name, e) => { const l = el('label', 'nf'); l.append(el('span', '', name), e); return l; }, select = (list, now) => { const s = el('select'); s.append(...list.map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); s.value = now; return s; };
    const silent = el('input'); silent.type = 'checkbox'; let pointing = 0, pointed = null; const title = el('input'); Object.assign(title, { type: 'text', maxLength: 60, placeholder: 'My song' }); const bpm = el('input'); Object.assign(bpm, { type: 'number', min: 40, max: 260, step: 1, inputMode: 'decimal' });
    const mode = select([['major', 'Major'], ['minor', 'Minor']], 'minor'), tonic = el('select'), meter = select(METERS.map(m => [m.id, m.label]), '4/4'), tonics = now => { tonic.replaceChildren(...TONICS[mode.value].map(t => { const o = el('option', '', t); o.value = t; return o; })); const pc = t => TONICS.major.indexOf(t) >= 0 ? TONICS.major.indexOf(t) : TONICS.minor.indexOf(t); tonic.value = TONICS[mode.value][Math.max(pc(now), 0)]; };
    const cards = el('div', 'styles'); cards.setAttribute('role', 'radiogroup'); cards.setAttribute('aria-label', 'Style to start from');
    const options = (s = style) => { const v = parseFloat(bpm.value); const song = songFor(s); return { style: s.id, own: song, bpm: own.bpm && v >= 40 && v <= 260 ? v : (song || s).bpm, key: own.key ? `${tonic.value} ${mode.value}` : (song || s).key, meter: meter.value }; };
    const hear = s => { if (!silent.checked) preview.hear(options(s)); }, again = () => { if (preview.style) hear(STYLES.find(s => s.id === preview.style)); };
    const fill = () => { const song = songFor(style) || style; if (!own.bpm) bpm.value = song.bpm; if (!own.key) { const [t, m] = song.key.split(' '); mode.value = m; tonics(t); } };
    const choose = s => { style = s; for (const b of cards.children) { const on = b.dataset.v === s.id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } fill(); };
    cards.append(...STYLES.map(s => { const b = el('button'); b.dataset.v = s.id; b.setAttribute('role', 'radio'); b.append(el('b', '', s.name), el('small', '', s.about), el('small', 'at', `${s.bpm} BPM`)); b.onclick = () => { clearTimeout(pointing); const stop = heard && s === style && preview.style === s.id; choose(s); heard = !stop; if (stop) preview.quiet(); else hear(s); }; b.onpointermove = e => { if (e.pointerType !== 'mouse' || pointed === s || (!e.movementX && !e.movementY)) return; pointed = s; clearTimeout(pointing); pointing = setTimeout(() => preview.style !== s.id && hear(s), 180); }; return b; }));
    cards.onpointerleave = e => { if (e.pointerType !== 'mouse') return; pointed = null; clearTimeout(pointing); if (!heard && preview.style) choose(STYLES.find(s => s.id === preview.style)); else if (preview.style !== style.id) hear(style); };
    const other = el('button', 'other', 'Another tune'); other.title = 'The same style with another melody, other chords and another beat'; other.onclick = () => { next(style); fill(); heard = true; hear(style); };
    this.shown = () => { other.disabled = !songFor(style); for (const b of cards.children) b.dataset.sound = b.dataset.v === preview.style ? preview.state : ''; };
    cards.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (STYLES.indexOf(style) + d + STYLES.length) % STYLES.length; choose(STYLES[i]); cards.children[i].focus(); heard = true; hear(style); };
    bpm.oninput = () => { own.bpm = true; wrong.textContent = ''; again(); }; tonic.onchange = () => { own.key = true; again(); }; mode.onchange = () => { own.key = true; tonics(tonic.value); again(); }; meter.onchange = again;
    const keys = el('div', 'pair'); tonic.setAttribute('aria-label', 'Key'); mode.setAttribute('aria-label', 'Major or minor'); keys.append(tonic, mode); const fields = el('div', 'fields'), key = el('div', 'nf'); key.append(el('span', '', 'Key'), keys); fields.append(field('Name', title), field('Tempo', bpm), key, field('Meter', meter)); const wrong = el('p', 'wrong'); wrong.setAttribute('role', 'alert'); const top = el('div', 'top'), quiet = el('label', 'quiet'); quiet.append(silent, 'Without sound'); const right = el('div', 'right'); right.append(other, quiet); silent.onchange = () => { if (silent.checked) { heard = false; preview.quiet(); } else { heard = true; hear(style); } }; const mine = el('div', 'likes'); const yours = this.live.filter(s => !this.store.foreign(s.week)); if (yours.length) { mine.append(el('span', '', 'Or like one of yours')); for (const s of yours.slice(0, 5)) { const b = el('button', '', s.title); b.onclick = () => { d.close(); this.like(s); }; mine.append(b); } } top.append(el('h3', '', matchMedia('(pointer: coarse)').matches ? `Tap one of ${STYLES.length} styles to hear it` : `Point at a style to hear it. There are ${STYLES.length}`), right); box.append(top, cards, mine, fields, wrong); choose(style);
    const go = () => { const v = parseFloat(bpm.value); if (!(v >= 40 && v <= 260)) { wrong.textContent = 'The tempo has to be a number, 40 to 260 beats per minute'; bpm.focus(); return false; } this.make({ style: style.id, own: songFor(style), bpm: v, key: `${tonic.value} ${mode.value}`, meter: meter.value, title: tidy(title.value) || (style.id === 'empty' ? 'My song' : `My ${style.name} song`) }); };
    const d = dialog('New song', box, [{ label: 'Make the song', main: true, run: go }], { light: true }), beside = d.onpointerdown, opened = performance.now();
    d.onpointerdown = e => { if (performance.now() - opened > 500) beside(e); };   // the second click of a double click on the button lands beside the dialog
    d.addEventListener('close', () => { clearTimeout(pointing); this.shown = null; preview.end(); }, { once: true }); preview.warm(options()); for (const f of [title, bpm]) f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (go() !== false) d.close(); } };
  }
  /** opened(): as soon as the song is there, which on a first visit is long before all tools are */
  async make({ style, bpm, key, meter, title, own = null, year, opened }) {
    const at = this.preview.take(), p = build({ style, own, bpm, key, meter, title: this.free(title), week: newId() }); if (year) p.year = year; if (own) memory.add(own); await this.start(p); opened?.(); await this.app.tools; const steps = style === 'empty' || !this.app.upright?.(); if (steps) { this.app.shell.go('rack'); this.app.rack?.home(); this.app.rack?.list.focus({ preventScroll: true }); } else { this.app.set({ desk: 'rack' }); this.app.rack?.home(); this.app.whole({ quiet: true }); }   // else Space presses the button the dialog came from
    if (at !== null) await this.app.player.play(at).catch(() => {}); this.app.player.trying = false;
    say(style === 'empty' ? `${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} steps to build a beat. Play makes it go round.` : `Your ${styleOf(style).name} beat: ${sized(this.app.project)}. ${at === null ? 'Press Play' : 'Change what you like while it plays'}`, style === 'empty' && this.app.record ? { label: 'Hum a tune', run: () => this.app.record.hum.tune() } : null, style === 'empty' ? 12000 : 7000);
  }
  async start(p) { p = { ...p, src: p.week }; this.all = [{ week: p.week, title: p.title, bpm: p.bpm, sketch: p.sketch, year: p.year, idea: p.idea, done: p.done, since: p.since, at: Date.now() }, ...this.all.filter(s => s.week !== p.week)]; await this.open(p.week, { project: p, fresh: true }); }
  rename() {
    const f = el('input', 'wide-field'); Object.assign(f, { type: 'text', maxLength: 60, value: this.app.project.title }); f.setAttribute('aria-label', 'Name of the song'); const go = () => { const v = tidy(f.value); if (v && v !== this.app.project.title) this.app.edit('rename the song', p => ({ ...p, title: v })); };
    const d = dialog('Rename this song', f, [{ label: 'Rename', main: true, run: go }], { light: true }); f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); d.close(); } }; f.focus(); f.select();
  }
  async like({ week, title }) {
    const from = week === this.app.state.week ? this.app.project : await this.store.load(week); if (!from) return say('This song could not be loaded. Is the connection working?'); const made = beat => likeSong(from, { week: id, title: name, beat }), id = newId(), name = this.free(`Like ${title}`.slice(0, 56)), drums = made(true).clips.length > 0; await this.start(made(false));
    say(`${name}: the same instruments, still without notes`, drums && { label: 'Put its beat in', run: () => this.app.state.week === id && this.app.edit(`beat of ${title}`, p => { const b = made(true); return p.patterns.length || b.patterns.some(q => !p.tracks.some(t => t.id === q.track)) ? p : { ...p, patterns: b.patterns, clips: b.clips }; }) }, 12000);
  }
  async copy() {
    const lent = this.store.foreign(this.app.state.week); if (lent) {
      const from = this.app.state.week, files = [...new Set(M.ownFiles(this.app.project).values())]; if (files.length) say('Taking the recordings of the song along.', null, 0); const held = await Promise.all(files.map(src => blobs.hold(src))); if (this.app.state.week !== from) return;
      if (held.includes(false)) return say('A recording of this song has not arrived yet, so your own one would be without it. Is the connection working?', { label: 'Try again', run: () => this.copy() }, 0);
    }
    const p = this.app.project, title = this.free(`${p.title.replace(/ \(copy\)( \d+)?$/, '').slice(0, 48).trim()} (copy)`), week = newId(); const { done, since, year, ...rest } = M.pack(p); await this.start({ ...rest, ...(lent || !year ? {} : { year }), week, src: week, title }); say(`This is ${title}. The song before is in the menu.`);
  }
  async remove() {
    const { week } = this.app.state, title = this.app.project.title; this.store.mark(week, M.pack(this.app.project), Date.now()); const s = this.all.find(k => k.week === week); if (s) Object.assign(s, { gone: Date.now(), title }); else this.all.push({ week, title, bpm: this.app.project.bpm, gone: Date.now() });
    this.unshare(week); const next = this.live[0]; await (next ? this.open(next.week) : this.fall()); say(`${title} deleted. It stays under Deleted songs.`, { label: 'Bring it back', run: () => this.restore({ week, title }) }, 9000);
  }
  /** a song that is deleted is not to be heard through its link either */
  unshare(week) { if (this.store.db && !this.store.refused) bring('export/share.js', { quiet: true }).then(m => m.takeBack({ store: this.store, state: { week } })).catch(e => { console.warn(e); if (e?.out) say('The link to the deleted song could not be taken back and may still work. Bring the song back, then: Export, Send a link, Take the link back.', null, 15000); }); }
  async leave(week) { const s = this.all.find(k => k.week === week); if (s) s.gone = Date.now(); const next = this.live.find(k => k.week !== week); await (next ? this.open(next.week) : this.fall()); }
  async restore({ week, title }) { const p = await this.store.load(week, true); if (!p) return say('This song could not be loaded. Is the connection working?'); this.store.mark(week, M.pack(p), 0); const s = this.all.find(k => k.week === week); if (s) delete s.gone; await this.open(week); say(`${this.app.state.week === week ? this.app.project.title : title} is back`); }
}
