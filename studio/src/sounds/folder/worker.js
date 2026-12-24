import { features } from '../measure.js';
import { load } from '../library.js';
import { beatsOf, guess, hits } from '../mine.js';
import { resampled } from '../../loop/stretch.js';
import { pcm } from './pcm.js';

const RATE = 44100, LONGEST = 60, library = fetch(new URL('../library.json', import.meta.url)).then(r => r.json()).then(load);
/** measured at one rate, so that the same sound is as loud whatever rate its file has */
const even = s => !s?.channels || s.rate === RATE || s.seconds > LONGEST ? s : { seconds: s.seconds, rate: RATE, channels: s.channels.map(x => resampled(x, s.rate / RATE, Math.max(Math.round(x.length * RATE / s.rate), 1))) };
/** a sound is told by its first seconds; only loops are heard to their end */
function told({ channels: [l, r], rate, seconds }, name) {
  let same = !r; if (r) { same = true; for (let i = 0; i < l.length; i += 7) if (Math.abs(l[i] - r[i]) > 1e-4) { same = false; break; } } const f = features(l, same ? l : r, rate); if (!f) return { no: 'silent' }; const starts = hits(l, same ? l : r, rate).slice(0, 400).map(x => Math.round(x * 1e4) / 1e4), beats = beatsOf(name, seconds, starts); return { seconds, channels: same ? 1 : 2, f, starts, beats, kind: guess(name, f, seconds, starts, beats) };
}
onmessage = async ({ data: { id, file, sound, name } }) => {
  try { await library; } catch { return postMessage({ id, dead: true }); }   // without it nothing can be told apart: that says nothing about the file
  let bytes = null; if (!sound) try { bytes = await file.arrayBuffer(); } catch { return postMessage({ id, about: { no: 'gone' } }); }
  try { const s = even(sound || pcm(bytes, LONGEST)); postMessage(!s ? { id, decode: true } : !s.channels || s.seconds > LONGEST ? { id, about: { no: 'long', seconds: s.seconds } } : { id, about: told(s, name) }); } catch (e) { postMessage({ id, about: { no: 'unread', why: String(e?.message || e) } }); }
};
