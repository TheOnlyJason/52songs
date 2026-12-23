import { MIX, effectOf, slotsOf } from '../mixer/effects.js';
import { curve } from '../mixer/lines.js';

const and = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0], named = u => (effectOf(u)?.name || u.fx.replace(/_/g, ' ')).toLowerCase();
/** the settings of a channel that need the studio's own effects, in words. notes: true for MIDI, which has volume curves and balance but no effects at all */
export function mixerOnly(p, { notes = false } = {}) {
  const of = (o, id, name) => {
    const l = slotsOf(p, id).filter(u => !u.off).map(named), s = o?.strip || {}; if (Object.keys(s).some(k => k !== 'comp')) l.push('equalizer'); if (s.comp) l.push('compressor'); if (o?.duck) l.push('making room');
    if (!notes) { if (o?.pan) l.push('balance'); if (curve(p, id)) l.push(id === MIX ? 'fades of the whole song' : 'volume curve or fades'); if (id === MIX && (p.mix?.vol ?? 1) !== 1) l.push('level'); } return l.length ? [`${name}: ${and([...new Set(l)])}`] : [];
  };
  return [...p.tracks.flatMap(t => of(t, t.id, t.name)), ...of(p.mix, MIX, 'Whole mix')];
}
