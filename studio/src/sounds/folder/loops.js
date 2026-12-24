import { blobs } from '../../blobs.js';
import { wav } from '../../dsp.js';
import { lasts, nearest, target } from '../../loop/follow.js';
import { soundOf } from '../mine.js';
import { levelOf } from '../own.js';

const made = new Map(), heard = new Map();
const mark = ({ bpm, key }, id) => `${id} ${bpm} ${key}`;
/** one of the person's own loops as "Add" would put it into the song: {now} when it is there already, else {soon}, a promise */
export function fitted(app, sound, about) {
  const k = mark(app.project, sound.id), there = made.get(k); if (there) return there.sound ? { now: there.sound } : { soon: there.job };
  const job = (async () => {
    try { const { channels, rate } = await app.loops.read(about.src), s = heard.get(sound.id) || heard.set(sound.id, { name: about.title || about.name }).get(sound.id), fit = await hearsLoop(app, { channels, rate }, s); let out = sound; if (fit) { const src = await blobs.lend(wav(fit.channels, fit.rate, 16).buffer), one = soundOf({ ...about, ...fit.about, src, level: levelOf(about.kind, about.f) }); out = { ...sound, voice: one.voice, scale: one.scale, samples: one.samples, beats: one.beats, lent: src }; } made.set(k, { sound: out }); while (made.size > 8) { const [old, m] = made.entries().next().value; made.delete(old); if (m.sound?.lent && ![...made.values()].some(x => x.sound?.lent === m.sound.lent)) blobs.back(m.sound.lent); } return out; }
    catch (e) { console.warn(e); made.set(k, { sound }); return sound; }
  })(); made.set(k, { job }); return { soon: job };
}

/** a loop as this song would have it: its tempo, its key. null: it is none, or cannot be fitted; then it only plays a little faster or slower */
export async function hearsLoop(app, { channels, rate }, s) {
  if (!app.loops) return null; try {
    s.heard ||= await app.loops.ask('hear', channels, rate, { name: s.name }); if (!s.heard) return null; const { bpm, key } = app.project, loop = nearest(s.heard, bpm), { at, up = 0 } = target(loop, { bpm, key }), out = await app.loops.ask('refit', channels, rate, { from: loop.from, seconds: loop.seconds, to: lasts(loop, at), up, hits: loop.hits, drums: Boolean(loop.drums) }); return { channels: out, rate, about: { beats: loop.beats, seconds: out[0].length / rate } };
  } catch (e) { console.warn(e); return null; }
}
