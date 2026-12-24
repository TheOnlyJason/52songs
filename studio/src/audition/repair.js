import { facts } from '../brain/facts.js';
import { checks } from '../brain/checks.js';
import { mend } from '../brain/mend.js';
import { standsOut } from '../brain/insight.js';
import { foretell } from '../doctor/change.js';
import { BANDS, HOP } from '../doctor/ear.js';
import { many } from '../doctor/examine.js';
import { plain, price, tries, words } from '../doctor/remedy.js';
import { index } from '../model.js';
import { apply } from '../ops.js';
import { sounding } from '../score.js';
import { heard } from '../takes/diff.js';
import { given } from './scope.js';

/** What the page may do by itself, in dB for each instrument, and what it may offer. */
export const SMALL = 3, OFFERED = 4, MADE_UP = 12;
const STEPS = 4, DEEPEST = 6, half = x => Math.round(x * 2) / 2, same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), key = c => `${c.kind}:${c.tracks.join()}:${c.notes.join()}`;
const cost = l => l.reduce((s, x) => s + x.score, 0), run = (p, ops) => { const r = apply(p, ops); return r.failed.length || r.project === p || r.done.some(d => /as loud as it goes/.test(d.text)) ? null : r.project; };
export const dB = (p, q, id, s, was = s) => 20 * Math.log10(Math.max(given(q, id, s), 1e-4) / Math.max(given(p, id, was), 1e-4));
export const newNotes = (a, b, spans) => { const had = new Set(checks(a).map(key)); return checks(b, spans).filter(c => !had.has(key(c))); };

/** Nothing but the instruments of the change is different, and nothing outside its bars: the promise that is checked, whatever a repair meant to do. */
export function onlyOwn(after, q, own, spans) {
  const Q = index(q), A = index(after); if (['mix', 'master', 'groups', 'times', 'bpm', 'key', 'length', 'sections'].some(k => !same(after[k], q[k])) || q.tracks.length !== after.tracks.length) return false;
  const blocks = (p, X, id) => (X.lanes.get(id) || []).map(({ id: _, ...c }) => c), plays = p => id => sounding(p, id).map(h => [h.t, h.n, h.m.l, h.m.v, h.row]); for (const t of after.tracks) if (!own.has(t.id) && (!same(t, Q.tracks.get(t.id)) || !same(blocks(after, A, t.id).map(c => [c.t, c.len, c.g, c.mute]), blocks(q, Q, t.id).map(c => [c.t, c.len, c.g, c.mute])) || !same(plays(after)(t.id), plays(q)(t.id)))) return false;
  return heard(q, after).spans.every(([a, z]) => spans.some(([b, y]) => a >= b - 1e-3 && z <= y + 1e-3));
}

/** Hits that miss the grid that everybody else keeps, told for instruments whose notes are new. */
function late(p, id) {
  const x = index(p), secs = 60 / p.bpm, at = (x.lanes.get(id) || []).flatMap(c => x.pats.get(c.p).notes.map(m => m.t)); if (at.length < 6) return 0;
  const by = beat => { const off = at.map(t => (t / beat - Math.round(t / beat)) * beat * secs * 1000).sort((a, b) => a - b), mid = off[off.length >> 1]; return off.filter(v => Math.abs(v - mid) < 12).length > off.length * 0.6 ? mid : 0; }, straight = by(0.25), swung = by(1 / 6); return Math.abs(straight) < Math.abs(swung) ? straight : swung;
}

const made = (p, id) => index(p).tracks.get(id)?.strip?.comp?.[4] || 0;
/** A level that a ready setting has moved is put right where the setting makes it, and the fader of the person stays where it was. */
const makeup = (p, id, d) => ({ ...p, tracks: p.tracks.map(t => { if (t.id !== id) return t; const c = t.strip?.comp || [0, 1, 10, 100, 0]; return { ...t, strip: { ...t.strip, comp: [...c.slice(0, 4), Math.round(Math.max(-24, Math.min(24, (c[4] || 0) + d)) * 10) / 10] } }; }) });
const powers = h => { const o = new Float64Array(h.mix.frames); for (const id in h.tracks) { const t = h.tracks[id]; for (let f = 0; f < o.length; f++) for (let k = f * BANDS; k < (f + 1) * BANDS; k++) o[f] += t.ll[k] + t.rr[k]; } return o; };
function turned(h, id, d) {
  const t = h.tracks[id]; if (!t) return h; const g = 10 ** (d / 10), up = t => { const by = l => l.map(x => x * g); return { ...t, ll: by(t.ll), rr: by(t.rr), lr: by(t.lr), peak: t.peak * Math.sqrt(g) }; }, next = { ...h, tracks: { ...h.tracks, [id]: up(t) }, kick: h.kick && h.kickOf === id ? up(h.kick) : h.kick }, was = powers(h), now = powers(next);
  return { ...next, tops: h.tops.map((v, i) => { const f = Math.min(Math.floor(i * 441 / HOP), was.length - 1); return v * Math.sqrt(now[f] / Math.max(was[f], 1e-12)); }) };
}

export const low = s => s.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());
export const the = who => /^the |^\S+['’]s /i.test(who) ? low(who) : `the ${low(who)}`;
const much = d => Math.abs(d) < 3.25 ? ' a little' : Math.abs(d) > 6 ? ' a good deal' : '';
export const turn = (who, d) => `Turn ${who} ${d > 0 ? 'up' : 'down'}${much(d)}`;
function spoken(o, name) {
  const who = o.tracks[0] === 'all' ? 'everything' : o.tracks.map(id => the(name(id))).join(' and '); if (o.op === 'level') return turn(who, o.db); if (o.op === 'pan') return o.to ? `Move ${who} to the ${o.to < 0 ? 'left' : 'right'}` : `Put ${who} in the middle`; if (o.op === 'duck') return `Let ${who} step back for a moment at every kick`;
  if (o.op !== 'eq' || !(o.db < 0)) return o.kind === 'low cut' ? `Take the rumble out of ${who}` : o.op === 'eq' && o.db > 0 ? `Make ${who} a little ${o.hz > 1000 ? 'brighter' : 'fuller'}` : null; return o.kind === 'low shelf' ? `Take a little of the low end out of ${who}` : o.hz > 2000 ? `Make ${who} a little less sharp` : `Make a little room in ${who}`;
}
const louder = (who, d) => `${who} ${Math.abs(d)} dB ${d > 0 ? 'louder' : 'softer'}`, stop = s => s.replace(/[.\s]+$/, '');

/** The hand of the page: tries a change on what was heard, without playing it. `faults(p, h, v)` weighs what is wrong. */
export class Hand {
  constructor({ before, after, scope, h, v, faults, against }) { Object.assign(this, { before, after, scope, h, v, p: after, faults, against }); this.done = []; this.own = new Set(scope.tracks.map(t => t.id)); this.now = faults(after, h, v); }
  name(id) { return index(this.after).tracks.get(id)?.name ?? id; }
  tried(q, size = 1) { const nh = foretell(this.h, this.p, q), nv = this.v && foretell(this.v, this.p, q), now = this.faults(q, nh, nv); return { p: q, h: nh, v: nv, now, worth: cost(this.now.list) - cost(now.list) - 0.04 * size }; }
  settle(t, d) { Object.assign(this, { p: t.p, h: t.h, v: t.v, now: t.now }); this.done.push({ ...d, project: t.p }); }
  /** how far an instrument is from where the change put it, by whatever means */
  moved(q, id) { return dB(this.after, q, id, this.scope.main) + made(q, id) - made(this.after, id); }

  notes() {
    const { before, scope, own } = this, found = []; for (let k = 0; k < STEPS; k++) {
      const c = newNotes(before, this.p, scope.spans)[0], item = c && standsOut(this.p).find(s => s.id === `check:${key(c)}`), r = item && mend(this.p, item); if (!r || newNotes(before, r.project, scope.spans).length >= newNotes(before, this.p, scope.spans).length || !onlyOwn(this.after, r.project, own, scope.spans)) break; this.settle(this.tried(r.project), { for: c.text, title: r.title, ask: /^One note/.test(r.title) ? 'Move one note into the chord' : /^\d+ notes/.test(r.title) ? `Move ${low(r.title).replace(' moved', '')}` : 'Put the notes right', notes: true, tracks: c.tracks.filter(id => own.has(id)) });
    }
    for (const t of scope.tracks) if (t.fresh) {
      const ms = late(this.p, t.id); if (Math.abs(ms) <= 25) continue; const q = run(this.p, [{ op: 'groove', tracks: [t.id], push: -Math.round(ms) }]), n = this.name(t.id); if (!q || !onlyOwn(this.after, q, own, scope.spans)) continue;
      const text = `${n} ${many(n) ? 'come' : 'comes'} ${Math.abs(Math.round(ms))} ms ${ms > 0 ? 'after' : 'before'} the beat`; found.push({ id: `time:${t.id}`, text, tracks: [t.id], score: 0.5 }); this.settle(this.tried(q), { for: text, say: `${n} ${many(n) ? 'come' : 'comes'} ${ms > 0 ? 'after' : 'before'} the beat`, title: `${n} moved onto the beat`, ask: `Move ${the(n)} onto the beat`, notes: true, tracks: [t.id] });
    }
    return found;
  }
  levels() {
    const { scope, own, after } = this, { bar } = after, where = scope.spans.map(([a, z]) => `${Math.round(a / bar) + 1}-${Math.max(Math.round(z / bar), Math.round(a / bar) + 1)}`).join(', ');
    for (const x of this.now.list.filter(q => q.id.startsWith('setting:') && Math.abs(q.by) <= SMALL)) { const [id] = x.tracks, q = makeup(this.p, id, x.by); if (this.against(q)) continue; const h = turned(this.h, id, x.by), v = this.v && turned(this.v, id, x.by); this.settle({ p: q, h, v, now: this.faults(q, h, v) }, { for: x.text, say: x.say, title: `${this.name(id)} as loud as before`, tracks: [id] }); }
    for (let k = 0; k < STEPS && this.now.list.length; k++) {
      let best = null; for (const t of scope.tracks) for (const d of [-3, -2, -1, 1, 2, 3]) {
        // new notes in some bars: only there. A new sound or a new instrument: wherever it plays
        const part = t.notes && !t.fresh && !t.set && !t.sound, q = run(this.p, [{ op: 'level', tracks: [t.id], db: d, ...(part ? { bars: where } : {}) }]); if (!q || Math.abs(this.moved(q, t.id)) > SMALL + 0.05 || this.against(q)) continue; const r = this.tried(q, Math.abs(d)); if (r.worth > 0.12 && (!best || r.worth > best.r.worth)) best = { r, t, d, part };
      }
      if (!best || !onlyOwn(after, best.r.p, own, scope.spans)) break; const { r, t, d, part } = best, solved = this.now.list.filter(q => (r.now.list.find(k => k.id === q.id)?.score || 0) < q.score * 0.85); const why = solved.length ? solved : this.now.list.slice(0, 1); this.settle(r, { for: why.map(q => q.text).join('; '), say: stop(why[0].say || why[0].text), ask: `${turn(the(this.name(t.id)), d)}${part ? ' where it is new' : ''}`, title: `${louder(this.name(t.id), d)}${part ? ` in ${where.includes(',') ? 'these bars' : `bars ${where.replace('-', '–')}`}` : ''}`, tracks: [t.id], ...(part ? { ops: [{ bars: where }] } : {}) });
    }
  }

  /** The one thing worth asking about. It is not done: README.md has the shape. */
  offer({ tune, bass, against: covers = [], section }) {
    const { p } = this, whole = section.bars, level = (id, d) => {
      // what the change has put everywhere is turned everywhere, or one chorus would sound unlike the others
      const t = this.scope.tracks.find(t => t.id === id), all = t && (t.fresh || t.sound || t.set), sofar = this.moved(p, id), place = all ? '' : ` in ${section.title}`; return { ops: [{ op: 'level', tracks: [id], ...(all ? {} : { bars: whole }), db: half(d) }], label: `${louder(this.name(id), half(d))}${place}`, ask: `${turn(the(this.name(id)), d)}${sofar * d > 0.1 ? ' more' : ''}${place}`, size: Math.abs(d) };
    }, here = ids => [...new Set(ids)].filter(id => id && this.h.tracks[id]?.peak > 1e-4);
    const ways = x => {
      const kind = x.trouble ? x.trouble.kind : x.id.split(':')[0]; if (kind === 'setting') return Math.abs(x.by) <= MADE_UP ? [{ project: makeup(p, x.tracks[0], x.by), h: [x.tracks[0], x.by], ops: [], label: `${louder(this.name(x.tracks[0]), half(x.by))}, as before`, ask: `Make ${the(this.name(x.tracks[0]))} as loud as before`, size: 1 }] : [];
      // a fader ends at 4 dB; beyond that the level comes from the instrument's own strip
      if (kind === 'along') { const [id] = x.tracks, d = half(Math.max(-MADE_UP, Math.min(MADE_UP, x.by))), l = level(id, d); return [l, { ...l, project: makeup(p, id, d), h: [id, d], ops: [] }]; } if (kind === 'lift' || x.wish === 'big' || x.wish === 'loud') return [1, 1.5, 2, 3].map(d => ({ ops: [{ op: 'level', tracks: ['all'], bars: whole, db: d }], label: louder(section.title, d), ask: `Make ${section.title} a little louder as a whole`, size: d }));
      if (kind === 'lost' && this.own.has(x.tracks[0])) { const [id] = x.tracks; return [2, 3, OFFERED, 6, 9, MADE_UP].map(d => { const l = level(id, d); return d <= OFFERED ? l : { ...l, project: makeup(p, id, d), h: [id, d], ops: [] }; }); }
      // others are only in the way of a tune that has itself become weaker: where something else was made louder, they have nothing to do with it
      const l = []; if (kind === 'tune' || kind === 'masked') { for (const id of here([...(this.own.has(tune) ? covers : []), ...this.own]).filter(id => id !== tune)) for (const d of [-1.5, -2, -3, -OFFERED]) l.push(level(id, d)); if (tune) for (const d of [1.5, 2, 3]) l.push(level(tune, d)); }
      if (kind === 'low') { for (const id of here(bass)) for (const d of [1.5, 2, 3]) l.push(level(id, d)); for (const id of this.own) if (!bass.includes(id)) for (const d of [-2, -3, -OFFERED]) l.push(level(id, d)); }
      if (x.trouble) for (const long of tries(p, [this.h, ...(this.v ? [this.v] : [])], x.trouble)) { const ops = plain(long); if (ops.length === 1 && ops[0].op !== 'level' && !(ops[0].op === 'duck' && ops[0].db > DEEPEST) && !(ops[0].op === 'eq' && ops[0].db > 0)) { const asks = ops.map(o => spoken(o, id => this.name(id))); if (!asks.includes(null)) l.push({ ops, label: words(p, long), ask: asks.map((t, i) => i ? low(t) : t).join(' and '), size: price(long) * 5 + 1 }); } } return l;
    };
    for (const x of this.now.list) {
      if (x.cannot || x.score < 0.35) continue; let best = null; for (const w of ways(x)) { const q = w.project || run(p, w.ops); if (!q || this.against(q)) continue; let t = this.tried(q, w.size); if (w.h) { const h = turned(this.h, ...w.h), v = this.v && turned(this.v, ...w.h), now = this.faults(q, h, v); t = { p: q, now, worth: cost(this.now.list) - cost(now.list) }; } const left = t.now.list.find(k => k.id === x.id)?.score || 0; if (left < x.score * 0.75 && t.worth > 0.1 && (!best || t.worth > best.t.worth)) best = { w, t }; }
      if (best) { const { w, t } = best, tracks = [...new Set(w.ops.flatMap(o => o.tracks || []).concat(w.h ? [w.h[0]] : []))]; return { id: x.id, text: `${stop(x.say || x.text)}. ${w.ask}?`, label: w.label, project: t.p, from: p, done: [{ title: w.label, for: x.text, tracks }], bars: this.scope.main.bars }; }
    }
    return null;
  }
}
