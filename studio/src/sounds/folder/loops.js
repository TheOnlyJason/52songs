import { lasts, nearest, target } from '../../loop/follow.js';

/** a loop as this song would have it: its tempo, its key. null: it is none, or cannot be fitted; then it only plays a little faster or slower */
export async function hearsLoop(app, { channels, rate }, s) {
  if (!app.loops) return null; try {
    s.heard ||= await app.loops.ask('hear', channels, rate, { name: s.name }); if (!s.heard) return null; const { bpm, key } = app.project, loop = nearest(s.heard, bpm), { at, up = 0 } = target(loop, { bpm, key }), out = await app.loops.ask('refit', channels, rate, { from: loop.from, seconds: loop.seconds, to: lasts(loop, at), up, hits: loop.hits, drums: Boolean(loop.drums) }); return { channels: out, rate, about: { beats: loop.beats, seconds: out[0].length / rate } };
  } catch (e) { console.warn(e); return null; }
}
