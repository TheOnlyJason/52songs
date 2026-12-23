// What to do about a finding: changes a mixing engineer would try, the gentlest first, each tried on what was heard (change.js) before the engine
// renders the one that is offered. Pure. A change counts only when the trouble is gone or at least halved and nothing else gets worse.
import { apply, places } from '../ops.js';
import { index } from '../model.js';
import { facts } from '../brain/facts.js';
import { MIDDLES } from './ear.js';
import { foretell } from './change.js';
import { nice, plainly, weigh } from './examine.js';
import { inZone, measure } from './measure.js';

/** sections in the words of the operations: by name where the name means just these, else as bars. `said`: how the person reads it */
export function called(p, list) {
  const names = [...new Set(list.map(s => plainly(s.name)))], bars = list.map(s => `${(s.bars ?? s)[0]}-${(s.bars ?? s)[1]}`).join(', '); let clear = false; try { const got = names.some(n => /[,()&+]|\band\b/.test(n)) ? [] : places(p, names.join(', ')); clear = got.length === list.length && list.every(s => got.some(g => g.name === s.name && Math.abs(g.from - p.sections[s.i].t) < 1e-3)); } catch { /* a name that reads as something else */ } return clear ? { bars: names.join(', '), said: names.join(', ') } : { bars, said: `bars ${bars.replaceAll('-', '–')}` };
}
const db = f => 20 * Math.log10(f), TOP = 1.6, half = x => Math.round(x * 2) / 2;
/** operations with the settings of this song in mind; null: not possible */
const kit = p => {
  const t = id => index(p).tracks.get(id), name = id => id;
  return {
    t, name, level(id, d, bars) { const v = t(id).vol ?? 1; if (!bars && d > 0) d = Math.min(d, half(db(TOP / Math.max(v, 0.01)) - 0.25)); d = Math.max(Math.min(half(d), 20), -40); return Math.abs(d) < 0.5 ? null : { op: 'level', tracks: [name(id)], db: d, ...(bars ? { bars } : {}) }; },
    /** `d` dB more or less around a frequency than now; both bells in use for something else: null */
    bell(id, hz, d, q = 1) { const s = t(id).strip || {}, near = ['a', 'b'].find(k => s[k] && Math.abs(Math.log2(s[k][0] / hz)) < 0.34); if (!near && s.a && s.b) return null; const sum = Math.max(-18, Math.min(12, d + (near ? s[near][1] : 0))); return { op: 'eq', tracks: [name(id)], kind: 'bell', hz: near ? s[near][0] : nice(hz), db: half(sum), q: near ? s[near][2] ?? 1 : q, step: d }; },
    shelf(id, kind, hz, d) { const s = t(id).strip?.[kind]; if (s && Math.abs(Math.log2(s[0] / hz)) > 1.2) return null; return { op: 'eq', tracks: [name(id)], kind: `${kind} shelf`, hz: s ? s[0] : nice(hz), db: half(Math.max(-18, Math.min(12, d + (s?.[1] || 0)))), step: d }; },
    cut(id, kind, hz) { const s = t(id).strip || {}; if (kind === 'low cut' && s.hp >= hz) return null; return { op: 'eq', tracks: [name(id)], kind, hz: nice(hz) }; },
    pan: (id, to) => ({ op: 'pan', tracks: [name(id)], to: Math.round(to * 100) }),
    /** settings of the person that do what is complained about, each taken back: up to 1.5 octaves around `hz`, boosts (way 1) or cuts (way -1) */
    back(id, hz, way) { const s = t(id).strip || {}, out = [], close = x => Math.abs(Math.log2(x / hz)) < 1.5; for (const k of 'ab') if (s[k] && s[k][1] * way > 2 && close(s[k][0])) for (const part of [1, 0.5]) out.push({ op: 'eq', tracks: [name(id)], kind: 'bell', hz: s[k][0], db: half(s[k][1] * (1 - part)), q: s[k][2] ?? 1, back: 1 }); for (const [k, kind, over] of [['low', 'low shelf', s.low && hz < s.low[0] * 2], ['high', 'high shelf', s.high && hz > s.high[0] / 2]]) if (s[k] && s[k][1] * way > 2 && over) for (const part of [1, 0.5]) out.push({ op: 'eq', tracks: [name(id)], kind, hz: s[k][0], db: half(s[k][1] * (1 - part)), back: 1 }); if (way < 0 && s.lp && hz > s.lp / 1.5) out.push({ op: 'eq', tracks: [name(id)], kind: 'high cut', hz: 0, back: 1 }); if (way < 0 && s.hp && hz < s.hp * 1.5) out.push({ op: 'eq', tracks: [name(id)], kind: 'low cut', hz: 0, back: 1 }); return out; },
    /** the fader back towards where it was made, when it was moved this way */
    fader(id, way) { const v = db(Math.max(t(id).vol ?? 1, 0.001)); return v * way > 1 ? [{ op: 'level', tracks: [name(id)], db: Math.max(-40, Math.min(20, half(-v))), back: 1 }] : []; },
  };
};
const some = l => l.filter(x => x && x.every(Boolean));   // a try is a list of operations; one that is not possible takes the try with it

/** things to try for a problem of weigh(): [[operation, ...], ...] */
export function tries(p, heards, x) {
  const f = facts(p), k = kit(p), h = heards.find(q => q.key === x.key), m = measure(h, p, f), [a, b] = x.tracks, song = f.tracks.filter(t => m.tracks[t.id] && !t.mute), sections = kind => { const l = f.sections.filter(s => kind === 'hook' ? s.hook || s.kind === 'hook' : s.kind === kind); return l.length ? called(p, l) : null; };
  switch (x.kind) {
    case 'clash': {
      const kit_ = f.tracks.find(t => t.id === b), by = `${kit_.id}: ${index(p).tracks.get(b).rows[f.drums.kick]}`, has = index(p).tracks.get(a).duck, make = d => !has || has.by === b ? { op: 'duck', tracks: [k.name(a)], by, db: Math.min(d + (has?.db || 0), 24), ms: Math.max(has?.ms || 0, 160) } : null;
      return some([...k.back(a, x.hz, 1).map(o => [o]), ...k.fader(a, 1).map(o => [o]), [make(4)], [make(6)], [k.bell(a, x.hz, -4, 1.4)], [make(9)], [make(12)], [make(9), k.level(a, -2)], [make(9), k.bell(a, x.hz, -5, 1.4)], [make(12), k.level(a, -4)], [make(12), k.level(a, -6)]]);
    }
    case 'masked': {
      const hz = MIDDLES[m.lead.at], rivals = m.lead.against.slice(0, 2), r = rivals[0], up = [2, 3, 4, 6, 8, 10, 12].map(d => [k.level(a, d)]), aside = r ? [[k.bell(r, hz, -4)], [k.bell(r, hz, -6)], [k.level(r, -3)], [k.level(r, -5)], [k.level(r, -8)], [k.level(a, 3), k.bell(r, hz, -5)], [k.level(a, 4), k.level(r, -4)], ...(rivals[1] ? [[k.level(a, 4), k.level(r, -4), k.level(rivals[1], -4)], [k.level(a, 4), k.level(r, -7), k.level(rivals[1], -5)]] : [])] : [];
      return some([...k.back(a, 2500, -1).map(o => [o]), ...k.back(a, hz, -1).map(o => [o]), ...k.fader(a, -1).map(o => [o]), ...rivals.flatMap(id => [...k.back(id, hz, 1), ...k.fader(id, 1)]).map(o => [o]), ...up, [k.bell(a, 2500, 4)], [k.bell(a, 2500, 6), k.level(a, 3)], ...aside]);
    }
    case 'lift': {
      const hooks = sections('hook'), verses = sections('verse'), all = ['all'], need = x.aim + 0.8 - x.value, by = (d, bars) => ({ op: 'level', tracks: all, db: half(d), ...bars }), n = Math.max(half(need + 0.25), 1); if (!hooks || !verses) return [];
      return some([[by(n, hooks)], [by(-n, verses)], [by(n / 2, hooks), by(-n / 2, verses)], [by(n / 3, hooks), by(-n * 2 / 3, verses)], [by(n * 0.6, hooks), by(-n * 0.7, verses)]]);
    }
    case 'lost': { const near = m.tracks[a], hz = MIDDLES[near.sum.reduce((top, v, i) => v * (MIDDLES[i] > 150) > near.sum[top] * (MIDDLES[top] > 150) ? i : top, 0)]; return some([...k.fader(a, -1).map(o => [o]), ...[3, 4, 6, 9, 12, 16, 20].map(d => [k.level(a, d)]), [k.level(a, 4), k.bell(a, Math.min(Math.max(hz, 600), 3000), 6)], [k.level(a, 4), k.bell(a, 2000, 9)]]); }
    case 'limiter': {
      const power = Object.entries(m.tracks).filter(([, t]) => !t.silent).map(([id, t]) => [id, t.sum.reduce((s, v) => s + v, 0)]).sort((q, r) => r[1] - q[1]), total = power.reduce((s, v) => s + v[1], 0), [id, most] = power[0], all = d => [{ op: 'level', tracks: ['all'], db: -d }], over = song.filter(t => t.vol > 1.12).map(t => k.level(t.id, -db(t.vol)));
      return some([...(most > total * 0.6 ? [...k.fader(id, 1).map(o => [o]), ...[2, 3, 4, 6, 9, 12].map(d => [k.level(id, -d)])] : []), ...(over.length && over.length < song.length ? [over] : []), ...[1.5, 2, 3, 4, 5, 6, 8, 10].map(all)]);
    }
    case 'mud': case 'harsh': {
      const zone = x.kind === 'mud' ? 'mud' : x.airy ? 'air' : 'bite', who = inZone(m, zone).filter(q => x.tracks.includes(q.id)), one = who[0]; if (!one) return []; const wide = x.kind === 'mud' ? 0.8 : 0.7, cut = (q, d) => x.airy ? k.shelf(q.id, 'high', 6000, -d) : k.bell(q.id, q.hz, -d, wide);
      return some([...who.flatMap(q => k.back(q.id, q.hz, 1)).map(o => [o]), ...k.fader(one.id, 1).map(o => [o]), ...[3, 5, 7, 9, 12].map(d => [cut(one, d)]), ...(who[1] ? [4, 7, 10].map(d => [cut(one, d), cut(who[1], d)]) : []), ...[3, 5, 8].map(d => [k.level(one.id, -d)]), ...(who[1] ? [[cut(one, 8), k.level(one.id, -4), cut(who[1], 6)]] : [])]);
    }
    case 'dull': {
      const closed = song.flatMap(t => k.back(t.id, 4000, -1).slice(0, 1)), high = Object.entries(m.tracks).filter(([, t]) => !t.silent).map(([id, t]) => [id, t.sum.reduce((s, v, i) => s + (MIDDLES[i] > 1200 ? v : 0), 0)]).sort((q, r) => r[1] - q[1]).slice(0, 3).map(q => q[0]); if (!high.length) return [];
      return some([...(closed.length ? [closed] : []), ...[3, 5, 7, 9, 12].flatMap(d => [[k.shelf(high[0], 'high', 3000, d)], high.map(id => k.shelf(id, 'high', 3000, d))]), song.map(t => k.shelf(t.id, 'high', 3000, 9))]);
    }
    case 'boomy': return some([...k.back(a, x.hz, 1).map(o => [o]), ...k.fader(a, 1).map(o => [o]), ...[2, 3, 4, 6, 8, 10, 12].map(d => [k.level(a, -d)]), ...(b ? [3, 6, 9].map(d => [k.level(a, -d), k.level(b, -d)]) : [])]);
    case 'rumble': return some([...k.back(a, 30, 1).map(o => [o]), [k.cut(a, 'low cut', 35)], [k.cut(a, 'low cut', 45)], [k.cut(a, 'low cut', 60)], [k.cut(a, 'low cut', 80)]]);
    case 'lopsided': {
      const at = id => index(p).tracks.get(id).pan || 0, moved = song.filter(t => Math.abs(at(t.id)) > 0.05), same = moved.filter(t => Math.sign(at(t.id)) === Math.sign(-(x.value || 0))), base = song.filter(t => t.part === 'bass' && at(t.id)), pans = (l, g) => l.map(t => k.pan(t.id, at(t.id) * g)), way = Math.sign(x.value) || 1;
      return [...(base.length ? [pans(base, 0)] : []), ...(same.length ? [pans(same.slice(0, 1), 0), pans(same, 0.5), pans(same, 0)] : []), ...[0.2, 0.35, 0.5].map(d => x.tracks.slice(0, 2).map(id => k.pan(id, Math.max(-1, Math.min(1, at(id) + d * way)))))].filter(l => l.length);
    }
    default: return [];
  }
}
/** how much a try changes: the price of a fix. Taking back one's own setting is cheap */
const price = ops => ops.reduce((s, o) => s + (o.back ? 0.02 : o.op === 'level' ? Math.abs(o.db) * (o.tracks[0] === 'all' ? 0.012 : 0.03) : o.op === 'duck' ? o.db * 0.02 : o.op === 'eq' ? 0.03 + Math.abs(o.step ?? 4) * 0.018 : 0.05), 0);
export const plain = ops => ops.map(({ back, step, said, ...o }) => o);
/** is a problem gone (or halved), and has nothing else got worse? before, after: from weigh(); returns how much better the whole is, or null.
 *  among: one step of many. A trouble may hide another (loud guitars, a chorus that is too soft without them): what comes to light is mended next */
export function better(id, before, after, among = false) {
  const was = new Map(before.map(x => [x.id, x.score])), now = new Map(after.map(x => [x.id, x.score])); if ((now.get(id) ?? 0) > was.get(id) * 0.5) return null;
  for (const [k, v] of now) if (v > (was.get(k) ?? 0) + (among ? 1 : 0.08)) return null; let d = 0; for (const [k, v] of was) d += v - (now.get(k) ?? 0); for (const [k, v] of now) if (!was.has(k)) d -= v; return among && d <= 0 ? null : d;
}
/** the operations in words for the person: "Turn Bass down 4 dB" */
export function words(p, ops) {
  const f = facts(p), all = l => l[0] === 'all', id = x => f.tracks.find(t => t.id === x || t.name === x), name = l => all(l) ? 'everything' : l.map(x => id(x)?.name ?? x).join(', ').replace(/, ([^,]*)$/, ' and $1'), had = o => index(p).tracks.get(id(o.tracks[0])?.id)?.strip || {}, size = d => `${Math.round(Math.abs(d) * 10) / 10} dB`, at = hz => hz >= 1000 ? `${Math.round(hz / 100) / 10} kHz` : `${hz} Hz`;
  const say = (o, n = name(o.tracks)) => {
    if (o.op === 'level') return `Turn ${n} ${o.db > 0 ? 'up' : 'down'} ${size(o.db)}${o.bars ? ` in ${(o.said || o.bars).replace(/, ([^,]*)$/, ' and $1')}` : ''}`; if (o.op === 'pan') return o.to ? `Move ${n} to ${Math.abs(o.to)} % ${o.to < 0 ? 'left' : 'right'}` : `Put ${n} in the middle`; if (o.op === 'duck') return `${n}: ${size(o.db)} quieter for a moment at every ${o.by.split(':').pop().trim().toLowerCase()}`;
    const s = had(o); if (o.kind === 'high cut') return o.hz ? `Cut ${n} above ${at(o.hz)}` : `Switch off the high cut of ${n}`; if (o.kind === 'low cut') return o.hz ? `Cut ${n} below ${at(o.hz)}` : `Switch off the low cut of ${n}`;
    const old = o.kind === 'bell' ? ['a', 'b'].map(k => s[k]).find(b => b && Math.abs(Math.log2(b[0] / o.hz)) < 0.34)?.[1] || 0 : s[o.kind.split(' ')[0]]?.[1] || 0, d = o.db - old, place = o.kind === 'bell' ? `around ${at(o.hz)}` : o.kind === 'low shelf' ? `below ${at(o.hz)}` : `above ${at(o.hz)}`; return d < 0 ? `Take ${size(d)} out of ${n} ${place}` : `Give ${n} ${size(d)} more ${place}`;
  };
  const groups = []; for (const o of ops) { const { tracks, ...rest } = o, g = groups.find(x => x.key === JSON.stringify(rest)); if (g && !all(tracks)) g.o.tracks.push(...tracks); else groups.push({ key: JSON.stringify(rest), o: { ...rest, tracks: [...tracks] } }); }
  const list = groups.map(({ o }) => say(o, o.tracks.length > 3 ? `${o.tracks.length} instruments` : undefined)); return list.map((t, i) => i ? t.replace(/^(Turn|Take|Give|Cut|Put|Move|Switch)/, c => c.toLowerCase()) : t).join(', and ');
}
/**
 * The best change for one problem, as far as it can be foretold: {ops, project, heards, after, title, gone} or null.
 * wait: called between tries, so that others get their turn; own: false = without taking back what the person has set (for tests)
 */
export async function remedy(p, heards, x, notes, { wait = async () => {}, own = true, among = false } = {}) {
  const before = weigh(p, heards, notes); let best = null; for (const ops of tries(p, heards, x)) {
    if (!own && ops.some(o => o.back)) continue; await wait(); const cost = price(ops); if (best?.gone && best.cost <= cost) continue; const r = apply(p, plain(ops)); if (r.failed.length || r.project === p || r.done.some(d => /as loud as it goes/.test(d.text))) continue; const next = heards.map(h => foretell(h, p, r.project)), after = weigh(r.project, next, notes), gain = better(x.id, before, after, among); if (gain === null) continue;
    const gone = !weigh(r.project, next, notes, x.kind).some(q => q.id === x.id), worth = Math.min(gain, 3) - cost; if (!best || (gone && !best.gone) || (gone === best.gone && worth > best.worth)) best = { ops: plain(ops), long: ops, project: r.project, heards: next, after, worth, cost, gone };
  } return best && { ...best, title: words(p, best.long) };
}
