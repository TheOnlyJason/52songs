import { partOf } from './lines.js';

const has = part => part.notes.length + part.lines.length > 0;
/** The section somebody means who presses Sing. at: the playhead; seen: the beats in sight; moving: it plays. Nobody has chosen a place while the playhead waits at the very beginning, and there is seldom anything to sing there: then the first hook that has something */
export function meant(p, { at = 0, seen = null, moving = false } = {}) {
  const { sections: l } = p, on = b => Math.max(l.findLastIndex(s => s.t <= b + 1e-3), 0); if (moving) return on(at);
  const [a, z] = seen || [0, Infinity]; if (at > 1e-3 && at >= a && at < z) return on(at);
  if (a > 1e-3) { const share = s => Math.min(s.t + s.len, z) - Math.max(s.t, a); return l.reduce((best, s, i) => share(s) > share(l[best]) + 1e-3 ? i : best, 0); }
  const all = l.map((s, i) => ({ i, hook: s.hook, part: partOf(p, i) })).filter(x => has(x.part)); return (all.find(x => x.hook) || all.find(x => x.part.lines.length) || all[0])?.i ?? Math.max(l.findIndex(s => s.hook), 0);
}
/** Whoever wants to sing gets the one screen for it: at section i, or at the one that is meant. Where nothing is there to be sung, it listens to a hum */
export async function sing(app, i) {
  await app.tools; const p = app.project, { record, views, player: pl, state: S } = app; if (!record) return app.say('The microphone part did not arrive. Is the connection working?');
  if (S.desk === 'start' || !p?.sections.length || !p.clips.length) return record.sketch.open({ listen: true });
  if (i === undefined) { const v = views.song, loop = S.mode === 'loop', a = v.scroll.scrollLeft / v.zx; i = meant(p, { at: loop ? v.here : pl.playing ? pl.position : pl.rest, moving: loop || pl.playing, seen: v.W ? [a, a + (v.W - v.gutter) / v.zx] : null }); }
  if (has(partOf(p, i))) return app.sing.open(i); const s = p.sections[i]; record.sketch.open({ here: { t: s.t, len: s.len, name: s.name } });
}
