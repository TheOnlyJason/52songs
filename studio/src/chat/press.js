import { apply, places, tracksNamed } from '../ops.js';
import { lengthOf } from '../model.js';
import { entries } from '../find.js';
import { dialog, hush } from '../ui.js';
import { rank } from '../names.js';
import { whereIs } from '../where.js';
import { gridOf, grids } from '../theory.js';
import { NAMES, THEIRS } from './named.js';

const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '', clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`, short = n => n.replace(/ \([^)]*\)$/, '');
const CHANGES = new Set(['fix voice', 'fix mix', 'finish sound', 'other takes', 'raw voice', 'undo', 'redo']), LOCKED = 'This is the original. Switch to My version to change it.';
const EXPORTS = { mp3: 'MP3 file', wav: 'WAV file (zip)', stems: 'Every instrument as a WAV file (zip)', midi: 'MIDI, Sonic Pi and project files (zip)', project: 'Project file only' };
const LABEL = { 'record': 'Record', 'add sound file': 'Choose a sound file', 'open file': 'Open a project file', 'new song': 'New song', 'copy song': 'Copy this song', 'delete song': 'Delete this song', 'earlier versions': 'Earlier versions', 'fix voice': 'Fix the voice', 'fix mix': 'Fix the mix', 'finish sound': 'Finish the sound', 'other takes': 'Three other takes', 'check mix': 'Check the mix', 'songs': 'My songs', 'raw voice': 'The voice as it was sung', 'undo': 'Undo', 'redo': 'Redo' };
export const labelOf = o => o.name === 'export' ? { mp3: 'Save as MP3', wav: 'Save as WAV', stems: 'Save every instrument', midi: 'Save MIDI and Sonic Pi', project: 'Save the project file' }[o.to] || 'Export' : LABEL[o.name] || `Open ${o.to || o.name}`;

const SHOWS = /^(?:Tool|Panel|Setting:(?:draw|lock|ghosts|Tempo|Key)|Trade:(?!quantize|meter|curve))/, at = (app, bars, span) => { if (!bars) return null; if (bars === 'selection') { if (span) return { from: span[0], to: span[1] }; const a = app.chat?.aim(); return a?.spans.length ? { from: a.spans[0][0], to: a.spans.at(-1)[1] } : null; } return places(app.project, bars)[0]; };
/** what opens something and changes nothing, by its own name or by what people call it */
function opens(app, text) { const best = rank(entries(app).filter(e => SHOWS.test(e.id) && e.run), text)[0]; if (best && best.score >= 1.6) return best; return null; }
/** "split vocals", "the drum grid thing": Claude and people add words that no name has. The words that lead somewhere decide, if they lead to one place */
function near(app, text) { const l = entries(app).filter(e => SHOWS.test(e.id) && e.run), hits = String(text).split(/\s+/).filter(w => w.length > 2).map(w => rank(l, w)[0]).filter(e => e?.score >= 2.4); return hits.length && hits.every(e => e.id === hits[0].id) ? hits[0] : null; }
const recordings = app => { const { tracks, pats } = app.index, seen = new Set(); return app.project.clips.filter(c => { const q = pats.get(c.p), t = q && tracks.get(q.track); if (c.mute || !q?.notes.length || t?.kind !== 'audio' || t.mute || /drums|fx|perc/.test(t.role) || seen.has(q.id)) return false; seen.add(q.id); return true; }); };
/** a guitar that was recorded is no voice, unless it is named or selected, or the only recording there is */
const sung = (app, all) => { const l = all.filter(c => /vocal|backing/.test(app.index.tracks.get(app.index.pats.get(c.p).track).role)), rows = new Set(all.map(c => app.index.pats.get(c.p).track)); return l.length ? l : rows.size === 1 ? all : []; };
// a message from before must not pass for the answer of what is started now
const message = () => document.querySelector('#say.on')?.firstChild?.textContent?.trim() || '';

const named_ = (app, name) => { if (!name) return []; try { return tracksNamed(app.project, name).map(t => t.id); } catch { return []; } };
/** the recordings that are meant: of the instrument that was named, else what is selected, else all */
function chosen(app, all, who) { const of = c => app.index.pats.get(c.p).track, ids = who.length ? who : app.chat?.aim()?.kind === 'track' ? app.chat.aim().tracks : [], l = ids.length ? all.filter(c => ids.includes(of(c))) : all.filter(c => app.state.sel.has(c.id)); return l.length ? l : sung(app, all); }
/** a recording that waits for the microphone cannot be stopped yet: it ends as soon as it begins */
const halt = rec => { if (/count|on/.test(rec.phase)) return rec.stop(); let n = 0; const t = setInterval(() => { if (/count|on/.test(rec.phase)) rec.stop(); if (rec.phase !== 'wait' || ++n > 400) clearInterval(t); }, 25); };
const STRICT = { gentle: 0.25, natural: 0.5, robot: 1 };
async function voices(app, clips, x) {
  hush(); let done = 0, last = ''; for (const c of clips) { if (!app.index.clips.has(c.id)) continue; if (await app.tune.finish(c.id, x)) done++; last = message() || last; if (clips.length > 1 && /not on this device/.test(last)) break; }
  if (!done) return last || 'Nothing was changed.'; return `${clips.length > 1 ? `${done} of ${clips.length} recordings sit in the song now. ` : ''}${clips.length > 1 ? 'In tune, in time and in front of the band' : last || 'The voice is in tune, in time and in front of the band'}. ${done > 1 ? `Undo takes them back one by one, ${done} steps.` : 'Undo takes it back.'}`;
}
async function raw(app, clips) { hush(); let n = 0; for (const c of clips) if (app.index.clips.has(c.id) && await app.tune.voice.open(c.id)) { const v = app.tune.voice; v.sel = new Set(); if (v.edit('back to the recording', () => v.found, { k: 1, x: undefined, up: 0 })) n++; } return n ? `The voice is as it was recorded again. Undo brings the tuning back${n > 1 ? `, in ${n} steps` : ''}.` : message() || 'It was not tuned.'; }
const doctor = async (app, all) => { const d = app.doctor; hush(); await d.listen(); if (all && d.state === 'done' && d.now) { if (d.result.found.length) await d.everything(); return d.steps.length ? `The Mix Doctor put ${d.steps.length} ${d.steps.length === 1 ? 'fix' : 'fixes'} into the song: ${d.steps.map(s => s.title).join('; ')}. Compare it in the bar above, and keep it or undo it.` : message() || 'The Mix Doctor found nothing that it could fix.'; } return d.state === 'done' && d.result ? d.result.found.length ? `The Mix Doctor found ${d.result.found.length} ${d.result.found.length === 1 ? 'thing' : 'things'}: ${d.result.found.map(x => x.title).join('; ')}.` : 'The Mix Doctor found nothing that gets in the way.' : message() || 'The check was not finished.'; };

/** why this cannot be done here, or '' */
export function hindered(app, o) {
  if (!Object.hasOwn(NAMES, o.name)) return `There is nothing called "${o.name}". There are ${Object.keys(NAMES).join(', ')}`; if (o.bars && o.bars !== 'selection') try { places(app.project, o.bars); } catch (e) { return e.message; } if (['repeat', 'go to'].includes(o.name) && !o.bars && o.to !== 'off') return 'Which bars?';
  if (o.track) { let t; try { t = tracksNamed(app.project, o.track, true); } catch (e) { return e.message; } if (['fix voice', 'raw voice'].includes(o.name) && t[0].kind !== 'audio') return `${t[0].name} is no recording, so there is no voice in it to work on`; }
  if (o.bars === 'selection' && ['repeat', 'go to', 'play'].includes(o.name) && !at(app, o.bars, o.span)) return 'Click a section or mark some bars first, then say it again'; const only = { 'metronome': /^(?:on|off)$/, 'finish sound': /^off$/, 'fix voice': /^(?:gentle|natural|robot)$/, 'zoom': /^(?:in|out|all)$/ }[o.name]; if (only && o.to !== undefined && !only.test(o.to)) return `"to" cannot be "${o.to}" for ${o.name}: ${NAMES[o.name]}`;
  if (o.name === 'open') return opens(app, o.to || '') || (o.loose && near(app, o.to || '')) ? '' : `Nothing here is called "${o.to || ''}"`; if (app.readOnly && (CHANGES.has(o.name) || ['record', 'add sound file'].includes(o.name))) return LOCKED;
  if (o.name === 'grid' && o.to !== 'auto' && !grids(app.project).some(g => g.id === String(o.to))) return `This song has the grids ${listed(grids(app.project).map(g => g.id))}`; if (o.name === 'count-in' && ![0, 1, 2].includes(Number(o.to))) return 'The count-in is 0, 1 or 2 bars';
  if (o.name === 'export' && !app.menus.export().some(i => i?.label === EXPORTS.mp3)) return 'Files can only be saved where the studio is open as a page of its own'; if (['fix voice', 'raw voice'].includes(o.name) && !recordings(app).length) return 'There is no recorded voice in this song'; if (['check mix', 'fix mix', 'finish sound'].includes(o.name) && !app.doctor) return 'The Mix Doctor is not here';
  if (['record', 'metronome', 'count-in', 'add sound file'].includes(o.name) && !app.record) return 'Recording is not possible here'; if (o.name === 'other takes' && o.bars && !app.project.sections.some(s => { const w = at(app, o.bars); return w && Math.abs(s.t - w.from) < 1e-3; })) return 'Other takes are made of one whole section'; return '';
}

/** carries out one of NAMES in front of the person: {said, later?: a promise of what came of it, song: whether it can change the song} */
export function press(app, o) {
  const no = hindered(app, o); if (no) return { said: `${no}.`.replace(/\.\.$/, '.'), failed: true }; const p = app.project, { rec, hands } = app.record || {}, act = app.do, who = named_(app, o.track), bar = b => Math.floor(b / p.bar + 1e-3) + 1, w = at(app, o.bars, o.span), end = w && Math.max(bar(w.to) - 1, bar(w.from)), one = w && end === bar(w.from), here = w && (one ? `Bar ${end}` : `Bars ${bar(w.from)} to ${end}`), item = (menu, label) => app.menus[menu]().find(i => i?.label === label);
  switch (o.name) {
    case 'play': if (w) act.song.to(w.from, true); else if (!app.player.playing) act.song.play(); return { said: w ? `Playing from bar ${bar(w.from)}.` : 'Playing.' };
    case 'stop': { const on = rec && /wait|count|on/.test(rec.phase), sang = on && rec.phase === 'on'; if (on) halt(rec); else act.song.stop(); return { said: sang ? 'The recording has stopped. What you sang is kept.' : on ? 'The recording is called off.' : 'Stopped.' }; }
    case 'raw voice': return { said: 'One moment…', later: raw(app, chosen(app, recordings(app), who)), song: true };
    case 'songs': document.querySelector('#pick')?.click(); return { said: 'These are all songs.' };
    case 'metronome': { const on = o.to !== 'off'; rec.set({ click: on }); hands?.set?.({ click: on }); return { said: on ? 'The metronome is on. It clicks while you record or play something in, not while you only listen.' : 'The metronome is off.' }; }
    case 'count-in': { const n = Number(o.to); rec.set({ count: n }); hands?.set?.({ count: n }); return { said: o.asked ? 'Two bars are the longest count-in there is. It is on now.' : n ? `Recording begins with ${n === 1 ? 'one bar' : 'two bars'} of count-in.` : 'No count-in any more.' }; }
    case 'grid': { app.set({ snap: String(o.to), ...(o.to === 'auto' ? {} : { rsnap: String(o.to) }) }); return { said: o.to === 'off' ? 'No grid: things land where you drop them.' : o.to === 'auto' ? 'The grid follows the zoom again.' : `Grid: ${gridOf(p, String(o.to)).label}, in the timeline and in the notes.` }; }
    case 'repeat': if (o.to === 'off') { if (!app.state.looping) return { said: 'Nothing was repeating.' }; act.song.once(); return { said: 'Repeat is off.' }; } act.song.over(w.from, w.to, here); return { said: `${here} ${one ? 'repeats' : 'repeat'} now.` };
    case 'go to': act.song.to(w.from); return { said: `The playhead is at bar ${bar(w.from)}.` };
    case 'open': { const e = opens(app, o.to) || near(app, o.to); if (e.on) return { said: `${e.label}: this is on already.` }; if (who.length) act.blocks.track(who[0]); e.run(); return { said: `${e.label}${e.kind !== 'Tool' && e.kind !== 'Panel' && e.kind !== 'Setting' && e.kind !== e.label ? ` is in ${e.kind}` : ''}: open now.` }; }
    case 'undo': { const l = []; for (let k = 0; k < Math.min(Math.max(Number(o.to) || 1, 1), 30); k++) { const x = app.back('undo'); if (!x) break; l.push(x); } return { said: l.length ? `Undone, ${l.length} ${l.length === 1 ? 'step' : 'steps'}: ${l.join('; ')}.${l.length < Number(o.to) ? ' There was nothing before that.' : ''}` : 'Nothing to undo.', song: true }; }
    case 'redo': { const x = app.back('redo'); return { said: x ? `Back again: ${x}.` : 'There is nothing to bring back.', song: true }; }
    case 'zoom': { const v = app.views[o.to === 'all' ? 'song' : app.state.panel] || app.views.song; if (o.to === 'all') { app.set({ panel: 'song' }); v.zoom((v.W - v.gutter - 8) / v.whole); v.scroll.scrollLeft = 0; } else v.zoom(v.zx * (o.to === 'out' ? 1 / 1.4 : 1.4)); return { said: o.to === 'all' ? 'The whole song is in view.' : o.to === 'out' ? 'More of the song is in view.' : 'Closer now.' }; }
    case 'help': app.help(); return { said: 'This is how the studio works. The keys are listed there too.' };
    case 'original': case 'my version': { const i = item('more', o.name === 'original' ? 'Original' : 'My version'); if (!i) return { said: 'A song of your own has no other original. Export, Earlier versions has what was kept.' }; i.run(); return { said: o.name === 'original' ? 'This is the song as it was made.' : 'This is your version.' }; }
    case 'fix voice': { const all = recordings(app), sel = chosen(app, all, who); if (!sel.length) return { said: 'Which recording is the voice? Click it and say it again.' }; if (sel.length > 6) return { said: `There are ${sel.length} recordings. Click the ones you mean and say it again.` }; const l = sel; return { said: 'Listening to the voice and to the band…', later: voices(app, l, STRICT[o.to] ?? 0.5), song: true }; }
    case 'check mix': case 'fix mix': app.shell.show('doctor'); return { said: 'The Mix Doctor is listening to every instrument. This takes a moment.', later: doctor(app, o.name === 'fix mix'), song: true };
    case 'finish sound': if (o.to === 'off') { if (!p.brain?.finish) return { said: 'There is no finished sound to take off.' }; app.shell.show('doctor'); app.doctor.final.off(); return { said: 'The finished sound is taken off again.', song: true }; } { app.shell.show('doctor'); const before = p; return { said: 'The Mix Doctor is listening to the whole song and works out the finished sound…', later: app.doctor.final.run().then(() => app.project !== before ? 'The finished sound is in the song. Compare it in the bar above, and keep it or undo it.' : message() || 'The sound is as it was.'), song: true }; }
    case 'other takes': { const b = w?.from ?? app.player.position, s = p.sections.findLast(x => x.t <= b + 1e-3) || p.sections[0]; app.arranger.otherTakes(s); return app.project !== p ? { said: `Three other ways to play ${short(s.name)} are in the bar above. Switch between them while it plays.`, song: true } : { said: message() || `Nothing in ${short(s.name)} could be played differently.` }; }
    case 'record': { if (rec.phase !== 'idle') return { said: 'A recording is running already. Say stop to end it first.' }; if (w) act.song.to(w.from); app.shell.show('record'); if (o.how) return { said: 'This is Recording. Switch the microphone on, set the count-in, and press Record. What you sing lands at the playhead.' }; const on = app.record.mic.state === 'on'; app.record.go(); return { said: on ? `Recording${w ? ` from bar ${bar(w.from)}` : ''}. Stop ends it.` : `Allow the microphone, then press Record.${w ? ` The playhead is at bar ${bar(w.from)} already.` : ''}` }; }
    case 'export': if (!EXPORTS[o.to]) { document.querySelector('#export')?.click(); return { said: 'Choose the kind of file under Export.' }; } item('export', EXPORTS[o.to]).run(); return { said: o.to === 'midi' || o.to === 'project' ? 'The file is being made.' : 'Choose what you need in the window and save it.' };
    case 'add sound file': app.record.choose(); return { said: 'Choose a file. It lands at the playhead.' }; case 'open file': item('export', 'Open a project file').run(); return { said: 'Choose a project file.' }; case 'earlier versions': item('export', 'Earlier versions').run(); return { said: 'These are the versions that were kept.' };
    case 'delete song': { const { songs } = app, { title } = p; if (!item('songs', 'Delete this song')) return { said: 'Only songs of your own can be deleted.' }; const box = document.createElement('p'); box.textContent = 'It goes to Deleted songs, in the menu of songs, and can be brought back from there.'; dialog(`Delete ${title}?`, box, [{ label: 'Delete', main: true, run: () => { songs.remove(); } }, { label: 'Keep it' }], { light: true }); return { said: 'The page asks you first.' }; }
    default: { const i = item('songs', { 'new song': 'New song', 'copy song': 'Copy this song' }[o.name]); if (!i) return { said: 'Only songs of your own can be copied or deleted.' }; i.run(); return { said: { 'new song': 'Choose how the new song begins.', 'copy song': 'The copy opens now. The song before stays in the menu of songs.' }[o.name] }; }
  }
}
/** what the song does not show: for the question to Claude */
export function standsNow(app) {
  const out = [], { past } = app.model, m = app.model.project; if (past.length) out.push(`The last steps, newest first: ${past.slice(-6).reverse().map((s, i) => `${i + 1}. ${s.label}`).join('; ')}`); if (m?.brain?.finish) out.push('The sound of the whole mix has been finished (mastered)');
  const { rec } = app.record || {}; if (rec) out.push(`Metronome ${rec.opts.click ? 'on' : 'off'}, count-in ${rec.opts.count}${/count|on/.test(rec.phase) ? ', RECORDING RIGHT NOW' : ''}`); const tuned = recordings(app).filter(c => { const q = app.index.pats.get(c.p), t = app.index.tracks.get(q.track), s = m.samples[t.voices[q.notes[0].x || 0]?.layers[0].y.slice(1)]; return s?.of; }); if (tuned.length) out.push(`Tuned recordings: ${[...new Set(tuned.map(c => app.index.tracks.get(app.index.pats.get(c.p).track).name))].join(', ')}`); if (app.state.looping) out.push('A part repeats'); return out;
}
export const isTheirs = o => THEIRS.has(o.name);
/** what still works while the original is shown */
export const safe = o => !['fix voice', 'raw voice', 'fix mix', 'finish sound', 'other takes', 'undo', 'redo', 'record', 'add sound file'].includes(o.name);
export const changesSong = o => CHANGES.has(o.name);

function fact(app, what) {
  const p = app.project, bars = Math.round(lengthOf(p) / p.bar), names = l => listed([...new Set(l.map(short))]);
  return { key: () => `The song is in ${p.key}.`, tempo: () => `${p.bpm} beats per minute.`, length: () => `${clock(lengthOf(p) * 60 / p.bpm)}, ${bars} bars.`, meter: () => `${p.meter.replace(/ \(.*/, '')}.`, sections: () => p.sections.length ? `${p.sections.length} sections: ${p.sections.map(s => `${short(s.name)} (bar ${Math.round(s.t / p.bar) + 1})`).join(', ')}.` : 'The song has no sections yet.', instruments: () => `${p.tracks.length} ${p.tracks.length === 1 ? 'instrument' : 'instruments'}: ${names(p.tracks.map(t => t.name))}.` }[what]();
}
/** what a named command does without Claude: {said, changed?, later?}, or null when Claude is the better one to ask */
export function pressed(app, it, words, span) {
  if (it?.bars === 'selection' && span) it = { ...it, span };
  const w = (!it || (it.name === 'open' && it.how)) && whereIs(app.project, words); if (!it && !w) return null;
  if (w) return { said: `${w.title}: ${w.places.length ? listed(w.places.slice(0, 12).map(({ bars: [a, b] }) => a === b ? `bar ${a}` : `bars ${a} to ${b}`)) + (w.places.length > 12 ? `, and ${w.places.length - 12} more places` : '') : 'in no bar'}.` };
  if (it.fact) return { said: fact(app, it.fact) }; if (it.undo) return press(app, { name: 'undo', to: it.undo });
  if (it.op) { if (app.readOnly) return { said: LOCKED }; const r = apply(app.project, [it.op]); if (r.failed.length) return { said: `${r.failed[0].why}.` }; return app.edit(r.done[0].text, () => r.project, { quiet: true }) ? { said: `${r.done[0].text}.`, changed: app.model.project } : { said: 'It has that name already.' }; }
  if (it.how && (isTheirs(it) || changesSong(it)) && !['record', 'undo', 'redo'].includes(it.name)) { const no = hindered(app, it); return no ? null : { said: `Press this${it.name === 'export' ? ', or Export at the top' : ''}:`, buttons: [{ name: it.name, to: it.to, bars: it.bars }] }; }
  if (it.name === 'record' && !it.how && !it.bars && /section|marked/.test(app.chat?.aim()?.kind || '')) it = { ...it, bars: 'selection' }; const r = press(app, it); if (r.failed && (it.name === 'open' || it.name === 'fix voice' || it.name === 'other takes')) return null; return r;
}
