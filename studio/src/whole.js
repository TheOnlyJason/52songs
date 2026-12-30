import { HAND } from './hand.js';
import { isOwn } from './model.js';
import { clock } from './theory.js';
import { say } from './ui.js';

const upright = matchMedia(HAND);
/** after a great moment (a song begun, kept, built, opened) one stands before the song, not before a grid: all of it in sight, its start under the playhead, and one sentence that says what is there */
export function whole(app, { first = '', quiet = false } = {}) {
  const { player } = app, p = app.project; if (!p) return; app.set({ panel: 'song', mode: 'song', sel: new Set() }); app.sheet?.clear(); if (!player.playing) player.seek(0);
  if (!upright.matches && app.state.desk === 'notes' && !app.index.pats.get(app.state.pattern)?.notes.length) { const c = p.clips.find(k => app.index.tracks.get(app.index.pats.get(k.p).track).role === 'lead') || p.clips[0]; if (c) app.select([], c.id); }
  requestAnimationFrame(() => { const v = app.views.song; v.fit(); const sees = (v.W - v.gutter) / (v.whole * v.zx); if (sees > 1.3 || !upright.matches && sees < 1) v.zoomTo(0, v.whole); v.scroll.scrollTop = 0; if (!player.playing) v.scroll.scrollLeft = 0; });
  if (!quiet) setTimeout(() => { if (app.project?.week === p.week) say(first || `Your song is there, from beginning to end: ${clock(app.project.length, app.project)}`, player.playing ? null : { label: 'Play', run: () => { app.ghost?.next?.skipped.add('play'); app.do.song.to(0, true); } }, 9000); }, 60);   // after what the step itself says
}
/** a loop that has become a song: by Next, the Arranger or Claude */
export function watch(app) {
  app.whole = o => whole(app, o); app.upright = () => upright.matches; app.model.on(({ kind, prev }) => { const p = app.project; if (kind === 'edit' && prev && p.sections.length >= 4 && prev.sections.length < 4 && p.length >= prev.length * 1.5) queueMicrotask(() => whole(app));
    if (kind === 'undo' && prev && prev.sections.length >= 4 && p.sections.length === 1 && isOwn(p.week)) queueMicrotask(() => { app.set({ loop: [0, p.length, p.sections[0].name], looping: true }); whole(app, { quiet: true }); }); });   // a loop again: it goes round, as it did before
}
