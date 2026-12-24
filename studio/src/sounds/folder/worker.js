import { features } from '../measure.js';
import { load } from '../library.js';
import { beatsOf, guess, hits } from '../mine.js';
import { pcm } from './pcm.js';

const LONGEST = 60, library = fetch(new URL('../library.json', import.meta.url)).then(r => r.json()).then(load);
/** a sound is told by its first seconds; only loops are heard to their end */
function told({ channels: [l, r], rate, seconds }, name) {
  let same = !r; if (r) { same = true; for (let i = 0; i < l.length; i += 7) if (Math.abs(l[i] - r[i]) > 1e-4) { same = false; break; } } const f = features(l, same ? l : r, rate); if (!f) return { no: 'silent' }; const starts = hits(l, same ? l : r, rate).slice(0, 400).map(x => Math.round(x * 1e4) / 1e4), beats = beatsOf(name, seconds, starts); return { seconds, channels: same ? 1 : 2, f, starts, beats, kind: guess(name, f, seconds, starts, beats) };
}
onmessage = async ({ data: { id, file, sound, name } }) => {
  try { await library; const s = sound || pcm(await file.arrayBuffer(), LONGEST); postMessage(!s ? { id, decode: true } : !s.channels || s.seconds > LONGEST ? { id, about: { no: 'long', seconds: s.seconds } } : { id, about: told(s, name) }); } catch (e) { postMessage({ id, about: { no: 'unread', why: String(e?.message || e) } }); }
};
