import { bytesOf } from './engine.js';
import { FIRSTS } from './firsts/list.js';

const got = new Map(), HOME = new URL('./firsts/', import.meta.url).href;
const bytes = id => { if (!got.has(id)) got.set(id, bytesOf(`${HOME}${id}.txt`).catch(() => { got.delete(id); return null; })); return got.get(id); };
/** fetched one after the other while somebody reads the start page. Only the bytes stay: decoded, all of them would take 40 MB on a phone */
export async function gather(ids) { for (const id of ids) if (FIRSTS[id]) await bytes(id); }
/** the first bars of a style as they sound, ready to be played: {buffer, at: where the beat begins in it}. Some browsers leave the encoder's silence in front, so the first hit is looked for */
export async function firstBars(id) {
  const f = FIRSTS[id], b = f && await bytes(id); if (!b) return null; const buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(b.slice(0)), l = buffer.getChannelData(0), r = buffer.getChannelData(1), k = l.findIndex((v, i) => Math.abs(v) > 0.02 || Math.abs(r[i]) > 0.02); const at = k - f.hit; return { buffer, at: (Math.abs(at - f.lead) < 400 ? f.lead : Math.min(Math.max(at, 0), 4000)) / 44100 };
}
export const firstOf = id => FIRSTS[id] || null;
