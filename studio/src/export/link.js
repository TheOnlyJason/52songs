import { isOwn, ownFiles } from '../model.js';
import { calm, dialog, say } from '../ui.js';
import { LONGEST, given, proposed, tidy, unnamed } from '../naming.js';

const wait = ms => new Promise(r => setTimeout(r, ms)), PATIENCE = 45000;
const text = (...l) => { const box = document.createElement('div'); box.append(...l.map(t => { const p = document.createElement('p'); p.textContent = t; return p; })); return box; };

/** the song and its recordings with the page, where others can load them: '' or what is in the way */
async function online(app, on, gone) {
  const { store, record } = app, until = Date.now() + PATIENCE; if (!store.db) return 'Links work only in the published page on claude.ai.'; if (store.refused) return 'Only the owner of this page can save songs in it. A link from you shows the song without your changes.';
  store.save(); const saved = () => store.live && !store.dirty && !store.busy && !store.queue.size && !store.asking; while (!saved() && Date.now() < until && !gone()) await wait(150); if (gone()) return ''; if (store.refused || !saved() || /Not saved|Saved in this browser/.test(app.state.save)) return 'The song could not be saved online just now, so a link would not show it. Check the connection and try it again.';
  const own = [...new Set(ownFiles(app.project).values())], left = () => own.filter(src => record.keep.state(src) !== 'page'); for (const src of left()) if (/failed|full|alone|loose/.test(record.keep.state(src))) record.keep.retry(src);
  while (left().length && Date.now() < until && !gone()) { on(own.length - left().length, own.length); if (left().every(src => /full|alone|loose|missing/.test(record.keep.state(src)))) break; await wait(250); }
  const n = left().length; return gone() || !n ? '' : `${n === 1 ? 'One recording or sound' : `${n} recordings or sounds`} of this song could not be saved online. Whoever opens the link would hear it without ${n === 1 ? 'it' : 'them'}.`;
}

export async function sendLink(app, hash) {
  const d = dialog('Send a link', text('Saving the song online, so that others can open it.'), [{ label: 'Cancel' }]); let closed = false; d.addEventListener('close', () => { closed = true; }, { once: true }); const line = d.querySelector('.body p'), week = app.state.week;
  const [trouble, ui] = await Promise.all([online(app, (k, n) => { if (!closed) line.textContent = `Saving the recordings online, ${k + 1} of ${n}.`; }, () => closed || app.state.week !== week), Promise.race([Promise.resolve(window.claude?.use?.('ui')).catch(() => null), wait(8000)])]); if (closed || app.state.week !== week) return;
  if (!ui?.share) return void dialog('Send a link', text(trouble || 'Claude does not offer its Share window here. Save the MP3 and send that.'), [{ label: 'Close', main: true }]);
  if (/^(The song could not|Links work)/.test(trouble)) return void dialog('Send a link', text(trouble), [{ label: 'Close', main: true }]);
  if (location.hash !== hash) history.replaceState(null, '', hash); let now = null, share = null; const box = text('Friends who are signed in to Claude see the name of the song and a large Play button. They can listen, but change nothing of yours.', 'Everybody else is asked to sign in first. For them, save the MP3 and send that.', 'In the next window you decide who may open it, and copy the link there. Whoever can open this page can also find your other songs in it, with the recordings that are in them.', ...trouble ? [trouble] : []);
  const next = dialog('Send a link', box, [{ label: 'Choose who may open it', main: true, run: () => { if (now) share.set({ open: !now.open }); else say('Claude does not offer its Share window to you here. Save the MP3 and send that.'); return false; } }, ...app.saves?.() ? [{ label: 'Save the MP3', run: () => { app.mp3(); return false; } }] : []]), button = next.querySelector('.row .main'); button.dataset.share = '1';
  try { share = await ui.share({ at: button, change(s) { now = s; } }); } catch { now = null; }
}

const KEY = '52songs-studio/named', asked = new Set(); try { for (const week of JSON.parse(localStorage.getItem(KEY)) || []) asked.add(week); } catch { /* asked again, then */ }
const remember = week => { asked.add(week); try { localStorage.setItem(KEY, JSON.stringify([...asked].slice(-300))); } catch { /* the same */ } };
/** before a song without a name leaves the page, once for each: go() follows, with a name or without */
export function named(app, title, go) {
  const p = app.project, { week } = app.state; if (!isOwn(week) || app.readOnly || !unnamed(p) || asked.has(week)) return go();
  const box = document.createElement('div'), label = document.createElement('label'), field = document.createElement('input'), then = () => { remember(week); calm().then(() => { if (app.state.week === week) go(); }); };   // what follows opens the same window: only after this one has told everybody that it is closed
  const call = () => { const name = tidy(field.value); if (!name) { field.placeholder = 'Type a name first'; field.focus(); return false; } if (name !== app.project.title) app.edit('rename the song', q => ({ ...q, title: name })); then(); };
  Object.assign(field, { type: 'text', id: 'song-name', className: 'wide-field', maxLength: LONGEST, autocomplete: 'off', value: given(p) ? proposed(p) : p.title.trim() }); label.htmlFor = field.id; label.textContent = 'What is this song called? Others see its name with the link and the file.'; box.append(label, field);
  const d = dialog(title, box, [{ label: 'Go on without a name', run: then }, { label: 'Use this name', main: true, run: call }], { light: true }); field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (call() !== false) d.close(); } }; const use = d.querySelector('.row .main'), may = () => { use.disabled = !tidy(field.value); }; field.oninput = may; may(); field.placeholder = 'A name for it'; field.focus(); field.select();
}
