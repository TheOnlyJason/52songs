// Every command of the studio, one function each. Buttons, menus, keys and the canvases all go through these.
import * as M from './model.js';
import { heardAgain } from './sing/lines.js';
import { inKey, notesFor, parcel, pieceOf, unpackIn } from './sounds/bag.js';
import { barBeat, barOf, gridBeats, noteName, snapDown, snapTo, stepInKey } from './theory.js';

export function actions(app) {
  const s = () => app.state, p = () => app.project, x = () => app.index, n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
  const some = () => { if (s().sel.size) return [...s().sel]; app.say('Select a block first'); return null; }, noted = (k, q) => `${k}${q.id} ${[...s().notes].sort()}`;   // steps of the same kind on the same notes are one step to undo
  const loop = () => { const q = x().pats.get(s().pattern); if (!q) app.say('Open a loop first'); else if (x().tracks.get(q.track).kind === 'audio') return void app.say('This is a recording: it has no notes'); return q; };
  /** the selected notes, or all notes of the open loop */
  const picked = q => s().notes.size ? [...s().notes] : q.notes.map(m => m.i);
  let blocksCopied = null, notesCopied = null;
  // what is copied goes along to the next song, another window and the next visit
  let held = null; const HAND = '52songs-studio/copied', hand = (kind, what) => {
    if (what) { held = { at: Date.now(), kind, week: s().week, ...what() }; try { localStorage.removeItem(HAND); const text = JSON.stringify(held); if (text.length < 1e6) localStorage.setItem(HAND, text); } catch { /* then only this window has it */ } return null; }
    let o = null; try { o = JSON.parse(localStorage.getItem(HAND) || 'null'); } catch { /* storage is closed, or damaged */ } if (!o || !(o.at > (held?.at || 0))) o = held || o; return o?.kind === kind ? o : null;
  };
  const safe = fn => q => { const r = fn(q); M.checked(JSON.parse(JSON.stringify(M.pack(r)))); return r; }; const undo = { label: 'Undo', now: true, run: () => app.undo() };
  /** what a screen reader hears after a change by key or button */
  const tellBlocks = () => { const c = x().clips.get(s().clip); if (!c || !s().sel.size) return; app.announce(`${s().sel.size > 1 ? `${s().sel.size} blocks, first ` : ''}${x().pats.get(c.p).name}: bar ${barBeat(c.t, p())}, ${app.views.song?.words?.(c.len)}${c.tr ? `, ${M.step(c.tr)}` : ''}${c.mute ? ', muted' : ''}`); };
  const tellNotes = () => { if (app.views.notes) app.views.notes.drawn = null;   // whoever moves what was drawn has chosen it
    const q = x().pats.get(s().pattern), ids = q && picked(q), m = q?.notes.find(k => k.i === ids[0]); if (!m) return; const t = x().tracks.get(q.track), c = x().clips.get(s().clip), up = (c?.tr || 0) + (t.tr || 0), base = c ? c.t - (c.off || 0) : 0;
    app.announce(`${ids.length > 1 ? `${ids.length} notes, first ` : ''}${t.kind === 'drums' ? t.rows[M.rowOf(t, m)] : noteName(m.n + up, app.key)}, ${barBeat(base + m.t, p())}, ${n(+m.l.toFixed(2), 'beat')}, level ${Math.round((m.v ?? 1) * 100)} %`);
  };
  // loops as they were when they were opened, the open one last: a change to a loop that plays in several places can be kept to one of them
  let seen = []; const places = id => x().uses.get(id)?.length || 0;
  const first = () => {
    const m = app.model, id = s().pattern, week = s().week; while (seen.length && seen.at(-1).depth > m.depth) seen.pop(); const f = seen.at(-1); if (f && f.id === id && f.week === week) return f;
    if (f?.depth === m.depth) seen.pop(); seen.push({ id, week, project: m.project, depth: m.depth, told: false }); if (seen.length > 60) seen.shift(); return seen.at(-1);
  };
  const below = ids => M.beneath(p(), ids).map(c => c.id), way = d => d < 0 ? 'down' : 'up';
  app.on(() => first());
  app.model.on(ch => {
    if (ch.kind === 'load' || ch.kind === 'replace') { seen = []; return; } if (ch.whole || ch.quiet) { seen = []; return void first(); } const f = seen.at(-1); if (ch.kind !== 'edit' || !f?.id || f.told || /^(delete|paste)/.test(ch.label)) return; const a = M.index(ch.prev).pats.get(f.id), b = x().pats.get(f.id), k = places(f.id), clip = s().clip;
    if (a && b && (a.notes !== b.notes || a.len !== b.len) && k > 1 && x().clips.get(clip)?.p === f.id) { f.told = true; app.say(`Changed in all ${k} places where this loop plays`, { label: 'Only here', run: () => blocks.only(f, clip) }); }
  });

  /** the song after these blocks were moved or deleted: the bars that they themselves had added at the end when they were put there go again */
  const tight = (q, ids) => {
    const own = new Set(ids), { past } = app.model; let after = p(), least = after.length; for (let k = past.length - 1; k >= 0; k--) { const before = past[k].project; if (before.week !== after.week || before.bar !== after.bar || before.sections.length !== after.sections.length || before.length > after.length) break; if (before.length < after.length) { const beyond = after.clips.filter(c => c.t + c.len > before.length + 0.25); if (!beyond.length || beyond.some(c => !own.has(c.id))) break; least = before.length; } after = before; }
    return least < q.length ? M.trimmed(q, least) : q;
  };
  const blocks = {
    tight,
    move(dt) { const ids = some(); if (!ids) return; const under = below(ids); if (app.edit(ids.length > 1 ? 'move blocks' : 'move block', q => tight(M.moveClips(q, ids, dt), ids), { merge: `mv${ids}` })) { blocks.landed(ids, under); app.views.song?.show?.(ids); tellBlocks(); } },
    /** left or right by one step of the grid (one beat when it follows the zoom), or by whole bars */
    nudge(dir, big) { blocks.move(dir * (big ? p().bar : s().snap === 'auto' ? 1 : gridBeats(p(), s().snap) || 0.25)); },
    /** these blocks were put here. If they now lie on top of others (those in `was` they lay on before), both are heard: say so, and offer to take away what is covered */
    landed(ids, was = []) {
      const n = below(ids).filter(id => !was.includes(id)).length; if (!n) return false;
      app.say(`Plays together with ${n > 1 ? `${n} blocks that were` : 'a block that was'} already here`, { label: n > 1 ? 'Replace them' : 'Replace it', now: true, run: () => { if (app.edit('replace what was here', q => M.clearBeneath(q, ids))) app.select(ids, s().clip); } }); return true;
    },
    /** longer or shorter by whole bars, by key */
    lengthen(dir) { const ids = some(); if (!ids) return; const under = below(ids), by = dir * (s().snap === 'auto' ? p().bar : gridBeats(p(), s().snap) || 1); if (app.edit('block length', q => ids.reduce((r, i) => { const c = M.index(r).clips.get(i); return c.len + by < 0.2 ? r : M.resizeClip(r, i, 'r', c.t + c.len + by); }, q), { merge: `ln${ids}` })) { blocks.landed(ids, under); tellBlocks(); } },
    pitch(d) { const all = some(), ids = all && all.filter(id => M.trackOf(p(), id).kind !== 'audio'); if (all && !ids.length) return app.tune?.move && new Set(all.map(id => M.patternOf(p(), id).id)).size === 1 ? void app.tune.move(all[0], d) : app.say('Choose one recording to move its pitch'); if (ids && app.edit(`pitch ${way(d)}`, q => M.transposeClips(q, ids, d), { merge: `tr${way(d)}${ids}` })) { app.hear?.(); tellBlocks(); } },
    setPitch(v) { const ids = some(); if (ids) app.edit('pitch', q => M.setClips(q, ids, { tr: M.shift(0, v) })); },
    level(g) { const ids = some(); if (ids) app.edit('block level', q => M.setClips(q, ids, c => { const { g: _, ...rest } = c; return Math.abs(g - 1) < 0.005 ? rest : { ...rest, g }; }), { merge: `g${ids}` }); },
    mute() { const ids = some(); if (!ids) return; const on = ids.some(i => !x().clips.get(i).mute); if (app.edit(on ? 'mute block' : 'unmute block', q => M.setClips(q, ids, { mute: on }))) tellBlocks(); },
    remove() { const ids = some(); let woke = false; if (ids && app.edit(`delete ${n(ids.length, 'block')}`, q => { const r = heardAgain(q, ids); woke = r !== q; return tight(M.removeClips(r, ids), ids); })) app.say(`${n(ids.length, 'block')} deleted${woke ? '. The tune plays there again' : ''}`, undo); },
    /** copies right behind the selection, or `dt` beats away */
    duplicate(dt) { const ids = some(); if (!ids) return; let made; if (app.edit(`duplicate ${n(ids.length, 'block')}`, q => { const [r, m] = M.duplicateClips(q, ids, dt ?? M.spanOf(q, ids)); made = m; return r; })) { app.select(made); app.views.song?.show?.(made); blocks.landed(made); tellBlocks(); } },
    split(at) { const ids = some(); if (!ids) return; const b = at ?? app.spot ?? -1; let made = []; app.edit('split block', q => { const [r, m] = M.splitClips(q, ids, b); made = m; return r; }); if (made.length) app.select([...ids, ...made], made[0]); else app.say('Put the playhead inside the block to split it there'); },
    /** a copy of the loop for these blocks alone; from the note editor: for the block it shows */
    own(ids = some()) {
      if (!ids) return; const f = first(), changed = f.id && M.index(f.project).pats.get(f.id) !== x().pats.get(f.id);
      if (!app.edit('own copy of the loop', q => M.uniqueClips(q, ids))) return app.readOnly || app.say('This loop plays nowhere else'); app.select([...s().sel].some(i => ids.includes(i)) || !s().sel.size ? s().sel : ids, ids.includes(s().clip) ? s().clip : ids[0]);
      if (changed && places(f.id)) app.say('This block now has its own loop. Your changes so far are in the other places too.', { label: 'Take them back there', run: () => app.edit('other places back', q => M.restoreLoop(q, f.id, f.project)) }); else app.say('This block now has its own loop');
    },
    /** the changes made since loop f.id was opened stay in block `id` only */
    only(f, id) { if (x().clips.get(id)?.p === f.id && app.edit('change only this one', q => M.restoreLoop(M.uniqueClips(q, id), f.id, f.project))) { app.select([id], id); app.say('Only this block has the change'); } },
    /** put another instrument on these blocks */
    instrument(track) { const ids = some(); if (ids && app.edit(`play on ${x().tracks.get(track).name}`, q => M.retrackClips(q, ids, track))) { app.select(ids, s().clip); app.hear?.(); app.views.song?.revealRow?.(app.views.song.rowOfClip(ids[0])); if (!blocks.landed(ids)) app.say(`Now played by ${x().tracks.get(track).name}`, undo); } },
    copy() { const ids = some(); if (!ids) return false; const cs = ids.map(i => x().clips.get(i)), t0 = Math.floor(Math.min(...cs.map(c => c.t)) / p().bar + 1e-4) * p().bar; blocksCopied = { week: s().week, clips: cs.map(c => ({ ...M.keepRun(p(), c), t: c.t - t0 })) }; hand('blocks', () => ({ parcel: parcel(p(), cs.map(c => ({ ...M.keepRun(p(), c) }))) })); app.say(`${n(cs.length, 'block')} copied`); return true; },
    cut() { if (blocks.copy()) blocks.remove(); },
    paste(at) {
      const far = (!blocksCopied || blocksCopied.week !== s().week) && hand('blocks'); if (far) {
        const at0 = snapDown(at ?? app.spot ?? x().clips.get(s().clip)?.t ?? 0, p().bar); let ids, came, done; try { done = app.edit(`paste ${n(far.parcel.clips.length, 'block')} from another song`, safe(q => { let r; [r, ids, came] = unpackIn(q, far.parcel, at0); return r; })); } catch { return app.say('What was copied could not be read'); }
        if (done) { app.select(ids); app.views.song?.show?.(ids); const key = far.parcel.key !== p().key ? `, now in ${p().key}` : ''; app.say(`${n(ids.length, 'block')} pasted${key}${came.length ? `. ${came.length > 3 ? `${came.length} instruments` : came.join(' and ')} came along` : ''}`, undo); } return;
      }
      if (!blocksCopied || blocksCopied.week !== s().week) return app.say('Nothing copied yet'); const t0 = snapDown(at ?? app.spot ?? x().clips.get(s().clip)?.t ?? 0, p().bar), ids = [];
      if (app.edit(`paste ${n(blocksCopied.clips.length, 'block')}`, q => { let r = q; for (const c of blocksCopied.clips) { if (!M.index(r).pats.has(c.p)) continue; const { id, p: pat, t, ...rest } = c; const [m, made] = M.addClip(r, pat, t0 + t, rest); r = m; ids.push(made); } return r; })) { app.select(ids); app.views.song?.show?.(ids); blocks.landed(ids); tellBlocks(); }
    },
    get canPaste() { return Boolean((blocksCopied && blocksCopied.week === s().week) || hand('blocks')); },
    all() { app.select(p().clips.map(c => c.id), s().clip); },
    same() { const ids = some(); if (ids) { const ps = new Set(ids.map(i => x().clips.get(i).p)); app.select(p().clips.filter(c => ps.has(c.p)).map(c => c.id), s().clip); } },
    track(id) { const cs = x().lanes.get(id) || []; app.select(cs.map(c => c.id), cs.find(c => c.id === s().clip)?.id ?? cs[0]?.id); },
    /** place an existing loop, or a new empty one, on the timeline */
    place(pattern, t) { let made; if (app.edit('add block', q => { const [r, id] = M.addClip(q, pattern, t); made = id; return r; })) { app.select([made]); blocks.landed([made]); } },
    create(track, t) { let made; if (app.edit('new loop', q => { const [r, pat] = M.addPattern(q, track, p().bar >= 4 ? p().bar : p().bar * 2), [u, id] = M.addClip(r, pat, t); made = id; return u; })) { const roll = app.views.notes; app.select([made]); app.views.song?.show?.([made]); app.views.song?.revealRow?.(app.views.song.rowOfClip(made)); if (roll) { roll.auto = s().pattern; app.set({ draw: true, panel: 'notes' }); roll.show?.(); } if (!blocks.landed([made])) app.say('A new, empty loop: draw its notes with the pencil'); } },
    open(id) { app.select([id], id); if (M.trackOf(p(), id)?.kind === 'audio' && app.openAudio) return app.openAudio(id); app.set({ panel: 'notes' }); app.views.notes?.show?.(); },
  };

  // easily taken for a selected note; the message about the other places of a loop goes first
  const everything = () => { const f = first(); if (s().notes.size || f.all) return; if (places(f.id) > 1 && !f.second) { f.second = true; return; } f.all = true; app.say('No note is selected: all notes of the loop move', undo); };
  const uses = id => (x().uses.get(id) || []).map(c => c.id), round2 = v => Math.round(v * 100) / 100;
  const notes = {
    move(dt, dn = 0) { const q = loop(); if (q) app.edit('move notes', r => M.moveNotes(r, q.id, picked(q), dt, dn), { merge: noted('nm', q) }) && (tellNotes(), everything()); },
    /** by one step of the grid, or by a beat */
    nudge(dir, big) { notes.move(dir * (big ? 1 : gridBeats(p(), s().rsnap) || 0.05)); },
    tell: tellNotes,
    /** the project when this loop was opened: blocks that then showed it once follow its length */
    get before() { return first().project; },
    insert() { app.views.notes?.insert?.(); },
    /** up or down: semitones, or scale steps when the key lock is on; whole octaves always as they are; drum hits by semitone */
    pitch(d) {
      const q = loop(); if (!q) return; const t = x().tracks.get(q.track), drums = t.kind === 'drums', own = new Set(picked(q)), ids = q.notes.filter(m => own.has(m.i) && (!drums || M.tunable(t, m))).map(m => m.i), key = app.key; if (own.size && !ids.length) return app.say(own.size > 1 ? 'These sounds are noise: they have no pitch' : 'This sound is noise: it has no pitch'); const stay = s().lock && !drums && Math.abs(d) < 12, up = (x().clips.get(s().clip)?.tr || 0) + (t.tr || 0);   // the key counts for what is heard
      if (app.edit(`pitch ${way(d)}`, r => M.pitchNotes(r, q.id, ids, v => stay ? stepInKey(v + up, d, key) - up : v + d), { merge: noted(`np${way(d)}`, q) })) { app.hear?.(); tellNotes(); everything(); }
    },
    /** drum hits to the drum above or below */
    row(d) { const q = loop(); if (!q) return; if (!s().notes.size) return app.say('Select a hit first'); if (app.edit('move hits', r => M.rowNotes(r, q.id, [...s().notes], d), { merge: noted('nr', q) })) { app.hear?.(); tellNotes(); } },
    /** longer or shorter by one step of the grid */
    lengthen(dir) { const q = loop(), d = dir * (gridBeats(p(), s().rsnap) || gridBeats(p(), '16')); if (q) app.edit('note length', r => M.resizeNotes(r, q.id, picked(q), d), { merge: noted('nl', q) }) && tellNotes(); },
    velocity(f) { const q = loop(); if (q) app.edit('note level', r => M.velocity(r, q.id, picked(q), v => v * f), { merge: noted('nv', q) }) && tellNotes(); },
    remove() { const q = loop(); if (!q) return; if (!s().notes.size) return app.say('Select notes first'); const k = s().notes.size; if (app.edit(`delete ${n(k, 'note')}`, r => M.removeNotes(r, q.id, s().notes))) app.say(`${n(k, 'note')} deleted`, undo); },
    /** What was drawn last is selected, but nobody has chosen it: then, and with nothing selected, the whole loop is meant */
    get meant() { const q = loop(); return !s().notes.size || app.views.notes?.drawn === s().notes ? new Set(q?.notes.map(m => m.i)) : s().notes; },
    duplicate() {
      const q = loop(); if (!q) return; const which = notes.meant, whole = which !== s().notes; if (!which.size) return app.say('This loop is empty'); const grid = gridBeats(p(), s().rsnap) || 0.25, c = x().clips.get(s().clip), all = which.size === q.notes.length;
      if (c?.p === q.id && M.cutShort(p(), c.id) && (all || M.index(M.doubleNotes(p(), q.id, which, { grid })[0]).pats.get(q.id).len !== q.len)) {   // to make the loop longer would do nothing here and something in places nobody is looking at
        const under = below([c.id]); let made = []; if (!app.edit('duplicate notes', r => { const [u, id] = M.playedAlone(r, c.id), here = M.index(u).pats.get(id).notes.filter(m => which.has(m.i)).map(m => m.i), [v, m] = M.doubleNotes(u, id, here, { grid, before: u }); made = m; return m.length ? v : r; })) return app.readOnly || app.say('This block does not play these notes');
        const now = x().clips.get(c.id); app.select([...s().sel], c.id); app.set({ notes: new Set(made) }); app.views.notes?.seek?.(); if (!blocks.landed([c.id], under)) app.say(`What this block plays, once more. It is ${n(round2(now.len / p().bar), 'bar')} long now; the other places of the loop stay as they are`, undo, 7000); return;
      }
      const under = below(uses(q.id)); let made;
      if (!app.edit('duplicate notes', r => { const [u, m] = M.doubleNotes(r, q.id, which, { grid, before: notes.before }); made = m; return u; })) return app.readOnly || app.say('These notes stand there already'); app.set({ notes: new Set(made) }); app.views.notes?.seek?.();
      const { len } = x().pats.get(q.id); if (!blocks.landed(uses(q.id), under) && (len !== q.len || whole)) app.say(len !== q.len ? `${whole ? 'The whole loop, once more. It' : 'The loop'} is ${n(round2(len / p().bar), 'bar')} long now` : 'The whole loop, once more', undo);
    },
    copy(which = notes.meant) { const q = loop(); if (!q || !which.size) { app.say('Select notes first'); return false; } notesCopied = { track: q.track, week: s().week, slots: M.slotsOf(p(), q.id), notes: q.notes.filter(m => which.has(m.i)) }; hand('notes', () => ({ piece: { ...pieceOf(p(), q.track), loops: [] }, notes: notesCopied.notes.map(({ b, w, ...m }) => m) })); app.say(`${n(notesCopied.notes.length, 'note')} copied`); return true; },
    cut() { if (notes.copy(s().notes)) notes.remove(); },
    paste(at) {
      const q = loop(); if (!q) return; const far = (!notesCopied || notesCopied.week !== s().week) && hand('notes'); if (far && !(far.piece?.track?.kind && Array.isArray(far.notes) && far.notes.length)) return app.say('What was copied could not be read'); if (!far && (!notesCopied || notesCopied.week !== s().week)) return app.say('No notes copied yet'); const lot = far ? far.notes : notesCopied.notes, same = !far && notesCopied.track === q.track, a = far ? far.piece.track.kind : x().tracks.get(notesCopied.track).kind, b = x().tracks.get(q.track).kind; if (a !== b) return app.say('Drum hits and notes cannot be mixed');
      const g = gridBeats(p(), s().rsnap), c = x().clips.get(s().clip), base = c ? c.t - (c.off || 0) : 0, on = (snap, b) => Math.max(M.round(snap(base + b, g) - base), 0), here = app.within ?? 0, near = on(snapTo, here), t0 = at ?? (near < q.len - 1e-3 ? near : on(snapDown, Math.min(here, q.len - (g ? 1e-3 : 0.25)))); let made;   // on the song's grid, and never behind the end of the loop
      const last = t0 + Math.max(...lot.map(m => m.t)) - Math.min(...lot.map(m => m.t)), alone = c?.p === q.id && last > q.len - 1e-3 && M.cutShort(p(), c.id), under = below(alone ? [c.id] : uses(q.id)), put = r0 => { const [r1, to, off] = alone ? M.playedAlone(r0, c.id) : [r0, q.id, 0], from = ((t0 - off) % q.len + q.len) % q.len, r = M.roomFor(r1, to, last - t0 + from, alone ? r1 : notes.before); if (!far) return M.pasteNotes(r, to, notesCopied.notes, from, same ? notesCopied.slots : undefined); const [u, l] = far.piece.track.kind === 'drums' ? notesFor(r, q.track, far.piece, lot) : [r, inKey(far.piece, r.key, lot, M.index(r).tracks.get(q.track).tr || 0)]; return M.pasteNotes(u, to, l, from, far.piece.track.kind === 'drums' ? M.slotsOf(u, to) : undefined); };
      let done; try { done = app.edit('paste notes', (far ? safe : fn => fn)(r => { const [u, m] = put(r); made = m; return u; })); } catch { return app.say('What was copied could not be read'); } if (done) { if (alone) app.select([...s().sel], c.id); app.set({ notes: new Set(made) }); app.views.notes?.seek?.(); tellNotes(); const now = loop(), { len } = now; if (!blocks.landed(alone ? [c.id] : uses(now.id), under) && len !== q.len) app.say(`${n(made.length, 'note')} pasted. The loop is ${n(round2(len / p().bar), 'bar')} long now`, undo); }
    },
    get canPaste() { return Boolean((notesCopied && notesCopied.week === s().week) || hand('notes')); },
    /** move note starts onto the grid of the song. A note that leads into the next round, just before the loop's end, stays: the grid step it belongs to is outside */
    straighten(how) {
      const q = loop(), g = q && (gridBeats(p(), s().rsnap) || gridBeats(p(), '16')); if (!q) return; const own = new Set(picked(q)), c = x().clips.get(s().clip), base = c ? c.t - (c.off || 0) : 0, part = typeof how === 'number' ? how : 1, to = t => { const u = M.round(t + (snapTo(base + t, g) - base - t) * part); return u < 0 || (t < q.len && u > q.len - 1e-3) ? t : u; };
      const notes = q.notes.map(m => own.has(m.i) ? { ...m, t: to(m.t) } : m); app.edit('straighten timing', r => notes.some((m, i) => Math.abs(m.t - q.notes[i].t) > 1e-4) ? M.setNotes(r, q.id, notes) : r) ? tellNotes() : app.readOnly || app.say('The notes are already on the grid');
    },
    all() { const q = loop(); if (q) app.set({ notes: new Set(q.notes.map(m => m.i)) }); },
    none() { app.set({ notes: new Set() }); },
    rename(name) { const q = x().pats.get(s().pattern), v = name.trim(); if (q && v && v !== q.name) app.edit('rename loop', r => M.setPattern(r, q.id, { name: v.slice(0, 80) })); },
    length(beats) { const q = loop(); if (!q) return; const own = () => uses(q.id), under = below(own()), was = notes.before; if (app.edit('loop length', r => M.setPatternLength(r, q.id, beats, was), { merge: `pl${q.id}` })) blocks.landed(own(), under); },
  };

  const tracks = {
    mute(id) { const t = x().tracks.get(id); app.edit(`${t.mute ? 'unmute' : 'mute'} ${t.name}`, q => M.setTrack(q, id, { mute: !t.mute })); },
    /** solo one track; with `add`, together with the others already on solo */
    solo(id, add) { const t = x().tracks.get(id), on = !t.solo; app.edit(on ? `solo ${t.name}` : 'solo off', q => ({ ...q, tracks: q.tracks.map(u => u.id === id ? { ...u, solo: on } : add || !u.solo ? u : { ...u, solo: false }) })); },
    volume(id, v) { app.edit(`${x().tracks.get(id).name} volume`, q => M.setTrack(q, id, { vol: M.round(v) }), { merge: `vol${id}` }); },
    pitch(id, d) { const t = x().tracks.get(id); app.edit(`${t.name} pitch ${way(d)}`, q => M.setTrack(q, id, { tr: M.shift(t.tr, d) }), { merge: `ttr${way(d)}${id}` }); },
  };

  /** Claude's list of operations goes on calling the parts by the names it has read */
  const inOrder = (q, name) => M.isOwn(s().week) && !app.chat?.busy ? M.counted(q, name) : q, stillInOrder = (q, name) => M.isGiven(name) ? inOrder(q, name) : q;
  const sections = {
    /** hear this section over and over; again: off */
    loop(i) { const c = p().sections[i], r = s().loop; if (s().looping && r && r[0] === c.t && r[1] === c.t + c.len) { song.once(); return app.say('Repeat is off'); } song.over(c.t, c.t + c.len, c.name); },
    repeat(i) { const c = p().sections[i]; if (app.edit(`repeat ${c.name}`, q => inOrder(M.repeatSection(q, i), c.name))) app.say(`${c.name} has a copy right after it now`, undo); },
    remove(i) { const c = p().sections[i]; if (p().sections.length < 2) return app.say('A song needs at least one section'); if (app.edit(`remove ${c.name}`, q => stillInOrder(M.removeSection(q, i), c.name))) app.say(`${c.name} removed`, undo); },
    length(i, bars) {
      const c = p().sections[i], old = Math.round(c.len / p().bar * 100) / 100; if (!(bars >= 1) || bars === old || !app.edit(`length of ${c.name}`, q => M.resizeSection(q, i, bars))) return;
      const gone = bars < old && p().bar && Math.ceil(old) - bars; app.say(gone ? `${c.name} has ${n(bars, 'bar')} now. Its last ${gone > 1 ? `${gone} bars are` : 'bar is'} gone` : `${c.name} has ${n(bars, 'bar')} now. After bar ${old} it begins again`, undo);
    },
    move(i, dir) { const c = p().sections[i]; if (app.edit(`move ${c.name}`, q => stillInOrder(M.moveSection(q, i, dir), c.name))) app.say(`${p().sections[i + dir].name} starts at bar ${barOf(p().sections[i + dir].t, p())} now`, undo); },
  };

  const song = {
    tempo(bpm) { const v = Math.round(bpm * 10) / 10; if (!(v >= 40 && v <= 260)) return app.say('The tempo can be 40 to 260 beats per minute', null, 5000); if (v !== p().bpm) app.edit('tempo', q => M.setSong(q, { bpm: v }), { merge: 'bpm' }); },
    reset() { if (app.readOnly) return app.edit(); const kept = app.store?.shelve(); if (app.edit('back to the original', () => app.model.original, { whole: true })) app.say(`Everything is back to the original. ${kept ? 'Your version is kept: Export, Earlier versions.' : 'Undo brings your version back.'}`, undo); },
    async play() { const v = app.player; if (!p()) return app.retry?.(); if (v.sounding) return v.playing ? v.pause() : v.quit(); try { await v.play(); } catch { /* the status line tells */ } },
    /** play beats a..b over and over */
    over(a, b, name) { app.set({ loop: [a, b], looping: true, mode: 'song' }); if (!app.player.playing) { app.player.seek(a); app.player.play().catch(() => {}); } app.say(`${name} repeats`); },
    /** no longer over and over. A part that Repeat chose for itself (see there) is forgotten */
    once() { app.set({ looping: false, loop: s().loop?.[2] ? null : s().loop }); },
    /** the playhead to this place in the song, or play from there. Who points at a place outside the repeated part, or while only the open loop plays, wants to hear that place */
    to(beat, play) {
      const r = s().loop, own = s().looping ? r : null; if (app.player.loop !== own) app.player.setLoop(own);   // a sound or an idea that is being tried goes round by itself
      if (s().mode === 'loop') app.set({ mode: 'song' }); if (s().looping && r && (beat < r[0] - 1e-3 || beat >= r[1] - 1e-3)) { song.once(); app.say('Repeat is off'); }
      if (play) app.player.play(beat).catch(() => {}); else app.player.seek(beat);
    },
    /** the same for work that ends later than it was begun: not while somebody records or is on a stage of its own */
    later(beat, play) { if (!app.engaged) song.to(beat, play); },
    /** the playhead to the next bar or back to the one before */
    bar(dir) { const v = app.player, g = p().bar, b = app.elsewhere?.(v.position) ?? v.position, t = Math.max(dir > 0 ? snapDown(b + g, g) : snapDown(b - 0.01, g), 0); if (s().mode === 'loop') v.seek(Math.min(t, x().pats.get(s().pattern)?.len ?? t)); else { song.to(Math.min(t, app.length)); app.views.song?.reveal?.(v.rest); } app.announce(`bar ${barBeat(v.rest, p())}`); },
    stop() { const v = app.player; if (v.first && !v.playing) v.quit(); else v.stop(); },
    toStart() { app.player.seek(app.state.mode === 'loop' ? 0 : app.state.looping && app.state.loop ? app.state.loop[0] : 0); },
    /** the marked part over and over, or not. Nothing marked: the section where the playhead is; while only the open loop plays, that of the open block */
    repeat() {
      if (s().looping) return song.once(); if (s().loop) return app.set({ looping: true, mode: 'song' });
      const at = app.spot ?? x().clips.get(s().clip)?.t ?? 0, sec = p().sections.find(q => at >= q.t && at < q.t + q.len) || p().sections[0]; app.set({ loop: [sec.t, sec.t + sec.len, 'found'], looping: true, mode: 'song' });
    },
  };
  return { blocks, notes, tracks, sections, song };
}
