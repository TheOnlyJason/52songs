import * as M from '../model.js';
import { blobs } from '../blobs.js';
import { DRUMS } from './library.js';
import { seat } from './find.js';
import { usedOwn } from './own.js';
import { placed } from './try.js';

/** a sample that may lie in a folder, as one of the person's own sounds. null: it could not be read, and the person knows */
export async function ownOf(app, sound) {
  if (!sound.file) return sound; const { folders } = app.sounds; try { if (!folders.ready(sound)) await folders.prepare(sound); return await folders.own(sound); }
  catch (e) { app.say(e.closed ? `Choose the folder ${sound.file.folder} again to use its sounds` : `${sound.name} cannot be used: ${e.message}`, e.closed && { label: 'Choose it', run: () => folders.choose() }, 9000); return null; }
}
/** where a sound of the library goes when it is let go over the timeline: into the instrument there, or as a new one */
export function placeOver(p, sound, track) {
  if (!track || track.kind === 'audio') return null; const drum = DRUMS.has(sound.kind); if (sound.kind === 'kit') return track.kind === 'drums' ? { track: track.id, name: track.name } : null; if (drum !== (track.kind === 'drums')) return null; if (!drum) return { track: track.id, name: track.name };
  const o = seat(p, sound.kind, track.id); return o?.track === track.id && o.row !== undefined ? { track: o.track, row: o.row, name: track.rows[o.row] } : { track: track.id, row: 'new', name: `a new row in ${track.name}` };
}
export const overWords = (p, sound, track) => { const o = placeOver(p, sound, track); return !o ? `New instrument: ${sound.name}` : o.row === 'new' ? `New drum in ${track.name}` : `New sound for ${o.name}`; };

/** a sample lands on the timeline as a file from the computer does; an instrument of the library gives its sound to what lies there */
export async function dropOver(app, sound, { t, track }) {
  if (app.readOnly) return app.edit(); if (!sound.own && !sound.file) {
    const o = placeOver(app.project, sound, track); let id; if (!app.edit(o ? `${o.name}: ${sound.name}` : `new instrument ${sound.name}`, p => { const [q, made] = placed(p, sound, o); id = made; return q; })) return;
    app.say(o ? o.row === 'new' ? `${track.name} has a new row, ${sound.name}` : `${o.name} now plays ${sound.name}` : `${M.index(app.project).tracks.get(id).name} is in the song, still without notes`, { label: 'Undo', now: true, run: () => app.undo() }); return;
  }
  const { week } = app.state, own = await ownOf(app, sound); if (!own || app.state.week !== week) return; const src = Object.values(own.samples)[0].src, bytes = await blobs.get(src); if (!bytes) return app.say('This sound is not on this device');
  usedOwn(own.id); return app.takeFiles([new File([bytes], `${own.name}.wav`, { type: 'audio/wav' })], { t: t ?? undefined, track: track?.kind === 'audio' ? track.id : undefined });
}
