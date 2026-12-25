import { mine, mineIn } from './mine.js';
import * as M from '../model.js';
import { barBeat, snapTo } from '../theory.js';
import { hush, dialog } from '../ui.js';
import { blobs } from '../blobs.js';
import { isMidi } from '../loop/midi.js';
import { SOUNDS, isSound, levelled, roleOf, store, take } from './files.js';
import { Keep, used } from './keep.js';
import { waveOf } from './waves.js';
import { panel } from './panel.js';
import { carried, firsts, settled } from './carry.js';
import { Mic, settings } from './mic.js';
import { CALL, OWN } from './headset.js';
import { ALIVE, Draft } from './draft.js';
import { Sketch } from './sketch.js';
import { Recorder } from './recorder.js';
import { Hands } from './hands.js';
import { Hum } from './hum.js';
import { nextToHum } from './theirs.js';
import { piano } from './piano.js';
import { growing } from './growing.js';

export function install(app) {
  const p = () => app.project, x = () => app.index, keep = new Keep(app), some = () => [...app.state.sel].filter(id => M.trackOf(p(), id)?.kind === 'audio'), sampleOf = id => { const q = M.patternOf(p(), id), t = q && x().tracks.get(q.track), n = t?.voices[q.notes[0]?.x || 0]?.layers[0].y.slice(1); return n && { name: n, ...p().samples[n] }; };
  const pick = (done, many = true) => { const f = document.createElement('input'); f.type = 'file'; f.accept = SOUNDS; f.multiple = many; f.hidden = true; document.body.append(f); f.onchange = () => { const l = [...f.files]; f.remove(); if (l.length) done(l); }; f.oncancel = () => f.remove(); f.click(); };   // in the page, or Safari forgets it
  const spot = () => { const b = app.spot ?? 0; return Math.min(Math.max(snapTo(b, 1), 0), app.length); };
  const place = (sounds, { t = spot(), track, trackName, role, more, label, clear } = {}) => {
    const own = track && sounds.length === 1 ? track : undefined, amp = levelled(Math.max(...sounds.map(s => s.wave.loud + 20 * Math.log10(s.gain || 1)))), made = [];
    const ok = app.edit(label || (sounds.length > 1 ? `add ${sounds.length} sound files` : `add "${sounds[0].name}"`), q => sounds.reduce((r, s) => { const [n, , id] = M.addAudio(r, { src: s.src, dur: s.dur, channels: s.channels, name: s.name, t, track: own, trackName, role: role || roleOf(s.name), amp: amp * (s.gain || 1), more }); made.push(id); return clear ? M.clearBeneath(n, id) : n; }, q));
    if (!ok) return null; for (const o of sounds) keep.fresh(o.src); app.select(made); app.views.song?.show?.([made[0]]); return made;
  };
  let full = 0; addEventListener('studio:full', () => { if (Date.now() - full > 60000) app.say('The recordings in this song are longer than what can be played at once, about half an hour in stereo. Some of them stay silent.', null, 12000); full = Date.now(); });
  let busy = false;
  app.takeFiles = async (list, { t, track, near } = {}) => {
    if (app.readOnly) return app.edit(); const at = t ?? spot(), asked = app.state.week; if (busy) app.say('One moment: the files before these come first', null, 4000); while (busy) await new Promise(ok => setTimeout(ok, 60)); if (app.state.week !== asked) return app.say('Another song is open now: the files were not added'); const notes = app.loops ? list.filter(isMidi) : [], written = []; for (const f of notes) written.push(...await app.loops.midi(f, at) || []); if (notes.length && notes.length === list.length) return written; const all = list.filter(f => isSound(f) && !isMidi(f)), week = app.state.week; if (!all.length) return app.say('That is no sound file. WAV, MP3, FLAC, M4A and MIDI can go into the song.', null, 5000);
    busy = true; const got = [], wrong = []; try { for (const f of all) { app.say(`Reading "${f.name}"${all.length > 1 ? `, ${got.length + wrong.length + 1} of ${all.length}` : ''}`, null, 0); try { got.push(await take(f)); } catch (e) { if (!e.plain) console.error(e); wrong.push(e.plain ? e.message : `"${f.name}" could not be read.`); } } } catch (e) { busy = false; throw e; }
    try {
    if (app.state.week !== week) return app.say('Another song is open now: the files were not added'); if (!got.length) return app.say(wrong.join(' '), null, 9000);
    const loops = []; for (const s of app.loops ? [...got] : []) { const made = await app.loops.drop(s, { t: at, track, near }).catch(e => { console.error(e); return null; }); if (made) { loops.push(...made); got.splice(got.indexOf(s), 1); } } if (app.state.week !== week) return; if (written.length) loops.unshift(...written); if (!got.length) { if (wrong.length) app.say(`${wrong.join(' ')} The others are in the song.`, null, 9000); return loops; }
    const made = place(got, { t: at, track }); if (!made) return; const long = got[0].dur, words = got.length > 1 ? `${got.length} files are` : `"${got[0].name}" is`; if (!track || !app.do.blocks.landed(made)) app.say(`${wrong.length ? `${wrong.join(' ')} ` : ''}${words} in the song now, at bar ${barBeat(at, p())}${got.length > 1 ? '' : `, ${long < 10 ? long.toFixed(1) : Math.round(long)} seconds long`}`, { label: 'Undo', now: true, run: () => app.undo() }); return made;
    } finally { busy = false; }
  };
  // a file dropped beside the timeline must not make the browser leave the page
  const files = e => [...(e.dataTransfer?.types || [])].includes('Files'); addEventListener('dragover', e => { if (files(e) && !e.defaultPrevented) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }); addEventListener('drop', e => { if (files(e) && !e.defaultPrevented) { e.preventDefault(); if (!document.querySelector('#dialog').open) app.takeFiles([...e.dataTransfer.files]); } });
  const choose = where => pick(l => app.takeFiles(l, where));
  const replace = src => pick(async ([f]) => {
    app.say(`Reading "${f.name}"`, null, 0); const had = new Set((await blobs.list()).map(a => a.src)); let s; try { s = await take(f); } catch (e) { return app.say(e.plain ? e.message : `"${f.name}" could not be read.`, null, 9000); } const first = !used(p()).has(src), name = used(p()).get(src) || firsts(p()).get(src), old = p().samples[name]; if (!old) return app.say('Another song is open now: nothing was changed');
    const go = () => { if (app.edit('find a recording again', q => first ? { ...q, samples: Object.fromEntries(Object.entries(q.samples).map(([k, o]) => [k, o.of?.src === src ? { ...o, of: { ...o.of, src: s.src } } : o])) } : M.swapSound(q, src, s.src, s.dur))) { keep.fresh(s.src); app.say(`"${f.name}" is in its place now`); } };
    if (!first && s.src === old.of?.src) { keep.fresh(s.src); keep.retry(src); return app.say(`"${f.name}" is back`); } if (s.src === src) { keep.fresh(src); return app.say(`"${f.name}" is back`); } const long = first ? old.dur / (old.of.k || 1) : old.dur; if (Math.abs(s.dur - long) < 0.2) return go(); const box = document.createElement('p'); box.textContent = `"${f.name}" lasts ${s.dur.toFixed(1)} seconds, the one that is missing ${long.toFixed(1)}. Is it the right file?`; dialog('Another length', box, [{ label: 'Use it', run: go }, { label: 'Leave it', main: true, run: () => { hush(); if (!had.has(s.src)) blobs.drop(s.src); } }]);
  }, false);

  const beats = b => `${+b.toFixed(2)} beat${b === 1 ? '' : 's'}`, fade = (side, v) => { const ids = some(); if (ids.length) app.edit(side === 'fi' ? 'fade in' : 'fade out', q => M.fadeClips(q, ids, side, v), typeof v === 'function' ? { merge: `${side}${ids}` } : {}); };
  app.fade = (side, dir) => { if (!some().length) return false; fade(side, b => Math.max(b + dir * (b + (dir < 0 ? -0.01 : 0) < 1 ? 0.25 : 1), 0)); const c = x().clips.get(app.state.clip); app.announce(`Fade ${side === 'fi' ? 'in' : 'out'} ${beats(c?.[side] || 0)}`); return true; };
  const fades = side => { const c = x().clips.get(app.state.clip), now = c?.[side] || 0, bar = p().bar; return [[0, 'None'], [0.25], [0.5], [1], [2], [bar, '1 bar'], [2 * bar, '2 bars'], [4 * bar, '4 bars']].filter(([v], i, l) => l.findIndex(o => o[0] === v) === i && (!c || v <= c.len)).map(([v, name]) => ({ label: name || beats(v), on: Math.abs(now - v) < 1e-3, run: () => fade(side, v) })); };
  app.adds.block.push(() => {
    const ids = some(), c = x().clips.get(app.state.clip), s = ids.length && sampleOf(c?.id && ids.includes(c.id) ? c.id : ids[0]); if (!s) return []; const lost = s.src && waveOf(s.src).state === 'missing';
    return [lost && { label: 'Find the missing sound', run: () => replace(s.src) }, { label: 'Fade in', hint: beats(c?.fi || 0), sub: () => fades('fi') }, { label: 'Fade out', hint: beats(c?.fo || 0), sub: () => fades('fo') }, { label: 'On a row of its own', off: x().lanes.get(M.trackOf(p(), ids[0]).id).length <= ids.length, run: () => app.edit('row of its own', q => M.rowClips(q, ids, null)[0]) && app.select(ids) }];
  });
  app.audioAt = (t, track) => [{ label: 'Choose a sound file', off: app.readOnly, run: () => choose({ t, track }) }];
  app.adds.more.push(() => [{ label: 'Add a sound file', off: app.readOnly, run: () => choose() }]);
  app.openAudio = () => { const live = app.shell.show('record'); live?.look?.(); };
  const absent = q => keep.lacking(q, /missing|offline|coming/);
  const mic = new Mic(), rec = new Recorder(app, mic);
  const go = async () => { if (/count|on/.test(rec.phase)) return rec.stop(); if (rec.phase !== 'idle') return; if (app.readOnly) return app.edit(); if (mic.state !== 'on') { app.shell.show('record'); return void mic.open({ device: rec.opts.device, echo: rec.opts.echo }); } return rec.start({ track: rec.opts.row }); };
  app.keys.push(e => { if (e.key.toLowerCase() !== 'r' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || app.state.tool === 'play' || (app.state.panel === 'rack' && app.state.tool !== 'record' && rec.phase === 'idle')) return false; go(); return true; });
  const called = new Set(); mic.on(s => { const { call, device } = mic; if (s !== 'on' || !(mic.news = Boolean(call) && !called.has(device))) return; called.add(device); app.say(CALL(call.own), call.own && { label: OWN, run: () => { if (/wait|count|on|saving|test/.test(rec.phase)) rec.stop(); rec.set({ device: call.own.id }); mic.open({ device: call.own.id, echo: rec.opts.echo }); } }, 0); });
  const layer = growing(app, rec); app.on(() => { const v = app.views.song; if (v && !v.layers.includes(layer)) v.layers.push(layer); }); rec.on(() => app.views.song?.redraw());
  let last = Date.now(); const inUse = () => { last = Date.now(); }; mic.on(inUse); rec.on(inUse); setInterval(() => { if (mic.state === 'on' && rec.phase === 'idle' && Date.now() - last > 600000) { mic.close(); app.say('The microphone was not used for ten minutes and is off now'); } }, 30000);
  let waking = 0; const lookIn = ms => { clearTimeout(waking); waking = setTimeout(() => rescue().catch(() => {}), ms); };
  const rescue = async () => { if (rec.phase !== 'idle') return lookIn(ALIVE); const drafts = await Draft.left(); if (drafts.young) lookIn(ALIVE); const before = api.left.map(d => d.id).join(); api.left = drafts.map(d => ({ id: d.id, at: d.about.at, back: () => (d.about.sketch ? api.sketch.recover(d.id, d.about) : rec.recover(d.id, d.about)).then(rescue), away: () => Draft.erase(d.id).then(rescue) })); if (api.left.map(d => d.id).join() === before) return; const [d] = api.left; keep.set('', 'look'); if (d) app.say('The page was closed in the middle of a recording. It is still there.', { label: 'Get it back', run: d.back }, 12000); };
  lookIn(2500);
  const wished = Sketch.wished(), hummed = Hum.wished(); if (Mic.back()) setTimeout(() => { if (wished) return api.sketch.open({ here: wished.here?.week === app.state.week ? wished.here : null, words: 'The page had to load again for the microphone.' }); if (hummed) { if (hummed.week === app.state.week && app.index?.tracks.has(hummed.track)) hands.choose(hummed.track); const deck = app.shell.show('play'); return void Promise.resolve(deck?.ready?.()).then(() => app.say('The microphone is allowed now: press Hum it', null, 9000)); } app.shell.show('record'); app.say('The microphone is allowed now: switch it on in the panel Recording', null, 9000); }, 400);
  const api = app.record = { left: [], absent, mic, rec, go, settings, store, place, choose, replace, keep, waveOf, blobs, sampleOf, files: carried, own: mineIn, toHum: nextToHum, humIn: place => api.sketch.open({ here: { ...place.places[0], name: place.places.map(o => o.name).join(' and ').replace(/ and (?=.* and )/g, ', '), places: place.places } }), mine: () => mine(app), bring: async (q, files) => { for (const src of await settled(q, files)) keep.fresh(src); } };
  const hands = api.hands = new Hands(app); api.hum = new Hum(app, hands, rec, mic); api.sketch = new Sketch(app, mic, rec, pick); app.on(w => { if (w.has('side')) api.hum.cancel(); }); const anew = (t, len, name) => ({ label: 'Hum a new tune here', off: app.readOnly, run: () => api.sketch.open({ here: { t, len, name } }) }); app.adds.section.push(i => { const s = app.project.sections[i]; return s && [anew(s.t, s.len, s.name)]; });
  app.adds.block.push(() => { const l = [...app.state.sel].map(id => x().clips.get(id)).filter(Boolean), kinds = l.map(c => x().tracks.get(x().pats.get(c.p).track).kind); if (!l.length || kinds.includes('audio')) return []; const t = Math.min(...l.map(c => c.t)), end = Math.max(...l.map(c => c.t + c.len)), b = p().bar; return [anew(t, end - t, `bar ${Math.floor(t / b) + 1}${end - t > b ? ` to ${Math.ceil(end / b)}` : ''}`)]; });
  app.adds.find.push(() => [{ id: 'sketch', label: 'Hum a new song', words: 'idea sketch tune in my head whistle sing voice memo', run: () => api.sketch.open() }, { id: 'hum', label: 'Hum a tune', words: 'hum it sing whistle melody voice to notes', run: () => api.hum.tune() }, ...(app.project?.tracks.some(t => t.kind === 'drums') ? [{ id: 'beatbox', label: 'Beatbox a beat', words: 'mouth drums voice to drums hum', run: () => api.hum.beat() }] : [])]); app.shell.side({ id: 'play', name: 'Play', short: 'Play', icon: 'piano', order: 66, help: touch => `Play an instrument of the song with keys on the screen${touch ? '' : ' or the letters of your computer'}, record the notes into the open loop, hum a tune or beatbox a beat into it, or keep what you just played although nothing was recording.`, open: host => { host.classList.add('record'); return piano(host, app, hands); } });
  app.shell.side({ id: 'record', name: 'Recording', short: 'Record', icon: 'record', order: 65, help: 'Sing or play into the song: switch the microphone on, press Record (or R), and what you sing lands on its beat. While a part repeats, every round is a take. Sound files can be dropped on the timeline.', open: host => panel(host, app, api) });
}
