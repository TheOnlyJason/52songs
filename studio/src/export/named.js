import { isOwn } from '../model.js';
import { calm, dialog } from '../ui.js';
import { LONGEST, given, proposed, tidy, unnamed } from '../naming.js';

const KEY = '52songs-studio/named', asked = new Set(); try { for (const week of JSON.parse(localStorage.getItem(KEY)) || []) asked.add(week); } catch { /* asked again, then */ }
const remember = week => { asked.add(week); try { localStorage.setItem(KEY, JSON.stringify([...asked].slice(-300))); } catch { /* the same */ } };
/** before a song without a name leaves the page, once for each: go() follows, with a name or without */
export function named(app, title, go) {
  const p = app.project, { week } = app.state; if (!isOwn(week) || app.readOnly || !unnamed(p) || asked.has(week)) return go();
  const box = document.createElement('div'), label = document.createElement('label'), field = document.createElement('input'), then = () => { remember(week); calm().then(() => { if (app.state.week === week) go(); }); };   // what follows opens the same window: only after this one has told everybody that it is closed
  const call = () => { const name = tidy(field.value); if (!name) { field.placeholder = 'Type a name first'; field.focus(); return false; } if (name !== app.project.title) app.edit('rename the song', q => ({ ...q, title: name })); then(); };
  Object.assign(field, { type: 'text', id: 'song-name', className: 'wide-field', maxLength: LONGEST, autocomplete: 'off', value: given(p) ? proposed(p) : p.title.trim() }); label.htmlFor = field.id; label.textContent = 'What is this song called? Others see its name with the link and the file.'; box.append(label, field);
  const d = dialog(title, box, [{ label: 'Go on without a name', run: then }, { label: 'Use this name', main: true, run: call }], { light: true }); field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (call() !== false) d.close(); } }; field.focus(); field.select();
}
