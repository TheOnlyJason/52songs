// Every command of the studio, one function each. Buttons, menus, keys and the canvases all go through these.
import * as M from './model.js';
import { barOf, gridBeats, snapDown, snapTo, stepInKey } from './theory.js';

export function actions(app) {
  const s = () => app.state, p = () => app.project, x = () => app.index, n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
  const some = () => { if (s().sel.size) return [...s().sel]; app.say('Select a block first'); return null; };
  const loop = () => { const q = x().pats.get(s().pattern); if (!q) app.say('Open a loop first'); return q; };
  /** the selected notes, or all notes of the open loop */
  const picked = q => s().notes.size ? [...s().notes] : q.notes.map(m => m.i);
  let blocksCopied = null, notesCopied = null;

  const blocks = {
    move(dt) { const ids = some(); if (ids) app.edit(ids.length > 1 ? 'move blocks' : 'move block', q => M.moveClips(q, ids, dt), { merge: `mv${ids}` }); },
    nudge(dir) { blocks.move(dir * (gridBeats(p(), s().snap) || 0.25)); },
    pitch(d) { const ids = some(); if (ids && app.edit(`pitch ${M.step(d)}`, q => M.transposeClips(q, ids, d), { merge: `tr${ids}` })) app.hear?.(); },
    setPitch(v) { const ids = some(); if (ids) app.edit('pitch', q => M.setClips(q, ids, { tr: v })); },
    level(g) { const ids = some(); if (ids) app.edit('block level', q => M.setClips(q, ids, c => { const { g: _, ...rest } = c; return Math.abs(g - 1) < 0.005 ? rest : { ...rest, g }; }), { merge: `g${ids}` }); },
    mute() { const ids = some(); if (!ids) return; const on = ids.some(i => !x().clips.get(i).mute); app.edit(on ? 'mute block' : 'unmute block', q => M.setClips(q, ids, { mute: on })); },
    remove() { const ids = some(); if (ids && app.edit(`delete ${n(ids.length, 'block')}`, q => M.removeClips(q, ids))) app.say(`${n(ids.length, 'block')} deleted`, { label: 'Undo', run: () => app.undo() }); },
    /** copies right behind the selection, or `dt` beats away */
    duplicate(dt) { const ids = some(); if (!ids) return; let made; if (app.edit(`duplicate ${n(ids.length, 'block')}`, q => { const [r, m] = M.duplicateClips(q, ids, dt ?? M.spanOf(q, ids)); made = m; return r; })) { app.select(made); app.views.song?.show?.(made); } },
    split(at) { const ids = some(); if (!ids) return; const b = at ?? app.player.position; let made = []; app.edit('split block', q => { const [r, m] = M.splitClips(q, ids, b); made = m; return r; }); if (made.length) app.select([...ids, ...made], made[0]); else app.say('Put the playhead inside the block to split it there'); },
    own() { const ids = some(); if (!ids) return; if (app.edit('own copy of the loop', q => M.uniqueClips(q, ids))) { app.select(ids, s().clip); app.say('This block now has its own loop'); } else if (!app.readOnly) app.say('This loop plays nowhere else'); },
    /** put another instrument on these blocks */
    instrument(track) { const ids = some(); if (ids && app.edit(`play on ${x().tracks.get(track).name}`, q => M.retrackClips(q, ids, track))) app.select(ids, s().clip); },
    copy() { const ids = some(); if (!ids) return false; const cs = ids.map(i => x().clips.get(i)), t0 = Math.floor(Math.min(...cs.map(c => c.t)) / p().bar + 1e-4) * p().bar; blocksCopied = { week: s().week, clips: cs.map(c => ({ ...c, t: c.t - t0 })) }; app.say(`${n(cs.length, 'block')} copied`); return true; },
    cut() { if (blocks.copy()) blocks.remove(); },
    paste(at) {
      if (!blocksCopied || blocksCopied.week !== s().week) return app.say('Nothing copied yet'); const t0 = snapDown(at ?? app.player.position, p().bar), ids = [];
      if (app.edit(`paste ${n(blocksCopied.clips.length, 'block')}`, q => { let r = q; for (const c of blocksCopied.clips) { if (!M.index(r).pats.has(c.p)) continue; const { id, p: pat, t, ...rest } = c; const [m, made] = M.addClip(r, pat, t0 + t, rest); r = m; ids.push(made); } return r; })) { app.select(ids); app.views.song?.show?.(ids); }
    },
    get canPaste() { return Boolean(blocksCopied && blocksCopied.week === s().week); },
    all() { app.select(p().clips.map(c => c.id), s().clip); },
    same() { const ids = some(); if (ids) { const ps = new Set(ids.map(i => x().clips.get(i).p)); app.select(p().clips.filter(c => ps.has(c.p)).map(c => c.id), s().clip); } },
    track(id) { const cs = x().lanes.get(id) || []; app.select(cs.map(c => c.id), cs.find(c => c.id === s().clip)?.id ?? cs[0]?.id); },
    /** place an existing loop, or a new empty one, on the timeline */
    place(pattern, t) { let made; if (app.edit('add block', q => { const [r, id] = M.addClip(q, pattern, t); made = id; return r; })) app.select([made]); },
    create(track, t) { let made; if (app.edit('new loop', q => { const [r, pat] = M.addPattern(q, track, p().bar >= 4 ? p().bar : p().bar * 2), [u, id] = M.addClip(r, pat, t); made = id; return u; })) { app.select([made]); app.say('New loop: draw its notes below'); } },
    open(id) { app.select([id], id); app.set({ panel: 'notes' }); app.views.notes?.show?.(); },
  };

  const notes = {
    move(dt, dn = 0) { const q = loop(); if (q) app.edit('move notes', r => M.moveNotes(r, q.id, picked(q), dt, dn), { merge: `nm${q.id}` }); },
    nudge(dir) { notes.move(dir * (gridBeats(p(), s().rsnap) || 0.05)); },
    /** up or down: semitones, or scale steps when the key lock is on; whole octaves always as they are; drum hits by semitone */
    pitch(d) {
      const q = loop(); if (!q) return; const drums = x().tracks.get(q.track).kind === 'drums', ids = picked(q), key = app.key, stay = s().lock && !drums && Math.abs(d) < 12;
      if (app.edit(`pitch ${stay ? `${Math.abs(d)} scale step${Math.abs(d) > 1 ? 's' : ''} ${d < 0 ? 'down' : 'up'}` : M.step(d)}`, r => M.pitchNotes(r, q.id, ids, v => stay ? stepInKey(v, d, key) : v + d), { merge: `np${q.id}` })) app.hear?.();
    },
    row(d) { const q = loop(); if (q) app.edit('move hits', r => M.rowNotes(r, q.id, picked(q), d)); },
    lengthen(d) { const q = loop(); if (q) app.edit('note length', r => M.resizeNotes(r, q.id, picked(q), d), { merge: `nl${q.id}` }); },
    velocity(f) { const q = loop(); if (q) app.edit('note level', r => M.velocity(r, q.id, picked(q), v => v * f), { merge: `nv${q.id}` }); },
    remove() { const q = loop(); if (!q) return; if (!s().notes.size) return app.say('Select notes first'); const k = s().notes.size; if (app.edit(`delete ${n(k, 'note')}`, r => M.removeNotes(r, q.id, s().notes))) app.say(`${n(k, 'note')} deleted`, { label: 'Undo', run: () => app.undo() }); },
    duplicate() { const q = loop(); if (!q || !s().notes.size) return app.say('Select notes first'); const g = gridBeats(p(), s().rsnap) || 0.25, own = q.notes.filter(m => s().notes.has(m.i)), a = Math.min(...own.map(m => m.t)), b = Math.max(...own.map(m => m.t + Math.min(m.l, g * 4))), dt = Math.max(Math.ceil((b - a) / g - 1e-3) * g, g); let made; if (app.edit('duplicate notes', r => { const [u, m] = M.duplicateNotes(r, q.id, s().notes, dt); made = m; return m.length ? u : r; })) app.set({ notes: new Set(made) }); else app.say('No room behind them: make the loop longer first'); },
    copy() { const q = loop(); if (!q || !s().notes.size) { app.say('Select notes first'); return false; } notesCopied = { track: q.track, week: s().week, notes: q.notes.filter(m => s().notes.has(m.i)) }; app.say(`${n(notesCopied.notes.length, 'note')} copied`); return true; },
    cut() { if (notes.copy()) notes.remove(); },
    paste(at) {
      const q = loop(); if (!q) return; if (!notesCopied || notesCopied.week !== s().week) return app.say('No notes copied yet'); const same = notesCopied.track === q.track, a = x().tracks.get(notesCopied.track).kind, b = x().tracks.get(q.track).kind; if (a !== b) return app.say('Drum hits and notes cannot be mixed');
      const c = x().clips.get(s().clip), t0 = at ?? (c && app.player.position > c.t && app.player.position < c.t + c.len ? snapTo((app.player.position - c.t + (c.off || 0)) % q.len, gridBeats(p(), s().rsnap)) : 0), list = same ? notesCopied.notes : notesCopied.notes.map(({ x: _, b: __, ...m }) => m); let made;
      if (app.edit('paste notes', r => { const [u, m] = M.pasteNotes(r, q.id, list, t0); made = m; return u; })) app.set({ notes: new Set(made) });
    },
    get canPaste() { return Boolean(notesCopied && notesCopied.week === s().week); },
    /** move note starts onto the grid */
    straighten() { const q = loop(), g = q && (gridBeats(p(), s().rsnap) || gridBeats(p(), '16')); if (!q) return; const own = new Set(picked(q)); app.edit('straighten timing', r => { const notes = q.notes.map(m => own.has(m.i) ? { ...m, t: M.round(Math.min(snapTo(m.t, g), snapDown(q.len - 1e-3, g))) } : m); return notes.some((m, i) => Math.abs(m.t - q.notes[i].t) > 1e-4) ? M.setNotes(r, q.id, notes) : r; }) || app.say('The notes are already on the grid'); },
    all() { const q = loop(); if (q) app.set({ notes: new Set(q.notes.map(m => m.i)) }); },
    none() { app.set({ notes: new Set() }); },
    rename(name) { const q = loop(), v = name.trim(); if (q && v && v !== q.name) app.edit('rename loop', r => M.setPattern(r, q.id, { name: v.slice(0, 80) })); },
    length(beats) { const q = loop(); if (q) app.edit('loop length', r => M.setPatternLength(r, q.id, beats), { merge: `pl${q.id}` }); },
  };

  const tracks = {
    mute(id) { const t = x().tracks.get(id); app.edit(`${t.mute ? 'unmute' : 'mute'} ${t.name}`, q => M.setTrack(q, id, { mute: !t.mute })); },
    /** solo one track; with `add`, together with the others already on solo */
    solo(id, add) { const t = x().tracks.get(id), on = !t.solo; app.edit(on ? `solo ${t.name}` : 'solo off', q => ({ ...q, tracks: q.tracks.map(u => u.id === id ? { ...u, solo: on } : add || !u.solo ? u : { ...u, solo: false }) })); },
    volume(id, v) { app.edit(`${x().tracks.get(id).name} volume`, q => M.setTrack(q, id, { vol: M.round(v) }), { merge: `vol${id}` }); },
    pitch(id, d) { const t = x().tracks.get(id); app.edit(`${t.name} ${M.step(d)}`, q => M.setTrack(q, id, { tr: (t.tr || 0) + d }), { merge: `ttr${id}` }); },
  };

  const sections = {
    /** repeat this section while playing; again: off */
    loop(i) { const c = p().sections[i], r = s().loop, on = s().looping && r && r[0] === c.t && r[1] === c.t + c.len; if (on) return app.set({ looping: false }); app.set({ loop: [c.t, c.t + c.len], looping: true, mode: 'song' }); if (!app.player.playing) app.player.seek(c.t); app.say(`${c.name} repeats`); },
    repeat(i) { const c = p().sections[i]; if (app.edit(`repeat ${c.name}`, q => M.repeatSection(q, i))) app.say(`${c.name} now plays twice`, { label: 'Undo', run: () => app.undo() }); },
    remove(i) { const c = p().sections[i]; if (p().sections.length < 2) return app.say('A song needs at least one section'); if (app.edit(`remove ${c.name}`, q => M.removeSection(q, i))) app.say(`${c.name} removed`, { label: 'Undo', run: () => app.undo() }); },
    move(i, dir) { const c = p().sections[i]; if (app.edit(`move ${c.name}`, q => M.moveSection(q, i, dir))) app.say(`${c.name} starts at bar ${barOf(p().sections[i + dir].t, p())} now`); },
  };

  const song = {
    tempo(bpm) { const v = Math.round(Math.min(Math.max(bpm, 40), 260) * 10) / 10; if (Number.isFinite(v) && v !== p().bpm) app.edit('tempo', q => M.setSong(q, { bpm: v }), { merge: 'bpm' }); },
    reset() { if (app.edit('back to the original', () => app.model.original)) app.say('Everything is back to the original', { label: 'Undo', run: () => app.undo() }); },
    async play() { const v = app.player; if (v.playing) return v.pause(); try { await v.play(); } catch { /* the status line tells */ } },
    stop() { app.player.stop(); },
    toStart() { app.player.seek(app.state.mode === 'loop' ? 0 : app.state.looping && app.state.loop ? app.state.loop[0] : 0); },
    repeat() { if (!s().loop) { const c = x().clips.get(s().clip), sec = p().sections.find(q => c ? c.t >= q.t && c.t < q.t + q.len : app.player.position >= q.t && app.player.position < q.t + q.len) || p().sections[0]; app.set({ loop: [sec.t, sec.t + sec.len], looping: true, mode: 'song' }); } else app.set({ looping: !s().looping, ...(s().looping ? {} : { mode: 'song' }) }); },
  };
  return { blocks, notes, tracks, sections, song };
}
