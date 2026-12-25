import { familyOf } from '../brain/songs.js';

const PART = { lead: 'tune' };
/** the bands and songs a new song can have, in the order Project Brain finds best for this person. Apart from next.js, which the start page loads before anything of the Brain is there */
export const chooser = app => app.brain?.choose ? options => app.brain.choose(options.map(o => ({ ...o, traits: { mode: o.mode, ...(o.key ? { key: o.key } : {}), ...(o.bpm ? { bpm: o.bpm } : {}), band: [...new Set(o.parts.map(p => `${PART[p.role] || p.role}:${familyOf({ kind: 'notes', role: p.role, sound: p.voice, name: p.name })}`))].sort() } }))) : null;
