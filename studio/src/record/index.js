// Recording: the person's own sound in the song. Files become blocks (files.js), recordings stay with the song (keep.js), their waveforms (waves.js).
import * as M from '../model.js';
import { barBeat, snapTo } from '../theory.js';
import { dialog } from '../ui.js';
import { blobs } from '../blobs.js';
import { SOUNDS, isSound, levelled, roleOf, store, take } from './files.js';
import { Keep, used } from './keep.js';
import { again, waveOf } from './waves.js';
import { panel } from './panel.js';

export function install(app) {
  const p = () => app.project, x = () => app.index, keep = new Keep(app), some = () => [...app.state.sel].filter(id => M.trackOf(p(), id)?.kind === 'audio'), sampleOf = id => { const q = M.patternOf(p(), id), t = q && x().tracks.get(q.track), n = t?.voices[q.notes[0]?.x || 0]?.layers[0].y.slice(1); return n && { name: n, ...p().samples[n] }; };
  const pick = (done, many = true) => { const f = document.createElement('input'); f.type = 'file'; f.accept = SOUNDS; f.multiple = many; f.hidden = true; document.body.append(f); f.onchange = () => { const l = [...f.files]; f.remove(); if (l.length) done(l); }; f.oncancel = () => f.remove(); f.click(); };   // in the page, or Safari forgets it
  const spot = () => { const b = app.spot ?? 0; return Math.min(Math.max(snapTo(b, 1), 0), app.length); };
  /** put sounds that are kept (store()) on the timeline, all at beat t: [{src, dur, channels, name, wave, gain}]. Several at once keep their levels against each other */
  const place = (sounds, { t = spot(), track, trackName, role, more, label } = {}) => {
    const own = track && sounds.length === 1 ? track : undefined, amp = levelled(Math.max(...sounds.map(s => s.wave.loud + 20 * Math.log10(s.gain || 1)))), made = [];
    const ok = app.edit(label || (sounds.length > 1 ? `add ${sounds.length} sound files` : `add "${sounds[0].name}"`), q => sounds.reduce((r, s) => { const [n, , id] = M.addAudio(r, { src: s.src, dur: s.dur, channels: s.channels, name: s.name, t, track: own, trackName, role: role || roleOf(s.name), amp: amp * (s.gain || 1), more }); made.push(id); return n; }, q));
    if (!ok) return null; for (const o of sounds) keep.fresh(o.src); app.select(made); app.views.song?.show?.([made[0]]); return made;
  };
  let full = 0; addEventListener('studio:full', () => { if (Date.now() - full > 60000) app.say('The recordings in this song are longer than what can be played at once, about half an hour in stereo. Some of them stay silent.', null, 12000); full = Date.now(); });
  let busy = false;
  /** Files -> blocks. t: beat (the playhead), track: a recording's row that is there */
  app.takeFiles = async (list, { t, track } = {}) => {
    if (app.readOnly) return app.edit(); if (busy) return app.say('One moment: the files before these are still being read'); const all = list.filter(isSound), at = t ?? spot(), week = app.state.week; if (!all.length) return app.say('That is no sound file. WAV, MP3, FLAC and M4A can go into the song.', null, 5000);
    busy = true; const got = [], wrong = []; try { for (const f of all) { app.say(`Reading "${f.name}"${all.length > 1 ? `, ${got.length + wrong.length + 1} of ${all.length}` : ''}`, null, 0); try { got.push(await take(f)); } catch (e) { if (!e.plain) console.error(e); wrong.push(e.plain ? e.message : `"${f.name}" could not be read.`); } } } finally { busy = false; }
    if (app.state.week !== week) return app.say('Another song is open now: the files were not added'); if (!got.length) return app.say(wrong.join(' '), null, 9000);
    const made = place(got, { t: at, track }); if (!made) return; const long = got[0].dur, words = got.length > 1 ? `${got.length} files are` : `"${got[0].name}" is`; if (!track || !app.do.blocks.landed(made)) app.say(`${wrong.length ? `${wrong.join(' ')} ` : ''}${words} in the song now, at bar ${barBeat(at, p())}${got.length > 1 ? '' : `, ${long < 10 ? long.toFixed(1) : Math.round(long)} seconds long`}`, { label: 'Undo', now: true, run: () => app.undo() }); return made;
  };
  // a file dropped beside the timeline must not make the browser leave the page
  const files = e => [...(e.dataTransfer?.types || [])].includes('Files'); addEventListener('dragover', e => { if (files(e) && !e.defaultPrevented) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }); addEventListener('drop', e => { if (files(e) && !e.defaultPrevented) { e.preventDefault(); if (!document.querySelector('#dialog').open) app.takeFiles([...e.dataTransfer.files]); } });
  const choose = where => pick(l => app.takeFiles(l, where));
  /** another file, or the same one again, for a recording that is not to be found */
  const replace = src => pick(async ([f]) => {
    app.say(`Reading "${f.name}"`, null, 0); let s; try { s = await take(f); } catch (e) { return app.say(e.plain ? e.message : `"${f.name}" could not be read.`, null, 9000); } const name = used(p()).get(src), old = p().samples[name]; if (!old) return app.say('Another song is open now: nothing was changed');
    const go = () => { if (app.edit('find a recording again', q => M.swapSound(q, src, s.src, s.dur))) { keep.fresh(s.src); app.say(`"${f.name}" is in its place now`); } };
    if (s.src === old.of?.src) { keep.fresh(s.src); keep.retry(src); return app.say(`"${f.name}" is back`); } if (s.src === src) { keep.fresh(src); return app.say(`"${f.name}" is back`); } if (Math.abs(s.dur - old.dur) < 0.2) return go(); const box = document.createElement('p'); box.textContent = `"${f.name}" lasts ${s.dur.toFixed(1)} seconds, the one that is missing ${old.dur.toFixed(1)}. Is it the right file?`; dialog('Another length', box, [{ label: 'Use it', run: go }, { label: 'Leave it', main: true }]);
  }, false);

  // ---- fades and rows, by menu and key
  const beats = b => `${+b.toFixed(2)} beat${b === 1 ? '' : 's'}`, fade = (side, v) => { const ids = some(); if (ids.length) app.edit(side === 'fi' ? 'fade in' : 'fade out', q => M.fadeClips(q, ids, side, v), typeof v === 'function' ? { merge: `${side}${ids}` } : {}); };
  app.fade = (side, dir) => { if (!some().length) return false; fade(side, b => Math.max(b + dir * (b + (dir < 0 ? -0.01 : 0) < 1 ? 0.25 : 1), 0)); const c = x().clips.get(app.state.clip); app.announce(`Fade ${side === 'fi' ? 'in' : 'out'} ${beats(c?.[side] || 0)}`); return true; };
  const fades = side => { const c = x().clips.get(app.state.clip), now = c?.[side] || 0, bar = p().bar; return [[0, 'None'], [0.25], [0.5], [1], [2], [bar, '1 bar'], [2 * bar, '2 bars'], [4 * bar, '4 bars']].filter(([v], i, l) => l.findIndex(o => o[0] === v) === i && (!c || v <= c.len)).map(([v, name]) => ({ label: name || beats(v), on: Math.abs(now - v) < 1e-3, run: () => fade(side, v) })); };
  app.adds.block.push(() => {
    const ids = some(), c = x().clips.get(app.state.clip), s = ids.length && sampleOf(c?.id && ids.includes(c.id) ? c.id : ids[0]); if (!s) return []; const lost = s.src && waveOf(s.src).state === 'missing';
    return [lost && { label: 'Find the missing sound', run: () => replace(s.src) }, { label: 'Fade in', hint: beats(c?.fi || 0), sub: () => fades('fi') }, { label: 'Fade out', hint: beats(c?.fo || 0), sub: () => fades('fo') }, { label: 'On a row of its own', off: x().lanes.get(M.trackOf(p(), ids[0]).id).length <= ids.length, run: () => app.edit('row of its own', q => M.rowClips(q, ids, null)[0]) && app.select(ids) }];
  });
  app.audioAt = (t, track) => [{ label: 'Choose a sound file', off: app.readOnly, run: () => choose({ t, track }) }];
  app.adds.more.push(() => [{ label: 'Add a sound file', off: app.readOnly, run: () => choose() }]);
  app.openAudio = () => { app.set({ panel: 'song' }); const live = app.shell.show('record'); live?.look?.(); };
  const absent = q => [...used(q)].filter(([src]) => /missing|offline|coming/.test(keep.state(src))).map(([, n]) => q.patterns.find(o => o.notes.length && M.index(q).tracks.get(o.track)?.voices[o.notes[0].x || 0]?.layers[0].y === `*${n}`)?.name || 'Recording');
  const api = app.record = { absent, store, place, choose, replace, keep, waveOf, blobs, sampleOf, files: async q => { const names = new Set(), out = []; for (const [src, n] of used(q)) { const bytes = await blobs.get(src); if (!bytes) continue; const o = q.patterns.find(o => o.notes.length && M.index(q).tracks.get(o.track).voices[o.notes[0].x || 0].layers[0].y === `*${n}`), c = q.clips.filter(c => c.p === o?.id).sort((a, b) => a.t - b.t)[0], plain = `${(o?.name || 'Recording').replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim() || 'Recording'}${c && c.t >= (c.off || 0) ? `, starts at bar ${barBeat(c.t - (c.off || 0), q)}` : ''}`; let name = plain; for (let i = 2; names.has(name); i++) name = `${plain} (${i})`; names.add(name); out.push({ name: `recordings/${name}.flac`, data: new Uint8Array(bytes) }); } for (const src of new Set(M.ownFiles(q).values())) { const bytes = !used(q).has(src) && await blobs.get(src); if (!bytes) continue; const plain = ((await blobs.about(src))?.name || 'Sound').replace(/\.\w{2,4}$/, '').replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim() || 'Sound'; let name = plain; for (let i = 2; names.has(`s ${name}`); i++) name = `${plain} (${i})`; names.add(`s ${name}`); out.push({ name: `sounds/${name}.wav`, data: new Uint8Array(bytes) }); } return out; } };
  app.shell.side({ id: 'record', name: 'Recording', help: 'Puts sound into the song: recordings and sound files (WAV, MP3, FLAC, M4A). Each becomes a block that you can move, cut and fade like the others.', short: 'Record', icon: 'record', order: 65, open: host => panel(host, app, api) });
}
