import { dialog, icon, say } from '../ui.js';
import { prepare } from '../model.js';
import { STYLES, styleOf } from '../rack/styles.js';
import { another } from '../fresh/next.js';
import { chooser } from '../fresh/options.js';
import { newId } from '../rack/songs.js';
import { KINDS, lasts, named, order, read, retuned, songFrom } from './notebook.js';
import { onto } from './onto.js';
import { saidOf } from './settle.js';

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); if (tag === 'button') e.type = 'button'; return e; }, n = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`, plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const EXAMPLE = 'Verse\nThe first line of your verse\nand the next one\n\nChorus\nThe line that everybody sings';

/** "I have words": the text as it stands in somebody's notebook. A song is made around it, or it goes onto the tunes that are open */
export class Notebook {
  constructor(app) { this.app = app; this.text = ''; this.style = 'pop'; this.kinds = []; }
  /** here: the words belong to the open song */
  open({ here = false } = {}) {
    const { app } = this, f = el('textarea', 'about words-notebook-text'), parts = el('div', 'words-notebook-parts'), box = el('div', 'words-notebook'), label = el('label', '', here ? 'Your words, as they stand in your notebook' : 'Write or paste your words. An empty line begins a new part.', f); Object.assign(f, { rows: innerHeight < 700 || innerWidth < 700 ? 6 : 9, value: this.text, placeholder: EXAMPLE, spellcheck: false, maxLength: 12000 }); f.oninput = () => { this.text = f.value; this.parts(parts); }; f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (go() !== false) this.sheet.close(); } }; const told = el('p', 'words-notebook-told'); told.setAttribute('aria-live', 'polite'); this.told = { el: told, here }; box.append(label, parts, told);
    if (!here) { const seg = el('div', 'words-notebook-styles'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Style'); for (const s of STYLES.filter(s => s.id !== 'empty')) { const b = el('button', '', s.name); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(s.id === this.style)); b.title = `${s.about}, ${s.bpm} BPM`; b.onclick = () => { this.style = s.id; this.parts(parts); for (const o of seg.children) o.setAttribute('aria-checked', String(o === b)); }; seg.append(b); } box.append(el('p', 'words-notebook-how', 'How should it sound?'), seg); }
    const go = () => { if (!this.now().length) { f.focus(); say('Write a line first'); return false; } if (here) this.put(); else this.make(); }; this.parts(parts); this.sheet = dialog(here ? 'Your own words' : 'I have words', box, [...(here ? [{ label: 'Make a new song of them', run: () => { if (!this.now().length) return go(); this.style = STYLES.find(s => s.name === app.project.genre || s.id === app.project.style)?.id || this.style; this.make(); } }] : []), { label: here ? 'Put them on the tune' : 'Make a song of them', main: true, run: go }]); this.sheet.classList.add('words-notebook-sheet'); this.sheet.addEventListener('close', () => this.sheet.classList.remove('words-notebook-sheet'), { once: true }); if (!matchMedia('(pointer: coarse)').matches) f.focus();
  }
  now() { const { title, parts, skipped } = read(this.text); this.title = title; this.skipped = skipped; parts.forEach((p, i) => { if (this.kinds[i]) p.kind = this.kinds[i]; }); return named(parts); }
  parts(host) {
    const l = this.now(); if (this.kinds.length > l.length) this.kinds.length = l.length; host.replaceChildren(...l.map((p, i) => { const s = el('select'), row = el('div', 'words-notebook-part', s, el('span', '', `${p.lines[0]}${p.lines.length > 1 ? ` … ${n(p.lines.length, 'line')}` : ''}`)); for (const [k, name] of Object.entries(KINDS)) { const o = el('option', '', name); o.value = k; o.selected = k === p.kind; s.append(o); } s.setAttribute('aria-label', `Part ${i + 1} is`); s.onchange = () => { this.kinds = l.map(x => x.kind); this.kinds[i] = s.value; this.parts(host); }; return row; })); const { told } = this; if (!told) return; const secs = l.length && !told.here ? lasts(order(l), this.style) : 0, long = secs > 300, off = this.skipped; told.el.textContent = [secs ? `${long ? 'That is a very long song: about' : 'About'} ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}${long ? '. Leave some parts for another one, or make it like this and cut it later' : ' long'}` : '', off.length ? `Not sung: ${off.slice(0, 3).join(', ')}${off.length > 3 ? ` and ${off.length - 3} more` : ''}` : ''].filter(Boolean).map(t => `${t}.`).join(' ');
  }
  async make() {
    const { app } = this, parts = order(this.now()), style = styleOf(this.style), title = this.title || this.called(parts); app.player.allow(); await Promise.all([app.sounds?.ready, app.words.ready()]); const seed = Math.floor(Math.random() * 1e6), own = another(style, [], seed, undefined, chooser(app)), of = (s, week, l = parts) => songFrom(l, { style: style.id, title, week, nth: s, own }); let p;
    try { p = of(0, newId()); } catch (e) { console.error(e); return say('These words could not be made into a song. Try them with shorter lines or another style.'); } await app.songs.start(prepare({ ...p, title: app.songs.free?.(title) || title })); this.text = ''; this.kinds = []; app.words.show({ section: app.project.sections.findIndex(s => s.name === parts[0].name) }); await app.player.play(0).catch(() => {});
    const lines = parts.reduce((k, x) => k + x.lines.length, 0); say(`${n(lines, 'line')}, and every syllable has its note. An instrument plays the tune until somebody sings it.`, { label: 'Other tunes', run: () => { const now = app.model.project; if (now.week !== p.week) return; const versions = [1, 2].map(s => ({ title: s === 1 ? 'Another tune' : 'And another', project: retuned(now, parts, l => of(s, now.week, l)) })); app.takes?.propose({ tool: 'words', title: 'Other tunes for your words', versions }); } }, 15000);
  }
  /** the title: the line of the chorus that is said twice, else its first one, as far as a title goes */
  called(parts) { const l = (parts.find(p => p.kind === 'hook') || parts[0]).lines, t = (l.find((x, i) => l.findIndex(y => plain(y) === plain(x)) !== i) || l[0]).replace(/[.,;:!?]+$/, '').split(/\s+/).slice(0, 6).join(' '); return t.charAt(0).toUpperCase() + t.slice(1); }
  put() {
    const { app } = this, id = app.words.sheet?.singer?.id; if (!id) return this.make(); const r = onto(app.project, id, this.now()), said = saidOf(r.rows).replace('the new tune', 'the tune').replace('They wait in Words', 'They wait below').replace('wait in Words', 'wait below').replace('waits in Words', 'waits below'); if (!r.rows.length) return; app.edit('my words', () => r.project, { quiet: true, whole: false }); this.text = ''; this.kinds = []; app.words.sheet.draw(); say(said, { label: 'Undo', now: true, run: () => app.undo() });
  }
}
/** two ways to words, side by side and alike */
export function twoWays(app, claude, write) { const way = (name, about, run, pic) => { const b = el('button', 'way'), t = el('span', '', el('b', '', name), el('small', '', about)); b.innerHTML = icon(pic); b.append(t); b.onclick = run; return b; }; return el('section', 'whole ways', el('b', 'title', 'This song has no words yet'), el('div', 'two', way('I have words', 'Write or paste them, they go onto the tune', () => app.words.have({ here: true }), 'pencil'), ...(claude ? [way('Write them with Claude', 'From one sentence about your song', write, 'chat')] : []))); }
