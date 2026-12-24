import { bring } from '../arrive.js';
import { LINE_RATE, elsewhere, lineUp, thin } from './line-up.js';
import { cover } from './paint.js';

// Making a video needs this file at its plain address, where Safari never gets it again once it was lost; reading a film can do with a copy of its own
const MOST = 180, library = () => bring('vendor/clip/mediabunny.js', { same: true, quiet: true }).catch(() => bring('vendor/clip/mediabunny.js?film', { quiet: true }));
export class FilmError extends Error {}
const NO_SOUND = 'This film has no sound, so nobody can tell where in the song it was made. Film it again with the sound on, or move it by hand.', NO_PICTURE = 'This browser cannot read the pictures of this film. On an iPhone choose "Most Compatible" under Settings, Camera, Formats, and film again; or open the studio in Safari.';

const opened = async file => { const { Input, ALL_FORMATS, BlobSource } = await library(), input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS }); let ok = false; try { ok = await input.canRead(); } catch { /* not a film */ } if (!ok) { input.dispose?.(); throw new FilmError('This file is not a film that can be read here. MP4, MOV and WebM work.'); } return input; };
/** the sound of a film, at 16 kHz, from its first picture on; null when it has none */
async function soundIn(input, file, from) {
  const { AudioBufferSink } = await library(), track = await input.getPrimaryAudioTrack(); if (!track) return null;
  if (await track.canDecode().catch(() => false)) { const parts = []; for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(0, from + MOST)) parts.push([timestamp - from, thin(Array.from({ length: buffer.numberOfChannels }, (_, k) => buffer.getChannelData(k)), buffer.sampleRate)]); const end = Math.max(0, ...parts.map(([t, x]) => t + x.length / LINE_RATE)), out = new Float32Array(Math.ceil(end * LINE_RATE)); for (const [t, x] of parts) { const at = Math.round(t * LINE_RATE); if (at >= 0) out.set(x.subarray(0, out.length - at), at); else if (-at < x.length) out.set(x.subarray(-at)); } return out; }
  // a kind of sound that WebCodecs does not know, but the browser's own player may
  try { const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await file.arrayBuffer()); return thin(Array.from({ length: b.numberOfChannels }, (_, k) => b.getChannelData(k)), b.sampleRate); } catch { return null; }
}
/** a chosen film: {file, w, h, secs, sound}. Everything stays on this device */
export async function readFilm(file) {
  const input = await opened(file); try {
    const track = await input.getPrimaryVideoTrack(); if (!track) throw new FilmError('There are no pictures in this file.'); if (!await track.canDecode().catch(() => false)) throw new FilmError(NO_PICTURE); const from = await track.getFirstTimestamp(), secs = await track.computeDuration() - from, w = await track.getDisplayWidth(), h = await track.getDisplayHeight(); return { file, w, h, secs, from, sound: await soundIn(input, file, from) };
  } finally { input.dispose?.(); }
}
/** whether the film has another part of the song in it. sound: the clip's, song: () => a promise of the whole song's, from thin() */
export const partIn = (film, sound, song) => film.sound && elsewhere(thin(sound.sound, sound.rate), song, film.sound);
/** where in the film the clip begins. sound: the clip's own, {sound: [l, r], rate}. {at, sure, whole, why?} */
export function placeOf(film, sound) { if (!film.sound || film.sound.every(v => Math.abs(v) < 1e-4)) return { at: 0, sure: 0, whole: film.secs >= sound.sound[0].length / sound.rate, why: NO_SOUND }; return lineUp(thin(sound.sound, sound.rate), film.sound); }
/** a few small pictures of this stretch, cut as the clip shows them: for freePlace() */
export async function glances(film, from, secs, { x, y, n = 10 }) {
  const w = 54, h = 96, c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }), out = []; for await (const s of pictures(film, Array.from({ length: n }, (_, i) => from + (i + 0.5) / n * secs))) if (s) { s.draw(g, ...cover(s.w, s.h, x, y).map(v => v / 20)); out.push({ w, h, data: g.getImageData(0, 0, w, h).data }); } return out;
}
/** the pictures of a film at these times (seconds from its first one), one after the other; before its beginning and behind its end it stands still. Also in a worker */
export async function* pictures({ file, from, secs }, times) {
  const input = await opened(file); try { const { VideoSampleSink } = await library(), sink = new VideoSampleSink(await input.getPrimaryVideoTrack()); let last = null; for await (const s of sink.samplesAtTimestamps(times.map(t => from + Math.min(Math.max(t, 0), Math.max(secs - 0.04, 0))))) { if (s) { if (last !== s) last?.close(); last = s; } yield last && { w: last.displayWidth, h: last.displayHeight, draw: (g, x, y, w, h) => last.draw(g, x, y, w, h) }; } last?.close(); } finally { input.dispose?.(); }
}
