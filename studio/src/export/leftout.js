import { MIX, effectOf, slotsOf } from '../mixer/effects.js';
import { knobOf } from '../mixer/knobs.js';
import { curve } from '../mixer/lines.js';
import { groupsOf } from '../mixer/groups.js';
import { stopOf } from '../players/feel.js';
import { replaced } from '../sounds/plain.js';

const and = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0], named = u => (effectOf(u)?.name || u.fx.replace(/_/g, ' ')).toLowerCase();
/** the settings of a channel that need the studio's own effects, in words. notes: true for MIDI, which has volume curves and balance but no effects at all */
export function mixerOnly(p, { notes = false } = {}) {
  const kits = p.tracks.filter(t => t.kind === 'drums' && !t.mute && t.vol !== 0).length > 1;
  const of = (o, id, name) => {
    const l = slotsOf(p, id).filter(u => !u.off).map(named), s = o?.strip || {}; if (Object.keys(s).some(k => k !== 'comp')) l.push('equalizer'); if (s.comp) l.push('compressor'); if (o?.duck) l.push('making room'); if (o?.send) l.push('shared reverb'); if (o?.lines?.tone?.length) l.push('filter curve'); const by = [...new Set([...Object.keys(o?.lines || {}), ...Object.keys(o?.moves || {})])].filter(k => !['vol', 'pan', 'tone'].includes(k) && knobOf(o, k)).map(k => knobOf(o, k).name); if (by.length) l.push(`knobs that move over the song (${by.join('; ')})`);
    if (notes && ((kits && o?.kind === 'drums' && (o.pan || o.lines?.pan?.length)) || (id === MIX && o?.lines?.pan?.length))) l.push('balance'); if (notes && kits && o?.kind === 'drums' && curve(p, id)) l.push('volume curve or fades');
    if (!notes) { if (o?.pan || o?.lines?.pan?.length) l.push('balance'); if (curve(p, id)) l.push(id === MIX ? 'fades of the whole song' : 'volume curve or fades'); if (id === MIX && (p.mix?.vol ?? 1) !== 1) l.push('level'); } if (notes && o?.id && (o.kind === 'drums' || o.lines?.pan?.length) && p.patterns.some(q => q.track === o.id && q.notes.some(n => n.p))) l.push(o.kind === 'drums' ? 'the side of single hits' : 'the side of single notes'); return l.length ? [`${name}: ${and([...new Set(l)])}`] : [];
  };
  return [...p.tracks.flatMap(t => of(t, t.id, t.name)), ...groupsOf(p).flatMap(g => of(g, g.id, `Group ${g.name}`)), ...of(p.mix, MIX, 'Whole mix')];
}
/** everything the two files of notes leave out, line by line */
export function missing(p, absent = []) {
  const RECORDED = t => `${t.name}: a recording${absent.length ? '' : ', which is a file of its own in this zip'}`, bent = t => { const own = p.patterns.filter(q => q.track === t.id); return own.some(q => q.notes.some(n => n.s && t.voices[n.x || 0]?.layers.some(la => la.y === 'pluck'))); };
  const heard = p.tracks.filter(t => p.clips.some(c => !c.mute && p.patterns.find(q => q.id === c.p)?.track === t.id)), sung = heard.filter(t => t.kind === 'audio').map(RECORDED), timed = p.times?.length || p.clips.some(c => c.e) ? ['Time effects (stutters, tape stops, gates)'] : [], other = new Set(replaced(p));
  return { midi: [...sung, ...mixerOnly(p, { notes: true }), ...timed], script: [...sung, ...heard.filter(t => t.kind !== 'audio' && other.has(t)).map(t => `${t.name}: plays with a similar sound of Sonic Pi`), ...heard.filter(bent).map(t => `${t.name}: slides, because its plucked strings cannot slide there`), ...mixerOnly(p), ...timed, ...stopOf(p).loose ? [`The feel of the band (${stopOf(p).name}): every note exactly on the line`] : []] };
}
