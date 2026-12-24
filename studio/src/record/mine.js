import * as M from '../model.js';
import { hookOf } from '../ghost/hooks.js';
import { sounding } from '../score.js';

const SAME = 0.8, MOST = 12, CLOSE = 0.13, FAR = 1.5, SOFT = 0.5, mod = (a, n) => ((a % n) + n) % n;

/** what a song keeps about the humming it came from. A song that is built has only notes, and the sound has to find its way back to them. from, dur: seconds; bpm: the tempo of the humming; t, beats: where it lies on the tune; notes: the beginning of the tune */
export const memo = (sound, read, { t, off, len }) => ({ src: sound.src, dur: sound.dur, channels: sound.channels, amp: sound.amp, bpm: read.bpm, from: M.round(off * 60 / read.bpm), t, beats: len, notes: read.notes.slice(0, MOST).map(n => [n.t, n.n]) });

/** where the hummed tune plays in the hook: {t: beats, track, name, up: semitones, len, hum}, or null when it is another tune by now, somebody sings there already, or the tempo is too far away for a voice */
export function mineIn(p) {
  const hum = p.brain?.hum, l = hum?.notes; if (!l?.length || !hum.src || M.used(p).has(hum.src) || Object.values(p.samples).some(s => s.of?.src === hum.src) || Math.abs(Math.log2(p.bpm / hum.bpm)) > Math.log2(FAR)) return null; const H = hookOf(p); if (!H?.track || H.why) return null;
  const s = H.spans[0], tune = sounding(p, H.track, s.t, s.t + s.len).map(m => [m.t, m.n]), first = l[0], need = Math.max(Math.ceil(l.length * SAME), 3), t = [];
  let up = null; for (let at = s.t; at < s.t + s.len - 1e-3; at += p.bar) { const start = tune.find(m => Math.abs(m[0] - at - first[0]) < CLOSE); if (!start) continue; const d = up ?? start[1] - first[1]; if (l.filter(([b, n]) => tune.some(m => Math.abs(m[0] - at - b) < CLOSE && mod(m[1] - n - d, 12) === 0)).length < need) continue; if (t.length && at < t.at(-1) + hum.beats + hum.t - CLOSE) continue; up = d; t.push(at); }
  return t.length ? { t, track: H.track, name: s.name, end: s.t + s.len, up: mod(up + 5, 12) - 5, hum } : null;
}

/** the humming on its tune, in the tempo and the key of the song: heard before it is kept */
export async function mine(app) {
  const p = app.project, { week } = app.state, w = mineIn(p); if (!w) return app.say('Another tune plays there now'); if (app.readOnly) return app.edit(); const { hum } = w, loop = { from: hum.from, seconds: hum.beats * 60 / hum.bpm, beats: hum.beats, heard: hum.beats, follow: 1 }, of = { src: hum.src, dur: hum.dur, loop, at: p.bpm, up: w.up };
  app.say('Fitting your humming to the song', null, 0); let made; try { made = await app.loops.made(of); } catch (e) { if (e.message !== 'missing') console.error(e); return app.say(e.message === 'missing' ? 'The sound of your humming is not on this device' : 'Your humming could not be fitted. Try it once more.'); }
  if (app.state.week !== week || app.project !== p) return app.say('The song has changed meanwhile. Press it once more.');
  const put = (role, amp) => { let q = p, track; for (const at of w.t) { const t = at + hum.t; [q, track] = M.addAudio(q, { src: made.src, dur: loop.beats * 60 / p.bpm, channels: made.channels || hum.channels, name: 'My humming', t, track, role, amp: hum.amp * amp * (made.gain || 1), more: { len: Math.min(loop.beats, w.end - t) } }); } const name = M.used(q).get(made.src); return { ...q, samples: { ...q.samples, [name]: { ...q.samples[name], of: { ...of, ...(made.gain > 1.0001 ? { g: Math.round(made.gain * 1e4) / 1e4 } : {}) } } } }; };
  const alone = app.record.rec.hushed(put('vocal', 1), w.track, w.t[0], Math.min(w.t.at(-1) + hum.t + hum.beats, w.end)), row = app.index.tracks.get(w.track).name;
  if (!app.takes.propose({ tool: 'record', title: `My humming in ${w.name}`, versions: [{ title: 'Quietly beside the tune', project: put('backing', SOFT) }, { title: 'In place of the tune', note: `${row} is silent there`, project: alone }] })) return; app.record.keep.fresh(made.src); app.say(''); app.set({ desk: 'notes', panel: 'song' }); app.do.song.to(w.t[0], true);
}
