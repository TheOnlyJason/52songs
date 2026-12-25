import { placed } from '../ui.js';
import { hunks } from './pieces.js';
import { differing, rows } from './sections.js';

const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }, LONGEST = 8, STAYS = new Set(['tempo', 'key', 'mix', 'master', 'vol', 'pan', 'mute', 'solo', 'tone', 'comp', 'drive', 'duck', 'rack', 'lines']);
const button = (text, fn, name) => { const b = make('button', '', text); b.type = 'button'; if (name) b.setAttribute('aria-label', name); b.onclick = fn; return b; };
export function arrows(seg) { seg.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; const b = [...seg.children], k = (b.indexOf(document.activeElement) + d + b.length) % b.length; b[k].click(); seg.children[k].focus(); e.preventDefault(); e.stopPropagation(); }); }
export function choice(seg, names, on, pick) {
  const key = names.join('|'); if (seg.dataset.of !== key) { seg.dataset.of = key; seg.setAttribute('role', 'radiogroup'); seg.replaceChildren(...names.map((n, k) => { const b = button(n, () => seg.pick(k)); b.setAttribute('role', 'radio'); return b; })); } seg.pick = pick;
  [...seg.children].forEach((b, k) => { b.setAttribute('aria-checked', String(k === on)); b.tabIndex = k === on ? 0 : -1; });
}

export function beside(app, takes, host) {
  const ways = takes.directions, box = make('div', 'takes-two'), top = make('div', 'takes-top'), seg = make('div', 'seg'), from = make('div', 'seg'), picture = make('div', 'takes-picture'), list = make('ul', 'takes-rows'), words = make('p', 'takes-none'), head = make('h3', '', 'Section by section'), whole = make('p', 'takes-none'); let chosen = null, timer = null;
  seg.setAttribute('aria-label', 'Direction to hear'); from.setAttribute('aria-label', 'Compared with'); arrows(seg); arrows(from); picture.setAttribute('aria-hidden', 'true'); const start = button('Try another direction', () => { ways.start(); end.focus(); }), end = button('Keep only this one', () => { ways.end(); start.focus(); }), both = button('', () => { const o = other(); if (o) ways.start(o.project); end.focus(); }); start.className = 'takes-start';
  top.append(seg, end, start, both); box.append(top, words, head, from, picture, whole, list); host.prepend(box);
  const other = () => { const l = ways.others; return l.find(o => o.key === chosen) || l[0]; };
  const turns = (o, i, j) => {
    const cmp = takes.compare, key = `${o.key} ${i} ${j}`; if (cmp.on?.t.key === key) return cmp.toggle(cmp.on.t); if (cmp.on) cmp.stop(true); const p = app.model.project, cut = (q, k) => { const s = q.sections[k]; return [s.t, s.t + Math.min(s.len, LONGEST * q.bar)]; };
    cmp.start({ key, title: `${p.sections[i].name}, both in turn`, names: [ways.here, o.name], versions: [{}], songs: [p, o.project], spans: [cut(p, i), cut(o.project, j)] });
  };
  const strip = (p, name, same) => { const d = make('div'), bar = make('div', 'takes-strip'); p.sections.forEach((s, k) => { const b = make('i', [s.hook && 'hook', same.has(k) && 'same'].filter(Boolean).join(' ')); b.style.flexGrow = s.len; bar.append(b); }); d.append(make('small', '', name), bar); return d; };
  const draw = () => {
    clearTimeout(timer); timer = null; if (host.hidden) return; const { two } = ways, l = ways.others, o = other(), p = app.model.project, cmp = takes.compare.on, was = document.activeElement?.closest?.('.takes-rows button'), focus = was && [was.closest('li').dataset.id, was.dataset.do];
    seg.hidden = !two || !takes.open; end.hidden = !two; start.hidden = Boolean(two); both.hidden = Boolean(two) || !takes.open || !o; if (o) both.textContent = `Keep ${ways.here} and ${o.name}`; if (two) choice(seg, two.names, two.shown, k => ways.show(k, { play: true }));
    words.textContent = two ? placed('Two whole versions of this song. Each keeps its own changes and its own Undo. The one you do not see is kept in this browser only.') : 'A second version of the whole song to try things in. This one stays as it is.'; words.hidden = !two && Boolean(o);
    head.hidden = picture.hidden = whole.hidden = list.hidden = !o; from.hidden = l.length < 2; if (!o) return list.replaceChildren(); choice(from, l.map(x => x.name), l.indexOf(o), k => { chosen = ways.others[k]?.key; draw(); });
    const all = rows(p, o.project).map(([i, j]) => ({ i, j, diff: i === null || j === null ? null : differing(p, i, o.project, j) })), same = k => new Set(all.filter(r => r.diff && !r.diff.length).map(r => r[k])); picture.replaceChildren(strip(p, ways.here, same('i')), strip(o.project, o.name, same('j'))); let before = -1;
    const about = hunks(o.project, p).filter(h => STAYS.has(h.kind)).map(h => h.text); whole.hidden = !about.length; whole.textContent = `In the whole song, here against ${o.name.toLowerCase()}: ${about.slice(0, 4).join('; ')}${about.length > 4 ? `; and ${about.length - 4} more` : ''}. This stays as it is when you take a section.`;
    list.replaceChildren(...all.map(({ i, j, diff }) => {
      const s = i === null ? o.project.sections[j] : p.sections[i], li = make('li', diff && !diff.length ? 'same' : ''), act = make('div', 'takes-do'), going = cmp && cmp.t.key === `${o.key} ${i} ${j}`, after = before; li.dataset.id = `${i} ${j}`; if (i !== null) before = i; const add = (what, b) => { b.dataset.do = what; act.append(b); };
      const lens = diff && s.len !== o.project.sections[j].len ? ', another length' : ''; li.append(make('b', '', s.name), make('small', '', !diff ? (i === null ? `Only in ${o.name.toLowerCase()}` : 'Only here') : diff.length ? `Different: ${diff.slice(0, 4).join(', ')}${diff.length > 4 ? ` and ${diff.length - 4} more` : ''}${lens}` : `The same${lens}`)); if (going) li.append(make('small', 'takes-now', `You hear ${takes.label(takes.compare.heard, cmp.t)}`));
      if (diff?.length || lens) add('hear', button(going ? 'Stop' : 'Compare', () => turns(o, i, j), `${going ? 'Stop' : 'Hear both in turn'}: ${s.name}`)); if (j !== null && (!diff || diff.length || lens)) add('take', button(i === null ? 'Add it here' : 'Take the other one', () => ways.take(o, i, j, after), `${i === null ? 'Add' : 'Take'} ${s.name} from ${o.name.toLowerCase()}`)); if (act.children.length) li.append(act); return li;
    })); if (focus) (list.querySelector(`li[data-id="${focus[0]}"] button[data-do="${focus[1]}"]`) || list.querySelector('button'))?.focus();
  };
  takes.on(draw); app.model.on(() => { if (!host.hidden && !timer) timer = setTimeout(draw, 200); }); return draw;
}
