import * as F from './effects.js';

const HZ = { lo: 20, hi: 20000, curve: 'log', unit: 'Hz' }, DB = { lo: -18, hi: 18, unit: 'dB' }, Q = { lo: 0.3, hi: 8, curve: 'log' }, PC = { lo: 0, hi: 1, unit: '%' };
const BANDS = { low: ['Lows', 100], a: ['Low middle', 400], b: ['High middle', 3000], high: ['Highs', 8000] };
export const COMP = [['Works from', { lo: -40, hi: 0, unit: 'dB' }], ['How strongly', { lo: 1, hi: 12, curve: 'log' }], ['Attack', { lo: 0.5, hi: 100, curve: 'log' }], ['Release', { lo: 20, hi: 1000, curve: 'log' }], ['Louder afterwards', { lo: 0, hi: 18, unit: 'dB' }]];
const DUCK = { db: ['How far', { lo: 1, hi: 24, unit: 'dB' }], ms: ['For how long', { lo: 40, hi: 1000, curve: 'log' }] };
export const keyOf = n => n.key || n.k;
// a curve from before upright.js that came in another way than by opening a song still plays as it was drawn
const before = n => n && { ...n, lo: n.hi, hi: n.lo, down: false };
const strip = (o, k, v) => ({ ...o, strip: { ...o.strip, [k]: v } });

/**
 * What a key of `lines` and `moves` stands for: {name, n: the range as in EFFECTS, get(o): its value now, set(o, v): the channel with another one}, or null where the channel has nothing of the kind.
 * Keys: fx3.mix (effect number 3 of the row), own.reverb (part of the sound), eq.a.db, eq.hp, comp.0, comp (the one knob for all of it), drive, duck.db, send, and for the whole mix room.size
 */
export function knobOf(o, key) {
  if (!o) return null; const [part, k, x] = key.split('.'), fx = /^fx(\d+)$/.exec(part);
  if (fx) { const i = +fx[1], u = o.rack?.find(r => r.i === i), e = u && F.effectOf(u), n = e?.knobs.find(q => keyOf(q) === k) || before(e?.knobs.find(q => q.down && q.k === k)); return n && !n.beats && !n.choices ? { name: `${e.name}: ${n.name}`, n, get: c => c.rack.find(r => r.i === i)?.a[n.k] ?? e.a[n.k], set: (c, v) => ({ ...c, rack: c.rack.map(r => r.i === i ? { ...r, a: { ...r.a, [n.k]: v } } : r) }) } : null; }
  if (part === 'own') { const has = o.fx?.some(u => u.fx === k && !u.on); return has ? { name: `Part of the sound: ${k.replace(/_/g, ' ')}`, n: PC, get: c => Math.max(...c.fx.filter(u => u.fx === k).map(F.mixOf)), set: (c, v) => ({ ...c, fx: F.turnedBuilt(c.fx, k, v) }) } : null; }
  if (part === 'eq' && (k === 'hp' || k === 'lp')) return { name: k === 'hp' ? 'Low cut' : 'High cut', n: HZ, get: c => c.strip?.[k] || (k === 'hp' ? 20 : 20000), set: (c, v) => strip(c, k, (k === 'hp' ? v <= 22 : v >= 18500) ? undefined : v) };
  if (part === 'eq' && BANDS[k]) { const at = { hz: 0, db: 1, q: 2 }[x], bell = k === 'a' || k === 'b', usual = [BANDS[k][1], 0, ...bell ? [1] : []]; if (at === undefined || (at === 2 && !bell)) return null; return { name: `${BANDS[k][0]}: ${['frequency', 'louder or quieter', 'how narrow'][at]}`, n: [HZ, DB, Q][at], get: c => (c.strip?.[k] || usual)[at], set: (c, v) => strip(c, k, (c.strip?.[k] || usual).map((w, i) => i === at ? v : w)) }; }
  if (part === 'comp' && k === undefined) return { name: 'Compressor: amount', n: PC, get: c => F.squeezed(c.strip?.comp), set: (c, v) => strip(c, 'comp', gently(v)) };
  if (part === 'comp' && COMP[k]) return o.strip?.comp ? { name: `Compressor: ${COMP[k][0].toLowerCase()}`, n: COMP[k][1], get: c => c.strip.comp[k], set: (c, v) => strip(c, 'comp', c.strip.comp.map((w, i) => i === +k ? v : w)) } : null;
  if (part === 'drive') return { name: 'Warmth', n: PC, get: c => c.strip?.drive || 0, set: (c, v) => strip(c, 'drive', v) };
  if (part === 'duck' && DUCK[k]) return o.duck ? { name: `Make room: ${DUCK[k][0].toLowerCase()}`, n: DUCK[k][1], get: c => c.duck[k], set: (c, v) => ({ ...c, duck: { ...c.duck, [k]: v } }) } : null;
  if (part === 'send') return !o.voices ? null : { name: 'Shared reverb', n: PC, get: c => c.send || 0, set: (c, v) => ({ ...c, send: v }) };
  if (part === 'room') { if (o.id) return null; const n = F.effectNamed('reverb').knobs.find(q => q.k === k && k !== 'mix'); return n ? { name: `Shared reverb: ${n.name.toLowerCase()}`, n, get: c => c.room?.[k] ?? F.ROOM[k], set: (c, v) => ({ ...c, room: { ...c.room, [k]: v } }) } : null; }
  return null;
}
// below 4 per cent the compressor goes out step by step: switched off at 0, a curve would be heard to jump there
const gently = v => { const [th, ratio, ...rest] = F.squeeze(Math.max(v, 0.005)); return v < 0.04 ? [-6 - 18 * v, 1 + (ratio - 1) * v / 0.04, ...rest.slice(0, 2), 8 * v] : [th, ratio, ...rest]; };
/** what to set in this channel so that the knob stands as it did in another state of it */
export function restored(now, was, key) {
  const [part, k] = key.split('.'), back = (o, from, name) => { const { [name]: _, ...rest } = o || {}; return from?.[name] === undefined ? rest : { ...rest, [name]: from[name] }; }, fx = /^fx(\d+)$/.exec(part);
  if (fx) return { rack: now.rack.map(u => u.i === +fx[1] ? { ...u, a: back(u.a, was.rack.find(w => w.i === u.i).a, F.effectOf(u)?.knobs.find(n => keyOf(n) === k)?.k ?? k) } : u) }; if (part === 'own') return { fx: was.fx.length === now.fx.length ? was.fx : now.fx };
  if (part === 'duck') return { duck: back(now.duck, was.duck, k) }; if (part === 'send') return { send: was.send }; if (part === 'room') return { room: back(now.room, was.room, k) }; return { strip: back(now.strip, was.strip, part === 'eq' ? k : part) };
}
export const placeOf = (o, key) => { const q = knobOf(o, key); return q ? F.share(q.n, q.get(o)) : 1; };
export const turned = (o, key, x) => { const q = knobOf(o, key); return q ? q.set(o, exact(q.n, x)) : o; };
// valueAt() rounds for the eye: in a slow movement those steps would be heard
const exact = (n, x) => { const c = Math.min(Math.max(x, 0), 1); if (n.down) return n.hi * (n.lo / n.hi) ** (Math.round((1 - c) * 1e9) / 1e9); return n.curve === 'log' ? n.lo * (n.hi / n.lo) ** c : n.lo + (n.hi - n.lo) * c; };   // down: counted from the open end, as when these curves were saved: the same numbers to the last bit

/** movements that go on by themselves: {by: how far, -1..1 of the way of the knob, every: beats, form} in time with the song, or {by, of: instrument, row?, ms} at every hit of another one */
export const FORMS = { wave: ['Up and down', x => Math.sin(2 * Math.PI * x)], rise: ['Rises again and again', x => 2 * x - 1], fall: ['Falls again and again', x => 1 - 2 * x], steps: ['Two steps', x => x < 0.5 ? 1 : -1], chance: ['By chance', (x, n) => 2 * chance(n) - 1] };
const chance = n => { let h = Math.imul(n + 1, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export function movement(m, hits, spb) {
  if (m.every) { const f = FORMS[m.form]?.[1] || FORMS.wave[1]; return b => { const x = b / m.every + 1e-9, n = Math.floor(x); return m.by * f(x - n, n); }; }
  const l = hits || [], long = (m.ms || 250) / 1000 / spb; let i = 0; return b => { if (i && l[i - 1] > b + 1e-6) i = 0; while (i < l.length && l[i] <= b + 1e-6) i++; const x = i ? (b - l[i - 1]) / long : 1; return x < 1 ? m.by * (1 - x) ** 2 : 0; };
}
