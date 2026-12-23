import { EFFECTS, FULL, MIX, addEffect, effectNamed, effectOf, reading, removeEffect, setEffect, slotsOf, squeeze, steps, switchEffect, valueAt, setStrip } from './effects.js';
import { NAMES, nameOf, named } from './names.js';
import { lineAt, lineOf, ramp, setLine, trim } from './lines.js';

const WHOLE = /^\s*(the )?(whole |entire |full )?(mix|master|song|master channel|master bus)\s*$/i;
export function effect(p, o, { say, tracksNamed, who, number, all }) {
  const names = o.tracks ?? o.track, whole = WHOLE.test(Array.isArray(names) && names.length === 1 ? names[0] : String(names ?? '')), tracks = whole ? [] : tracksNamed(p, names), ids = whole ? [MIX] : tracks.map(t => t.id), name = whole ? 'Whole mix' : who(tracks);
  if (o.named !== undefined) { const n = nameOf(o.named) || say(`"named" is one of ${NAMES.map(x => x.id).join(', ')}`); let q = p; for (const id of ids) q = named(q, id, n); return { p: q, text: `${name}: ${n.name.toLowerCase()}`, spans: all(p) }; }
  const amount = o.amount === undefined || o.amount === null ? undefined : number(o, 'amount', 0, 100, 'per cent') / 100, off = o.off === true || o.off === 1 || o.off === 'true', gone = o.remove === true || o.remove === 'true';
  if (/^(comp|compress(or|ion)?)$/i.test(String(o.fx).trim())) { const a = off || gone ? 0 : amount ?? 0.4; let q = p; for (const id of ids) q = setStrip(q, id, { comp: squeeze(a) }); return { p: q, text: `${name}: ${a ? `compressed ${Math.round(a * 100)} %` : 'compressor off'}`, spans: all(p) }; }
  const e = effectNamed(o.fx ?? '') || say(`"fx" is one of ${EFFECTS.map(x => x.id).join(', ')}, compressor`), a = {}, told = []; if (amount !== undefined) { const n = e.knobs[0]; a[n.k] = valueAt(n, amount); told.push(`${Math.round(amount * 100)} %`); }
  for (const [key, v] of Object.entries(o.set && typeof o.set === 'object' ? o.set : {})) {
    const plain = s => String(s).toLowerCase().replace(/[^a-z0-9/]+/g, ''), n = e.knobs.find(k => plain(k.name) === plain(key) || plain(k.k) === plain(key)) || say(`${e.name} has no "${key}". It has ${e.knobs.map(k => k.name).join(', ')}`), l = steps(n, p);
    if (l) { const c = l.find(([w]) => plain(w) === plain(v)) || say(`"${key}" is one of ${l.map(([w]) => w).join(', ')}`); a[n.k] = c[1]; } else { const x = typeof v === 'string' ? parseFloat(v) : v; if (!(x >= 0 && x <= 100)) say(`"${key}" has to be 0 to 100 per cent`); a[n.k] = valueAt(n, x / 100); } told.push(`${n.name.toLowerCase()} ${reading(n, a[n.k], p)}`);
  }
  let q = p, k = 0; for (const id of ids) {
    const own = slotsOf(q, id).find(u => effectOf(u)?.id === e.id); if (gone || off) { if (!own) continue; k++; q = gone ? removeEffect(q, id, own.i) : switchEffect(q, id, own.i, false); continue; }
    k++; if (own) q = switchEffect(setEffect(q, id, own.i, a), id, own.i, true); else { if (slotsOf(q, id).length >= FULL) say(`${id === MIX ? 'The whole mix' : who(tracks.filter(t => t.id === id))} has ${FULL} effects already, which is the most: remove one first`); [q] = addEffect(q, id, e, a); }
  }
  if (!k) say(`${name} ${tracks.length > 1 ? 'have' : 'has'} no ${e.name.toLowerCase()}`); return { p: q, text: `${name}: ${e.name.toLowerCase()} ${gone ? 'taken away' : off ? 'off' : told.length ? told.join(', ') : 'on'}`, spans: all(p) };
}

export function fade(p, o, { say, tracksNamed, who, number, all }) {
  const names = o.tracks ?? o.track, whole = WHOLE.test(Array.isArray(names) && names.length === 1 ? names[0] : String(names ?? '')), tracks = whole ? [] : tracksNamed(p, names), ids = whole ? [MIX] : tracks.map(t => t.id), name = whole ? 'Whole mix' : who(tracks); let q = p;
  if (o.remove === true || o.remove === 'true') { for (const id of ids) q = setLine(q, id, []); if (q === p) say(`${name} ${tracks.length > 1 ? 'have' : 'has'} no volume curve`); return { p: q, text: `${name}: volume curve taken away`, spans: all(p) }; }
  const bars = Math.ceil(p.length / p.bar - 1e-6), from = number(o, 'from', 1, bars, 'the bar'), to = number(o, 'to', from, bars, 'the bar'), x = number(o, 'start', 0, 150, 'per cent') / 100, y = number(o, 'end', 0, 150, 'per cent') / 100, a = (from - 1) * p.bar, b = to * p.bar, stay = o.stay === true || o.stay === 'true';
  for (const id of ids) { const l = lineOf(p, id); q = setLine(q, id, stay || to === bars ? trim([...(l.length ? [...l.filter(k => k[0] < a), [a, lineAt(l, a, -1)]] : a ? [[a, 1]] : []), [a, x], [b, y]]) : ramp(l, a, b, x, y)); }
  return { p: q, text: `${name}: volume from ${Math.round(x * 100)} to ${Math.round(y * 100)} %, bars ${from} to ${to}`, spans: [{ name: `bars ${from} to ${to}`, from: a, to: Math.min(b, p.length) }] };
}
