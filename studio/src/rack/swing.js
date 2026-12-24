import { isCompound } from '../theory.js';

// nothing here may import the model: compile.js stands on this, and the model on compile.js
const round = x => Math.round(x * 1e5) / 1e5;
export const sixteenth = p => isCompound(p) ? 1 / 6 : 1 / 4;
// a full swing stays a hair before the triplet, so that the two can be told apart
export const late = (p, swing = p.swing || 0) => swing * sixteenth(p) * 0.32;
const triplet = t => Math.abs(t * 3 - Math.round(t * 3)) < 5e-4 && Math.abs(t - Math.round(t)) > 0.1;
export const swung = (p, t, swing) => { const g = sixteenth(p), k = Math.round(t / g); return Math.abs(t - k * g) < 1e-3 && k % 2 ? round(t + late(p, swing)) : t; };
export const second = (p, t) => { const g = sixteenth(p), d = late(p), k = Math.round((t - d) / g); return Math.abs(k % 2) === 1 && (isCompound(p) || !triplet(t)) && Math.abs(t - d - k * g) < g * 0.1; };
export const straight = (p, t) => second(p, t) ? round(t - late(p)) : t;

const KINDS = [['crash', /crash|splash|crackle|vinyl|noise/i], ['kick', /kick|\bbd\b|bass drum|stomp/i], ['ghost', /ghost/i], ['open', /open/i], ['ride', /ride/i], ['hat', /hat|\btick/i], ['shaker', /shak|tamb|maraca|cabasa/i], ['tom', /tom\b|toms/i], ['snare', /snare|clap|snap|stick|\bsd\b|\bsn\b/i]];
export const kindOf = name => KINDS.find(([, re]) => re.test(name))?.[0] || 'perc';
