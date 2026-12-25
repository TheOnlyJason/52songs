import { EDGE, partOf } from './lines.js';

export const has = part => part.notes.length + part.lines.length > 0;
const FEW = 4;   // bars
/** what one sings first: the hook, else a verse, else any other part that has something. An intro never stands before a hook without a tune: there one hums */
function first(p) {
  const all = p.sections.map((s, i) => ({ i, s, edge: EDGE.test(s.name), full: has(partOf(p, i)) })), full = all.filter(x => x.full && !x.edge);
  return (full.find(x => x.s.hook) || full.find(x => /^verse/i.test(x.s.name)) || full[0] || all.find(x => x.s.hook) || all.find(x => !x.edge) || all[0]).i;
}
/** The section somebody means who presses Sing. at: the playhead; seen: the beats in sight; moving: it plays. Nobody has chosen a place while the playhead waits at the very beginning, or where it only passes: an intro, an outro, a few bars. Whoever wants to sing just there picks it in the screen */
export function meant(p, { at = 0, seen = null, moving = false } = {}) {
  const { sections: l } = p, on = b => Math.max(l.findLastIndex(s => s.t <= b + 1e-3), 0), good = i => EDGE.test(l[i].name) || l[i].len < FEW * p.bar - 1e-3 ? first(p) : i; if (moving) return good(on(at));
  const [a, z] = seen || [0, Infinity]; if (at > 1e-3 && at >= a && at < z) return good(on(at));
  if (a > 1e-3) { const share = s => Math.min(s.t + s.len, z) - Math.max(s.t, a); return good(l.reduce((best, s, i) => share(s) > share(l[best]) + 1e-3 ? i : best, 0)); }
  return first(p);
}
/** Whoever wants to sing gets the one screen for it: at section i, or at the one that is meant. Where nothing is there to be sung, it listens to a hum */
export async function sing(app, i) {
  await app.tools; const p = app.project, { record, views, player: pl, state: S } = app; if (!record) return app.say('The microphone part did not arrive. Is the connection working?');
  if (S.desk === 'start' || !p?.sections.length || !p.clips.length) return record.sketch.open({ listen: true });
  if (i === undefined) { const v = views.song, loop = S.mode === 'loop', a = v.scroll.scrollLeft / v.zx; i = meant(p, { at: loop ? v.here : pl.playing ? pl.position : pl.rest, moving: loop || pl.playing, seen: v.W ? [a, a + (v.W - v.gutter) / v.zx] : null }); }
  if (has(partOf(p, i))) return app.sing.open(i); const s = p.sections[i]; record.sketch.open({ here: { t: s.t, len: s.len, name: s.name } });
}
