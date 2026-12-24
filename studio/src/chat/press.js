import { apply, places } from '../ops.js';
import { lengthOf } from '../model.js';
import { entries } from '../find.js';
import { rank } from '../names.js';
import { whereIs } from '../where.js';
import { gridOf, grids } from '../theory.js';
import { NAMES, THEIRS } from './named.js';

const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '', clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`, short = n => n.replace(/ \([^)]*\)$/, '');
const CHANGES = new Set(['fix voice', 'fix mix', 'finish sound', 'other takes', 'undo', 'redo']), LOCKED = 'This is the original. Switch to My version to change it.';
const EXPORTS = { mp3: 'MP3 file', wav: 'WAV file (zip)', stems: 'Every instrument as a WAV file (zip)', midi: 'MIDI, Sonic Pi and project files (zip)', project: 'Project file only' };
const LABEL = { 'record': 'Record', 'add sound file': 'Choose a sound file', 'open file': 'Open a project file', 'new song': 'New song', 'copy song': 'Copy this song', 'delete song': 'Delete this song', 'earlier versions': 'Earlier versions', 'fix voice': 'Fix the voice', 'fix mix': 'Fix the mix', 'finish sound': 'Finish the sound', 'other takes': 'Three other takes', 'check mix': 'Check the mix', 'undo': 'Undo', 'redo': 'Redo' };
export const labelOf = o => o.name === 'export' ? { mp3: 'Save as MP3', wav: 'Save as WAV', stems: 'Save every instrument', midi: 'Save MIDI and Sonic Pi', project: 'Save the project file' }[o.to] || 'Export' : LABEL[o.name] || `Open ${o.to || o.name}`;

const SHOWS = /^(?:Tool|Panel|Setting:(?:draw|lock|ghosts)|Trade:(?!quantize|meter|curve))/, at = (app, bars) => { if (!bars) return null; if (bars === 'selection') { const a = app.chat?.aim(); return a?.spans.length ? { from: a.spans[0][0], to: a.spans.at(-1)[1] } : null; } return places(app.project, bars)[0]; };
/** what opens something and changes nothing, by its own name or by what people call it */
function opens(app, text) { const best = rank(entries(app).filter(e => SHOWS.test(e.id) && e.run), text)[0]; return best && best.score >= 1.6 ? best : null; }
const recordings = app => { const { tracks, pats } = app.index, seen = new Set(); return app.project.clips.filter(c => { const q = pats.get(c.p), t = q && tracks.get(q.track); if (c.mute || !q?.notes.length || t?.kind !== 'audio' || t.mute || /drums|fx|perc/.test(t.role) || seen.has(q.id)) return false; seen.add(q.id); return true; }); };
const message = () => document.querySelector('#say.on')?.firstChild?.textContent?.trim() || '';

async function voices(app, clips) {
  let done = 0, last = ''; for (const c of clips) { if (!app.index.clips.has(c.id)) continue; if (await app.tune.finish(c.id)) done++; last = message() || last; if (clips.length > 1 && /not on this device/.test(last)) break; }
  if (!done) return last || 'Nothing was changed.'; return `${clips.length > 1 ? `${done} of ${clips.length} recordings sit in the song now. ` : ''}${clips.length > 1 ? 'In tune, in time and in front of the band' : last || 'The voice is in tune, in time and in front of the band'}. Undo takes it back.`;
}
const doctor = async (app, all) => { const d = app.doctor; await d.listen(); if (all && d.state === 'done' && d.now) { if (d.result.found.length) await d.everything(); return d.steps.length ? `The Mix Doctor put ${d.steps.length} ${d.steps.length === 1 ? 'fix' : 'fixes'} into the song: ${d.steps.map(s => s.title).join('; ')}. Compare it in the bar above, and keep it or undo it.` : message() || 'The Mix Doctor found nothing that it could fix.'; } return d.state === 'done' && d.result ? d.result.found.length ? `The Mix Doctor found ${d.result.found.length} ${d.result.found.length === 1 ? 'thing' : 'things'}: ${d.result.found.map(x => x.title).join('; ')}.` : 'The Mix Doctor found nothing that gets in the way.' : message() || 'The check was not finished.'; };

/** why this cannot be done here, or '' */
export function hindered(app, o) {
  if (!Object.hasOwn(NAMES, o.name)) return `There is nothing called "${o.name}". There are ${Object.keys(NAMES).join(', ')}`; if (o.bars && o.bars !== 'selection') try { places(app.project, o.bars); } catch (e) { return e.message; } if (['repeat', 'go to'].includes(o.name) && !o.bars && o.to !== 'off') return 'Which bars?';
  if (o.name === 'open') return opens(app, o.to || '') ? '' : `Nothing here is called "${o.to || ''}"`; if (app.readOnly && (CHANGES.has(o.name) || ['record', 'add sound file'].includes(o.name))) return LOCKED;
  if (o.name === 'grid' && o.to !== 'auto' && !grids(app.project).some(g => g.id === String(o.to))) return `This song has the grids ${listed(grids(app.project).map(g => g.id))}`; if (o.name === 'count-in' && ![0, 1, 2].includes(Number(o.to))) return 'The count-in is 0, 1 or 2 bars';
  if (o.name === 'export' && !app.menus.export().some(i => i?.label === EXPORTS.mp3)) return 'Files can only be saved where the studio is open as a page of its own'; if (o.name === 'fix voice' && !recordings(app).length) return 'There is no recorded voice in this song'; if (['check mix', 'fix mix', 'finish sound'].includes(o.name) && !app.doctor) return 'The Mix Doctor is not here';
  if (['record', 'metronome', 'count-in', 'add sound file'].includes(o.name) && !app.record) return 'Recording is not possible here'; if (o.name === 'other takes' && o.bars && !app.project.sections.some(s => { const w = at(app, o.bars); return w && Math.abs(s.t - w.from) < 1e-3; })) return 'Other takes are made of one whole section'; return '';
}

/** carries out one of NAMES in front of the person: {said, later?: a promise of what came of it, song: whether it can change the song} */
export function press(app, o) {
  const no = hindered(app, o); if (no) return { said: `${no}.`.replace(/\.\.$/, '.'), failed: true }; const p = app.project, { rec, hands } = app.record || {}, act = app.do, bar = b => Math.floor(b / p.bar + 1e-3) + 1, w = at(app, o.bars), end = w && Math.max(bar(w.to) - 1, bar(w.from)), one = w && end === bar(w.from), here = w && (one ? `Bar ${end}` : `Bars ${bar(w.from)} to ${end}`), item = (menu, label) => app.menus[menu]().find(i => i?.label === label);
  switch (o.name) {
    case 'metronome': { const on = o.to !== 'off'; rec.set({ click: on }); hands?.set?.({ click: on }); return { said: on ? 'The metronome is on. It clicks while you record or play something in, not while you only listen.' : 'The metronome is off.' }; }
    case 'count-in': { const n = Number(o.to); rec.set({ count: n }); hands?.set?.({ count: n }); return { said: n ? `Recording begins with ${n === 1 ? 'one bar' : 'two bars'} of count-in.` : 'No count-in any more.' }; }
    case 'grid': { app.set({ snap: String(o.to), ...(o.to === 'auto' ? {} : { rsnap: String(o.to) }) }); return { said: o.to === 'off' ? 'No grid: things land where you drop them.' : o.to === 'auto' ? 'The grid follows the zoom again.' : `Grid: ${gridOf(p, String(o.to)).label}, in the timeline and in the notes.` }; }
    case 'repeat': if (o.to === 'off') { if (!app.state.looping) return { said: 'Nothing was repeating.' }; act.song.once(); return { said: 'Repeat is off.' }; } act.song.over(w.from, w.to, here); return { said: `${here} ${one ? 'repeats' : 'repeat'} now.` };
    case 'go to': act.song.to(w.from); return { said: `The playhead is at bar ${bar(w.from)}.` };
    case 'open': { const e = opens(app, o.to); e.run(); return { said: `${e.label}${e.kind !== 'Tool' && e.kind !== 'Panel' && e.kind !== 'Setting' && e.kind !== e.label ? ` is in ${e.kind}` : ''}: open now.` }; }
    case 'undo': { const l = []; for (let k = 0; k < Math.min(Math.max(Number(o.to) || 1, 1), 30); k++) { const x = app.back('undo'); if (!x) break; l.push(x); } return { said: l.length ? `Undone, ${l.length} ${l.length === 1 ? 'step' : 'steps'}: ${l.join('; ')}.${l.length < Number(o.to) ? ' There was nothing before that.' : ''}` : 'Nothing to undo.', song: true }; }
    case 'redo': { const x = app.back('redo'); return { said: x ? `Back again: ${x}.` : 'There is nothing to bring back.', song: true }; }
    case 'zoom': { const v = app.views[o.to === 'all' ? 'song' : app.state.panel] || app.views.song; if (o.to === 'all') { app.set({ panel: 'song' }); v.zoom((v.W - v.gutter - 8) / v.whole); v.scroll.scrollLeft = 0; } else v.zoom(v.zx * (o.to === 'out' ? 1 / 1.4 : 1.4)); return { said: o.to === 'all' ? 'The whole song is in view.' : o.to === 'out' ? 'More of the song is in view.' : 'Closer now.' }; }
    case 'help': app.help(); return { said: 'This is how the studio works. The keys are listed there too.' };
    case 'original': case 'my version': { const i = item('more', o.name === 'original' ? 'Original' : 'My version'); if (!i) return { said: 'A song of your own has no other original. Export, Earlier versions has what was kept.' }; i.run(); return { said: o.name === 'original' ? 'This is the song as it was made.' : 'This is your version.' }; }
    case 'fix voice': { const all = recordings(app), sel = all.filter(c => app.state.sel.has(c.id)); if (all.length > 1 && !sel.length && all.length > 6) return { said: `There are ${all.length} recordings. Click the ones you mean and say it again.` }; const l = sel.length ? sel : all; return { said: 'Listening to the voice and to the band…', later: voices(app, l), song: true }; }
    case 'check mix': case 'fix mix': app.shell.show('doctor'); return { said: 'The Mix Doctor is listening to every instrument. This takes a moment.', later: doctor(app, o.name === 'fix mix'), song: true };
    case 'finish sound': { app.shell.show('doctor'); const before = p; return { said: 'The Mix Doctor is listening to the whole song and works out the finished sound…', later: app.doctor.final.run().then(() => app.project !== before ? 'The finished sound is in the song. Compare it in the bar above, and keep it or undo it.' : message() || 'The sound is as it was.'), song: true }; }
    case 'other takes': { const b = w?.from ?? app.player.position, s = p.sections.findLast(x => x.t <= b + 1e-3) || p.sections[0]; app.arranger.otherTakes(s); return app.project !== p ? { said: `Three other ways to play ${short(s.name)} are in the bar above. Switch between them while it plays.`, song: true } : { said: message() || `Nothing in ${short(s.name)} could be played differently.` }; }
    case 'record': { if (w) act.song.to(w.from); app.shell.show('record'); if (o.how) return { said: 'This is Recording. Switch the microphone on, set the count-in, and press Record. What you sing lands at the playhead.' }; const on = app.record.mic.state === 'on'; app.record.go(); return { said: on ? `Recording${w ? ` from bar ${bar(w.from)}` : ''}. Stop ends it.` : `Allow the microphone, then press Record.${w ? ` The playhead is at bar ${bar(w.from)} already.` : ''}` }; }
    case 'export': if (!EXPORTS[o.to]) { document.querySelector('#export')?.click(); return { said: 'Choose the kind of file under Export.' }; } item('export', EXPORTS[o.to]).run(); return { said: o.to === 'midi' || o.to === 'project' ? 'The file is being made.' : 'Choose what you need in the window and save it.' };
    case 'add sound file': app.record.choose(); return { said: 'Choose a file. It lands at the playhead.' }; case 'open file': item('export', 'Open a project file').run(); return { said: 'Choose a project file.' }; case 'earlier versions': item('export', 'Earlier versions').run(); return { said: 'These are the versions that were kept.' };
    default: { const i = item('songs', { 'new song': 'New song', 'copy song': 'Copy this song', 'delete song': 'Delete this song' }[o.name]); if (!i) return { said: 'Only songs of your own can be copied or deleted.' }; i.run(); return { said: { 'new song': 'Choose how the new song begins.', 'copy song': 'The copy opens now. The song before stays in the menu of songs.', 'delete song': 'The page asks you first.' }[o.name] }; }
  }
}
export const isTheirs = o => THEIRS.has(o.name);
export const changesSong = o => CHANGES.has(o.name);

function fact(app, what) {
  const p = app.project, bars = Math.round(lengthOf(p) / p.bar), names = l => listed([...new Set(l.map(short))]);
  return { key: () => `The song is in ${p.key}.`, tempo: () => `${p.bpm} beats per minute.`, length: () => `${clock(lengthOf(p) * 60 / p.bpm)}, ${bars} bars.`, meter: () => `${p.meter.replace(/ \(.*/, '')}.`, sections: () => p.sections.length ? `${p.sections.length} sections: ${p.sections.map(s => `${short(s.name)} (bar ${Math.round(s.t / p.bar) + 1})`).join(', ')}.` : 'The song has no sections yet.', instruments: () => `${p.tracks.length} ${p.tracks.length === 1 ? 'instrument' : 'instruments'}: ${names(p.tracks.map(t => t.name))}.` }[what]();
}
/** what a named command does without Claude: {said, changed?, later?}, or null when Claude is the better one to ask */
export function pressed(app, it, words) {
  const w = (!it || (it.name === 'open' && it.how)) && whereIs(app.project, words); if (!it && !w) return null;
  if (w) return { said: `${w.title}: ${w.places.length ? listed(w.places.slice(0, 12).map(({ bars: [a, b] }) => a === b ? `bar ${a}` : `bars ${a} to ${b}`)) + (w.places.length > 12 ? `, and ${w.places.length - 12} more places` : '') : 'in no bar'}.` };
  if (it.fact) return { said: fact(app, it.fact) }; if (it.undo) return press(app, { name: 'undo', to: it.undo });
  if (it.op) { if (app.readOnly) return { said: LOCKED }; const r = apply(app.project, [it.op]); if (r.failed.length) return { said: `${r.failed[0].why}.` }; return app.edit(r.done[0].text, () => r.project, { quiet: true }) ? { said: `${r.done[0].text}.`, changed: app.model.project } : { said: 'It has that name already.' }; }
  if (it.how && (isTheirs(it) || changesSong(it)) && !['record', 'undo', 'redo'].includes(it.name)) { const no = hindered(app, it); return no ? null : { said: `Press this${it.name === 'export' ? ', or Export at the top' : ''}:`, buttons: [{ name: it.name, to: it.to, bars: it.bars }] }; }
  const r = press(app, it); if (r.failed && (it.name === 'open' || it.name === 'fix voice' || it.name === 'other takes')) return null; return r;
}
