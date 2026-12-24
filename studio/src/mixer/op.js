import { finished } from '../doctor/mark.js';
import { NAMED } from './colours.js';
import { EFFECTS, FULL, channelOf, setChannel, setSend, MIX, addEffect, effectNamed, effectOf, reading, amounted, removeEffect, setEffect, slotsOf, squeeze, steps, switchEffect, valueAt, setStrip } from './effects.js';
import { NAMES, nameOf, named } from './names.js';
import { groupsOf, joinGroup, makeGroup, membersOf } from './groups.js';
import { lineAt, lineOf, ramp, setLine, trim } from './lines.js';
import { FORMS, keyOf, knobOf, placeOf } from './knobs.js';

const WHOLE = /^\s*(the )?(whole |entire |full )?(mix|master|song|master channel|master bus)\s*$/i;
const heldIn = (p, id) => { const s = channelOf(p, id)?.strip || {}, l = [...(Object.keys(s).some(k => k !== 'comp' && k !== 'drive') ? ['an equalizer'] : []), ...(s.comp ? ['a compressor'] : []), ...(s.drive ? ['some drive'] : []), ...slotsOf(p, id).map(u => effectOf(u)?.name.toLowerCase() || u.fx)]; return l.join(', ') || 'no effect'; };
export function effect(p, o, { say, tracksNamed, who, number, all }) {
  const names = o.tracks ?? o.track, whole = WHOLE.test(Array.isArray(names) && names.length === 1 ? names[0] : String(names ?? '')), lot = o.group !== undefined ? groupNamed(p, o.group, say) : null, tracks = whole || lot ? [] : tracksNamed(p, names), ids = lot ? [lot.id] : whole ? [MIX] : tracks.map(t => t.id), name = lot ? `Group ${lot.name}` : whole ? 'Whole mix' : who(tracks);
  if (o.named !== undefined) { const n = nameOf(o.named) || say(`"named" is one of ${NAMES.map(x => x.id).join(', ')}`); if (whole && finished(p)) say('The whole mix has its finish from Mix Doctor, and a ready setting would take its place. Give the setting to instruments or a group, or leave the mix as it is'); let q = p; for (const id of ids) q = named(q, id, n); return { p: q, text: `${name}: ${n.name.toLowerCase()}`, more: `${n.about}. It holds ${heldIn(q, ids[0])}; no notes are changed`, spans: all(p) }; }
  const amount = o.amount === undefined || o.amount === null ? undefined : number(o, 'amount', 0, 100, 'per cent') / 100, off = o.off === true || o.off === 1 || o.off === 'true', gone = o.remove === true || o.remove === 'true';
  if (/^(comp|compress(or|ion)?)$/i.test(String(o.fx).trim())) { const a = off || gone ? 0 : amount ?? 0.4; let q = p; for (const id of ids) q = setStrip(q, id, { comp: squeeze(a) }); return { p: q, text: `${name}: ${a ? `compressed ${Math.round(a * 100)} %` : 'compressor off'}`, spans: all(p) }; }
  if (/^(shared|common)[ -]?(reverb|room)$|^send$/i.test(String(o.fx).trim())) { if (whole || lot) say('The shared reverb is for instruments: name some'); const a = off || gone ? 0 : amount ?? 0.3; let q = p; for (const id of ids) q = setSend(q, id, a); return { p: q, text: `${name}: ${a ? `${Math.round(a * 100)} % into the shared reverb` : 'out of the shared reverb'}`, spans: all(p) }; }
  const e = effectNamed(o.fx ?? '') || say(`"fx" is one of ${EFFECTS.map(x => x.id).join(', ')}, compressor`), a = {}, told = []; if (e.whole && !whole) say(`The ${e.name.toLowerCase()} is for the whole mix: "tracks": "mix"`); if (amount !== undefined) { const n = e.knobs[0]; a[n.k] = amounted(n, amount); told.push(`${Math.round(amount * 100)} %`); }
  for (const [key, v] of Object.entries(o.set && typeof o.set === 'object' ? o.set : {})) {
    const plain = s => String(s).toLowerCase().replace(/[^a-z0-9/]+/g, ''), much = plain(key) === 'amount' && e.knobs[0].down, n = much ? e.knobs[0] : e.knobs.find(k => plain(k.name) === plain(key) || plain(k.k) === plain(key)) || say(`${e.name} has no "${key}". It has ${e.knobs.map(k => k.name).join(', ')}`), l = steps(n, p);
    if (l) { const c = l.find(([w]) => plain(w) === plain(v)) || say(`"${key}" is one of ${l.map(([w]) => w).join(', ')}`); a[n.k] = c[1]; } else { const x = typeof v === 'string' ? parseFloat(v) : v; if (!(x >= 0 && x <= 100)) say(`"${key}" has to be 0 to 100 per cent`); a[n.k] = (much ? amounted : valueAt)(n, x / 100); } told.push(`${n.name.toLowerCase()} ${reading(n, a[n.k], p)}`);
  }
  let q = p, k = 0; const its = u => effectOf(u)?.id === e.id || u.fx === e.fx || u.fx === e.id, inLoops = [];
  for (const id of ids) {
    // a finished song brings effects inside its loops; without their mix nothing of them is heard, and their place in the chain stays
    if ((gone || off) && !whole && !lot) { const t = q.tracks.find(t => t.id === id); if (t.fx?.some(u => its(u) && u.a?.mix !== 0)) { q = { ...q, tracks: q.tracks.map(x => x === t ? { ...t, fx: t.fx.map(u => its(u) ? { ...u, a: { ...u.a, mix: 0 } } : u) } : x) }; k++; inLoops.push(id); } }
    const own = slotsOf(q, id).find(u => effectOf(u)?.id === e.id); if (gone || off) { if (!own) continue; if (!inLoops.includes(id)) k++; q = gone ? removeEffect(q, id, own.i) : switchEffect(q, id, own.i, false); continue; }
    k++; if (own) q = switchEffect(setEffect(q, id, own.i, a), id, own.i, true); else { if (slotsOf(q, id).length >= FULL) say(`${id === MIX ? 'The whole mix' : who(tracks.filter(t => t.id === id))} has ${FULL} effects already, which is the most: remove one first`); [q] = addEffect(q, id, e, a); }
  }
  if (!k) return { p, text: `${name}: no ${e.name.toLowerCase()} there, nothing to take away`, spans: [] }; return { p: q, text: `${name}: ${e.name.toLowerCase()} ${gone ? 'taken away' : off ? 'off' : told.length ? told.join(', ') : 'on'}`, spans: all(p) };
}

export function fade(p, o, { say, tracksNamed, who, number, all }) {
  const names = o.tracks ?? o.track, whole = WHOLE.test(Array.isArray(names) && names.length === 1 ? names[0] : String(names ?? '')), tracks = whole ? [] : tracksNamed(p, names), ids = whole ? [MIX] : tracks.map(t => t.id), name = whole ? 'Whole mix' : who(tracks); let q = p;
  const what = o.what ?? 'volume', kind = { volume: 'vol', balance: 'pan', filter: 'tone' }[String(what).toLowerCase()] || say('"what" is volume, balance or filter'), low = kind === 'vol' ? 0 : -100, high = kind === 'vol' ? 150 : 100, put = v => kind === 'vol' ? v / 100 : 1 + v / 100;
  if (o.remove === true || o.remove === 'true') { for (const id of ids) q = setLine(q, id, [], kind); if (q === p) say(`${name} ${tracks.length > 1 ? 'have' : 'has'} no ${what} curve`); return { p: q, text: `${name}: ${what} curve taken away`, spans: all(p) }; }
  const bars = Math.ceil(p.length / p.bar - 1e-6), from = number(o, 'from', 1, bars, 'the bar'), to = number(o, 'to', from, bars, 'the bar'), x = put(number(o, 'start', low, high, 'per cent')), y = put(number(o, 'end', low, high, 'per cent')), a = (from - 1) * p.bar, b = to * p.bar, stay = o.stay === true || o.stay === 'true';
  for (const id of ids) { const l = lineOf(p, id, kind); q = setLine(q, id, stay || to === bars ? trim([...(l.length ? [...l.filter(k => k[0] < a), [a, lineAt(l, a, -1)]] : a ? [[a, 1]] : []), [a, x], [b, y]]) : ramp(l, a, b, x, y), kind); }
  return { p: q, text: `${name}: ${what} from ${o.start} to ${o.end} %, bars ${from} to ${to}`, spans: [{ name: `bars ${from} to ${to}`, from: a, to: Math.min(b, p.length) }] };
}

export function solo(p, o, { tracksNamed, who, all }) {
  const tracks = tracksNamed(p, o.tracks ?? o.track), on = !(o.on === false || o.on === 'false'), ids = new Set(tracks.map(t => t.id)); return { p: { ...p, tracks: p.tracks.map(t => { const { solo: _, ...rest } = t; return on ? ids.has(t.id) ? { ...rest, solo: true } : rest : ids.has(t.id) ? rest : t; }) }, text: on ? `Only ${who(tracks)} to be heard` : `${who(tracks)} no longer alone`, spans: all(p) };
}
export function colour(p, o, { say, tracksNamed, who, all }) {
  const c = NAMED[String(o.to ?? '').trim().toLowerCase()] || say(`"to" is one of ${Object.keys(NAMED).join(', ')}`), tracks = tracksNamed(p, o.tracks ?? o.track), ids = new Set(tracks.map(t => t.id)); return { p: { ...p, tracks: p.tracks.map(t => ids.has(t.id) ? { ...t, color: c } : t) }, text: `${who(tracks)}: ${String(o.to).toLowerCase()}`, spans: all(p) };
}

const low = s => String(s ?? '').trim().toLowerCase(), groupNamed = (p, name, say) => groupsOf(p).find(g => low(g.name) === low(name).replace(/^group | group$/g, '')) || say(groupsOf(p).length ? `There is no group "${name}". There are ${groupsOf(p).map(g => g.name).join(', ')}` : 'There are no groups yet. Make one with group {name, tracks}');
export function group(p, o, { say, number, tracksNamed, who, all }) {
  const name = String(o.name ?? '').trim() || say('Give the "name" of the group'), old = groupsOf(p).find(g => low(g.name) === low(name)), told = []; let q = p, id = old?.id;
  if (o.apart === true || o.apart === 'true') { const g = groupNamed(p, name, say); return { p: joinGroup(p, membersOf(p, g.id).map(t => t.id), null), text: `Group ${g.name} taken apart`, spans: all(p) }; }
  if (o.tracks !== undefined || o.track !== undefined) { const l = tracksNamed(p, o.tracks ?? o.track), ids = l.map(t => t.id); if (old) q = joinGroup(joinGroup(q, membersOf(q, id).filter(t => !ids.includes(t.id)).map(t => t.id), null), ids, id); else [q, id] = makeGroup(q, ids, name); told.push(who(l)); if (!groupsOf(q).some(g => g.id === id)) say('A group needs instruments'); } else if (!old) groupNamed(p, name, say);
  if (o.db !== undefined && o.db !== null) { const db = number(o, 'db', -60, 4, 'decibels, 0 as they are'); q = setChannel(q, id, { vol: db ? Math.round(10 ** (db / 20) * 1000) / 1000 : undefined }); told.push(`${db > 0 ? '+' : ''}${db} dB`); } return { p: q, text: `Group ${old?.name || name}: ${told.join(', ') || 'as it was'}`, spans: all(p) };
}

const bare = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ''), PLAIN = ['send', 'comp', 'drive', 'eq.hp', 'eq.lp', ...['low', 'a', 'b', 'high'].flatMap(b => [`eq.${b}.db`, `eq.${b}.hz`]), 'comp.0', 'comp.1', 'comp.4', 'duck.db', 'room.size', 'room.dark'];
/** the keys of the knobs a channel has, those of its effects first */
export const keysOf = o => [...(o?.rack || []).flatMap(u => (effectOf(u)?.knobs || []).map(n => `fx${u.i}.${keyOf(n)}`)), ...PLAIN].filter(k => knobOf(o, k));
function knobNamed(o, want, say) {
  const w = bare(want), l = keysOf(o).map(k => [k, knobOf(o, k).name]), hit = l.find(([, n]) => bare(n) === w) || l.find(([k, n]) => k.startsWith('fx') && bare(n.split(':')[0]) === w) || (some => some.length === 1 && w.length > 2 && some[0])(l.filter(([, n]) => bare(n).includes(w))); return hit || say(`There is no knob "${want}". There are ${l.map(x => x[1]).join(', ')}`);
}
export function move(p, o, { say, tracksNamed, who, number, all }) {
  const lot = o.group !== undefined ? groupNamed(p, o.group, say) : null, names = o.tracks ?? o.track, whole = !lot && WHOLE.test(Array.isArray(names) && names.length === 1 ? names[0] : String(names ?? '')), tracks = whole || lot ? [] : tracksNamed(p, names), ids = lot ? [lot.id] : whole ? [MIX] : tracks.map(t => t.id), name = lot ? `Group ${lot.name}` : whole ? 'Whole mix' : who(tracks); let q = p, called = '', spans = all(p), text = '';
  const bars = Math.ceil(p.length / p.bar - 1e-6), into = v => Math.min(Math.max(v, 0), 100) / 100;
  for (const id of ids) {
    const c = channelOf(q, id), [key, knob] = knobNamed(c, o.knob ?? say('Give the "knob"'), say), moves = m => { const { [key]: _, ...rest } = c.moves || {}, next = m ? { ...rest, [key]: m } : rest; return setChannel(q, id, { moves: Object.keys(next).length ? next : undefined }); }; called = knob.toLowerCase();
    if (o.remove === true || o.remove === 'true') { q = setLine(moves(null), id, [], key); text = 'stands still again'; continue; }
    if (o.every !== undefined) { const n = number(o, 'every', 0.05, 256, 'counts'), form = o.form ?? 'wave'; if (!Object.hasOwn(FORMS, form)) say(`"form" is one of ${Object.keys(FORMS).join(', ')}`); q = moves({ by: number({ by: 25, ...o }, 'by', -100, 100, 'per cent of its way') / 100, every: n, ...(form === 'wave' ? {} : { form }) }); text = `moves by itself, once in ${n} counts`; continue; }
    if (o.follow !== undefined) { const [who_, row_] = String(o.follow).split(':').map(s => s.trim()), [by] = tracksNamed(p, who_, true), row = row_ ? by.rows?.findIndex(r => bare(r) === bare(row_)) : undefined; if (row === -1) say(`${by.name} has no "${row_}". It has ${by.rows.join(', ')}`); if (by.id === id) say('An instrument cannot follow itself'); q = moves({ by: number({ by: 40, ...o }, 'by', -100, 100, 'per cent of its way') / 100, of: by.id, ...(row === undefined ? {} : { row }), ms: number({ ms: 250, ...o }, 'ms', 20, 5000, 'milliseconds') }); text = `follows ${row_ || by.name}`; continue; }
    const from = number(o, 'from', 1, bars, 'the bar'), to = number(o, 'to', from, bars, 'the bar'), x = into(number(o, 'start', 0, 100, 'per cent of its way')), y = into(number(o, 'end', 0, 100, 'per cent of its way')), a = (from - 1) * p.bar, b = to * p.bar, l = lineOf(q, id, key), rest = placeOf(c, key), stay = o.stay === true || o.stay === 'true';
    const before = l.length ? [...l.filter(k => k[0] < a), [a, lineAt(l, a, -1)]] : a ? [[0, rest], [a, rest]] : [], after = stay || to === bars ? [] : l.length ? [[b, lineAt(l, b)], ...l.filter(k => k[0] > b)] : [[b, rest]]; q = setLine(q, id, [...before, [a, x], [b, y], ...after], key); text = `from ${o.start} to ${o.end} % of its way, bars ${from} to ${to}`; spans = [{ name: `bars ${from} to ${to}`, from: a, to: Math.min(b, p.length) }];
  }
  return { p: q, text: `${name}: ${called} ${text}`, spans };
}
/** which channels get which ready setting: for hearFirst(). What cannot be read here is refused by effect() with its reason */
export function settingsIn(p, list, tracksNamed) {
  const out = []; for (const o of list) { const n = o?.op === 'effect' && o.named !== undefined && nameOf(o.named); if (!n) continue; try { const names = o.tracks ?? o.track, whole = o.group === undefined && WHOLE.test(Array.isArray(names) && names.length === 1 ? names[0] : String(names ?? '')); for (const id of o.group !== undefined ? [groupNamed(p, o.group, () => { throw new Error('no such group'); }).id] : whole ? [MIX] : tracksNamed(p, names).map(t => t.id)) out.push({ id, n }); } catch { /* the operation says it */ } } return out;
}
