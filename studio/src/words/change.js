import { linesOf } from '../score.js';
import { lay, textOf, told } from './fit.js';

const bare = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
/** a small field over a note: what is typed there takes the place of its word */
export function change(app, block, note, at = null) {
  const p = app.project, c = app.index.clips.get(block), track = c && app.index.pats.get(c.p).track, line = c && linesOf(p, 0, Infinity, { track }).find(l => l.c.id === block && l.syl.some(s => s.all.some(h => h.m.i === note))); if (!line) return false;
  const syl = line.syl.findIndex(s => s.all.some(h => h.m.i === note)), k = line.words.findIndex(w => w.syl.includes(syl)); if (k < 0) return false; document.querySelector('.words-now')?.remove();
  const v = app.views.notes, first = line.syl[line.words[k].syl[0]].all[0], o = v.open, box = v.stick.getBoundingClientRect(), x = at?.x ?? box.left + Math.max(v.x(first.m.t), v.gutter), y = at?.y ?? box.top + v.y(v.rowOf(o, first.m));
  const f = document.createElement('input'); Object.assign(f, { className: 'words-now', type: 'text', value: line.words[k].text, maxLength: 60, autocomplete: 'off', spellcheck: false, autocapitalize: 'off', enterKeyHint: 'done' }); f.setAttribute('aria-label', `The word “${bare(line.words[k].text)}”. Enter sings it, Escape leaves it as it is`); f.style.width = `${Math.max(line.words[k].text.length + 3, 9)}ch`; document.body.append(f);
  const w = f.offsetWidth; f.style.left = `${Math.max(Math.min(x - 8, innerWidth - w - 6), 6)}px`; f.style.top = `${Math.max(Math.min(y - 10, innerHeight - f.offsetHeight - 6), 6)}px`;
  let over = false; const done = keep => {
    if (over) return; over = true; const typed = f.value.trim(); f.remove(); v.scroll.focus({ preventScroll: true }); if (!keep || typed === line.words[k].text || app.project !== p) return;
    const words = textOf(line).split(' '); words.splice(k, 1, ...(typed ? [typed] : [])); const r = lay(p, line, words.join(' ')); if (!app.edit(typed ? 'change a word' : 'take a word away', () => r.project, { quiet: true })) return; const more = r.at.length - 1, what = told(r.fit); if (what || more) app.say(`${what || `“${bare(typed) || 'Nothing'}” is sung there now`}${more ? `${what ? '. Also' : ', also'} in ${more === 1 ? 'one more place' : `${more} more places`}` : ''}`, { label: 'Undo', now: true, run: () => app.undo() });
  };
  f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(true); } else if (e.key === 'Escape') done(false); }; f.onblur = () => done(true); f.oninput = () => { f.style.width = `${Math.max(f.value.length + 3, 9)}ch`; }; f.focus(); f.select(); return true;
}
