import * as M from '../model.js';
import * as R from './steps.js';
import { say } from '../ui.js';
import { DRUMS } from '../sounds/library.js';
import { placed } from '../sounds/try.js';
import { CARRIED, carried, carries } from '../sounds/hand.js';
import { dropped } from '../sounds/folder/source.js';

// what is a whole song or a tune is no sound for a row, wherever it is let go
const isSong = f => /\.(midi?|flp|fsc|zip|json)$/i.test(f.name), EDGE = 0.24;

/** files of the computer and sounds of the Sound Finder, let go over the rows */
export function landing(rack) {
  const { app, list, host, tip } = rack, line = document.createElement('div'); line.className = 'landing'; line.hidden = true; host.append(line); let lit = null;
  const mainKit = p => p.tracks.find(t => t.kind === 'drums' && t.role === 'drums') || p.tracks.find(t => t.kind === 'drums' && t.role !== 'fx');
  /** {r} onto a row; {track, at} a new row there; {} below all rows */
  const spot = e => {
    const el = e.target.closest?.('.rr'), r = el && rack.rows[+el.dataset.r]; if (!r) return {}; if (r.kind === 'kit') return { track: r.track, at: 0, el, below: true }; if (r.kind === 'drum') { const b = el.getBoundingClientRect(), y = (e.clientY - b.top) / b.height; if (y < EDGE || y > 1 - EDGE) return { track: r.track, at: r.row + (y > 0.5 ? 1 : 0), el, below: y > 0.5 }; } return { r, el };
  };
  const words = ({ r, track }, s) => {
    const t = r && app.index.tracks.get(r.track); if (app.readOnly) return 'This is the original'; if (s?.kind === 'kit') return t?.kind === 'drums' || track ? `${s.name} for all of ${app.index.tracks.get(track || r.track).name}` : `New drums: ${s.name}`;
    if (r) return t.kind === 'audio' ? 'Into the song, on this row' : `New sound for ${r.name}`; if (track) return `New drum in ${app.index.tracks.get(track).name}`; return s ? DRUMS.has(s.kind) && mainKit(app.project) ? `New drum in ${mainKit(app.project).name}` : `New instrument: ${s.name}` : 'New row. A loop goes into the song';
  };
  const dark = () => { lit?.classList.remove('lands'); lit = null; line.hidden = tip.hidden = true; };
  const show = e => {
    dark(); const o = spot(e), box = o.el?.getBoundingClientRect(); tip.hidden = false; tip.textContent = words(o, carried()); tip.style.left = `${Math.max(Math.min(e.clientX + 16, innerWidth - tip.offsetWidth - 8), 4)}px`; tip.style.top = `${Math.max(e.clientY - 44, 4)}px`;
    if (o.r || (o.track && carried()?.kind === 'kit')) { lit = o.el; lit.classList.add('lands'); } else if (box) { line.hidden = false; Object.assign(line.style, { left: `${box.left}px`, width: `${box.width}px`, top: `${(o.below ? box.bottom : box.top) - 2}px` }); }
  };
  host.addEventListener('dragover', e => { if (!carries(e) || !app.project) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = app.readOnly ? 'none' : 'copy'; const b = list.getBoundingClientRect(); if (e.clientY > b.bottom - 14) list.scrollTop += 6; else if (e.clientY < b.top + 14 && e.clientY > b.top) list.scrollTop -= 6; show(e); });
  host.addEventListener('dragleave', e => { if (!host.contains(e.relatedTarget)) dark(); }); addEventListener('dragend', dark);
  host.addEventListener('drop', e => {
    if (!carries(e) || !app.project) return; e.preventDefault(); e.stopPropagation(); const o = spot(e), sound = e.dataTransfer.types.includes(CARRIED) ? carried() : null; dark(); if (app.readOnly) return void app.edit(); if (sound) return void bySound(sound, o);
    const folder = dropped(e.dataTransfer), files = [...e.dataTransfer.files]; if (folder) return void folder.then(l => app.sounds.takeFolders(l)); byFiles(files, o).catch(x => { console.error(x); say('These files could not be read'); });
  });

  async function bySound(sound, o) { const { week } = app.state, own = await app.sounds.ownOf(sound); if (own && app.state.week === week) put([own], o); }
  async function byFiles(files, o) {
    const { week } = app.state, to = o.r && app.index.tracks.get(o.r.track); if (to?.kind === 'audio') return app.takeFiles(files, { track: to.id }); const away = files.filter(isSong), sounds = [], wrong = [];
    for (const f of files.filter(f => !isSong(f))) { say(`Reading "${f.name.normalize('NFC')}"`, null, 0); const { added, failed } = await app.sounds.add([f]); if (added[0] && !(added[0].kind === 'loop' && !o.r && !o.track)) sounds.push(added[0]); else if (!o.r && !o.track && (added[0] || /longer/.test(failed[0]?.why))) away.push(f); else if (failed[0]) wrong.push(`${f.name.normalize('NFC')} was not added: ${failed[0].why}${/longer/.test(failed[0].why) ? '. Drop it on the timeline' : ''}`); }
    app.sounds.fresh?.(); if (app.state.week !== week) return say('Another song is open now: the files were not added'); if (sounds.length) put(sounds, o, wrong); else if (wrong.length) say(wrong[0], null, 9000); if (away.length) await app.takeFiles(away);
  }
  /** the first one is for the row it was dropped on, the others come under it */
  function put(sounds, { r, track, at }, wrong = []) {
    let first = null; const names = [], done = app.edit(r ? `${r.name}: ${sounds[0].name}` : sounds.length > 1 ? `${sounds.length} new sounds` : `add ${sounds[0].name}`, p => {
      let q = p, id = r?.track || track, k = at; const note = (t, row) => { first ||= { track: t, row }; };
      for (const [i, s] of sounds.entries()) {
        const kit = id && M.index(q).tracks.get(id).kind === 'drums'; if (s.kind === 'kit') { const under = kit ? { track: id } : null, [n, t] = placed(q, s, under); q = n; note(t, 0); continue; }
        if (r && !i) { const row = kit ? r.row : undefined, set = kit && R.rowSettings(M.index(q).tracks.get(id), row); [q] = placed(q, s, { track: id, ...(kit ? { row } : {}) }); if (set) q = R.setRow(q, id, row, set); note(id, kit ? row : null); k = kit ? row + 1 : undefined; continue; }
        const into = kit ? id : DRUMS.has(s.kind) || ['fx', 'texture', 'loop'].includes(s.kind) ? mainKit(q)?.id : null; if (!into) { const [n, t] = placed(q, s, null); q = n; note(t, M.index(q).tracks.get(t).kind === 'drums' ? 0 : null); names.push(s.name); continue; }
        [q] = placed(q, s, { track: into, row: 'new' }); const last = M.index(q).tracks.get(into).rows.length - 1, to = kit && k !== undefined ? Math.min(k, last) : last; q = R.moveRow(q, into, last, to); if (kit && k !== undefined) k = to + 1; note(into, to); names.push(M.index(q).tracks.get(into).rows[to]);
      } return q;
    }); if (!done) return; for (const s of sounds) app.sounds.used(s.id);
    if (first) { rack.fold.set(first.track, false); rack.cur = null; rack.choose(first); rack.rows.find(x => x.track === first.track && x.row === first.row)?.el.scrollIntoView({ block: 'nearest' }); rack.hearRow(first.track, first.row); }
    say([r ? `${r.name} now plays ${sounds[0].name}` : '', names.length ? names.length === 1 ? `${names[0]} is a new row: click its steps` : `${names.length} new rows` : '', !r && !names.length ? `${sounds[0].name} is in the song` : '', ...wrong.slice(0, 1)].filter(Boolean).join('. '), { label: 'Undo', now: true, run: () => app.undo() }, 8000);
  }
}
