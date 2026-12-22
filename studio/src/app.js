// The state every part of the page shares: which song, what is selected, how the grid is set; and the way to change it.
import { Model, index, lengthOf } from './model.js';
import { Player } from './player.js';
import { parseKey } from './theory.js';

export class App {
  constructor() {
    this.model = new Model(); this.player = new Player(); this.subs = new Set(); this.views = {};
    this.state = {
      week: null, side: 'mine',            // 'mine' or 'original' (to compare; read only)
      sel: new Set(), clip: null, pattern: null, notes: new Set(),   // selected blocks; the block and loop open in the note editor; selected notes (their numbers `i`)
      panel: 'song',                        // the panel that has the keyboard, and the visible one on a phone
      mode: 'song',                         // what Play plays: 'song' or the open 'loop'
      loop: null, looping: false,           // repeated region [from, to) in beats, and whether it is on
      snap: 'beat', rsnap: '16',            // grid of the timeline and of the note editor (ids of theory.js grids())
      follow: true, ghosts: true, lock: false,   // follow the playhead; show other instruments behind the notes; keep moved notes in the key
      save: '',
    };
    this.model.on(change => {
      if (change.kind === 'load') { this.player.load(this.model.project); this.state = { ...this.state, side: 'mine', sel: new Set(), clip: null, pattern: null, notes: new Set(), loop: null, looping: false, mode: 'song' }; }
      else if (this.state.side === 'mine') this.player.update(this.model.project); else this.set({ side: 'mine' });
      this.tidy(); this.tell(new Set(change.kind === 'load' ? ['project', ...Object.keys(this.state)] : ['project', 'sel', 'clip', 'pattern', 'notes']));
    });
  }
  /** the version on screen */
  get project() { return this.state.side === 'original' ? this.model.original : this.model.project; }
  get readOnly() { return this.state.side === 'original'; }
  get index() { return index(this.project); }
  get key() { return parseKey(this.project.key); }
  get length() { return lengthOf(this.project); }
  /** fn(changed: Set of state names; 'project' when the song changed) */
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell(what) { for (const fn of [...this.subs]) fn(what); }
  set(patch) {
    const keys = Object.keys(patch).filter(k => patch[k] !== this.state[k]); if (!keys.length) return; const what = new Set(keys);
    Object.assign(this.state, patch); if (what.has('side')) { this.player.update(this.project); this.tidy(); what.add('project'); }
    if (what.has('mode') || what.has('pattern') || what.has('clip')) this.player.setPattern(this.state.mode === 'loop' ? this.state.pattern : null, this.state.clip);
    if (what.has('loop') || what.has('looping')) this.player.setLoop(this.state.looping ? this.state.loop : null);
    this.tell(what);
  }
  /** one undoable edit; label is what Undo will name */
  edit(label, fn, opts) { if (this.readOnly) { this.say('This is the original. Switch to My version to change it.'); return false; } return this.model.edit(label, fn, opts); }
  undo() { const l = this.model.undo(); this.say(l ? `Undone: ${l}` : 'Nothing to undo'); }
  redo() { const l = this.model.redo(); this.say(l ? `Redone: ${l}` : 'Nothing to redo'); }
  /** select blocks; the last one given is opened in the note editor */
  select(ids, open = [...ids].pop() ?? null) {
    const sel = new Set(ids), clip = open && this.index.clips.get(open), pattern = clip ? clip.p : this.state.pattern;
    this.set({ sel, ...(clip ? { clip: open, pattern } : {}), ...(pattern !== this.state.pattern ? { notes: new Set() } : {}) });
  }
  /** drop selected things that no longer exist */
  tidy() {
    const x = this.index, s = this.state; s.sel = new Set([...s.sel].filter(id => x.clips.has(id)));
    if (s.clip && !x.clips.has(s.clip)) s.clip = (x.uses.get(s.pattern) || [])[0]?.id ?? null; const c = x.clips.get(s.clip); if (c) s.pattern = c.p; else if (!x.pats.has(s.pattern)) s.pattern = null;
    const q = x.pats.get(s.pattern), own = new Set(q ? q.notes.map(n => n.i) : []); s.notes = new Set([...s.notes].filter(i => own.has(i)));
    this.player.pattern = s.mode === 'loop' ? s.pattern : null; this.player.clip = s.clip;
  }
  focus(view) { const panel = Object.keys(this.views).find(k => this.views[k] === view); if (panel) this.set({ panel }); }
  /** replaced by ui.js */
  say(text) {}
  menu(items, x, y) {}
}
