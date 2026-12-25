// The state every part of the page shares: which song, what is selected, how the grid is set; and the way to change it.
import { MOST, Model, follow, index, lengthOf, told } from './model.js';
import { credited } from './maker.js';
import { Player } from './player.js';
import { alongside } from './sing/one.js';
import { parseKey } from './theory.js';

export class App {
  constructor() {
    this.model = new Model({ rule: alongside }); this.player = new Player(); this.subs = new Set(); this.views = {};
    this.elsewhere = null;   // while a clip plays: (beat of the clip) -> beat of the song
    this.keys = []; this.adds = { block: [], notes: [], section: [], track: [], more: [], export: [], find: [] };
    this.state = {
      week: null, side: 'mine',            // 'mine' or 'original' (to compare; read only)
      sel: new Set(), clip: null, pattern: null, notes: new Set(),   // selected blocks; the block and loop open in the note editor; selected notes (their numbers `i`)
      panel: 'song',                        // the panel that has the keyboard, and the visible one on a phone
      desk: 'notes', tool: null,
      mode: 'song',                         // what Play plays: 'song' or the open 'loop'
      loop: null, looping: false,           // repeated region [from, to) in beats (a third entry: Repeat found it, nobody marked it), and whether it is on
      voices: false,                        // whether the rows made of the person's voice are shown one by one
      snap: 'auto', rsnap: '16',            // grid of the timeline ('auto': by zoom) and of the note editor (ids of theory.js grids())
      draw: false, many: false,             // the pencil of the note editor; adding to the selection with every tap
      follow: true, ghosts: true, lock: false,   // follow the playhead; show other instruments behind the notes; keep moved notes in the key
      save: '', trouble: false, news: '',             // where the changes are kept, and whether something is wrong with it
    };
    this.model.on(change => {
      if (change.kind === 'load') { this.player.load(this.model.project); this.state = { ...this.state, side: 'mine', sel: new Set(), clip: null, pattern: null, notes: new Set(), loop: null, looping: false, mode: 'song', draw: false, many: false }; }
      else { if (this.state.side === 'mine') { if (!this.takes?.compare.keeps()) this.player.update(this.model.project); } else this.set({ side: 'mine' }); if (change.prev && change.prev.sections !== this.model.project.sections) this.rearranged(change.prev, this.model.project); }
      this.tidy(); this.tell(new Set(change.kind === 'load' ? ['project', ...Object.keys(this.state)] : ['project', 'sel', 'clip', 'pattern', 'notes', 'mode']));
    });
  }
  get project() { return this.state.side === 'original' ? this.model.original : this.model.project; }
  get readOnly() { return this.state.side === 'original'; }
  get index() { return index(this.project); }
  get first() { return index(this.model.original); }
  get key() { return parseKey(this.project.key); }
  get length() { return lengthOf(this.project); }
  get recording() { const { rec, hands, hum, sketch } = this.record || {}; return [rec, hands].some(r => r && r.phase !== 'idle') || Boolean(hum?.on) || /^(asking|on|busy)$/.test(sketch?.phase); }
  /** as long as this holds, what was begun before and ends now (an answer of Claude, a finished mix) neither plays nor moves the song */
  get engaged() { return this.recording || Boolean(document.querySelector('dialog[open], #singing')); }
  /** the beat of the song where the playhead stands. In loop mode: where the open block is, or null when the playhead is in a part of the loop that this block does not play */
  get spot() {
    const pos = this.player.position; if (this.elsewhere) return this.elsewhere(pos); if (this.state.mode !== 'loop') return pos; const c = this.index.clips.get(this.state.clip), q = c && this.index.pats.get(c.p); if (!q) return null; if (this.index.tracks.get(q.track).kind === 'audio') return c.t + pos;
    const b = (((pos - (c.off || 0)) % q.len) + q.len) % q.len; return b <= c.len ? c.t + b : null;
  }
  /** the beat of the open loop where the playhead stands, or null when the open block is not being passed */
  get within() {
    const pos = this.elsewhere ? this.elsewhere(this.player.position) : this.player.position, c = this.index.clips.get(this.state.clip), q = c && this.index.pats.get(c.p); if (this.state.mode === 'loop') return pos;
    return q && pos >= c.t - 1e-3 && pos < c.t + c.len ? (((pos - c.t + (c.off || 0)) % q.len) + q.len) % q.len : null;
  }
  /** fn(changed: Set of state names; 'project' when the song changed) */
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell(what) { told(this.subs, what); }
  set(patch) {
    const keys = Object.keys(patch).filter(k => patch[k] !== this.state[k]); if (!keys.length) return; const what = new Set(keys);
    Object.assign(this.state, patch); if (what.has('side')) { const { mode } = this.state; this.player.update(this.project); this.tidy(); what.add('project'); if (this.state.mode !== mode) what.add('mode'); }
    if (what.has('mode') || what.has('pattern') || what.has('clip')) this.player.setPattern(this.state.mode === 'loop' ? this.state.pattern : null, this.state.clip);
    if (what.has('loop') || what.has('looping')) this.player.setLoop(this.state.looping ? this.state.loop : null);
    this.tell(what);
  }
  /** sections were moved, copied or removed: the repeated part and the resting playhead go with theirs */
  rearranged(a, b) {
    const { loop, looping } = this.state, v = this.player, r = loop && follow(a, b, loop); if (loop && (!r || r[0] !== loop[0] || r[1] !== loop[1])) this.set({ loop: r && [...r, ...loop.slice(2)], looping: Boolean(r) && looping });
    const go = t => follow(a, b, [t, t + 0.01])?.[0] ?? Math.min(t, lengthOf(b)); if (!this.state.mode || this.state.mode === 'song') { v.home = go(v.home); if (!v.playing) { v.rest = go(v.rest); v.tell('seek'); } }
  }
  /** one undoable edit; label is what Undo will name. back: to a song that was there before, words and all */
  // what became of the words is said a moment later: behind what the tool itself says at once, and not over whatever came next
  edit(label, fn, opts) { let said = ''; const done = this.change(label, p => { const q = typeof fn === 'function' ? fn(p) : fn; if (!q || opts?.take || opts?.whole || opts?.back) return q; const r = this.words?.outlive(p, q); if (!r) return q; said = r.said; return r.project; }, opts); const now = this.model.project; if (done && said) setTimeout(() => { if (this.model.project === now) this.say(said, { label: 'Undo', now: true, run: () => this.undo() }); }, 60); return done; }
  change(label, fn, opts) { if (this.readOnly) { this.say('This is the original. Switch to My version to change it.'); return false; } return this.model.edit(label, p => { let q; try { q = typeof fn === 'function' ? fn(p) : fn; } catch (e) { if (!e.tell) throw e; this.say(e.message); return p; } if (q && q !== p && !opts?.take && alongside(p, q) === p) this.say('This follows your voice: move or cut the block of the voice instead. How loud it is and how it sounds is its own.', null, 8000); if (!q || q.tracks.length <= Math.max(MOST, p.tracks.length)) return !q || q === p || opts?.take || opts?.whole ? q : credited(p, q, opts?.by || 'me'); this.say(`A song can have ${MOST} instruments, not more`); return p; }, opts); }
  /** one step as the person means it: right behind a Yes only that. back() is the whole step */
  step(way) { return this.takes?.ear.taken(way === 'undo') || this.back(way); }
  undo() { const left = this.model.project, l = this.step('undo'); this.say(!l ? 'Nothing to undo' : this.store?.laid === left ? `Undone: ${l}. That version is kept: Export, Earlier versions` : `Undone: ${l}`); }
  redo() { const l = this.step('redo'); this.say(l ? `Redone: ${l}` : 'Nothing to redo'); }
  /** undo or redo; blocks and notes that had been deleted come back selected */
  back(way) {
    const was = index(this.model.project), l = this.model[way](), now = this.index, new_ = (list, old) => list.filter(k => !old.has(k)); if (!l || !/^delete/.test(l)) return l;
    const q = now.pats.get(this.state.pattern), o = was.pats.get(this.state.pattern), clips = new_([...now.clips.keys()], was.clips), notes = q && o && q !== o ? new_(q.notes.map(n => n.i), new Set(o.notes.map(n => n.i))) : [];
    if (clips.length) this.select(clips); if (notes.length) this.set({ notes: new Set(notes) }); return l;
  }
  select(ids, open = [...ids].pop() ?? null) {
    const sel = new Set(ids), clip = open && this.index.clips.get(open), pattern = clip ? clip.p : this.state.pattern;
    this.set({ sel, ...(clip ? { clip: open, pattern } : {}), ...(pattern !== this.state.pattern ? { notes: new Set() } : {}) });
  }
  tidy() {
    const x = this.index, s = this.state; s.sel = new Set([...s.sel].filter(id => x.clips.has(id)));
    if (s.clip && !x.clips.has(s.clip)) s.clip = (x.uses.get(s.pattern) || [])[0]?.id ?? null; const c = x.clips.get(s.clip); if (c) s.pattern = c.p; else if (!x.pats.has(s.pattern)) s.pattern = null;
    const q = x.pats.get(s.pattern), own = new Set(q ? q.notes.map(n => n.i) : []); if ([...s.notes].some(i => !own.has(i))) s.notes = new Set([...s.notes].filter(i => own.has(i)));   // the same set as long as it can be: the notes know by it whether somebody chose them
    if (s.mode === 'loop' && !s.pattern) { s.mode = 'song'; this.player.setPattern(null, s.clip); } else { this.player.pattern = s.mode === 'loop' ? s.pattern : null; this.player.clip = s.clip; }   // the loop that was playing alone is not in this version: back to the song
  }
  extra(menu, ...about) { const l = this.adds[menu].flatMap(fn => fn(...about) || []).filter(Boolean); return l.length ? ['-', ...l] : []; }
  focus(view) { const panel = Object.keys(this.views).find(k => this.views[k] === view); if (panel) this.set({ panel }); }
  /** replaced by ui.js */
  say(text) {}
  menu(items, x, y) {}
}
