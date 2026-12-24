import { isOwn } from '../model.js';
import { dialog } from '../ui.js';
import { LONGEST, proposed, tidy, unnamed } from '../naming.js';

const asked = new Set();
/** before a song without a name leaves the page, once for each: go() follows, with a name or without */
export function named(app, title, go) {
  const p = app.project, { week } = app.state; if (!isOwn(week) || app.readOnly || !unnamed(p) || asked.has(week)) return go();
  const box = document.createElement('div'), label = document.createElement('label'), field = document.createElement('input'), then = () => { asked.add(week); setTimeout(() => { if (app.state.week === week) go(); }); };
  const call = () => { const name = tidy(field.value); if (!name) { field.focus(); return false; } if (name !== app.project.title) app.edit('rename the song', q => ({ ...q, title: name })); then(); };
  Object.assign(field, { type: 'text', id: 'song-name', className: 'wide-field', maxLength: LONGEST, autocomplete: 'off', value: proposed(p), placeholder: 'My song' }); label.htmlFor = field.id; label.textContent = 'What is this song called? The file and the link carry its name.'; box.append(label, field);
  const d = dialog(title, box, [{ label: 'Go on without a name', run: then }, { label: 'Use this name', main: true, run: call }], { light: true }); field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (call() !== false) d.close(); } }; field.focus(); field.select();
}
