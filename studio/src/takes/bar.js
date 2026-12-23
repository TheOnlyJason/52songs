// The bar over the panels while a take is open: what it is, Before and After, Keep, Take back.
import { CMD, icon } from '../ui.js';

const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export function bar(app, takes) {
  const el = make('div', 'takes-bar'); el.id = 'take'; el.hidden = true; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Change to listen to'); document.querySelector('#room').before(el);
  const what = make('div', 'takes-what'), mark = make('i'), words = make('div'), title = make('b'), about = make('small'), seg = make('div', 'seg'), act = make('div', 'takes-act'), keep = make('button', 'takes-keep', 'Keep'), back = make('button', '', 'Take back'); mark.innerHTML = icon('takes'); words.append(title, about); what.append(mark, words);
  seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Version to hear'); keep.type = back.type = 'button'; keep.onclick = () => takes.keep(); back.onclick = () => takes.takeBack(); keep.title = `Keep the change (${CMD} Enter)`; back.title = `Back to how it was before (${CMD} Backspace)`; act.append(keep, back); el.append(what, seg, act);
  seg.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; const b = [...seg.children], n = b[(b.indexOf(document.activeElement) + d + b.length) % b.length]; n.focus(); n.click(); e.preventDefault(); e.stopPropagation(); });
  let built = 0; const draw = () => {
    const t = takes.open; if (el.hidden !== !t) { el.hidden = !t; document.body.classList.toggle('taking', Boolean(t)); } if (!t) { built = 0; return; }
    if (built !== t.id) {
      built = t.id; seg.replaceChildren(...[-1, ...t.versions.keys()].map(k => { const b = make('button', '', k < 0 ? 'Before' : t.versions.length > 1 ? '' : 'After'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = k; if (!b.textContent) { b.append(make('span', 'takes-long', 'Version '), make('span', 'takes-short', 'V'), String(k + 1)); b.setAttribute('aria-label', `Version ${k + 1}`); } b.onclick = () => takes.press(k); b.title = `Hear ${takes.label(k).toLowerCase()}${t.versions[k]?.title ? `: ${t.versions[k].title}` : ''} (B switches)`; return b; }));
    }
    for (const b of seg.children) { const on = +b.dataset.v === t.shown; b.setAttribute('aria-checked', String(on && !app.readOnly)); b.tabIndex = on ? 0 : -1; }
    const v = t.versions[t.shown]; title.textContent = `${takes.maker(t)}: ${t.title}`; about.textContent = app.readOnly ? 'You see the original' : t.shown < 0 ? 'You hear the song as it was before' : (t.versions.length > 1 ? [v.title, v.note] : [v.note || t.about || v.title]).filter(Boolean).join(': ') || 'You hear the song with the change'; what.title = [t.title, about.textContent].join('\n'); keep.textContent = t.versions.length > 1 ? `Keep ${t.last + 1}` : 'Keep'; keep.setAttribute('aria-label', t.versions.length > 1 ? `Keep version ${t.last + 1}` : 'Keep the change');
  };
  takes.on(draw); app.on?.(what => { if (what.has('side')) draw(); }); draw();
}
