import { icon, under } from '../ui.js';
import { NAMED } from './colours.js';
import * as F from './effects.js';
import { el, slider } from './panel.js';

export const listed = l => l.length > 4 ? `${l.slice(0, 3).join(', ')} and ${l.length - 3} more` : l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0];
export const colours = (m, ids) => Object.entries(NAMED).map(([name, c]) => ({ label: `${name[0].toUpperCase()}${name.slice(1)}`, on: ids.every(id => F.channelOf(m.p, id).color === c), run: () => m.edit(`colour: ${m.called(ids)}`, p => ids.reduce((q, id) => F.setChannel(q, id, { color: c }), p)) }));

/** what the page "Effects" shows while several channels are chosen: only what acts on all of them */
export function several(m, page) {
  const ids = m.chosen(), all = fn => p => ids.reduce((q, id) => fn(q, id), p), button = (sign, text, key, run) => { const b = el('button', 'add'); b.dataset.f = key; b.innerHTML = icon(sign); b.append(el('span', '', text)); b.onclick = e => run(b, e); return b; };
  const share = slider('Shared reverb', x => m.edit('shared reverb', all((p, id) => F.setSend(p, id, x)), `send ${ids}`), { type: t => { const v = F.typed({ lo: 0, hi: 1, unit: '%' }, t); if (v !== null) m.edit('shared reverb', all((p, id) => F.setSend(p, id, v))); } }), box = el('div', 'slot'), one = el('button', 'flat', 'Choose only one'); one.dataset.f = 'only'; one.onclick = () => m.only(); box.append(share);
  page.replaceChildren(el('p', 'none', `${m.called(ids)}: what you do here, and their faders, M and S, act on all of them.`), one, button('plus', 'Make a group of them', 'group', () => m.group(ids)), button('sounds', 'Settings by name', 'names', (b, e) => under(b, m.named(), !e.detail)), button('plus', 'Add effect', 'add', (b, e) => under(b, m.choices(), !e.detail)), box, button('more', 'Colour, paste, take away', 'more', (b, e) => under(b, m.moves(), !e.detail)));
  return () => { const v = ids.map(id => F.channelOf(m.p, id).send || 0), x = Math.max(...v); share.show(x, v.some(k => Math.abs(k - x) > 0.004) ? 'mixed' : x ? `${Math.round(x * 100)} %` : 'off'); };
}
