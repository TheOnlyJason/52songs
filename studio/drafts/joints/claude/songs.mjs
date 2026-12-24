import { S, M, ops, load, sounds } from './base.mjs';
const styles = await import(S + 'rack/styles.js');
const arr = await import(S + 'arrange/forms.js'), { build: arrange } = await import(S + 'arrange/build.js');
const T = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/tools/';
export const need = (p, list) => { const r = ops.apply(p, list); if (r.failed.length) throw new Error(JSON.stringify(r.failed)); return r.project; };
export const one = load('01'), twelve = load('12');
export const style = (id, more = {}) => M.prepare(styles.build({ style: id, title: `My ${id}`, week: 'oabcdefg1', ...more }));
export const whole = (id, more) => { const p = style(id, more); return need(p, [{ op: 'arrange', form: 'pop' }]); };
export const SRC = `own:${'a'.repeat(20)}`, SRC2 = `own:${'b'.repeat(20)}`;
/** a fitted loop: 4 bars of chords, recorded at 100 BPM in A minor, dropped at beat t */
export function withLoop(p, { t = 0, beats = 16, drums = false, name = 'Dusty keys' } = {}) {
  const loop = { from: 0, seconds: beats * 60 / 100, beats, heard: beats, hits: [0, 1.2, 2.4], ...(drums ? { drums: 1 } : { key: 'A minor', sure: 0.8, others: ['E minor'], chords: [[0, 9, 'm'], [4, 5, ''], [8, 0, ''], [12, 7, '']] }), follow: 1 };
  let [q, track, clip] = M.addAudio(p, { src: SRC, dur: beats * 60 / p.bpm, channels: 2, name, role: drums ? 'perc' : 'chords', t }); const key = Object.keys(q.samples).find(k => q.samples[k].src === SRC);
  q = { ...q, samples: { ...q.samples, [key]: { ...q.samples[key], dur: beats * 60 / p.bpm, of: { src: SRC, dur: loop.seconds, loop, at: p.bpm, up: 0 } } } }; return [M.checked(q), track, clip];
}
export function withVoice(p, { t = 0, dur = 8, name = 'My voice' } = {}) { const [q, track, clip] = M.addAudio(p, { src: SRC2, dur, channels: 1, name, role: 'vocal', t }); return [M.checked(q), track, clip]; }
export { styles, arr, arrange, M };
