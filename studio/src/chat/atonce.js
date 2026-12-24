import { index } from '../model.js';
import { aim } from './digest.js';
import { carried } from './deed.js';
import { understood } from './plain.js';
import { fitChords } from './fit.js';
import { named } from './named.js';
import { press, pressed } from './press.js';

/** the same song with a sound worked out anew: a dropped loop or a tuned voice after a change of tempo or key */
export function onlySounds(a, b) {
  if (!a || !b || a === b || a.samples === b.samples || ['clips', 'patterns', 'sections', 'bpm', 'key', 'mix', 'groups'].some(k => a[k] !== b[k])) return false; const made = (x, y) => Object.keys(x.samples).every(k => x.samples[k] === y.samples[k] || x.samples[k].of); if (Object.keys(a.samples).length !== Object.keys(b.samples).length || !made(a, b) || !made(b, a)) return false;   // the new sound has a name of its own
  const bare = ({ voices, ...t }) => JSON.stringify(t); return a.tracks === b.tracks || (a.tracks.length === b.tracks.length && a.tracks.every((t, i) => t === b.tracks[i] || bare(t) === bare(b.tracks[i])));   // the level of the new sound stands in the voices
}

/** what is meant with "this", as the recogniser and the one who carries out need it */
export function meantBy(app, about = null) {
  const p = app.project, s = app.state, a = aim(p, { about, notes: [...s.notes], pattern: s.pattern, clip: s.clip, sel: [...s.sel], loop: s.loop?.[2] ? null : s.loop, spot: null }), start = a.spans[0]?.[0] ?? 0;
  if (a.kind === 'notes') return { a, start, sel: { kind: 'notes', tracks: a.tracks, pattern: s.pattern, notes: [...s.notes] } }; if (a.kind === 'blocks') return { a, start, sel: { kind: 'blocks', tracks: a.tracks, ids: [...s.sel] } }; if (a.kind === 'track') return { a, start, sel: { kind: 'track', tracks: a.tracks } };
  if (a.kind !== 'section' && a.kind !== 'marked') return { a, start, sel: {} }; const [f, t] = a.spans[0], whole = p.sections.find(x => Math.abs(x.t - f) < 1e-3 && Math.abs(x.t + x.len - t) < 1e-3);
  return { a, start, sel: whole ? { kind: 'section', section: whole.name } : { kind: 'marked', bars: `${Math.floor(f / p.bar + 1e-3) + 1}-${Math.max(Math.ceil(t / p.bar - 1e-3), 1)}` } };
}

/** carries out a simple wish without Claude: {said, changed?}, or null when it is not simple or not certain */
export function atOnce(app, words, { a, sel, start }) {
  const take = app.takes?.open; if (take && /^\W*(?:ok(?:ay)?|yes|yeah)?\W*(?:i(?:'ll)? )?keep (?:it|this|that)(?: one)?\W*$/i.test(words)) { app.takes.keep(); return { said: 'Kept' }; }
  const older = app.takes?.recall?.(words); if (older) { if (!older.project) return { said: older.said }; if (app.readOnly) return { said: 'This is the original. Switch to My version to change it.' }; return app.takes.propose({ tool: 'chat', title: older.title, back: true, versions: [{ title: older.title, project: older.project }] }) ? { said: `${(older.lines || [older.title]).join('; ')}.` } : { said: 'The song is like that already.' }; }
  const style = app.feed?.meant?.(words, a); if (style) return typeof style === 'string' ? { said: style } : style;
  // the click of the metronome is not the instrument that is called "Stick click"
  const clicks = /\b(?:click(?:ing)?|metronome|ticking)\b/i.test(words) && !/\bstick\b/i.test(words) && !app.project.tracks.some(t => /^(?:click|metronome)$/i.test(t.name)), it = clicks ? null : understood(app.project, words, { sel, sounds: app.sounds?.library?.() || [] }); if (!it) return pressed(app, named(app.project, words, { sel }), words, sel.kind && a?.spans.length ? [a.spans[0][0], a.spans.at(-1)[1]] : null); const v = app.player;
  if (it.act === 'undo') { if (take && take.shown < 0) { app.takes.takeBack(); return { said: `Taken back: ${take.title}` }; } const l = app.back('undo'); return { said: l ? `Undone: ${l}` : 'Nothing to undo' }; }
  if (it.act === 'redo') { const l = app.back('redo'); return { said: l ? `Redone: ${l}` : 'Nothing to redo' }; }
  if (it.act === 'stop') return press(app, { name: 'stop' });
  if (it.act === 'play') {
    if (it.where === 'song' && !it.begin) { if (!v.playing) app.do.song.play(); return { said: 'Playing' }; }
    const last = Math.round(app.length / app.project.bar), bar = it.where.bars && parseInt(it.where.bars, 10); if (bar !== undefined && (bar < 1 || bar > last)) return { said: `The song has bars 1 to ${last}` };
    const at = it.where === 'song' ? 0 : it.where === 'selection' ? start : it.where.bars ? (parseInt(it.where.bars, 10) - 1) * app.project.bar : app.project.sections.find(s => s.name === it.where).t; app.do.song.to(at, true); return { said: `Playing from bar ${Math.floor(at / app.project.bar + 1e-3) + 1}` };
  }
  if (app.readOnly) return { said: 'This is the original. Switch to My version to change it.' };
  if (it.act === 'chords') return { said: 'Listening to what you sang…', later: fitChords(app, { ids: sel.ids, of: it.of }).catch(e => { console.warn('chords:', e); return 'That did not work. Try again, or load the page again.'; }) };
  let done; try { done = carried(app.project, it, sel); } catch (e) { console.warn('at once:', e); return null; } if (!done) return null; if (!done.project) return { said: done.said };
  if (!app.edit(it.act === 'remove' && /blocks|notes/.test(sel.kind) && it.what === 'selection' ? `delete (${done.text})` : done.text, () => done.project, { quiet: true })) return null; if (it.act === 'pitch' || it.act === 'sound') app.hear?.(); return { said: done.text, changed: app.model.project };
}

/** short ways to say the usual things about what is selected: also for those who cannot or do not want to type */
export function usual(app, { a, sel }) {
  const x = index(app.project), drums = sel.tracks?.length && sel.tracks.every(id => x.tracks.get(id).kind !== 'notes');
  if (sel.kind === 'notes') return ['Louder', 'Quieter', ...(drums ? [] : ['Octave up', 'Octave down']), 'Remove']; if (sel.kind === 'blocks' && sel.tracks.every(id => x.tracks.get(id).kind === 'audio' && x.tracks.get(id).role !== 'drums')) return ['Louder', 'Quieter', 'Mute', 'Make the chords fit my voice', 'Remove']; if (sel.kind === 'blocks') return ['Louder', 'Quieter', ...(drums ? [] : ['Octave up']), 'Mute', 'Repeat', 'Remove'];
  if (sel.kind === 'track') return ['Louder', 'Quieter', 'More reverb', 'Less reverb', 'Solo this', 'Mute']; if (sel.kind === 'section') return ['Play this', 'Louder', 'Quieter', 'Repeat', 'Remove']; if (sel.kind) return ['Play this', 'Louder', 'Quieter'];
  return ['A bit faster', 'A bit slower', 'Everything up a semitone', 'Undo'];
}
