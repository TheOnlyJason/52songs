import { isOwn, ownFiles, used } from '../model.js';
import { changedSince, lastSent, send, takeBack } from './share.js';
import { calm, dialog, say, placed } from '../ui.js';
import { addressOf } from '../shared.js';
import { LONGEST, given, proposed, tidy, unnamed } from '../naming.js';

const wait = ms => new Promise(r => setTimeout(r, ms)), PATIENCE = 45000;
const text = (...l) => { const box = document.createElement('div'); box.append(...l.map(t => { const p = document.createElement('p'); p.textContent = t; return p; })); return box; };

async function online(app, on, gone) {
  const { store, record } = app, until = Date.now() + PATIENCE; 
  const due = () => [...used(app.model.project).values()].some(n => app.model.project.samples[n].of?.due); while (due() && Date.now() < until && !gone()) await wait(150); store.save(); const saved = () => store.live && !store.dirty && !store.busy && !store.queue.size && !store.asking; while (!saved() && Date.now() < until && !gone()) await wait(150); if (gone()) return ''; if (store.refused || !saved() || /Not saved|Saved in this browser/.test(app.state.save)) return LATER;
  const own = [...new Set(ownFiles(app.project).values())], left = () => own.filter(src => record.keep.state(src) !== 'page'); for (const src of left()) if (/failed|full|alone|loose/.test(record.keep.state(src))) record.keep.retry(src);
  while (left().length && Date.now() < until && !gone()) { on(own.length - left().length, own.length); if (left().every(src => /full|alone|loose|missing/.test(record.keep.state(src)))) break; await wait(250); }
  const n = left().length; return gone() || !n ? '' : `${n === 1 ? 'One recording or sound' : `${n} recordings or sounds`} of this song could not be saved online. Whoever opens the link would hear it without ${n === 1 ? 'it' : 'them'}.`;
}

const on = at => new Date(at).toLocaleDateString([], { day: 'numeric', month: 'long' }), TITLE = 'Send a link', LATER = 'The song could not be saved online just now, so a link would not show it. Check the connection and try it again.';
export async function sendLink(app) {
  const { store } = app, { week } = app.state; if (!store.db) return stop('Links work only in the published page on claude.ai.');
  if (store.refused) return stop(LATER);
  const d = dialog(TITLE, text('Looking whether you sent it before.'), [{ label: 'Cancel' }]), gone = over(app, d, week); let sent; try { sent = await lastSent(app); } catch { return gone() ? undefined : stop(LATER); } if (gone()) return;
  if (!sent) return give(app); if (!changedSince(app, sent)) return offer(app, sent.key, '', sent);
  dialog(TITLE, text(sent.half ? 'The last time you sent this song, the connection broke. Send it once more.' : `Your link from ${on(sent.at)} still plays the song as it was then, and you have changed it since. Send it as it is now, and the same link plays the new one.`), [{ label: 'Take the link back', run: () => { back(app); return false; } }, ...sent.half ? [] : [{ label: 'Leave it as it was', run: () => { offer(app, sent.key, '', { ...sent, old: true }); return false; } }], { label: 'Send it as it is now', main: true, run: () => { give(app); return false; } }]);
}
/** whoever does not work on this page: a link cannot carry what they have here */
export function sendFile(app) {
  const can = app.saves?.(), box = text(placed(app.store.foreign(app.state.week) ? 'Whoever sent you this song can send the link to others, too. What you have changed in it is only in this browser.' : 'This song is only in this browser, so a link cannot carry it.'), can ? 'As a file you can send it to anybody.' : 'Files cannot be saved where the studio is open now, either.');
  dialog('Send this song', box, can ? [{ label: 'Save the MP3', main: true, run: () => { app.mp3(); return false; } }, ...app.clip ? [{ label: 'Save the video', run: () => app.clip.show() }] : []] : [{ label: 'Close', main: true }]);
}
const stop = why => void dialog(TITLE, text(why), [{ label: 'Close', main: true }]), over = (app, d, week) => { let closed = false; d.addEventListener('close', () => { closed = true; }, { once: true }); return () => closed || app.state.week !== week; };
async function give(app) {
  const d = dialog(TITLE, text('Saving the song online, so that others can open it.'), [{ label: 'Cancel' }]), line = d.querySelector('.body p'), gone = over(app, d, app.state.week), tell = (k, n) => { if (!gone()) line.textContent = `Saving the recordings online, ${k + 1} of ${n}.`; };
  const trouble = await online(app, tell, gone); if (gone()) return; if (trouble === LATER) return stop(trouble); let key, lost; try { ({ key, lost } = await send(app, tell)); } catch (e) { console.warn(e); return gone() ? undefined : stop(e.large ? 'This song is too large for a link. Save the MP3 and send that.' : LATER); } if (gone()) return;
  offer(app, key, lost && !trouble ? `${lost === 1 ? 'One recording or sound' : `${lost} recordings or sounds`} of this song could not be saved online. Whoever opens the link hears it without ${lost === 1 ? 'it' : 'them'}.` : trouble);
}
function back(app) {
  dialog(TITLE, text('The link stops working for everybody who has it. If you send the song again, it gets a new link.', 'What somebody has saved or recorded from it stays with them.'), [{ label: 'Keep the link' }, { label: 'Take it back', main: true, run: () => { away(app); return false; } }]);
}
function away(app) {
  const d = dialog(TITLE, text('Taking the link back.'), []), gone = over(app, d, app.state.week);
  const { week } = app.state; takeBack(app).then(() => { if (app.state.week === week && /^#link/.test(location.hash)) history.replaceState(null, '', isOwn(week) ? `#song-${week}` : `#week-${week}`); if (!gone()) dialog(TITLE, text('The link does not open this song any more. Whoever opens it reads that the song is no longer shared.'), [{ label: 'Close', main: true }]); }, e => { console.warn(e); if (!gone()) stop('The link could not be taken back just now, and may still work. Check the connection and try it again.'); });
}
/** the link itself: Claude's own window decides who may open the page */
async function offer(app, key, trouble = '', sent = null) {
  const { week } = app.state, hash = addressOf(key), ui = await Promise.race([Promise.resolve(window.claude?.use?.('ui')).catch(() => null), wait(8000)]); if (app.state.week !== week) return; if (!ui?.share) return stop(trouble || 'Claude does not offer its Share window here. Save the MP3 and send that.');
  if (location.hash !== hash) history.replaceState(null, '', hash); try { localStorage.setItem('52songs-studio/link', JSON.stringify([key, week])); } catch { /* then the page is asked */ } let now = null, share = null;
  const box = text(sent ? sent.old ? `The link plays the song as it was on ${on(sent.at)}.` : `The link from ${on(sent.at)} plays the song as it is: you have not changed it since.` : 'The link plays the song as it is now. What you change later stays with you until you send it again.', 'It gives this one song: no other songs, no takes that you did not choose, no muted recordings.', 'In the next window you decide who may open it, and copy the link there. Let them look, not edit: whoever may edit this page sees all your songs.', 'To listen, they have to be signed in to Claude. For somebody who is not, save the MP3 and send that.', ...trouble ? [trouble] : []);
  const who = document.createElement('p'); who.className = 'who'; box.append(who); const NONE = 'Claude does not offer its Share window to you here. Save the MP3 and send that.';
  const press = () => { if (now && !now.disabled) { share?.set({ open: !now.open }); if (now.action === 'copy') say('The link is copied'); } return false; };
  const next = dialog(TITLE, box, [{ label: 'Choose who may open it', main: true, run: press }, ...app.saves?.() ? [{ label: 'Save the MP3', run: () => { app.mp3(); return false; } }] : [], { label: 'Take the link back', run: () => { back(app); return false; } }]), button = next.querySelector('.row .main'); button.dataset.share = '1';
  const change = s => { now = s && s.action !== 'export' ? s : null; button.hidden = !now; button.disabled = Boolean(now?.disabled); if (!now) { who.textContent = NONE; return; } const alone = now.access === 'owner'; button.textContent = now.action === 'copy' ? 'Copy the link' : !now.access || alone ? 'Choose who may open it' : 'Get the link'; who.textContent = now.disabled || (alone ? 'At the moment only you can open it.' : now.access && now.description ? `${now.description.replace(/\.$/, '')}.` : ''); who.hidden = !who.textContent; };
  next.addEventListener('close', () => share?.release?.(), { once: true }); try { share = await ui.share({ at: button, change }); } catch { change(null); }
}

const KEY = '52songs-studio/named', asked = new Set(); try { for (const week of JSON.parse(localStorage.getItem(KEY)) || []) asked.add(week); } catch { /* asked again, then */ }
const remember = week => { asked.add(week); try { localStorage.setItem(KEY, JSON.stringify([...asked].slice(-300))); } catch { /* the same */ } };
/** heard (heard.js): what stands before the first file as well. One window for both questions, never two in a row */
export function named(app, title, go, heard = null) {
  const p = app.project, { week } = app.state; if (!isOwn(week) || app.readOnly || !unnamed(p) || asked.has(week)) return heard ? heard.once().then(on => { if (on && app.state.week === week) go(); }) : go();
  const box = document.createElement('div'), label = document.createElement('label'), field = document.createElement('input'), long = heard?.due() || '', then = () => { if (long) heard.settled(); remember(week); calm().then(() => { if (app.state.week === week) go(); }); };   // what follows opens the same window: only after this one has told everybody that it is closed
  const rename = name => { if (name !== app.project.title) app.edit('rename the song', q => ({ ...q, title: name })); }, proposal = given(p) ? proposed(p) : p.title.trim(), first = () => { const name = tidy(field.value); if (name && name !== tidy(proposal)) rename(name); heard.hear(); };
  const call = () => { const name = tidy(field.value); if (!name) { field.placeholder = 'Type a name first'; field.focus(); return false; } rename(name); then(); };
  Object.assign(field, { type: 'text', id: 'song-name', className: 'wide-field', maxLength: LONGEST, autocomplete: 'off', value: proposal }); label.htmlFor = field.id; label.textContent = 'What is this song called? Others see its name with the link and the file.'; box.append(label, field, ...(long ? text(`You have not heard it from the beginning yet. ${long}`).children : []));
  if (long) box.lastChild.style.marginTop = '12px'; const d = dialog(title, box, [{ label: 'Go on without a name', run: then }, ...(long ? [{ label: 'Hear it first', run: first }] : []), { label: 'Use this name', main: true, run: call }], { light: true }); field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (call() !== false) d.close(); } }; const use = d.querySelector('.row .main'), may = () => { use.disabled = !tidy(field.value); }; field.oninput = may; may(); field.placeholder = 'A name for it'; field.focus(); field.select();
}
