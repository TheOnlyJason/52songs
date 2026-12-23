// Puts the page together: header, playback bar, the two panels with their tools, keys, files, saving.
import { App } from './app.js';
import { actions } from './actions.js';
import { Playlist } from './playlist.js';
import { Roll } from './roll.js';
import { Store } from './store.js';
import { STOPS } from './engine.js';
import { Shell } from './shell.js';
import { install } from './tools.js';
import { changes, checked, kindred, pack, prepare, step } from './model.js';
import { barBeat, barOf, clock, gridOf, grids } from './theory.js';
import { $, CMD, announce, calm, dialog, esc, hush, icon, menu, outdated, say, under, unmenu } from './ui.js';

for (const b of document.querySelectorAll('[title*=Ctrl]')) b.title = b.title.replace('Ctrl', CMD);
const app = new App(), S = () => app.state, on = (sel, ev, fn) => $(sel).addEventListener(ev, fn), pl = app.player;
Object.assign(app, { say, menu, unmenu, adopt: prepare, announce }); app.model.on(() => outdated()); const act = app.do = actions(app); window.studio = app;
app.views = { song: new Playlist($('#playlist'), app), notes: new Roll($('#roll'), app) };
const store = app.store = new Store(app); let songs = []; app.shell = new Shell(app); app.tools = install(app); on('#tool-close', 'click', () => app.shell.hide());
{ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@500;600&family=Barlow:wght@400;500;600&display=swap'; l.onload = () => Promise.all([500, 600].map(w => document.fonts.load(`${w} 13px "Barlow Semi Condensed"`))).then(() => Object.values(app.views).forEach(v => v.lettering()), () => {}); document.head.append(l); }   // from outside: nothing waits for it

// ---------------------------------------------------------------- fixed icons
for (const [id, name] of Object.entries({ stop: 'stop', play: 'play', repeat: 'loop', undo: 'undo', redo: 'redo', help: 'help', 'block-down': 'minus', 'block-up': 'plus', 'block-copy': 'copy', 'block-cut': 'cut', 'block-mute': 'mute', 'block-del': 'trash', 'block-more': 'more', 'song-out': 'out', 'song-in': 'in', 'note-down': 'minus', 'note-up': 'plus', more: 'more', lock: 'key', ghosts: 'ghost', 'note-del': 'trash', 'note-more': 'more', 'notes-out': 'out', 'notes-in': 'in', 'volume-icon': 'sound', follow: 'follow', draw: 'pencil', 'tool-close': 'close' })) $(`#${id}`).innerHTML = icon(name);
$('#export').innerHTML = `${icon('file')}<span>Export</span>`; $('#new-loop').innerHTML = `${icon('plus')}<span>New loop</span>`; $('#pick').insertAdjacentHTML('beforeend', icon('down'));

// ---------------------------------------------------------------- opening a song
let opening = 0;
/** nothing to play or show: the message stays until it is tried again; Play and the song's name try again too */
const missing = (text, again) => { app.retry = again; say(text, { label: 'Try again', run: again }, 0); };
async function open(week, was = {}) {
  const turn = ++opening; store.save(); let p; try { const r = await fetch(`./songs/w${week}.json`); if (!r.ok) throw new Error(r.status); p = await r.json(); } catch { return turn === opening && missing('This song could not be loaded. Is the connection working?', () => open(week, was)); }
  if (turn !== opening) return; app.retry = null; store.save();   // what was changed while this song was on its way
  let now = null; try { if (was.project?.src === p.src) now = checked(was.project); } catch { /* not usable */ } now ||= store.mine(week, p.src);
  S().week = week; app.model.load(p, now); try { localStorage.setItem('52songs-studio/last', week); } catch { /* fine */ } if (location.hash !== `#week-${week}` && (location.hash || week !== songs[0]?.week)) history.replaceState(null, '', `#week-${week}`);
  const q = app.project, hook = q.sections.find(s => s.hook) || q.sections[0], x = app.index, inHook = c => c.t >= hook.t - 2 && c.t < hook.t + hook.len, voice = q.tracks.find(t => t.role === 'vocal');
  const first = x.clips.get(was.clip) || (voice && x.lanes.get(voice.id).find(inHook)) || q.clips.find(inHook) || q.clips[0];
  if (first) app.select([], first.id); for (const v of Object.values(app.views)) { v.fit(); v.home?.(hook); } pl.rest = pl.home = was.at ?? hook.t; pl.tell('seek');
  store.open(week);
}
const day = at => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), text = (...lines) => { const d = document.createElement('div'); d.append(...lines.map(l => { const p = document.createElement('p'); p.textContent = l; return p; })); return d; };
let about = null;   // the song that a question on the screen is about: it goes when another one opens, and comes again with its song
app.on(() => { if (about && S().week !== about) $('#dialog').close(); });
const asked = d => { about = S().week; d.addEventListener('close', () => { about = null; }, { once: true }); return d; };
/** a version saved before the song itself was revised: offered, never forced */
app.older = async (project, at, skip) => { const week = S().week; await calm(); if (S().week === week) asked(dialog('The song was updated', text(`You changed this song on ${day(at)}. Since then the song itself has been updated.`, 'Your version is kept either way: Export, Earlier versions.'), [{ label: 'Open my version', run: () => { app.model.edit('my earlier version', () => prepare(project), { whole: true }); } }, { label: 'Use the updated song', main: true, run: () => { skip(); } }])); };
/** changed on two devices: the person decides; resolves true for the other version */
const few = l => Array.isArray(l) && l.length ? `${l.slice(0, 3).join('; ')}${l.length > 3 ? ' and more' : ''}` : '';
app.choose = async d => { const week = S().week; await calm(); return S().week === week && new Promise(done => { let other = false; asked(dialog('Changed in two places', text(`Another version of this song was saved on ${day(d.at)}${few(d.changes) && `: ${few(d.changes)}`}.`, 'Which one do you want to go on with? The other one is kept: Export, Earlier versions.'), [{ label: 'The other version', run: () => { other = true; } }, { label: 'The one on this screen', main: true }])).addEventListener('close', () => done(other), { once: true }); }); };
/** what was replaced: by the original, by a file, by a version from elsewhere */
async function earlier() {
  const box = document.createElement('div'), week = S().week, p = document.createElement('p'); p.textContent = 'Looking'; box.append(p); const d = dialog('Earlier versions', box, [], { light: true }), all = await store.versions(); if (!d.open || !box.isConnected || S().week !== week) return;
  p.textContent = all.length ? 'Each one was kept when something else took its place. What is on the screen now is kept too when you open one.' : 'None yet. Before something replaces your version as a whole, such as the original or a file, a copy of it is kept here.';
  const ul = document.createElement('ul'); ul.className = 'versions'; box.append(ul); ul.append(...all.slice(0, 30).map(v => {
    const li = document.createElement('li'), what = document.createElement('span'), when = document.createElement('b'), b = document.createElement('button'); when.textContent = day(v.at); what.append(when, ` ${few(v.changes)}`); b.type = 'button'; b.textContent = 'Open'; b.setAttribute('aria-label', `Open the version of ${day(v.at)}`); li.append(what, b);
    b.onclick = () => { let q; try { q = checked(JSON.parse(v.project)); } catch { return say('This version could not be read'); } d.close(); if (S().side === 'original') app.set({ side: 'mine' }); store.shelve(); if (app.edit('earlier version', () => prepare(q), { whole: true })) say(`This is the version of ${day(v.at)}`, { label: 'Undo', now: true, run: () => app.undo() }); }; return li;
  }));
}
on('#pick', 'click', e => !songs.length ? app.retry?.() : under(e.currentTarget, songs.map(s => ({ label: `Week ${+s.week}: ${s.title}`, hint: `${s.bpm} BPM`, on: s.week === S().week, run: () => s.week !== S().week && open(s.week) }))));
addEventListener('hashchange', () => { const w = /^#week-(\d+)$/.exec(location.hash)?.[1]; if (w && w !== S().week && songs.some(s => s.week === w)) open(w); });

// ---------------------------------------------------------------- playback bar
on('#play', 'click', act.song.play); on('#stop', 'click', act.song.stop); on('#repeat', 'click', act.song.repeat); on('#undo', 'click', () => app.undo()); on('#redo', 'click', () => app.redo());
const tempoFrom = f => { const v = parseFloat(f.value); if (Number.isFinite(v)) act.song.tempo(v); else if (f.validity.badInput) say('The tempo has to be a number, 40 to 260 beats per minute'); f.value = app.project.bpm; };   // Firefox lets letters be typed into a number field
on('#volume', 'input', e => { pl.setVolume(+e.target.value); e.target.setAttribute('aria-valuetext', `${Math.round(e.target.value * 100)} %`); }); on('#tempo', 'change', e => tempoFrom(e.target)); on('#tempo', 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });   // the same key press must not go on to the song
const radio = (sel, get, set) => { for (const b of $(sel).children) b.onclick = () => set(b.dataset.v); $(sel).addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; const b = [...$(sel).children], n = b[(b.findIndex(k => k.dataset.v === get()) + d + b.length) % b.length]; n.focus(); set(n.dataset.v); e.preventDefault(); e.stopPropagation(); }); };
const mark = (sel, v, attr = 'aria-checked') => { for (const b of $(sel).children) { b.setAttribute(attr, String(b.dataset.v === v)); b.tabIndex = b.dataset.v === v ? 0 : -1; } };
/** my version or the original. A block that only one of them has is open again on the way back, unless another one was opened meanwhile */
let away = null; const version = v => { if (v === S().side) return; const was = S().clip, back = away; hush(); app.set({ side: v }); away = was && S().clip !== was ? { clip: was, then: S().clip } : null; if (back && back.then === was && app.index.clips.has(back.clip)) app.select([back.clip]); };
radio('#side', () => S().side, version);
radio('#tabs', () => S().panel, v => { hush(); app.set({ panel: v }); });
radio('#mode', () => S().mode, v => { if (v === 'loop' && !S().pattern) return say('Open a loop first: select a block'); app.set({ mode: v }); });
let ticking = 0;   // one clock, however often something asks for it
function clockwork() { cancelAnimationFrame(ticking); const p = app.project, b = pl.position; if (!p) return; $('#pos').textContent = barBeat(b, p); $('#time').textContent = clock(b, p); $('#meter').style.transform = `scaleX(${Math.sqrt(pl.peak).toFixed(3)})`; if (pl.playing) ticking = requestAnimationFrame(clockwork); }
// sounds that neither come nor fail: a connection that hangs, a computer without a sound card
app.patience = 20000; let doubt = 0, doubted = false; const hope = () => { clearTimeout(doubt); if (doubted) hush(); if (pl.status === 'loading') doubt = setTimeout(() => { doubted = true; say('Still no sound. Is the connection working, and does this device have a loudspeaker?', { label: 'Load the page again', run: () => location.reload(), gone: () => { doubted = false; } }, 0); }, app.patience); };
let sorry = false;   // it says that the sounds could not be loaded: until they are, or it is tried again
pl.on(what => {
  if (what === 'progress' || what === 'status') hope();
  if (what === 'progress') { $('#play').style.setProperty('--done', `${Math.round(pl.progress * 100)}%`); return; }
  const b = $('#play'), busy = pl.status === 'loading'; b.classList.toggle('busy', busy); if (busy) b.textContent = 'Loading'; else b.innerHTML = icon(pl.playing ? 'pause' : 'play'); b.setAttribute('aria-label', pl.playing ? 'Pause' : 'Play');
  if (what === 'status' && sorry) hush();
  if (what === 'status' && pl.status === 'failed') { if (pl.unfit) say('This browser cannot play the studio. A current version of Chrome, Edge, Firefox or Safari can.', null, 9000); else { say('The sounds could not be loaded. Is the connection working?', { label: 'Try again', run: act.song.play, gone: () => { sorry = false; } }, 0); sorry = true; } }
  clockwork(); for (const v of Object.values(app.views)) v.ask();
});
app.hear = () => {   // a short taste of what an edit did, unless the song is playing anyway
  if (pl.playing || pl.status === 'off') return; const c = app.index.clips.get(S().clip), q = c && app.index.pats.get(c.p), n = q && (q.notes.find(m => S().notes.has(m.i)) || q.notes[0]); if (n) pl.audition(c, n, q.track);
};

// ---------------------------------------------------------------- the tools above each panel
on('#block-up', 'click', () => act.blocks.pitch(1)); on('#block-down', 'click', () => act.blocks.pitch(-1)); on('#block-copy', 'click', () => act.blocks.duplicate()); on('#block-cut', 'click', () => act.blocks.split()); on('#block-mute', 'click', act.blocks.mute); on('#block-del', 'click', act.blocks.remove);
on('#block-level', 'input', e => act.blocks.level(+e.target.value)); on('#block-level', 'dblclick', () => act.blocks.level(1)); on('#new-loop', 'click', e => under(e.currentTarget, app.views.song.newMenu())); on('#follow', 'click', () => app.set({ follow: !S().follow })); on('#draw', 'click', () => pencil()); on('#save', 'click', () => say(S().news || S().save || 'Nothing changed yet', null, 9000)); on('#state', 'click', () => S().side === 'original' ? version('mine') : app.set({ mode: 'song' }));
const pencil = (v = !S().draw) => { app.views.notes.auto = null; app.set({ draw: v }); };
on('#note-up', 'click', () => act.notes.pitch(1)); on('#note-down', 'click', () => act.notes.pitch(-1)); on('#note-del', 'click', act.notes.remove); on('#loop-own', 'click', () => act.blocks.own([S().clip]));
on('#lock', 'click', () => app.set({ lock: !S().lock })); on('#ghosts', 'click', () => app.set({ ghosts: !S().ghosts })); on('#loop-name', 'change', e => { act.notes.rename(e.target.value); e.target.value = app.index.pats.get(S().pattern)?.name ?? ''; }); on('#loop-name', 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
for (const [k, v] of [['song', 'song'], ['notes', 'notes']]) { on(`#${k}-in`, 'click', () => app.views[v].zoom(app.views[v].zx * 1.4)); on(`#${k}-out`, 'click', () => app.views[v].zoom(app.views[v].zx / 1.4)); }
const autoGrid = key => key === 'snap' && S().snap === 'auto', gridName = key => autoGrid(key) ? 'Auto' : gridOf(app.project, S()[key]).label;
const zooms = view => hiddenHere('#song-in') ? [1.4, 1 / 1.4].map(f => ({ label: f > 1 ? 'Zoom in' : 'Zoom out', run: () => { const v = app.views[view]; v.zoom(v.zx * f); } })) : [];
const gridItems = key => [key === 'snap' && { label: 'Grid: Auto', hint: 'by zoom', on: autoGrid(key), run: () => app.set({ snap: 'auto' }) }, ...grids(app.project).map(g => ({ label: g.id === 'off' ? 'No grid' : `Grid: ${g.label}`, on: !autoGrid(key) && gridOf(app.project, S()[key]).id === g.id, run: () => app.set({ [key]: g.id }) })), '-', ...zooms(key === 'snap' ? 'song' : 'notes'), { label: 'Follow the playhead', on: S().follow, run: () => app.set({ follow: !S().follow }) }], gridMenu = key => e => under(e.currentTarget, gridItems(key));
/** what small screens hide from the toolbars is in the menus there */
const hiddenHere = sel => !$(sel).offsetParent, gridItem = (sel, key) => hiddenHere(sel) && { label: 'Grid', hint: gridName(key), sub: () => gridItems(key) }; on('#snap', 'click', gridMenu('snap')); on('#rsnap', 'click', gridMenu('rsnap'));
/** fingers have no Shift key: every tap adds or takes away, as long as the message stands */
let picking = null;   // the panel in which several are being chosen: the message stands as long as that goes on
const several = what => ({ label: `Select several ${what}`, run: () => { say(`Tap the ${what} you want`, { label: 'Done', run: () => {}, gone: () => { picking = null; app.set({ many: false }); } }, 0); picking = S().panel; app.set({ many: true }); } });
app.blockMenu = touch => { const c = app.index.clips.get(S().clip), q = c && app.index.pats.get(c.p), t = q && app.index.tracks.get(q.track), n = S().sel.size; if (!c || !n) return []; if (app.readOnly) return [{ label: 'Look at the notes', key: 'Enter', run: () => act.blocks.open(c.id) }, { label: 'Hear this loop alone', run: () => { app.set({ mode: 'loop' }); pl.play(0).catch(() => {}); } }];
  const sound = t.kind === 'audio';
  return [!sound && { label: 'Open the notes', key: 'Enter', run: () => act.blocks.open(c.id) }, { label: sound ? 'Hear this recording alone' : 'Hear this loop alone', run: () => { app.set({ mode: 'loop' }); pl.play(0).catch(() => {}); } }, { label: 'Hear this part over and over', run: () => { const cs = [...S().sel].map(i => app.index.clips.get(i)); act.song.over(Math.min(...cs.map(k => k.t)), Math.max(...cs.map(k => k.t + k.len)), n > 1 ? 'This part' : q.name); } }, touch && several('blocks'), '-',
    !sound && { label: 'Octave up', key: 'Shift Up', run: () => act.blocks.pitch(12) }, !sound && { label: 'Octave down', key: 'Shift Down', run: () => act.blocks.pitch(-12) }, c.tr && { label: 'Original pitch', run: () => act.blocks.setPitch(0) }, t.kind === 'notes' && { label: 'Play with another instrument', sub: () => app.project.tracks.filter(k => k.kind === 'notes').map(k => ({ label: k.name, on: k.id === t.id, run: () => k.id !== t.id && act.blocks.instrument(k.id) })) }, '-',
    { label: 'Duplicate', key: 'Ctrl D', run: () => act.blocks.duplicate() }, { label: 'Split at the playhead', key: 'S', run: () => act.blocks.split() }, { label: 'Copy', key: 'Ctrl C', run: act.blocks.copy }, { label: 'Cut', key: 'Ctrl X', run: act.blocks.cut }, { label: 'Paste at the playhead', key: 'Ctrl V', off: !act.blocks.canPaste, run: () => act.blocks.paste() }, '-',
    !sound && { label: 'Change only this one', off: app.index.uses.get(q.id).length < 2, run: () => act.blocks.own() }, { label: sound ? 'Select every block of this recording' : 'Select every block with this loop', run: act.blocks.same }, hiddenHere('#block-level') && { label: 'Level', hint: `${Math.round((c.g ?? 1) * 100)} %`, sub: () => [...(sound ? [400, 300, 200] : []), 150, 125, 110, 100, 90, 75, 50, 25].map(v => ({ label: `${v} %`, on: Math.round((c.g ?? 1) * 100) === v, run: () => act.blocks.level(v / 100) })) }, gridItem('#snap', 'snap'), { label: c.mute ? 'Unmute' : 'Mute', key: 'M', run: act.blocks.mute }, { label: 'Delete', key: 'Del', run: act.blocks.remove }, ...app.extra('block', touch)]; };
app.noteMenu = touch => { const q = app.index.pats.get(S().pattern); if (!q) return []; const some = S().notes.size > 0, b = app.project.bar, drums = app.index.tracks.get(q.track).kind === 'drums';
  return [touch && several(drums ? 'hits' : 'notes'), { label: 'Select all', key: 'Ctrl A', run: act.notes.all }, { label: drums ? 'Add a hit' : 'Add a note', key: 'N', run: act.notes.insert }, '-', { label: 'Octave up', key: 'Shift Up', run: () => act.notes.pitch(12) }, { label: 'Octave down', key: 'Shift Down', run: () => act.notes.pitch(-12) }, !drums && { label: 'Longer', key: 'Alt Right', run: () => act.notes.lengthen(1) }, !drums && { label: 'Shorter', key: 'Alt Left', run: () => act.notes.lengthen(-1) }, { label: 'Louder', key: 'Alt Up', run: () => act.notes.velocity(1.15) }, { label: 'Softer', key: 'Alt Down', run: () => act.notes.velocity(1 / 1.15) }, { label: 'Straighten the timing', key: 'Q', run: act.notes.straighten }, '-',
    { label: 'Duplicate', key: 'Ctrl D', off: !some, run: act.notes.duplicate }, { label: 'Copy', key: 'Ctrl C', off: !some, run: act.notes.copy }, { label: 'Cut', key: 'Ctrl X', off: !some, run: act.notes.cut }, { label: 'Paste', key: 'Ctrl V', off: !act.notes.canPaste, run: () => act.notes.paste() }, some && { label: 'Delete', key: 'Del', run: act.notes.remove }, '-',
    { label: 'Loop length', hint: `${+(q.len / b).toFixed(2)} bar${q.len > b + 1e-3 ? 's' : ''}`, sub: () => [1, 2, 4, 8].map(k => ({ label: `${k} bar${k > 1 ? 's' : ''}`, on: Math.abs(q.len - k * b) < 1e-3, run: () => act.notes.length(k * b) })) }, app.index.uses.get(q.id).length > 1 && { label: 'Change only this one', run: () => act.blocks.own([S().clip]) }, gridItem('#rsnap', 'rsnap'), hiddenHere('#ghosts') && !drums && { label: 'Show the other instruments behind', on: S().ghosts, run: () => app.set({ ghosts: !S().ghosts }) }, hiddenHere('#lock') && !drums && { label: 'Keep moved notes in the key', on: S().lock, run: () => app.set({ lock: !S().lock }) }, ...app.extra('notes', touch)]; };
const fingers = () => matchMedia('(pointer: coarse)').matches; on('#block-more', 'click', e => under(e.currentTarget, app.blockMenu(fingers()))); on('#note-more', 'click', e => under(e.currentTarget, app.noteMenu(fingers())));

const count = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`, times = k => k === 1 ? 'plays once' : k === 2 ? 'plays twice' : `plays ${k} times`, plus = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
function draw(what) {
  const has = (...k) => k.some(x => what.has(x)), p = app.project, s = S(); if (!p) return; const x = app.index;
  if (has('project', 'week')) { $('#pick-week').textContent = `Week ${+p.week}`; $('#pick-title').textContent = p.title; $('#keyname').textContent = `${p.key}, ${/^\S+/.exec(p.meter)[0]}`; const t = $('#tempo'); if (document.activeElement !== t) t.value = p.bpm; t.disabled = app.readOnly; $('#undo').disabled = !app.model.canUndo; $('#redo').disabled = !app.model.canRedo; clockwork(); }
  if (has('side')) mark('#side', s.side); if (has('mode')) mark('#mode', s.mode); if (has('panel')) { document.body.dataset.panel = s.panel; requestAnimationFrame(() => app.views[s.panel]?.fit()); }
  if (has('save', 'trouble')) { const el = $('#save'), t = document.createElement('span'); t.textContent = s.save; el.innerHTML = s.trouble ? icon('warn') : ''; el.append(t); el.title = s.news || s.save; el.hidden = !s.save; el.classList.toggle('bad', s.trouble); } if (has('loop', 'looping')) $('#repeat').setAttribute('aria-pressed', String(s.looping)); if (has('lock')) $('#lock').setAttribute('aria-pressed', String(s.lock)); if (has('ghosts')) $('#ghosts').setAttribute('aria-pressed', String(s.ghosts)); if (has('follow')) $('#follow').setAttribute('aria-pressed', String(s.follow)); if (has('draw')) $('#draw').setAttribute('aria-pressed', String(s.draw));
  if (has('side', 'mode')) { const el = $('#state'); el.hidden = s.side === 'mine' && s.mode === 'song'; el.textContent = s.side === 'original' ? 'This is the original. Back to my version' : 'Only the open loop plays. Back to the song'; }
  if (has('snap', 'rsnap', 'week')) for (const [id, k] of [['#snap', 'snap'], ['#rsnap', 'rsnap']]) $(id).innerHTML = `<span><span class="long">Grid: </span>${gridName(k)}</span>${icon('down')}`;
  if (has('project', 'sel', 'clip', 'pattern', 'side')) {
    const cs = [...s.sel].map(i => x.clips.get(i)).filter(Boolean), one = cs.length === 1 && cs[0], q = one && x.pats.get(one.p), ts = new Set(cs.map(c => x.pats.get(c.p).track)), t = ts.size === 1 && x.tracks.get([...ts][0]);
    $('#block-act').hidden = !cs.length || app.readOnly; $('#block-tip').textContent = app.readOnly ? 'The original: to hear and compare' : 'Tap a block to change it'; $('#block-chip').style.background = t ? t.color : ''; $('#block-name').textContent = one ? q.name : cs.length ? count(cs.length, 'block') : 'Song'; $('#block-info').textContent = one ? `${t.name}, ${times(x.uses.get(q.id).length)}` : cs.length ? (t ? t.name : count(ts.size, 'instrument')) : count(p.tracks.length, 'instrument');
    if (cs.length) { const tr = new Set(cs.map(c => c.tr || 0)); $('#block-pitch').textContent = tr.size > 1 ? 'Pitch' : `Pitch ${plus([...tr][0])}`; const l = $('#block-level'), g = cs[0].g ?? 1; if (document.activeElement !== l) l.value = g; $('#block-loud').textContent = `${Math.round(g * 100)} %`; l.setAttribute('aria-valuetext', `${Math.round(g * 100)} %`); $('#block-mute').setAttribute('aria-pressed', String(cs.every(c => c.mute))); }
  }
  if (has('project', 'clip', 'pattern', 'notes', 'side', 'sel')) {
    const q = x.pats.get(s.pattern), t = q && x.tracks.get(q.track), n = q ? x.uses.get(q.id).length : 0, name = $('#loop-name'); $('#note-act').hidden = !q || app.readOnly; $('#loop-chip').style.background = t ? t.color : ''; name.disabled = !q || app.readOnly; if (document.activeElement !== name) name.value = q ? q.name : 'No loop open'; name.title = q ? q.name : '';
    $('#loop-info').textContent = q ? `${t.name}${n > 1 ? `, ${times(n)}` : ''}` : 'select a block above'; $('#loop-own').hidden = n < 2; $('#loop-own').lastElementChild.textContent = ` (of ${n})`; $('#new-loop').disabled = app.readOnly; $('#lock').disabled = $('#ghosts').disabled = Boolean(t && t.kind === 'drums'); $('#note-pitch').textContent = s.notes.size ? count(s.notes.size, t && t.kind === 'drums' ? 'hit' : 'note') : 'All notes'; $('#note-del').disabled = !s.notes.size;
  }
}
app.on(draw); app.on(() => { if (picking && (S().panel !== picking || !S().many)) hush(); });
// a button that has the keyboard and then goes away or cannot be used any more hands it to the panel
let held = null; addEventListener('focusin', e => { held = e.target.matches?.(':focus-visible') ? e.target : null; }); app.on(() => { if (held && (held.disabled || !held.offsetParent) && !$('#dialog').open && $('#menu').hidden) { held = null; app.views[S().panel].scroll.focus({ preventScroll: true }); } });
// the panel that was touched or tabbed into last has the keyboard
for (const [k, v] of Object.entries({ song: '#song', notes: '#notes' })) for (const ev of ['pointerdown', 'focusin']) on(v, ev, () => app.set({ panel: k }));

// ---------------------------------------------------------------- keys
// after a click with the mouse the keyboard belongs to the song again (Space plays, arrows move), not to the button
for (const ev of ['click', 'change']) addEventListener(ev, e => { const b = e.target.closest?.('button, input[type=range]'); if (b && !b.closest('dialog, #menu') && !b.matches(':focus-visible')) b.blur(); });
const MOD = e => e.ctrlKey || e.metaKey;
// the frame around the panel with the keyboard shows once the keyboard is used to get about (style.css)
addEventListener('keydown', e => { if (/^(Tab|Arrow.*|[.,])$/.test(e.key)) document.body.classList.add('bykey'); }, true); addEventListener('pointerdown', () => document.body.classList.remove('bykey'), true);
addEventListener('keydown', e => {
  if (e.defaultPrevented || $('#dialog').open || !$('#menu').hidden) return; const el = document.activeElement, typing = el && (/^(text|number|search|textarea)$/.test(el.type) || el.isContentEditable), button = el && el.tagName === 'BUTTON', k = e.key, low = k.length === 1 ? k.toLowerCase() : k;
  if (typing) { if (k === 'Escape') { if (el.id === 'tempo') el.value = app.project.bpm; if (el.id === 'loop-name') el.value = app.index.pats.get(S().pattern)?.name ?? ''; el.blur(); } return; } if (button && (k === 'Enter' || (k === ' ' && el.id !== 'play'))) return; if (el && el.type === 'range' && /^(Arrow|Home|End|Page)/.test(k)) return;
  const arrow = { ArrowUp: 1, ArrowDown: -1, ArrowRight: 1, ArrowLeft: -1 }[k]; if (el?.closest?.('#head, #bar') && (arrow || /^(Delete|Backspace)$/.test(k))) return;   // a button up there has the keyboard, not the song
  if (app.keys.some(fn => fn(e))) return e.preventDefault(); const v = app.views[S().panel], in_ = S().panel === 'notes', d = in_ ? act.notes : act.blocks, done = fn => { e.preventDefault(); fn(); };
  const busy = Object.values(app.views).find(w => w.drag); if (busy) { if (k === 'Escape' || (MOD(e) && low === 'z')) busy.stop(); if (!/^(Shift|Control|Alt|Meta)$/.test(k)) e.preventDefault(); return; }   // in the middle of a drag
  if (v.key?.(e)) return e.preventDefault(); if (e.repeat && !(arrow || /^(Page|[-+=])/.test(k) || (MOD(e) && /^[zy]$/.test(low)))) { if (MOD(e) || k === ' ') e.preventDefault(); return; }   // a key held down: only steps go on
  if (MOD(e)) { const m = { z: () => e.shiftKey ? app.redo() : app.undo(), y: () => app.redo(), c: () => d.copy(), x: () => d.cut(), v: () => d.paste(), d: () => d.duplicate(), a: () => d.all() }[low]; if (m) done(m); return; }
  if (arrow && /Up|Down/.test(k)) return done(() => in_ && e.altKey ? act.notes.velocity(arrow > 0 ? 1.1 : 1 / 1.1) : in_ && !e.shiftKey && app.views.notes.open?.drums ? act.notes.row(-arrow) : d.pitch(arrow * (e.shiftKey ? 12 : 1)));   // a drum grid has sounds as its rows
  if (arrow) return done(() => e.altKey ? in_ ? act.notes.lengthen(arrow) : act.blocks.lengthen(arrow) : d.nudge(arrow, e.shiftKey));
  const map = { ' ': act.song.play, Delete: () => d.remove(), Backspace: () => d.remove(), Home: act.song.toStart, Enter: () => S().clip && act.blocks.open(S().clip), Escape: () => { hush(); if (!in_) app.set({ sel: new Set() }); else if (S().notes.size) act.notes.none(); else if (S().draw) pencil(false); else { app.set({ panel: 'song' }); app.views.song.scroll.focus({ preventScroll: true }); } }, PageDown: () => act.song.bar(1), PageUp: () => act.song.bar(-1), p: () => pencil(), n: () => in_ ? act.notes.insert() : under($('#new-loop'), app.views.song.newMenu(), true), l: act.song.repeat, m: () => act.blocks.mute(), s: () => act.blocks.split(), q: act.notes.straighten, '?': help, '+': () => v.zoom(v.zx * 1.3), '=': () => v.zoom(v.zx * 1.3), '-': () => v.zoom(v.zx / 1.3) };
  if (map[low]) done(map[low]);
});

// ---------------------------------------------------------------- the bar between the panels
{ const bar = $('#split'), main = $('main'); let share = 0, own = 0; try { own = +localStorage.getItem('52songs-studio/share') || 0; } catch { /* fine */ }
  const set = s => { share = Math.min(Math.max(s, 0.2), 0.8); main.style.setProperty('--share', `${share}fr`); main.style.setProperty('--rest', `${1 - share}fr`); bar.setAttribute('aria-valuenow', Math.round(share * 100)); };
  /** until the bar is pulled: high enough to see every instrument, as far as that leaves an octave of notes below */
  const usual = () => { if (own) return; const css = getComputedStyle(main), all = Math.max(main.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom) - bar.offsetHeight - $('#desks').offsetHeight - (parseFloat(getComputedStyle($('#desks')).marginTop) || 0), 1), tools = $('#song .tools').offsetHeight + 2, { song, notes } = app.views; set(Math.min(Math.max(Math.min(tools + song.top + 32 * (app.project?.tracks.length || 9), all - tools - notes.top - 186) / all, 0.5), 0.7)); }, mine = s => { set(s); own = share; };
  own ? set(own) : usual(); app.on(what => { if (what.has('week')) usual(); }); new ResizeObserver(usual).observe($('#desks')); addEventListener('resize', usual);
  bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); const r = main.getBoundingClientRect(); bar.onpointermove = m => mine((m.clientY - r.top) / r.height); bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = null; keep(); }; }); const keep = () => { try { if (own) localStorage.setItem('52songs-studio/share', own); else localStorage.removeItem('52songs-studio/share'); } catch { /* fine */ } }; bar.addEventListener('dblclick', () => { own = 0; usual(); keep(); });
  bar.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { mine(share + (e.key === 'ArrowUp' ? -0.04 : 0.04)); keep(); e.preventDefault(); e.stopPropagation(); } }); }

// ---------------------------------------------------------------- files
let downloads = null; window.claude?.use?.('downloads').then(d => { downloads = d; }, () => {});
const fileName = ext => `week-${S().week} ${app.project.title.replace(/[^\w ()'-]+/g, '').trim()}${app.model.changed && !app.readOnly ? ' (my version)' : ''}.${ext}`;
async function give(name, data) { try { await downloads.save({ filename: name, data }); say(`${name} saved`); return true; } catch (e) { if (e?.code !== 'declined' && e?.name !== 'AbortError') say('The file was not saved'); return false; } }
/** muted instruments would be missing in a file: ask first. go(project, question asked); if it returns false the dialog stays */
function whole(title, go) {
  const gone = app.record?.absent(app.project) || []; if (gone.length) return dialog(title, text(`${gone.map(n => `"${n}"`).join(', ')} ${gone.length > 1 ? 'are' : 'is'} not on this device, so the file would be without ${gone.length > 1 ? 'them' : 'it'}.`, 'The panel Recording can look for a missing recording.'), [{ label: 'Make the file without', run: () => { setTimeout(() => sounding(title, go)); } }, { label: 'Not now', main: true }], { light: true }); return sounding(title, go);
}
function sounding(title, go) {
  const p = app.project, solo = p.tracks.some(t => t.solo), quiet = p.tracks.filter(t => t.mute || (solo && !t.solo)); if (!quiet.length) return go(p);
  dialog(title, text(`${quiet.length === p.tracks.length ? 'Every instrument is' : `${quiet.map(t => t.name).join(', ')} ${quiet.length > 1 ? 'are' : 'is'}`} muted at the moment${solo ? ' (solo is on)' : ''}.`, 'What should be in the file?'), [{ label: 'Only what I hear now', run: () => go(p) }, { label: 'All instruments', main: true, run: () => go({ ...p, tracks: p.tracks.map(t => ({ ...t, mute: false, solo: false })) }) }], { light: true });
}
async function mp3(p) {
  const stop = new AbortController(), box = document.createElement('div'); box.innerHTML = `<p id="mp3-now">${STOPS ? 'Playing the song through at high speed.' : 'Loading the sounds.'}</p><p><progress id="mp3-bar" max="1" value="0"></progress></p>`; const name = fileName('mp3');
  const d = dialog('MP3 of this version', box, [{ label: 'Cancel', run: () => stop.abort() }]); d.addEventListener('close', () => stop.abort(), { once: true }); pl.pause();
  try {
    const { renderSong, encodeMp3 } = await import('./render.js'), bar = $('#mp3-bar', box), now = $('#mp3-now', box), audio = await renderSong(p, { signal: stop.signal, onProgress: x => { bar.value = x * 0.6; }, onSlow: secs => { const m = Math.ceil(secs / 60); now.textContent = `This browser has to play the song through once, without sound: ${m} minute${m > 1 ? 's' : ''}. Leave this page in front until then.`; } }); now.textContent = 'Writing the MP3 file.';
    const file = await encodeMp3(audio, { title: p.title, signal: stop.signal, onProgress: x => { bar.value = 0.6 + x * 0.4; } }); if (!d.open) return;
    dialog('The MP3 is ready', `<p>${esc(name)}, ${(file.length / 1e6).toFixed(1)} MB</p>`, [{ label: 'Save the file', main: true, run: () => { give(name, file); } }]);
  } catch (e) { if (e.name !== 'AbortError') { d.close(); say(`The MP3 could not be made: ${e.message}`); } }
}
async function bundle(p) { try { const [{ midiFile }, { sonicPi }, { zip }] = await Promise.all([import('./export/midi.js'), import('./export/sonicpi.js'), import('./export/zip.js')]), base = fileName('').slice(0, -1); await give(`${base}.zip`, zip([{ name: `${base}.mid`, data: midiFile(p) }, { name: `${base}.rb`, data: sonicPi(p) }, { name: `${base}.json`, data: JSON.stringify(pack(app.project)) }, ...(await app.record?.files(p) || [])])); } catch (e) { say(`The files could not be made: ${e.message}`); } }
function openFile() {
  const f = openFile.field = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json';   // kept in `field`: Safari forgets it before a file has been chosen
  f.onchange = async () => { try { const p = checked(JSON.parse(await f.files[0].text())); if (!songs.some(s => s.week === p.week)) throw new Error(); if (p.week !== S().week) await open(p.week); if (p.week !== S().week) return; if (!kindred(p, app.model.original)) throw new Error(); if (S().side === 'original') app.set({ side: 'mine' }); store.shelve(); app.edit('open project file', () => prepare(p), { whole: true }) && say('Project file opened', { label: 'Undo', now: true, run: () => app.undo() }); } catch { say('This is not a project file of this studio'); } }; f.click();
}
function list() {
  const c = changes(app.model.original, app.model.project), text = `Week ${+S().week}, ${app.model.original.title}: my changes\n${c.map(x => `- ${x}`).join('\n')}`, ul = document.createElement('ul'); ul.append(...c.map(x => { const li = document.createElement('li'); li.textContent = x; return li; }));
  const box = document.createElement('div'), note = document.createElement('p'); note.textContent = c.length ? `To put them into the Sonic Pi song itself, tell Claude in the chat: use my week ${+S().week} changes.` : 'Nothing yet. Drag a block or a note, and it shows up here.'; box.append(...(c.length ? [ul] : []), note);
  dialog(c.length ? count(c.length, 'change') : 'Your changes', box, c.length ? [{ label: 'Copy the list', run: () => { navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Copying was not allowed')); return false; } }] : [], { light: true });
}
on('#export', 'click', e => { const c = app.model.changed, n = c ? changes(app.model.original, app.model.project).length : 0; under(e.currentTarget, [...(downloads ? [{ label: 'MP3 file', run: () => whole('MP3 of this version', p => { mp3(p); return false; }) }, { label: 'MIDI, Sonic Pi and project files (zip)', run: () => whole('MIDI, Sonic Pi and project files', p => { bundle(p); }) }, { label: 'Project file only', run: () => give(fileName('json'), JSON.stringify(pack(app.project))) }, '-'] : []), { label: 'Open a project file', run: openFile }, '-', { label: 'What I changed', hint: n ? String(n) : '', run: list }, { label: 'Earlier versions', run: earlier }, { label: 'Back to the original', off: !c, run: act.song.reset }, ...app.extra('export')]); });

// ---------------------------------------------------------------- help
function help() {
  const touch = fingers(), tabs = !hiddenHere('#tabs'), none = sel => getComputedStyle($(sel)).display === 'none', dl = l => `<dl>${l.filter(Boolean).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  dialog('How the studio works', `<p>Rows are instruments. Coloured blocks are loops: a few bars of notes that can play in several places. ${touch ? 'Tap' : 'Click'} a block and its notes open${tabs ? ' under Notes' : ' below'}.</p>${dl(touch ? [
    ['Move a block', 'Tap it, then drag it. A quick swipe scrolls, two fingers zoom.'], ['Everything else', 'Hold a finger on a block, a note or an empty place: a menu opens.'], ['Repeat or shorten it', 'Tap it, then pull its right end.'], ['Change its pitch', 'The minus and plus buttons above. Whole octaves are in the menu.'], ['Change notes', 'Tap a note, then drag it up or down for pitch, sideways for time, its end for length.'], ['Add notes', 'Tap twice on an empty place. With the pencil on, one tap does it. In the drum grid a tap adds a hit.'],
  ] : [
    ['Move a block', `Drag it. Hold Shift to drag a copy, ${CMD} to leave the grid.`], ['Repeat or shorten it', 'Pull its right edge.'], ['Change its pitch', 'The minus and plus buttons above, or the up and down keys. With Shift: a whole octave.'], ['Change notes', 'Drag a note up or down for pitch, sideways for time, its end for length.'], ['Add notes', 'Double-click an empty spot. With the pencil on, a click does it, and pulling makes the note longer. In the drum grid a click adds a hit.'], ['Delete', 'The Del key, or double-click a note.'],
  ])}${dl([
    ['New loop', none('#new-loop') ? `${touch ? 'Tap twice on' : 'Double-click'} an empty spot in a row.` : `The button above the timeline, at the playhead${touch ? '' : ', or double-click an empty spot in a row'}.`], ['Loudness', `${app.views.notes.folded ? 'Level, under the notes, opens the bars with' : 'The bars under the notes are'} the level of each note. Volume, mute and solo of an instrument are at its name.`], ['Only this place', 'A loop that plays in four places changes in all four. "Change only this one" gives the block its own copy.'], ['Sections', `${touch ? 'Tap' : 'Click'} a name above the timeline to hear only that part, to copy it, move it or remove it.`], ['Repeat a part', `Pull over the bar numbers. The ${none('#repeat') ? 'menu at the top right' : 'button beside Play'} switches it on and off.`], ['Compare', `My version and Original, ${hiddenHere('#side') ? 'in the menu at the top right' : 'at the top right'}. Every step can be undone.`], ['Earlier versions', 'What a file, the original or another device replaced is kept under Export.'],
  ])}${app.shell.helps.size ? `<h3>Tools</h3>${dl([...app.shell.helps])}` : ''}${touch ? '' : `<h3>Keys</h3>${dl([['Space', 'play or pause'], ['Arrow keys', 'time and pitch of what is selected (in a drum grid: its sound). With Shift: blocks a bar, notes a beat, pitch an octave. With Alt: the length, and the level of notes'], ['Enter, Esc', 'from a block to its notes, and back'], ['Comma, full stop', 'the previous and the next block or note'], [`${CMD} Z, ${CMD} Shift Z`, 'undo, redo'], [`${CMD} D, C, X, V, A`, 'duplicate, copy, cut, paste, all'], ['M, S, Q', 'mute, split at the playhead, straighten the timing'], ['P, N', 'pencil, new note or loop'], ['L, Home, Page Up, Page Down', 'repeat, playhead to the start, a bar back or on'], [`${CMD} + wheel`, 'zoom'], ['Menu key, right click', 'everything else']])}`}
<p><small>Sound: <a href="https://github.com/samaaron/supersonic">SuperSonic</a> by Sam Aaron (AGPL 3, engine files in vendor/engine), the synths and samples of <a href="https://sonic-pi.net">Sonic Pi</a> (MIT, CC0), MP3 by lamejs (LGPL 3).</small></p>`, [], { light: true });
}
on('#help', 'click', help);
on('#more', 'click', e => under(e.currentTarget, [{ label: 'Play the whole song', on: S().mode === 'song', run: () => app.set({ mode: 'song' }) }, { label: 'Play only the open loop', on: S().mode === 'loop', off: !S().pattern, run: () => app.set({ mode: 'loop' }) }, hiddenHere('#repeat') && { label: 'Repeat the marked part', on: S().looping, run: act.song.repeat }, ...(hiddenHere('#tabs') ? [] : ['-', ...zooms(S().panel)]), '-', { label: 'My version', on: S().side === 'mine', run: () => version('mine') }, { label: 'Original', on: S().side === 'original', run: () => version('original') }, '-', { label: 'Tempo', hint: `${app.project.bpm} BPM`, off: app.readOnly, run: tempoPanel }, ...app.extra('more'), '-', { label: 'Help', run: help }]));
function tempoPanel() {
  const el = document.createElement('div'); el.className = 'panel'; el.innerHTML = `<div class="wide"><label for="panel-bpm">Beats per minute</label><div class="step"><button type="button" aria-label="Slower">${icon('minus')}</button><input id="panel-bpm" type="number" min="40" max="260" step="1" inputmode="decimal"><button type="button" aria-label="Faster">${icon('plus')}</button></div></div>`; const [less, more] = el.querySelectorAll('button'), field = el.querySelector('input'), show = () => { field.value = app.project.bpm; }, go = d => { act.song.tempo(Math.min(Math.max(app.project.bpm + d, 40), 260)); show(); };
  for (const [b, d] of [[less, -1], [more, 1]]) { let timer = 0, n = 0; const off = () => { clearTimeout(timer); timer = 0; }, on = () => { go(d * (n > 12 ? 5 : 1)); n++; timer = setTimeout(on, n > 1 ? 110 : 420); }; b.onpointerdown = () => { n = 0; off(); on(); }; b.onpointerup = b.onpointercancel = b.onpointerleave = off; b.onclick = e => { if (!e.detail) go(d); }; }   // held down: on and on
  field.onchange = () => tempoFrom(field); field.onkeydown = e => { if (e.key === 'Escape') show(); }; show(); dialog('Tempo', el, app.project.bpm !== app.model.original.bpm ? [{ label: `Back to ${app.model.original.bpm}`, run: () => act.song.tempo(app.model.original.bpm) }] : [], { light: true });
}

// ---------------------------------------------------------------- start
addEventListener('claude:export', e => { const p = app.project, x = app.index; if (p) e.detail.setRows('#playlist', p.clips.map(c => { const q = x.pats.get(c.p); return { Instrument: x.tracks.get(q.track).name, Loop: q.name, 'Starts at bar': String(barOf(c.t, p)), Bars: String(+(c.len / p.bar).toFixed(2)), Pitch: c.tr ? step(c.tr) : '', Muted: c.mute ? 'yes' : '' }; })); });
async function start(was = {}) {
  for (let i = 0; i < 80 && !getComputedStyle(document.documentElement).getPropertyValue('--desk'); i++) await new Promise(r => setTimeout(r, 50));   // sizes on the canvases need the styles
  if (!getComputedStyle(document.documentElement).getPropertyValue('--desk')) return lost(true); hush();   // index.html
  draw(new Set(Object.keys(S()))); try { songs = await (await fetch('./songs/index.json')).json(); } catch { return missing('The songs could not be loaded. Is the connection working?', () => start(was)); }
  let last = null; try { last = localStorage.getItem('52songs-studio/last'); } catch { /* fine */ } const want = [was?.week, /^#week-(\d+)$/.exec(location.hash)?.[1], last, songs[0].week].find(w => songs.some(s => s.week === w)); await open(want, was || {}); await app.tools; app.booted = true;
  try { if (!localStorage.getItem('52songs-studio/seen')) { localStorage.setItem('52songs-studio/seen', '1'); say(fingers() ? 'Tap a block, then drag it. Two fingers zoom.' : 'Drag a block to move it. Double-click it for its notes. Space plays.', null, 7000); } } catch { /* no hint */ }
}
window.claude?.hot?.snapshot?.(() => ({ week: S().week, clip: S().clip, at: pl.position, project: app.model.changed ? pack(app.model.project) : null }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
