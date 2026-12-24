import { dialog } from '../ui.js';
import { emptySong, index } from '../model.js';
import { Kit } from './kit.js';

const DRUMS = ['kick', 'snare', 'clap', 'hat', 'open hat', 'rim', 'tom', 'perc', 'shaker', 'cowbell', 'cymbal'], WORDS = [[/kick|bass drum/i, 'kick'], [/snare/i, 'snare'], [/clap|snap/i, 'clap'], [/open/i, 'open hat'], [/hat|tick/i, 'hat'], [/crash|ride|cymbal/i, 'cymbal'], [/tom/i, 'tom'], [/shak/i, 'shaker'], [/rim|stick/i, 'rim'], [/bell/i, 'cowbell'], [/perc|conga|bongo/i, 'perc']];
const name = k => k === '808' ? '808' : `${k[0].toUpperCase()}${k.slice(1)}`;
let stand = null;
async function taste(app, sound) {
  const [p, id] = app.sounds.put(emptySong({ bpm: app.project.bpm, key: app.project.key }), null, sound.id), low = index(p).tracks.get(id).role === 'bass'; stand ||= new Kit(); stand.loudness(app.player.volume); clearTimeout(stand.over); if (stand.silent) stand.resume(); await stand.take(p, id); stand.hit(0, 1, low ? 36 : 60, undefined, 1); stand.over = setTimeout(() => stand.rest(), 8000);
}
export async function pick(app, { title, drums, now = () => null, like = '', close = false, use }) {
  await app.sounds.ready; const all = app.sounds.library().filter(s => DRUMS.includes(s.kind) === drums), kinds = [...new Set(all.map(s => s.kind))].sort((a, b) => drums ? DRUMS.indexOf(a) - DRUMS.indexOf(b) : 0), had = app.sounds.get(now())?.kind; let kind = kinds.includes(had) ? had : kinds.find(k => k === (drums && WORDS.find(([re]) => re.test(like))?.[1])) || kinds[0], text = '', chosen = null;
  const box = document.createElement('div'); box.className = 'picker'; box.innerHTML = '<input type="search" aria-label="Search for a sound" placeholder="Search"><div class="kinds" role="group" aria-label="Kinds"></div><div class="found" role="group" aria-label="Sounds"></div>'; const [field, row, list] = box.children, add = close && { label: 'Add it', main: true, run: () => { if (!chosen) { list.querySelector('button')?.focus(); return false; } use(chosen); } }, d = dialog(title, box, [add || { label: 'Done', main: true }], { light: true });
  const draw = () => {
    row.replaceChildren(...kinds.map(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name(k); b.setAttribute('aria-pressed', String(!text && k === kind)); b.onclick = () => { kind = k; text = field.value = ''; draw(); }; return b; }));
    const words = text.toLowerCase().split(/\s+/).filter(Boolean), found = text ? all.filter(s => words.every(w => `${s.name} ${s.kind} ${(s.tags || []).join(' ')}`.toLowerCase().includes(w))) : all.filter(s => s.kind === kind);
    list.replaceChildren(...found.slice(0, 200).map(s => { const b = document.createElement('button'), n = document.createElement('span'), t = document.createElement('small'); b.type = 'button'; b.dataset.id = s.id; n.textContent = s.name; t.textContent = (s.tags || []).slice(0, 3).join(', '); b.append(n, t); b.setAttribute('aria-pressed', String(s.id === (close ? chosen?.id : now()))); b.onclick = () => { if (close) { chosen = s; taste(app, s).catch(() => {}); } else use(s); for (const k of list.children) k.setAttribute('aria-pressed', String(k.dataset.id === (close ? s.id : now()))); }; if (close) b.ondblclick = () => { d.close(); use(s); }; return b; })); if (chosen && !found.includes(chosen)) chosen = null; if (!found.length) list.textContent = 'Nothing with these words.';
  };
  field.oninput = () => { text = field.value.trim(); draw(); }; field.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); }; draw(); return d;
}
