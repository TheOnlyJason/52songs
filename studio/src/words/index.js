import { linesOf } from '../score.js';
import { sectionOf } from './fit.js';
import { learn } from './sound.js';
import { Sheet } from './sheet.js';
import { change } from './change.js';
import { outlive, waitingIn } from './settle.js';
import { Notebook } from './begin.js';

let table = null;
/** the sounds of common words; without them the rules in sound.js do */
export const ready = () => table ||= fetch(new URL('./table.txt', import.meta.url)).then(r => r.ok ? r.text() : Promise.reject(new Error('no table'))).then(t => { learn(t); return true; }).catch(() => { table = null; return false; });

export class Words {
  constructor(app) { this.app = app; this.sheet = null; this.notebook = new Notebook(app); }
  /** the window for words that somebody brings along. here: for the open song, else a new one is made around them */
  have(o) { ready(); this.notebook.open(o); }
  ready() { return ready(); }
  /** the sung lines of a stretch (score.js, linesOf) */
  lines(from = 0, to = Infinity) { return this.app.project ? linesOf(this.app.project, from, to) : []; }
  /** what is sung at a beat: {line, syl: number of the syllable or -1, word: number of the word or -1, next: the line after it}, or null before the first line */
  at(beat) { const l = this.lines(), i = l.findLastIndex(x => x.from <= beat + 1e-3), line = l[i]; if (!line) return null; const syl = beat < line.to ? line.syl.findLastIndex(s => s.t <= beat + 1e-3) : -1; return { line, syl, word: syl < 0 ? -1 : line.words.findIndex(w => w.syl.includes(syl)), next: l[i + 1] || null }; }
  /** the page Words, at a section or a line; write: the cursor stands in it */
  show({ section, line, write = false } = {}) { const { app } = this; app.shell.go('words'); this.sheet?.reveal({ section, line, write }); }
  /** the first words of a song: from one sentence, or without Claude the first line of the hook by hand */
  async begin() { const { app } = this; app.shell.go('words'); if (!this.sheet) return; if (!this.sheet.drawn || this.sheet.stale) this.sheet.draw(); if (await Promise.race([this.sheet.asked_, new Promise(r => setTimeout(r, 1500, false))]) && this.sheet.singer) return this.sheet.whole.begin(); const i = app.project.sections.findIndex(s => s.hook); this.show({ section: Math.max(i, 0), write: true }); }
  /** the line that holds the title, or null */
  get title() { return this.lines().find(l => l.title) || null; }
  /** what a change would do to the words that are sung (settle.js). A mistake here must not cost anybody the change itself */
  outlive(before, after, o) { try { return outlive(before, after, o); } catch (e) { console.error(e); return null; } }
  /** the lines of section i that have no tune at the moment */
  waiting(i) { return waitingIn(this.app.project, i); }
  /** the word under a note of the open loop is changed in place, the note stays */
  word(block, note, spot) { return change(this.app, block, note, spot); }
}

export function install(app) {
  const words = app.words = new Words(app);
  app.shell.desk({ id: 'words', name: 'Words', order: 15, help: touch => `The song as text, one line for each sung line. ${touch ? 'Tap a line to hear it, tap it again to change it.' : 'Click a line to hear it, press Enter or click it twice to change it; Enter sings it and goes on to the next one, Shift Enter fits it to the tune another way.'} Too many syllables split notes, too few hold them. A tune without words shows its rhythm: da da DUM. A word with hyphens (ev-er-y) is cut where you say, ~ holds a syllable one note longer.`, open: host => { ready().then(() => words.sheet?.draw()); return words.sheet = new Sheet(host, app); } });
  // before the tools' own letters: whoever types on this page writes
  app.keys.unshift(e => app.state.panel === 'words' && !words.sheet?.host.hidden && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && Boolean(words.sheet?.letter(e.key)));
  app.adds.section.push(i => [{ label: words.lines().some(l => sectionOf(app.project, l) === i) ? 'Words of it' : 'Write words for it', run: () => words.show({ section: i, write: !matchMedia('(pointer: coarse)').matches }) }]);
  app.adds.notes.push(() => { const v = app.views.notes, o = v?.open, n = o && !o.drums && v.picked(o)[0]; return n && o.c && !app.readOnly ? [{ label: n.w ? 'Change its word' : 'Write words', run: () => n.w ? words.word(o.c.id, n.i) : words.show({ line: { track: o.t.id, from: o.base + n.t }, write: true }) }] : []; });
}
