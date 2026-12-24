import { blobs } from '../blobs.js';
import { index, setSong } from '../model.js';
import { noted, skipFor } from './place.js';
import { fit, onGrid, toNotes } from './to-notes.js';
import { bring } from '../arrive.js';

const KINDS = {
  tune: { name: 'Melody notes', none: 'No clear melody was heard in this recording', sounds: ['lead-voice'] },
  bass: { name: 'Bass notes', none: 'No clear bass was heard in this recording', sounds: ['bass-rubber'] },
  drums: { name: 'Beat', none: 'No drums were heard in this recording', sounds: ['kick-punch', 'snare-tight', 'hat-closed'] },
};
const AS = { tune: 'Turn into notes as a melody', bass: 'Turn into notes as a bass', drums: 'Turn into notes as a beat' };

export function hearing(app) {
  const heardAs = new Map(); let busy = false;
  const instrument = kind => p => KINDS[kind].sounds.reduce(([q, track], id) => app.sounds.put(q, track, id, track ? { row: 'new' } : { name: KINDS[kind].name }), [p, null]);
  const inTime = (heard, { at, bpm }) => {
    const asHeard = { bpm, at }, times = [...heard.notes, ...heard.hits].map(o => at + o.at * bpm / 60), [step, how] = [1 / 4, 1 / 3].map(s => [s, fit(times, s)]).sort((a, b) => b[1].close - a[1].close)[0];
    if (times.length > 7 && how.close > 0.6) return onGrid(heard, { ...asHeard, step });
    // a recording with a tempo of its own stays as it was played: straightened to the grid of this song it would fall apart
    const beats = l => l.map(({ at: s, len, ...o }) => ({ ...o, t: at + s * bpm / 60, ...(len === undefined ? {} : { l: len * bpm / 60 }) })); return { ...heard, notes: beats(heard.notes), hits: beats(heard.hits), loose: true };
  };

  async function hear(bytes, kind, title, where, block = null) {
    if (app.readOnly) return app.edit('', p => p); if (busy) return app.say('Still listening to the last one'); busy = true; const week = app.state.week; app.say('Listening for notes…', null, 60000);
    try {
      const { MOST, decode } = await bring('split/run.js'), { left, right, cut, skip } = await decode(bytes.slice(0), block ? skipFor(app.project, block, MOST) : 0); await app.sounds.ready; const r = await toNotes({ left, right }, { kind });
      if (app.state.week !== week) return app.say('Another song is open now, so no notes were added', null, 9000); const spot = where(app.project), words = KINDS[r.kind]; if (!spot) return app.say('The recording is not in the song any more, so no notes were added', null, 9000);
      const bpm = spot.bpm || app.project.bpm, placed = inTime(r, { at: spot.at + skip * bpm / 60, bpm }); let clip = null, n = 0;
      if (r.notes.length || r.hits.length) app.edit(`notes from ${title}`, p => { const [q, c, k] = noted(spot.bpm ? setSong(p, { bpm }) : p, { ...placed, name: `${words.name}: ${title.replace(/^(Bass|Vocals|Drums): /, '')}`.slice(0, 80), from: spot.from, to: spot.to, sound: instrument(r.kind) }); clip = c; n = k; return k ? q : p; });
      if (!n) return app.say(words.none, null, 9000); app.select([clip]); requestAnimationFrame(() => { const s = app.views.song; s?.show?.([clip]); s?.revealRow?.(s.rowOfClip(clip)); });
      app.say(`${n} ${r.kind === 'drums' ? n === 1 ? 'hit' : 'hits' : n === 1 ? 'note' : 'notes'} in a new instrument${placed.loose ? ', timed as played' : ', on the grid'}${cut && !skip ? ', from the first 7 minutes' : ''}. Mute the recording to hear them alone.`, { label: 'Undo', now: true, run: () => app.undo() }); return r.kind;
    } catch (e) { console.warn(`split: ${e.stack || e}`); app.say('That did not work. Try again, or load the page again.', null, 9000); } finally { busy = false; }
  }

  const fromBlock = ({ src, name, under }, kind) => async () => {
    const bytes = await blobs.get(src); if (!bytes) return app.say('This recording is not on this device');
    const was = await hear(bytes, kind, name, p => { const c = under.week === app.state.week && index(p).clips.get(under.id); return c && { at: c.t - (c.off || 0), from: c.t, to: c.t + c.len }; }, under.week === app.state.week && index(app.project).clips.get(under.id)); if (was) heardAs.set(src, was);
  };
  // the other kinds are offered once somebody has heard what came of it, not before
  const entries = r => { const was = heardAs.get(r.src), first = { label: 'Turn into notes', run: fromBlock(r, r.kind) }; return was ? Object.keys(AS).map(k => ({ label: AS[k], run: fromBlock(r, k) })) : [first]; };
  return { hear, entries };
}
