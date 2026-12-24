import * as M from './model.js';
import { gridBeats } from './theory.js';
import { $, MAC, dialog, esc, keyed, say } from './ui.js';
import { bring, sorry } from './arrive.js';

const KEEP = '52songs-studio/hands', get = () => { try { return localStorage.getItem(KEEP); } catch { return null; } }, put = v => { try { localStorage.setItem(KEEP, v); } catch { /* for this visit only */ } };
/** each note lasts until the next one begins; the last ones stay as they are */
export function legato(p, id, which) {
  const q = M.index(p).pats.get(id), at = [...new Set(q.notes.filter(n => which.has(n.i)).map(n => n.t))].sort((a, b) => a - b); let any = false;
  const notes = q.notes.map(n => { const next = which.has(n.i) && at.find(t => t > n.t + 0.02); if (!next || Math.abs(next - n.t - n.l) < 1e-4) return n; any = true; return { ...n, l: M.round(next - n.t) }; }); return any ? M.setNotes(p, id, notes) : p;
}
/** letter by what is printed on the key; where Alt makes another sign of it (Mac), by its place */
const letter = e => /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : e.altKey && /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : e.key;
const named = e => `${e.ctrlKey || e.metaKey ? 'Ctrl ' : ''}${e.altKey ? 'Alt ' : ''}${e.shiftKey ? 'Shift ' : ''}${letter(e)}`;

/** [what it does, key here, key in FL Studio]. What stands in one column only does not exist, or has no key, on the other side */
export const TABLE = [
  ['Play, pause', 'Space', 'Space'], ['Record (in the Channel Rack: a new idea for the row)', 'R', 'R (in Play: only the button)'], ['Undo', 'Ctrl Z', 'Ctrl Z, Ctrl Alt Z'], ['Redo', 'Ctrl Shift Z, Ctrl Y', ''], ['Save (it is saved all the time)', 'Ctrl S', 'Ctrl S'], ['Save as a file', '', 'Ctrl R'], ['Find anything by name', 'F, /', ''],
  ['Song timeline', '', 'F5'], ['Channel Rack', '', 'F6'], ['Notes (piano roll)', 'Enter on a block', 'F7'], ['Sounds', '', 'F8'], ['Mixer', '', 'F9'], ['Only the open loop, or the whole song', '', 'L'], ['Repeat a part', 'L', ''],
  ['Select all', 'Ctrl A', 'Ctrl A'], ['Select nothing', 'Esc', 'Ctrl D'], ['Copy, cut, paste', 'Ctrl C, X, V', 'Ctrl C, X, V'], ['Duplicate right behind', 'Ctrl D', 'Ctrl B'], ['Delete', 'Del', 'Del'],
  ['A semitone up, down', 'Up, Down', 'Shift Up, Down'], ['An octave up, down', 'Shift Up, Down', 'Ctrl Up, Down'], ['Earlier, later by one step', 'Left, Right', 'Shift Left, Right'], ['Longer, shorter', 'Alt Right, Left', ''], ['Louder, softer notes', 'Alt Up, Down', ''],
  ['Straighten the timing', 'Q', 'Ctrl Q, Alt Q'], ['Each note until the next one', '', 'Ctrl L'], ['Strum a chord', '', 'Alt S'], ['Notes of a chord one by one', '', 'Alt A'], ['Cut notes in two', '', 'Alt U'], ['Cut notes into steps', '', 'Ctrl U'],
  ['Letters as a piano (in Play)', 'A is C', 'Z is C, Q the C above'], ['A new block, a new note', 'N', 'N'], ['Fade in, fade out', '[, ]', '[, ]'], ['Pull a copy', 'Shift, Alt', 'Shift'], ['Pull off the grid', 'Ctrl', 'Alt, Ctrl'], ['Delete a block or a note', '', 'Right click'], ['Its menu', 'Right click', 'Ctrl right click'], ['Pencil', 'P', 'P, B'], ['Pencil off, to select', 'P, Esc', 'E'], ['Mute a block', 'M', 'T'], ['Cut a block at the playhead', 'S (on the song)', 'C'], ['Tap the tempo (not in Notes)', 'T', ''], ['Slides', 'G', 'S'], ['Before and after a change (while one is open, always)', 'B', ''], ['The next place of a change, the one before (while one is open, always)', 'C, Shift C', ''],
];
/** on a MacBook the F keys need fn as well: there the places have a second way, with FL's keys on or off */
const PLACES = { 'Ctrl 1': 'F5', 'Ctrl 2': 'F6', 'Ctrl 3': 'F7', 'Ctrl 4': 'F8', 'Ctrl 5': 'F9' }; if (MAC) for (const row of TABLE) { const way = Object.keys(PLACES).find(k => PLACES[k] === row[2]); if (way) { row[1] = row[1] ? `${way}, ${row[1]}` : way; row[2] = `${row[2]} (with fn)`; } }
/** what differs even with FL's keys on, and what to do instead */
const OTHER = ['<b>S</b> A slide needs no second note: pull a note up or down where the slide begins', '<b>C</b> There is no knife: C cuts the selected block at the playhead', '<b>T</b> Mutes the selected blocks. Single notes cannot be muted', '<b>Right click</b> Deletes. The menu of a block or a note comes with Ctrl and right click'];
const SIGNS = new Set(['F6', 'F7', 'F8', 'F9', 'Ctrl B', 'Ctrl Q', 'Ctrl L', 'Ctrl U', 'Alt S', 'Alt A', 'Alt U', 'Alt Q', 'Alt Y', 'Alt K', 'Alt R']);   // nobody presses these by chance

export class Keys {
  constructor(app, { pencil }) { Object.assign(this, { app, pencil }); this.fl = get() === 'fl'; this.done = Boolean(get()); this.ts = 0; app.keys.push(e => this.key(e)); }
  set(on) { this.fl = on; this.done = true; put(on ? 'fl' : 'own'); this.app.tell(new Set(['mode'])); say(on ? 'Your FL keys work now. All of them are listed under Help, and there you can switch them off.' : 'The keys are those of this studio again', null, 7000); }
  /** the key that was pressed does its work as soon as they say yes */
  offer(c) { if (this.done) return; this.done = true; put('asked'); say('These keys look like FL Studio. Shall they do here what they do there?', { label: 'Yes, like there', run: () => { this.set(true); this.map[c]?.(); } }, 15000); }
  /** what runs on the notes that are selected, or on all of the open loop */
  notes(label, fn, none) {
    const { app } = this, q = app.index.pats.get(app.state.pattern); if (app.state.panel !== 'notes' || !q) return say('Open the notes of a block first'); if (app.index.tracks.get(q.track).kind !== 'notes') return say('This works with notes, not with drums'); const which = app.state.notes.size ? app.state.notes : new Set(q.notes.map(n => n.i));
    bring('tune/notes.js').then(N => { let made; if (app.edit(label, p => { const r = fn(N, p, q.id, new Set(which)); if (!Array.isArray(r)) return r; made = r[1]; return r[0]; })) { if (made && app.state.notes.size) app.set({ notes: new Set(made) }); app.hear?.(); } else if (!app.readOnly) say(none); }).catch(sorry);
  }
  get map() {
    const { app } = this, act = app.do, S = app.state, in_ = S.panel === 'notes', on = in_ ? act.notes : S.panel === 'song' ? act.blocks : null, step = gridBeats(app.project, S.rsnap) || 0.25, edit = fn => () => on ? fn(on) : say('Choose the song or the notes first'), go = id => () => app.shell.go(id), some = in_ || S.sel.size;
    return {
      F5: () => { app.set({ panel: 'song' }); app.views.song.scroll.focus({ preventScroll: true }); document.body.classList.add('bykey'); }, F6: go('rack'), F7: () => { const r = app.views.rack, on = app.state.desk === 'rack' ? r?.row : null; on?.t.kind === 'notes' ? r.notes(on.t.id) : app.shell.go('notes'); }, F8: () => app.shell.show('sounds'), F9: go('mixer'), 'Ctrl R': () => $('#export').click(), 'Ctrl Alt Z': () => app.undo(),
      L: () => { if (S.mode === 'song' && !S.pattern) return say('Open a loop first: select a block'); const one = S.mode === 'song'; app.set({ mode: one ? 'loop' : 'song' }); say(one ? 'Only the open loop plays' : 'The whole song plays'); },
      'Ctrl B': edit(d => d.duplicate()), 'Ctrl D': () => app.set(in_ ? { notes: new Set() } : { sel: new Set() }), 'Shift ArrowUp': edit(d => d.pitch(1)), 'Shift ArrowDown': edit(d => d.pitch(-1)), 'Ctrl ArrowUp': edit(d => d.pitch(12)), 'Ctrl ArrowDown': edit(d => d.pitch(-12)), 'Shift ArrowRight': edit(d => d.nudge(1)), 'Shift ArrowLeft': edit(d => d.nudge(-1)),
      'Ctrl Q': () => in_ ? act.notes.straighten() : say('Open the notes first'), 'Alt Q': () => in_ ? act.notes.straighten() : say('Open the notes first'), 'Ctrl L': () => this.notes('legato', (N, p, id, w) => legato(p, id, w), 'Each note lasts until the next one already'),
      'Alt S': () => this.notes('strum', (N, p, id, w) => N.strum(p, id, w), 'There is no chord here to strum'), 'Alt A': () => this.notes('one note after the other', (N, p, id, w) => N.arpeggio(p, id, w, step), 'There is no chord here'), 'Alt U': () => this.notes('cut into 2', (N, p, id, w) => N.chop(p, id, w, 2), 'These notes are too short for that'), 'Ctrl U': () => this.notes('cut into steps', (N, p, id, w) => { let q = p; const made = []; for (const n of M.index(p).pats.get(id).notes.filter(n => w.has(n.i))) { const k = Math.min(Math.round(n.l / step), 64); if (k < 2) { made.push(n.i); continue; } const r = N.chop(q, id, new Set([n.i]), k); q = r[0]; made.push(...r[1]); } return [q, made]; }, 'These notes are no longer than a step'),
      P: () => { app.shell.go('notes'); this.pencil(true); }, B: () => { app.shell.go('notes'); this.pencil(true); }, E: () => this.pencil(false), D: () => { if (in_) { this.pencil(true); say('With the pencil, a right click deletes a note'); } else say(keyed('To delete a block, select it and press Del')); },
      T: () => S.panel === 'song' && some ? act.blocks.mute() : say(in_ ? 'Single notes cannot be muted here. A right click with the pencil deletes them' : 'Select a block to mute it'), C: () => S.panel === 'song' ? act.blocks.split() : say(keyed('To cut notes in two, press Alt U')), S: () => in_ && app.tune?.slide ? app.tune.slide() : say('To cut a block at the playhead, press C. Slides are in the notes'),
    };
  }
  key(e) {
    const c = named(e), alone = /^[A-Z]$/.test(c), alt = /^Alt (Shift )?[A-Z]$/.test(c), { app } = this; if (!app.project || Object.values(app.views).some(v => v.drag)) return false;
    if (c === 'Ctrl S') { if (!e.repeat) say(app.state.trouble ? app.state.news || app.state.save : 'Already saved. The studio keeps every change by itself.', null, 5000); return true; }
    if (MAC && PLACES[c]) { if (!e.repeat) this.map[PLACES[c]](); return true; }
    const comparing = app.takes?.open || app.takes?.directions?.two, theirs = c === 'B' && comparing || c === 'C' && app.takes?.open || c === 'S' && !/^(song|notes)$/.test(app.state.panel); if (this.fl && !theirs) { const fn = this.map[c]; if (fn) { if (!e.repeat || /Arrow/.test(c)) fn(); return true; } }
    if (!this.fl) { if (SIGNS.has(c)) { this.offer(c); return /^F\d|^Ctrl/.test(c) ? true : alt; } if (c === 'T' && app.state.panel === 'notes') { if (++this.ts > 1) this.offer(); return true; } }
    return alt || (alone && c === 'T' && app.state.panel === 'notes');   // a key with Alt that nobody has listed must not do what the letter alone does
  }
  /** every key, here and there */
  list() {
    const box = document.createElement('div'), t = document.createElement('table'), b = document.createElement('button'), word = k => esc(keyed(k)); t.className = 'keys-table'; t.innerHTML = `<thead><tr><th>What</th><th>Here</th><th>In FL Studio</th></tr></thead><tbody>${TABLE.map(([what, here, there]) => `<tr><td>${esc(what)}</td><td>${word(here)}</td><td>${word(there)}</td></tr>`).join('')}</tbody>`;
    const draw = () => { b.textContent = this.fl ? 'Switch the FL keys off' : 'My hands know FL Studio'; b.setAttribute('aria-pressed', String(this.fl)); t.classList.toggle('fl', this.fl); }; b.type = 'button'; b.onclick = () => { this.set(!this.fl); draw(); }; draw();
    const p = document.createElement('p'); p.textContent = 'With FL Studio keys on, the third column works as well, and goes first where the two differ. A combination that is not listed never changes the song.'; const l = document.createElement('ul'); l.className = 'keys-other'; l.append(...OTHER.map(x => { const li = document.createElement('li'); li.innerHTML = keyed(x); return li; })); const h = document.createElement('h3'); h.textContent = 'Not quite as in FL Studio'; box.append(p, b, h, l, t); dialog('All keys', box, [], { light: true });
  }
}
