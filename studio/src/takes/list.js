import { placed } from '../ui.js';
import { beside } from './beside.js';

const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const STATE = { open: 'Not decided', kept: 'Kept', back: 'Taken back' };
export function when(at, now = Date.now()) { const d = new Date(at), day = x => new Date(x).setHours(0, 0, 0, 0), ago = Math.round((day(now) - day(at)) / 864e5), clock = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }); return ago <= 0 ? `today ${clock}` : ago === 1 ? `yesterday ${clock}` : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(ago > 300 ? { year: 'numeric' } : {}) })} ${clock}`; }
export function panel(app, takes) {
  const open = host => {
    const none = make('p', 'takes-none', 'Changes from Claude and the other tools are listed here, so that you can hear them again and take them back later.'), list = make('ul', 'takes-all'), foot = make('p', 'takes-none', placed('This list is kept in this browser only.')); host.append(none, list, foot); const wide = new Set(), two = beside(app, takes, host);
    const draw = () => {
      if (host.hidden) return; const all = [...takes.list].reverse(), cmp = takes.compare.on, at = document.activeElement?.closest?.('.takes-all button'), focus = at && [at.closest('li').dataset.id, at.dataset.do]; none.hidden = all.length > 0; foot.hidden = !all.length;
      list.replaceChildren(...all.map(t => {
        const li = make('li', `is-${t.state}`), head = make('div', 'takes-head'), btn = (what, text, name, fn) => { const b = make('button', '', text); b.type = 'button'; b.dataset.do = what; b.setAttribute('aria-label', `${name}: ${takes.called(t)}`); b.onclick = fn; return b; }, mine = takes.open === t, act = make('div', 'takes-do'), going = cmp?.t === t; li.dataset.id = t.id;
        head.append(make('b', '', takes.called(t)), make('span', 'takes-state', mine ? 'Open' : STATE[t.state])); li.append(head, make('small', '', `${takes.maker(t)}, ${when(t.at)}${t.versions.length > 1 && t.state === 'kept' && !t.versions[t.last].mix ? `, idea ${t.last + 1} of ${t.versions.filter(v => !v.mix).length}` : ''}${t.state === 'kept' && t.off[t.last].size ? `, without ${t.off[t.last].size} ${t.off[t.last].size === 1 ? 'part' : 'parts'}` : ''}`));
        if (going) li.append(make('small', 'takes-now', takes.compare.words || `You hear ${takes.label(takes.compare.heard, t)}`)); const more = btn('parts', wide.has(t.id) ? 'Hide parts' : 'Parts', 'Parts', () => { if (wide.has(t.id)) wide.delete(t.id); else wide.add(t.id); draw(); }); more.setAttribute('aria-expanded', String(wide.has(t.id)));
        act.append(btn('hear', going ? 'Stop' : 'Compare', going ? 'Stop' : 'Before and after in turn', () => takes.compare.toggle(t)), more); if (!mine) act.append(btn('again', t.state === 'kept' ? 'Take back' : 'Bring back', t.state === 'kept' ? 'Take back' : 'Bring back', () => { if (takes.again(t.id) && innerWidth < 1100) app.shell.hide(); })); li.append(act);
        if (wide.has(t.id)) { const ul = make('ul', 'takes-what-all'); for (const h of takes.pieces(t, t.last)) ul.append(make('li', t.off[t.last].has(h.id) ? 'off' : '', `${h.text}${t.off[t.last].has(h.id) ? ' (left out)' : ''}`)); li.append(ul); } return li;
      })); if (focus) list.querySelector(`li[data-id="${focus[0]}"] button[data-do="${focus[1]}"]`)?.focus();
    };
    takes.on(draw); return { shown: () => { two(); draw(); } };
  };
  app.shell?.side({ id: 'takes', name: 'Changes', icon: 'takes', order: 50, open });
}
