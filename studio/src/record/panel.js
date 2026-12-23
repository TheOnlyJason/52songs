// The panel "Recording" at the side.
import { dialog } from '../ui.js';
import { WORDS, used } from './keep.js';
import { roots } from '../model.js';
import { waveOf } from './waves.js';
import { coarse } from '../view.js';

export const el = (tag, more = {}, ...kids) => { const e = document.createElement(tag), { data, ...rest } = more; Object.assign(e, tag === 'button' ? { type: 'button', ...rest } : rest); Object.assign(e.dataset, data); e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };
export const secs = s => { const r = Math.round(s); return r < 60 ? `${s < 10 ? s.toFixed(1) : r} s` : `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; };

export function panel(host, app, api) {
  const { keep, blobs } = api, list = el('ul', { className: 'songs' }), others = el('div'), note = el('p', { className: 'quiet', textContent: 'Recordings are saved with the song. Whoever may open this page can hear them.' }); let around = [];
  host.append(el('section', { className: 'files' }, el('h3', { textContent: 'Sound files' }), el('p', { className: 'quiet', textContent: coarse() ? 'Choose WAV, MP3, FLAC or M4A files. They start at the playhead.' : 'Drop WAV, MP3, FLAC or M4A files on the timeline, or choose them. They start at the playhead.' }), el('button', { id: 'rec-file', textContent: 'Choose files', onclick: () => api.choose() })), el('section', {}, el('h3', { textContent: 'Recordings in this song' }), list, note), others);
  const show = src => { const name = used(app.project).get(src), ids = app.project.clips.filter(c => api.sampleOf(c.id)?.name === name).map(c => c.id); app.select(ids, ids[0]); app.set({ panel: 'song' }); app.views.song.show(ids); };
  const title = src => { const n = used(app.project).get(src), q = app.project.patterns.find(o => { const t = app.index.tracks.get(o.track), la = t?.voices[o.notes[0]?.x || 0]?.layers[0]; return la?.y === `*${n}`; }); return q?.name || 'Recording'; };
  function fill() {
    if (!app.project || host.hidden) return; const mine = [...used(app.project).keys()]; note.hidden = !mine.length;
    list.replaceChildren(...mine.length ? mine.map(src => { const k = keep.state(src), n = used(app.project).get(src), dur = app.project.samples[n].dur, lost = k === 'missing', again = /failed|full|offline|loose/.test(k); return el('li', { className: lost || again ? 'bad' : '' }, el('button', { className: 'name', title: 'Show it in the song', onclick: () => show(src) }, el('b', { textContent: title(src) }), el('small', { textContent: `${secs(dur)}. ${WORDS[k]}` })), lost && el('button', { textContent: 'Find it', onclick: () => api.replace(src) }), (lost || again) && el('button', { textContent: 'Try again', onclick: () => keep.retry(src) })); }) : [el('li', { className: 'none', textContent: 'None yet.' })]);
    const kept = roots(app.project), rest = around.filter(a => !mine.includes(a.src) && !kept.has(a.src) && !a.draft && a.seconds); others.replaceChildren(...rest.length ? [el('details', {}, el('summary', { textContent: `Not in this song (${rest.length})` }), el('ul', { className: 'songs' }, ...rest.map(a => el('li', {}, el('span', { className: 'name' }, el('b', { textContent: a.name || 'Recording' }), el('small', { textContent: `${secs(a.seconds)}${a.at ? `, ${new Date(a.at).toLocaleDateString([], { dateStyle: 'medium' })}` : ''}` })), el('button', { textContent: 'Add', ariaLabel: `Add ${a.name} to the song`, disabled: app.readOnly, onclick: () => add(a) }), el('button', { textContent: 'Delete', ariaLabel: `Delete ${a.name}`, onclick: () => erase(a) })))))] : []);
  }
  async function add(a) { if (!await blobs.get(a.src)) return app.say('This recording could not be found'); let w = waveOf(a.src); for (let i = 0; w.state === 'loading' && i < 100; i++) { await new Promise(r => setTimeout(r, 100)); w = waveOf(a.src); } if (w.state !== 'ready') return app.say('This recording could not be read'); api.place([{ src: a.src, dur: a.seconds, channels: a.channels || 2, name: a.name, wave: w, gain: 1 }]); }
  const erase = a => dialog('Delete this recording?', el('p', { textContent: `"${a.name}" is deleted here and on your other devices, for good. A song or an earlier version that uses it stays silent in that place. Undo does not bring it back.` }), [{ label: 'Delete', run: () => { keep.assets.then(s => blobs.erase(a.src, s)).then(() => { keep.forget(a.src); return look(); }, () => app.say('It could not be deleted. Is the connection working?')); } }, { label: 'Keep it', main: true }]);
  async function look() { const [here, page] = await Promise.all([blobs.list(), blobs.shelf()]), all = new Map(); for (const a of [...here, ...page]) all.set(a.src, { ...all.get(a.src), ...a }); around = [...all.values()].sort((a, b) => (b.at || 0) - (a.at || 0)); fill(); }
  keep.on(() => fill()); app.on(what => { if (what.has('project') || what.has('week')) fill(); }); return { shown: look, look: fill };
}
