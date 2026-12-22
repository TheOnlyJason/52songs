// Puts the page together: header, playback bar, the two panels with their tools, keys, files, saving.
import { App } from './app.js';
import { actions } from './actions.js';
import { Playlist } from './playlist.js';
import { Roll } from './roll.js';
import { Store } from './store.js';
import { changes, pack, prepare, unpack, step } from './model.js';
import { barBeat, barOf, clock, grids } from './theory.js';
import { $, CMD, dialog, esc, icon, menu, say, under } from './ui.js';

for (const b of document.querySelectorAll('[title*=Ctrl]')) b.title = b.title.replace('Ctrl', CMD);
const app = new App(), S = () => app.state, on = (sel, ev, fn) => $(sel).addEventListener(ev, fn), pl = app.player;
Object.assign(app, { say, menu, adopt: prepare, announce: text => { $('#live').textContent = text; } }); const act = app.do = actions(app); window.studio = app;
app.views = { song: new Playlist($('#playlist'), app), notes: new Roll($('#roll'), app) };
const store = app.store = new Store(app); let songs = [];

// ---------------------------------------------------------------- fixed icons
for (const [id, name] of Object.entries({ stop: 'stop', play: 'play', repeat: 'loop', undo: 'undo', redo: 'redo', help: 'help', 'block-down': 'minus', 'block-up': 'plus', 'block-copy': 'copy', 'block-cut': 'cut', 'block-mute': 'mute', 'block-del': 'trash', 'block-more': 'more', 'song-out': 'out', 'song-in': 'in', 'note-down': 'minus', 'note-up': 'plus', more: 'more', lock: 'key', ghosts: 'ghost', 'note-del': 'trash', 'note-more': 'more', 'notes-out': 'out', 'notes-in': 'in', 'volume-icon': 'sound' })) $(`#${id}`).innerHTML = icon(name);
$('#export').innerHTML = `${icon('file')}<span>Export</span>`; $('#pick').insertAdjacentHTML('beforeend', icon('down'));

// ---------------------------------------------------------------- opening a song
async function open(week, was = {}) {
  store.save(); let p; try { const r = await fetch(`./songs/w${week}.json`); if (!r.ok) throw new Error(r.status); p = await r.json(); } catch { return say('This song could not be loaded', { label: 'Try again', run: () => open(week, was) }); }
  const now = was.project && was.project.src === p.src ? unpack(was.project) : store.mine(week, p.src);
  S().week = week; app.model.load(p, now); try { localStorage.setItem('52songs-studio/last', week); } catch { /* fine */ } if (location.hash !== `#week-${week}` && (location.hash || week !== songs[0]?.week)) history.replaceState(null, '', `#week-${week}`);
  const q = app.project, hook = q.sections.find(s => s.hook) || q.sections[0], x = app.index, inHook = c => c.t >= hook.t - 2 && c.t < hook.t + hook.len, voice = q.tracks.find(t => t.role === 'vocal');
  const first = x.clips.get(was.clip) || (voice && x.lanes.get(voice.id).find(inHook)) || q.clips.find(inHook) || q.clips[0];
  if (first) app.select([first.id]); for (const v of Object.values(app.views)) { v.fit(); v.home?.(hook); } pl.rest = pl.home = was.at ?? hook.t; pl.tell('seek');
  store.open(week);
}
const day = at => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), text = (...lines) => { const d = document.createElement('div'); d.append(...lines.map(l => { const p = document.createElement('p'); p.textContent = l; return p; })); return d; };
/** a version saved before the song itself was revised: offered, never forced */
app.older = (project, at) => dialog('The song was updated', text(`You changed this song on ${day(at)}. Since then the song itself has been updated.`, 'Your version is kept either way.'), [{ label: 'Open my version', run: () => { app.model.edit('my earlier version', () => prepare(project)); } }, { label: 'Use the updated song', main: true }]);
/** changed on two devices: the person decides; resolves true for the other version */
app.choose = d => new Promise(done => { let other = false; dialog('Changed in two places', text(`Another version of this song was saved on ${day(d.at)}${d.changes?.length ? `: ${d.changes.slice(0, 3).join('; ')}${d.changes.length > 3 ? ' and more' : ''}` : ''}.`, 'Which one do you want to go on with? The other one is kept as a backup.'), [{ label: 'The other version', run: () => { other = true; } }, { label: 'The one on this screen', main: true }]).addEventListener('close', () => done(other), { once: true }); });
on('#pick', 'click', e => under(e.currentTarget, songs.map(s => ({ label: `Week ${+s.week}: ${s.title}`, hint: `${s.bpm} BPM`, on: s.week === S().week, run: () => s.week !== S().week && open(s.week) }))));
addEventListener('hashchange', () => { const w = /^#week-(\d+)$/.exec(location.hash)?.[1]; if (w && w !== S().week && songs.some(s => s.week === w)) open(w); });

// ---------------------------------------------------------------- playback bar
on('#play', 'click', act.song.play); on('#stop', 'click', act.song.stop); on('#repeat', 'click', act.song.repeat); on('#undo', 'click', () => app.undo()); on('#redo', 'click', () => app.redo());
on('#volume', 'input', e => pl.setVolume(+e.target.value)); on('#tempo', 'change', e => { act.song.tempo(+e.target.value); e.target.value = app.project.bpm; }); on('#tempo', 'keydown', e => { if (e.key === 'Enter') e.target.blur(); });
const radio = (sel, get, set) => { for (const b of $(sel).children) b.onclick = () => set(b.dataset.v); $(sel).addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; const b = [...$(sel).children], n = b[(b.findIndex(k => k.dataset.v === get()) + d + b.length) % b.length]; n.focus(); set(n.dataset.v); e.preventDefault(); e.stopPropagation(); }); };
const mark = (sel, v, attr = 'aria-checked') => { for (const b of $(sel).children) { b.setAttribute(attr, String(b.dataset.v === v)); b.tabIndex = b.dataset.v === v ? 0 : -1; } };
radio('#side', () => S().side, v => app.set({ side: v })); radio('#tabs', () => S().panel, v => app.set({ panel: v }));
radio('#mode', () => S().mode, v => { if (v === 'loop' && !S().pattern) return say('Open a loop first: select a block'); app.set({ mode: v }); });
function clockwork() { const p = app.project, b = pl.position; if (!p) return; $('#pos').textContent = barBeat(b, p); $('#time').textContent = clock(b, p); $('#meter').style.transform = `scaleX(${Math.sqrt(pl.peak).toFixed(3)})`; if (pl.playing) requestAnimationFrame(clockwork); }
pl.on(what => {
  if (what === 'progress') { $('#play').style.setProperty('--done', `${Math.round(pl.progress * 100)}%`); return; }
  const b = $('#play'), busy = pl.status === 'loading'; b.classList.toggle('busy', busy); if (busy) b.textContent = 'Loading'; else b.innerHTML = icon(pl.playing ? 'pause' : 'play'); b.setAttribute('aria-label', pl.playing ? 'Pause' : 'Play');
  if (what === 'status' && pl.status === 'failed') say('The sound did not start. A current version of Chrome, Edge, Firefox or Safari is needed.', { label: 'Try again', run: act.song.play });
  clockwork(); for (const v of Object.values(app.views)) v.ask();
});
app.hear = () => {   // a short taste of what an edit did, unless the song is playing anyway
  if (pl.playing || pl.status === 'off') return; const c = app.index.clips.get(S().clip), q = c && app.index.pats.get(c.p), n = q && (q.notes.find(m => S().notes.has(m.i)) || q.notes[0]); if (n) pl.audition(c, n, q.track);
};

// ---------------------------------------------------------------- the tools above each panel
on('#block-up', 'click', () => act.blocks.pitch(1)); on('#block-down', 'click', () => act.blocks.pitch(-1)); on('#block-copy', 'click', () => act.blocks.duplicate()); on('#block-cut', 'click', () => act.blocks.split()); on('#block-mute', 'click', act.blocks.mute); on('#block-del', 'click', act.blocks.remove);
on('#block-level', 'input', e => act.blocks.level(+e.target.value)); on('#note-up', 'click', () => act.notes.pitch(1)); on('#note-down', 'click', () => act.notes.pitch(-1)); on('#note-del', 'click', act.notes.remove); on('#loop-own', 'click', act.blocks.own);
on('#lock', 'click', () => app.set({ lock: !S().lock })); on('#ghosts', 'click', () => app.set({ ghosts: !S().ghosts })); on('#loop-name', 'change', e => act.notes.rename(e.target.value)); on('#loop-name', 'keydown', e => { if (e.key === 'Enter') e.target.blur(); });
for (const [k, v] of [['song', 'song'], ['notes', 'notes']]) { on(`#${k}-in`, 'click', () => app.views[v].zoom(app.views[v].zx * 1.4)); on(`#${k}-out`, 'click', () => app.views[v].zoom(app.views[v].zx / 1.4)); }
const gridItems = key => [...grids(app.project).map(g => ({ label: g.id === 'off' ? 'No grid' : `Grid: ${g.label}`, on: S()[key] === g.id, run: () => app.set({ [key]: g.id }) })), '-', { label: 'Follow the playhead', on: S().follow, run: () => app.set({ follow: !S().follow }) }], gridMenu = key => e => under(e.currentTarget, gridItems(key));
/** what small screens hide from the toolbars is in the menus there */
const hiddenHere = sel => !$(sel).offsetParent, gridItem = (sel, key, from) => hiddenHere(sel) && { label: 'Grid', hint: grids(app.project).find(g => g.id === S()[key])?.label, run: () => under($(from), gridItems(key)) }; on('#snap', 'click', gridMenu('snap')); on('#rsnap', 'click', gridMenu('rsnap'));
app.blockMenu = () => { const c = app.index.clips.get(S().clip), q = c && app.index.pats.get(c.p), t = q && app.index.tracks.get(q.track), n = S().sel.size; if (!c || !n) return [];
  return [{ label: 'Open the notes', key: 'Enter', run: () => act.blocks.open(c.id) }, { label: 'Play this loop alone', run: () => { app.set({ mode: 'loop' }); pl.play(0).catch(() => {}); } }, { label: 'Repeat this part of the song', run: () => { const cs = [...S().sel].map(i => app.index.clips.get(i)); app.set({ loop: [Math.min(...cs.map(k => k.t)), Math.max(...cs.map(k => k.t + k.len))], looping: true, mode: 'song' }); } }, '-',
    { label: 'Octave up', key: 'Shift Up', run: () => act.blocks.pitch(12) }, { label: 'Octave down', key: 'Shift Down', run: () => act.blocks.pitch(-12) }, c.tr && { label: 'Original pitch', run: () => act.blocks.setPitch(0) }, t.kind === 'notes' && { label: 'Play with another instrument', run: () => { const r = $('#block-more').getBoundingClientRect(); menu(app.project.tracks.filter(k => k.kind === 'notes').map(k => ({ label: k.name, on: k.id === t.id, run: () => k.id !== t.id && act.blocks.instrument(k.id) })), r.left, r.bottom + 4); } }, '-',
    { label: 'Duplicate', key: 'Ctrl D', run: () => act.blocks.duplicate() }, { label: 'Copy', key: 'Ctrl C', run: act.blocks.copy }, { label: 'Cut', key: 'Ctrl X', run: act.blocks.cut }, { label: 'Paste at the playhead', key: 'Ctrl V', off: !act.blocks.canPaste, run: () => act.blocks.paste() }, '-',
    { label: 'Change only this one', off: app.index.uses.get(q.id).length < 2, run: act.blocks.own }, { label: 'Select every block with this loop', run: act.blocks.same }, hiddenHere('#block-level') && { label: 'Louder', run: () => act.blocks.level((c.g ?? 1) * 1.15) }, hiddenHere('#block-level') && { label: 'Softer', run: () => act.blocks.level((c.g ?? 1) / 1.15) }, gridItem('#snap', 'snap', '#block-more'), { label: c.mute ? 'Unmute' : 'Mute', key: 'M', run: act.blocks.mute }, { label: 'Delete', key: 'Del', run: act.blocks.remove }]; };
app.noteMenu = () => { const q = app.index.pats.get(S().pattern); if (!q) return []; const some = S().notes.size > 0, b = app.project.bar, drums = app.index.tracks.get(q.track).kind === 'drums';
  return [{ label: 'Octave up', key: 'Shift Up', run: () => act.notes.pitch(12) }, { label: 'Octave down', key: 'Shift Down', run: () => act.notes.pitch(-12) }, '-', !drums && { label: 'Longer', key: 'Alt Right', run: () => act.notes.lengthen(0.25) }, !drums && { label: 'Shorter', key: 'Alt Left', run: () => act.notes.lengthen(-0.25) }, { label: 'Louder', key: 'Alt Up', run: () => act.notes.velocity(1.15) }, { label: 'Softer', key: 'Alt Down', run: () => act.notes.velocity(1 / 1.15) }, { label: 'Straighten the timing', key: 'Q', run: act.notes.straighten }, '-',
    { label: 'Duplicate', key: 'Ctrl D', off: !some, run: act.notes.duplicate }, { label: 'Copy', key: 'Ctrl C', off: !some, run: act.notes.copy }, { label: 'Cut', key: 'Ctrl X', off: !some, run: act.notes.cut }, { label: 'Paste', key: 'Ctrl V', off: !act.notes.canPaste, run: () => act.notes.paste() }, { label: 'Select all', key: 'Ctrl A', run: act.notes.all }, gridItem('#rsnap', 'rsnap', '#note-more'), hiddenHere('#ghosts') && { label: 'Show the other instruments behind', on: S().ghosts, run: () => app.set({ ghosts: !S().ghosts }) }, '-',
    { label: `Loop length: ${+(q.len / b).toFixed(2)} bars`, run: () => { const r = $('#note-more').getBoundingClientRect(); menu([1, 2, 4, 8].map(k => ({ label: `${k} bar${k > 1 ? 's' : ''}`, on: Math.abs(q.len - k * b) < 1e-3, run: () => act.notes.length(k * b) })), r.left, r.bottom + 4); } }, some && { label: 'Delete', key: 'Del', run: act.notes.remove }]; };
on('#block-more', 'click', e => under(e.currentTarget, app.blockMenu())); on('#note-more', 'click', e => under(e.currentTarget, app.noteMenu()));

const count = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`, times = k => k === 1 ? 'plays once' : k === 2 ? 'plays twice' : `plays ${k} times`, plus = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
function draw(what) {
  const has = (...k) => k.some(x => what.has(x)), p = app.project, s = S(); if (!p) return; const x = app.index;
  if (has('project', 'week')) { $('#pick-week').textContent = `Week ${+p.week}`; $('#pick-title').textContent = p.title; $('#keyname').textContent = `${p.key}, ${/^\S+/.exec(p.meter)[0]}`; const t = $('#tempo'); if (document.activeElement !== t) t.value = p.bpm; t.disabled = app.readOnly; $('#undo').disabled = !app.model.canUndo; $('#redo').disabled = !app.model.canRedo; clockwork(); }
  if (has('side')) mark('#side', s.side); if (has('mode')) mark('#mode', s.mode); if (has('panel')) { mark('#tabs', s.panel, 'aria-selected'); document.body.dataset.panel = s.panel; requestAnimationFrame(() => app.views[s.panel].fit()); }
  if (has('save')) $('#save').textContent = s.save; if (has('loop', 'looping')) $('#repeat').setAttribute('aria-pressed', String(s.looping)); if (has('lock')) $('#lock').setAttribute('aria-pressed', String(s.lock)); if (has('ghosts')) $('#ghosts').setAttribute('aria-pressed', String(s.ghosts));
  if (has('snap', 'rsnap', 'week')) for (const [id, k] of [['#snap', 'snap'], ['#rsnap', 'rsnap']]) { const g = grids(p).find(q => q.id === s[k]) || grids(p)[1]; $(id).innerHTML = `<span><span class="long">Grid: </span>${g.label}</span>${icon('down')}`; }
  if (has('project', 'sel', 'clip', 'pattern', 'side')) {
    const cs = [...s.sel].map(i => x.clips.get(i)).filter(Boolean), one = cs.length === 1 && cs[0], q = one && x.pats.get(one.p), ts = new Set(cs.map(c => x.pats.get(c.p).track)), t = ts.size === 1 && x.tracks.get([...ts][0]);
    $('#block-act').hidden = !cs.length || app.readOnly; $('#block-chip').style.background = t ? t.color : ''; $('#block-name').textContent = one ? q.name : cs.length ? count(cs.length, 'block') : 'Song'; $('#block-info').textContent = one ? `${t.name}, ${times(x.uses.get(q.id).length)}` : cs.length ? (t ? t.name : count(ts.size, 'instrument')) : count(p.tracks.length, 'instrument');
    if (cs.length) { const tr = new Set(cs.map(c => c.tr || 0)); $('#block-pitch').textContent = tr.size > 1 ? 'Pitch' : `Pitch ${plus([...tr][0])}`; const l = $('#block-level'); if (document.activeElement !== l) l.value = cs[0].g ?? 1; $('#block-mute').setAttribute('aria-pressed', String(cs.every(c => c.mute))); }
  }
  if (has('project', 'clip', 'pattern', 'notes', 'side', 'sel')) {
    const q = x.pats.get(s.pattern), t = q && x.tracks.get(q.track), n = q ? x.uses.get(q.id).length : 0, name = $('#loop-name'); $('#note-act').hidden = !q || app.readOnly; $('#loop-chip').style.background = t ? t.color : ''; name.disabled = !q || app.readOnly; if (document.activeElement !== name) name.value = q ? q.name : 'No loop open'; name.title = q ? q.name : '';
    $('#loop-info').textContent = q ? `${t.name}${n > 1 ? `, ${times(n)}` : ''}` : 'select a block above'; $('#loop-own').hidden = n < 2; $('#lock').hidden = Boolean(t && t.kind === 'drums'); $('#note-pitch').textContent = s.notes.size ? count(s.notes.size, t && t.kind === 'drums' ? 'hit' : 'note') : 'All notes'; $('#note-del').disabled = !s.notes.size;
  }
}
app.on(draw);

// ---------------------------------------------------------------- keys
// after a click with the mouse the keyboard belongs to the song again (Space plays, arrows move), not to the button
for (const ev of ['click', 'change']) addEventListener(ev, e => { const b = e.target.closest?.('button, input[type=range]'); if (b && !b.closest('dialog, #menu') && !b.matches(':focus-visible')) b.blur(); });
const MOD = e => e.ctrlKey || e.metaKey;
addEventListener('keydown', e => {
  if (e.defaultPrevented || $('#dialog').open || !$('#menu').hidden) return; const el = document.activeElement, typing = el && (/^(text|number)$/.test(el.type) || el.isContentEditable), button = el && el.tagName === 'BUTTON', k = e.key, low = k.length === 1 ? k.toLowerCase() : k;
  if (typing) { if (k === 'Escape') el.blur(); return; } if (button && (k === 'Enter' || k === ' ') && el.id !== 'play') return; if (el && el.type === 'range' && /^(Arrow|Home|End|Page)/.test(k)) return;
  const v = app.views[S().panel], in_ = S().panel === 'notes', d = in_ ? act.notes : act.blocks, done = fn => { e.preventDefault(); fn(); };
  if (v.key?.(e)) return e.preventDefault();
  if (MOD(e)) { const m = { z: () => e.shiftKey ? app.redo() : app.undo(), y: () => app.redo(), c: () => d.copy(), x: () => d.cut(), v: () => d.paste(), d: () => d.duplicate(), a: () => d.all() }[low]; if (m) done(m); return; }
  const arrow = { ArrowUp: 1, ArrowDown: -1, ArrowRight: 1, ArrowLeft: -1 }[k];
  if (arrow && /Up|Down/.test(k)) return done(() => in_ && e.altKey ? act.notes.velocity(arrow > 0 ? 1.1 : 1 / 1.1) : d.pitch(arrow * (e.shiftKey ? 12 : 1)));
  if (arrow) return done(() => in_ && e.altKey ? act.notes.lengthen(arrow * 0.25) : d.nudge(arrow));
  const map = { ' ': act.song.play, Delete: () => d.remove(), Backspace: () => d.remove(), Home: act.song.toStart, Enter: () => S().clip && act.blocks.open(S().clip), Escape: () => { if (!v.stop()) in_ ? act.notes.none() : app.set({ sel: new Set() }); }, l: act.song.repeat, m: () => act.blocks.mute(), s: () => act.blocks.split(), q: act.notes.straighten, '?': help, '+': () => v.zoom(v.zx * 1.3), '=': () => v.zoom(v.zx * 1.3), '-': () => v.zoom(v.zx / 1.3) };
  if (map[low]) done(map[low]);
});

// ---------------------------------------------------------------- the bar between the panels
{ const bar = $('#split'), main = $('main'); let share = 0.47; const set = s => { share = Math.min(Math.max(s, 0.2), 0.8); main.style.setProperty('--share', `${share}fr`); main.style.setProperty('--rest', `${1 - share}fr`); }; try { set(+localStorage.getItem('52songs-studio/share') || share); } catch { set(share); }
  bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); const r = main.getBoundingClientRect(); bar.onpointermove = m => set((m.clientY - r.top) / r.height); bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = null; try { localStorage.setItem('52songs-studio/share', share); } catch { /* fine */ } }; });
  bar.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { set(share + (e.key === 'ArrowUp' ? -0.04 : 0.04)); e.preventDefault(); e.stopPropagation(); } }); }

// ---------------------------------------------------------------- files
let downloads = null; window.claude?.use?.('downloads').then(d => { downloads = d; }, () => {});
const fileName = ext => `week-${S().week} ${app.project.title.replace(/[^\w ()'-]+/g, '').trim()}${app.model.changed && !app.readOnly ? ' (my version)' : ''}.${ext}`;
async function give(name, data) { try { await downloads.save({ filename: name, data }); say(`${name} saved`); return true; } catch (e) { if (e?.code !== 'declined' && e?.name !== 'AbortError') say('The file was not saved'); return false; } }
async function mp3() {
  const stop = new AbortController(), box = document.createElement('div'); box.innerHTML = '<p id="mp3-now">Playing the song through at high speed.</p><p><progress id="mp3-bar" max="1" value="0"></progress></p>'; const name = fileName('mp3');
  const d = dialog('MP3 of this version', box, [{ label: 'Cancel', run: () => stop.abort() }]); d.addEventListener('close', () => stop.abort(), { once: true }); pl.pause();
  try {
    const { renderSong, encodeMp3 } = await import('./render.js'), bar = $('#mp3-bar', d), audio = await renderSong(app.project, { signal: stop.signal, onProgress: x => { bar.value = x * 0.6; } }); $('#mp3-now', d).textContent = 'Writing the MP3 file.';
    const file = await encodeMp3(audio, { title: app.project.title, signal: stop.signal, onProgress: x => { bar.value = 0.6 + x * 0.4; } }); if (!d.open) return;
    dialog('The MP3 is ready', `<p>${esc(name)}, ${(file.length / 1e6).toFixed(1)} MB</p>`, [{ label: 'Save the file', main: true, run: () => { give(name, file); } }]);
  } catch (e) { if (e.name !== 'AbortError') { d.close(); say(`The MP3 could not be made: ${e.message}`); } }
}
async function bundle() { try { const [{ midiFile }, { sonicPi }, { zip }] = await Promise.all([import('./export/midi.js'), import('./export/sonicpi.js'), import('./export/zip.js')]), p = app.project, base = fileName('').slice(0, -1); await give(`${base}.zip`, zip([{ name: `${base}.mid`, data: midiFile(p) }, { name: `${base}.rb`, data: sonicPi(p) }, { name: `${base}.json`, data: JSON.stringify(pack(p)) }])); } catch (e) { say(`The files could not be made: ${e.message}`); } }
function openFile() {
  const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { try { const p = unpack(JSON.parse(await f.files[0].text())); if (!p.tracks || !p.patterns || !p.clips || !songs.some(s => s.week === p.week)) throw new Error(); if (p.week !== S().week) await open(p.week); app.edit('open project file', () => prepare(p)) && say('Project file opened', { label: 'Undo', run: () => app.undo() }); } catch { say('This is not a project file of this studio'); } }; f.click();
}
function list() {
  const c = changes(app.model.original, app.model.project), text = `Week ${+S().week}, ${app.model.original.title}: my changes\n${c.map(x => `- ${x}`).join('\n')}`, ul = document.createElement('ul'); ul.append(...c.map(x => { const li = document.createElement('li'); li.textContent = x; return li; }));
  const box = document.createElement('div'), note = document.createElement('p'); note.textContent = c.length ? `To put them into the Sonic Pi song itself, tell Claude in the chat: use my week ${+S().week} changes.` : 'Nothing yet. Drag a block or a note, and it shows up here.'; box.append(...(c.length ? [ul] : []), note);
  dialog(c.length ? count(c.length, 'change') : 'Your changes', box, c.length ? [{ label: 'Copy the list', run: () => { navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Copying was not allowed')); return false; } }] : []);
}
on('#export', 'click', e => { const c = app.model.changed, n = c ? changes(app.model.original, app.model.project).length : 0; under(e.currentTarget, [...(downloads ? [{ label: 'MP3 file', run: mp3 }, { label: 'MIDI, Sonic Pi and project files (zip)', run: bundle }, { label: 'Project file only', run: () => give(fileName('json'), JSON.stringify(pack(app.project))) }, '-'] : []), { label: 'Open a project file', run: openFile }, '-', { label: 'What I changed', hint: n ? String(n) : '', run: list }, { label: 'Back to the original', off: !c, run: act.song.reset }]); });

// ---------------------------------------------------------------- help
function help() {
  dialog('How the studio works', `<p>Rows are instruments. Coloured blocks are loops: a few bars of notes that can play in several places. Select a block to open its notes below.</p>
<dl><dt>Move a block</dt><dd>Drag it. Hold Alt to drag a copy.</dd><dt>Repeat or shorten it</dt><dd>Pull its right edge.</dd><dt>Change its pitch</dt><dd>Pitch buttons above, or the up and down keys. With Shift: a whole octave.</dd><dt>Change notes</dt><dd>Drag a note up or down for pitch, sideways for time, its end for length. Double-click an empty spot for a new one.</dd><dt>Loudness</dt><dd>The bars under the notes. Volume, mute and solo of an instrument are at its name.</dd><dt>Only this place</dt><dd>A loop that plays in four places changes in all four. "Change only this one" gives the block its own copy.</dd><dt>Sections</dt><dd>Click a name above the timeline to hear it over and over. Right-click to repeat, move or remove it.</dd><dt>Compare</dt><dd>My version and Original, top right. Every step can be undone.</dd></dl>
<dl><dt>Space</dt><dd>play or pause</dd><dt>${CMD} Z, ${CMD} Shift Z</dt><dd>undo, redo</dd><dt>${CMD} D, C, X, V, A</dt><dd>duplicate, copy, cut, paste, all</dd><dt>Arrow keys</dt><dd>pitch and time of what is selected</dd><dt>M, S, L, Q</dt><dd>mute, split, repeat, straighten the timing</dd><dt>${CMD} + wheel</dt><dd>zoom</dd></dl>
<p>On a phone: tap a block, then drag it. One finger scrolls, two fingers zoom, a long press opens the menu.</p>
<p><small>Sound: <a href="https://github.com/samaaron/supersonic">SuperSonic</a> by Sam Aaron (AGPL 3, engine files in vendor/engine), the synths and samples of <a href="https://sonic-pi.net">Sonic Pi</a> (MIT, CC0), MP3 by lamejs (LGPL 3).</small></p>`);
}
on('#help', 'click', help);
on('#more', 'click', e => under(e.currentTarget, [{ label: 'Play the whole song', on: S().mode === 'song', run: () => app.set({ mode: 'song' }) }, { label: 'Play only the open loop', on: S().mode === 'loop', off: !S().pattern, run: () => app.set({ mode: 'loop' }) }, '-', { label: 'My version', on: S().side === 'mine', run: () => app.set({ side: 'mine' }) }, { label: 'Original', on: S().side === 'original', run: () => app.set({ side: 'original' }) }, '-', { label: 'Tempo', hint: `${app.project.bpm} BPM`, off: app.readOnly, run: tempoPanel }, { label: 'Help', run: help }]));
function tempoPanel() {
  const el = document.createElement('div'); el.className = 'panel'; el.innerHTML = `<div class="wide"><span>Beats per minute</span><div class="step"><button type="button" aria-label="Slower">${icon('minus')}</button><output></output><button type="button" aria-label="Faster">${icon('plus')}</button></div></div>`; const [less, more] = el.querySelectorAll('button'), out = el.querySelector('output'), go = d => { act.song.tempo(app.project.bpm + d); out.textContent = app.project.bpm; };
  less.onclick = () => go(-1); more.onclick = () => go(1); out.textContent = app.project.bpm; dialog('Tempo', el, app.project.bpm !== app.model.original.bpm ? [{ label: `Back to ${app.model.original.bpm}`, run: () => act.song.tempo(app.model.original.bpm) }] : []);
}

// ---------------------------------------------------------------- start
addEventListener('claude:export', e => { const p = app.project, x = app.index; if (p) e.detail.setRows('#playlist', p.clips.map(c => { const q = x.pats.get(c.p); return { Instrument: x.tracks.get(q.track).name, Loop: q.name, 'Starts at bar': String(barOf(c.t, p)), Bars: String(+(c.len / p.bar).toFixed(2)), Pitch: c.tr ? step(c.tr) : '', Muted: c.mute ? 'yes' : '' }; })); });
async function start(was = {}) {
  draw(new Set(Object.keys(S()))); try { songs = await (await fetch('./songs/index.json')).json(); } catch { return say('The songs could not be loaded', { label: 'Try again', run: () => start(was) }); }
  let last = null; try { last = localStorage.getItem('52songs-studio/last'); } catch { /* fine */ } const want = [was?.week, /^#week-(\d+)$/.exec(location.hash)?.[1], last, songs[0].week].find(w => songs.some(s => s.week === w)); await open(want, was || {}); app.booted = true;
  try { if (!localStorage.getItem('52songs-studio/seen')) { localStorage.setItem('52songs-studio/seen', '1'); say(matchMedia('(pointer: coarse)').matches ? 'Tap a block, then drag it. Two fingers zoom.' : 'Drag a block to move it. Double-click it for its notes. Space plays.', null, 7000); } } catch { /* no hint */ }
}
window.claude?.hot?.snapshot?.(() => ({ week: S().week, clip: S().clip, at: pl.position, project: app.model.changed ? pack(app.model.project) : null }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
