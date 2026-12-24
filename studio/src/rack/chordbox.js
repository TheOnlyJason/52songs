import * as M from '../model.js';
import { chordOn, shapes } from './chords.js';
import { isBlack } from '../theory.js';
import { dialog } from '../ui.js';

const keyboard = l => { const lo = Math.floor(l[0] / 12) * 12, hi = Math.max(Math.ceil((l.at(-1) + 1) / 12) * 12, lo + 24), white = [], black = []; let x = 0; for (let n = lo; n < hi; n++) { const on = l.includes(n) ? ' class="on"' : ''; if (isBlack(n)) black.push(`<rect${on} x="${x - 2.5}" y="0" width="5" height="16"/>`); else { white.push(`<rect${on} x="${x}" y="0" width="8" height="26"/>`); x += 8; } } return `<svg viewBox="0 0 ${x} 26" aria-hidden="true"><g class="white">${white.join('')}</g><g class="black">${black.join('')}</g></svg>`; };
export function chordBox(app, { id, note, shift, beat, clip, track }) {
  const start = M.index(app.project).pats.get(id).notes, key = `chord${Date.now()}`, box = document.createElement('div'), list = shapes(app.project, id, note.i, app.key, shift, beat), all = []; box.className = 'rack-chords'; let chosen = null;
  const hear = s => app.player.playing ? null : app.player.audition(clip, s.notes.map(x => ({ ...note, n: M.round(x - shift), s: undefined })), track);
  for (const s of list) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = keyboard(s.notes); b.prepend(Object.assign(document.createElement('b'), { textContent: s.name })); b.setAttribute('aria-pressed', 'false'); b.onpointerenter = e => { if (e.pointerType === 'mouse') hear(s); };
    b.onclick = () => { const [notes, made] = chordOn(start, note.i, s.notes, shift); if (!app.edit(`chord ${s.name}`, p => M.setNotes(p, id, notes), { merge: key, long: true })) return; app.set({ notes: new Set(made) }); chosen = b; for (const o of all) o.setAttribute('aria-pressed', String(o === chosen)); hear(s); }; all.push(b); box.append(b); }
  dialog('Make a chord of it', box, [], { light: true });
}
