import { index } from '../model.js';
import { hookOf } from '../ghost/hooks.js';
import { makerOf, voicesIn } from '../maker.js';
import { versions } from './into.js';
import { EDGE } from '../sing/lines.js';

const TUNES = new Set(['vocal', 'lead']), plain = s => s.name.replace(/\s*\(.*\)$/, ''), kind = s => plain(s).replace(/[\s\d]+$/, '').trim();
/** the tunes that lead between two beats, as loops */
const tunes = (p, s) => { const x = index(p); return p.clips.filter(c => !c.mute && c.t < s.t + s.len - 1e-3 && c.t + c.len > s.t + 1e-3).map(c => x.pats.get(c.p)).filter(q => { const t = x.tracks.get(q.track); return t.kind === 'notes' && !t.mute && TUNES.has(t.role) && q.notes.length; }); };
const who = q => makerOf(q)?.who, by = (p, s) => { const l = tunes(p, s).map(who), [first] = l; return l.length && l.every(w => w === first) ? first : null; };

/** Once the hook is the person's own tune: the first other part whose tune somebody else has written, {kind, says, by: 'studio' | 'claude', places: [{t, len, name}]}, with all parts of its kind that play such a tune; null: there is none, or somebody sings there already */
export function nextToHum(p, away = () => false) {
  const hook = hookOf(p)?.spans?.[0]; if (!hook || !tunes(p, hook).some(q => who(q) === 'me')) return null; const mine = new Set(p.sections.filter(s => s.hook).map(kind)), seen = new Set();
  for (const s of p.sections) { const k = kind(s); if (s.hook || mine.has(k) || EDGE.test(k) || seen.has(k) || away(k)) continue; seen.add(k); const same = p.sections.filter(o => kind(o) === k && !o.hook), all = same.filter(o => /^(?:studio|claude)$/.test(by(p, o) || '') && !voicesIn(p, o.t, o.t + o.len).length); if (all.length) return { kind: k, says: all.length === same.length ? `The ${k.toLowerCase()}` : plain(all[0]), by: by(p, all[0]), places: all.map(o => ({ t: o.t, len: o.len, name: plain(o) })) }; }
  return null;
}
/** the same hum for several parts of a kind. A second voice beside the old tune is no choice here: it would be another instrument in every part */
export function everywhere(p, heard, places, put) {
  const [first, ...rest] = places, l = versions(p, heard, first, put); if (!l || !rest.length) return l;
  return l.filter(v => v.title !== 'Both').map(v => ({ ...v, project: rest.reduce((q, place) => versions(q, heard, place, put, l.by)?.find(o => o.title === v.title)?.project || q, v.project) }));
}
