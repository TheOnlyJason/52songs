import { KICK } from '../doctor/stretch.js';
import { judge } from './judge.js';
import { heardFrom, renewed } from './pieces.js';

// a stretch weighs some 5 MB as measurements and 50 MB as sound, so the sound is kept only of the song that others are compared with
const MOST = 8, WAVES = 2, heard = new Map(), waves = new Map(), put = (m, id, v, most) => { m.delete(id); m.set(id, v); while (m.size > most) m.delete(m.keys().next().value); };
const need = (m, id) => { if (!m.has(id)) throw new Error('forgotten'); return m.get(id); };
const does = {
  sound({ id, p, s, parts, keep }) { const { [KICK]: _, ...own } = parts.tracks; put(heard, id, heardFrom(p, s, parts), MOST); if (keep) put(waves, id, { ...Object.fromEntries(Object.entries(own).filter(([k]) => heard.get(id).tracks[k].peak > 1e-5)), length: parts.mix[0].length }, WAVES); return true; },
  // what is asked for is about to be used: it counts as new again, so that nothing pushes it out meanwhile
  missing({ ids, keep }) { return ids.filter(id => { if (!heard.has(id) || keep && !waves.has(id)) return true; put(heard, id, heard.get(id), MOST); if (waves.has(id)) put(waves, id, waves.get(id), WAVES); return false; }); },
  judge({ a, b, verse, now, fresh, ...d }) {
    const old = need(heard, a), v = verse ? need(heard, verse) : null, { before, after, scope } = d, next = (h, id, s, parts) => renewed(h, before, after, s, parts, need(waves, id));
    return judge({ ...d, a: old, b: fresh ? next(old, a, scope.main, fresh[0]) : need(heard, b), verse: fresh ? v && next(v, verse, scope.verse, fresh[1]) : now ? need(heard, now) : null, verseWas: v });
  },
};
onmessage = async ({ data }) => { try { postMessage({ n: data.n, ok: await does[data.do](data) }); } catch (e) { postMessage({ n: data.n, bad: e.message === 'forgotten' ? e.message : e.stack || String(e) }); } };
