import { KICK } from '../doctor/stretch.js';
import { judge } from './judge.js';
import { heardFrom, renewed } from './pieces.js';

// a stretch weighs some 5 MB as measurements and 50 MB as sound, so the sound is kept only of the song that was asked about last
const MOST = 6, WAVES = 2, heard = new Map(), waves = new Map(), put = (m, id, v, most) => { m.delete(id); m.set(id, v); while (m.size > most) m.delete(m.keys().next().value); };
const does = {
  sound({ id, p, s, parts }) { const { [KICK]: _, ...own } = parts.tracks; put(heard, id, heardFrom(p, s, parts), MOST); put(waves, id, { ...Object.fromEntries(Object.entries(own).filter(([k]) => heard.get(id).tracks[k].peak > 1e-5)), length: parts.mix[0].length }, WAVES); return true; },
  has: ({ ids }) => ids.every(id => heard.has(id)),
  judge({ a, b, verse, now, fresh, ...d }) { const old = heard.get(a), v = verse && heard.get(verse), { before, after, scope } = d; return judge({ ...d, a: old, b: fresh ? renewed(old, before, after, scope.main, fresh[0], waves.get(a)) : heard.get(b), verse: v ? fresh ? renewed(v, before, after, scope.verse, fresh[1], waves.get(verse)) : heard.get(now) : null, verseWas: v || null }); },
};
onmessage = async ({ data }) => { try { postMessage({ n: data.n, ok: await does[data.do](data) }); } catch (e) { postMessage({ n: data.n, bad: e.stack || String(e) }); } };
