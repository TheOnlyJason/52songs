import { answer, phraseOf, solo, surprise } from './solo.js';
import { luck } from './band.js';
const mod = (a, n) => ((a % n) + n) % n;
export const ORDERS = {
  down: { name: 'Break it down', words: /break (it |this )?down|bring (it )?down|breakdown|strip it/ }, build: { name: 'Build', words: /\bbuild\b|build (it )?up|bring it up|bigger/ }, drop: { name: 'Drop it', words: /\bdrop\b/ }, drums: { name: 'Just drums', words: /(just|only) (the )?drums?|drums only|drum break/ },
  all: { name: 'Everybody', words: /every ?(body|one)|all (in|together)|come (on )?in|full band/ }, solo: { name: 'Lead takes a solo', words: /\bsolo\b|take it|your turn/ }, stop: { name: 'Stop', words: /\bstop\b|\bend it\b|that's it|the end/ },
};
export const understood = text => { const t = String(text).toLowerCase(); let best = null, at = -1; for (const k in ORDERS) for (const m of t.matchAll(new RegExp(ORDERS[k].words, 'g'))) if (m.index >= at) { at = m.index; best = k; } const nice = /\b(nice|great|that's good|that was good|love (it|that|this)|stay (here|there)|keep (it|that|going))\b/.exec(t); if (nice && (!best || /^( |that|the|this|a)*$/.test(t.slice(nice.index + nice[0].length, at)))) return 'nod'; return best || (/\b(yeah|yes)\b/.test(t) ? 'nod' : null); };   // "nice solo" is praise, "nice, now drop it" is a wish
const TOLD = { down: 'Only the bass', build: 'Here it goes up', drop: 'Everything stops, then drops', drums: 'Just drums', all: 'Everybody in', solo: 'My solo', stop: 'Last note', trade: 'I answer you', break: 'Short stop', chord: 'New chord' }, REST = 'I pause', OWN = { down: { drums: 'Just the hi-hat', bass: 'Only me', keys: REST, lead: REST }, drums: { drums: 'Only me', bass: REST, keys: REST, lead: REST } };

export const CAN = ['trade', 'build', 'break', 'chord', 'solo', 'down', 'drums'];
export class Leader {
  constructor(jam) { Object.assign(this, { jam, mode: { kind: 'groove', from: 0, to: Infinity }, queue: [], since: 0, hold: null, moves: 0, done: [], twist: Math.floor(luck(jam.seed, 1) * 5), chord: null, lead: [], next: null }); }
  get length() { const { bar } = this.jam; return bar <= 4 ? 2 * bar : bar; }
  head(b, least = 1, bars = 1) { const { one, bar } = this.jam, n = bar * bars; let at = Math.ceil(b + least - 1e-6); at += mod(one - at, bar); if (bars > 1) { const o = this.origin ?? one; at += mod(o - at, n); } return at; }
  ask(kind, b, by = 'you') {
    const j = this.jam; if (!j.on.drums) return null; if (kind === 'nod') return this.nod(b);
    const at = this.head(b, kind === 'stop' ? 0.75 : 1); if (by === 'you') { this.queue = this.queue.filter(q => q.by === 'you' && q.at < at); j.looks = j.looks.filter(l => l.at <= b || l.what === 'in' || this.queue.some(q => q.at === l.at && q.kind === l.what)); this.hold = null; }
    this.script = null; this.plan(kind, at, by); this.since = at; return at;
  }
  get closed() { const no = k => k === 'down' || k === 'drums' || k === 'break' || k === 'end'; return no(this.mode.kind) || this.queue.some(q => no(q.kind) || q.kind === 'stop' || (q.kind === 'drop' && this.mode.kind !== 'build')); }
  realign() {
    const j = this.jam, now = `${j.one} ${j.bar}`; if (this.grid === now) return; const first = this.grid === undefined; this.grid = now; if (first) return; this.origin = j.one; const next = at => at + mod(j.one - at, j.bar); for (const m of this.script || []) m.at = next(m.at);
    for (const q of this.queue) { const at = next(q.at); for (const l of j.looks) if (l.at === q.at && l.what === q.kind) l.at = at; q.at = at; } const { turn } = this.mode; if (turn) { const to = next(turn.to); for (const l of j.looks) if (l.at === turn.to) l.at = to; this.lead = this.lead.filter(x => x.b < to); turn.to = to; } if (this.mode.to !== Infinity) { const to = next(this.mode.to); for (const l of j.looks) if (l.at === this.mode.to) l.at = to; this.mode.to = to; }
  }
  plan(kind, at, by, more = {}) { const text = kind === 'drop' && this.mode.kind === 'build' && this.mode.to >= at ? 'It drops now' : TOLD[kind], who = kind === 'solo' || kind === 'trade' ? 'lead' : kind === 'chord' ? 'keys' : 'all'; this.queue.push({ kind, at, by, ...more }); if (this.closed) { this.jam.coming = {}; this.jam.looks = this.jam.looks.filter(l => l.what !== 'in' || l.at < at); } this.jam.looks.push({ who, at, from: by === 'you' ? 0 : at - Math.min(4, this.jam.bar), what: kind, text, by }); if (kind === 'chord') this.jam.looks.push({ who: 'bass', at, from: at - Math.min(4, this.jam.bar), what: kind, text, own: OWN[kind], by }); }
  nod(b) {
    const j = this.jam; j.mark(b, 'nod'); if (this.mode.kind === 'end') return b; this.queue = this.queue.filter(q => q.by === 'you' || q.at < b + 1); j.looks = j.looks.filter(l => l.at <= b || l.by !== 'band'); this.lock = b + 4 * j.bar; if (this.mode.kind === 'trade') this.mode.rounds += 1; else if (this.mode.kind === 'solo') this.mode.to += this.length; else if (this.mode.kind === 'down' || this.mode.kind === 'drums') this.mode.to = Math.max(this.mode.to, this.head(b, 4 * j.bar));
    this.hold = { min: j.degree, max: j.degree, to: this.lock }; return b;
  }
  beat(b) {
    const j = this.jam, m = this.mode; j.looks = j.looks.filter(l => l.at > b - 8); if (!j.on.drums) return; this.realign(); if (this.origin === undefined && j.solid) this.origin = j.one;
    if (this.chord && b >= this.chord.to) this.chord = null; if (this.hold && b >= this.hold.to) this.hold = null;
    const due = this.queue.filter(q => q.at <= b); this.queue = this.queue.filter(q => q.at > b); if (due.length) for (const q of due) this.start(q, b); else if (b >= m.to) this.over(b); if (this.mode.kind === 'trade') this.turns(b); if (['down', 'drums', 'solo'].includes(this.mode.kind) && b === this.mode.to - Math.min(4, j.bar)) j.looks.push({ who: 'all', at: this.mode.to, from: b, what: 'back', text: this.mode.kind === 'solo' ? 'Back to the groove' : 'Everybody back', by: 'band' });
    if (this.mode.kind === 'groove') this.dare(b);
  }
  start(q, b) {
    const j = this.jam, bar = j.bar, set = (kind, len, more = {}) => { j.looks = j.looks.filter(l => l.at <= b || !['land', 'back', 'yours', 'mine'].includes(l.what)); if (kind === 'down' || kind === 'drums') { j.coming = {}; j.looks = j.looks.filter(l => l.what !== 'in'); } this.mode = { kind, from: b, to: b + len, by: q.by, ...more }; }; this.since = b; this.lead = []; this.done.push({ kind: q.kind, b, by: q.by }); j.say('move', { move: q.kind, by: q.by }); const bring = (...who) => { for (const w of who) if (!j.on[w]) { if (w === 'bass') j.hasty = true; j.on[w] = true; j[`${w}At`] = b; if (j.coming) delete j.coming[w]; } };
    if (q.kind === 'down') { set('down', 8 * bar); if (j.key) bring('bass'); }
    else if (q.kind === 'drums') { set('drums', 8 * bar); this.hold = { min: 3, max: 6, to: b + 8 * bar }; }
    else if (q.kind === 'build') { const n = j.clock.p * bar < 1.5 ? 4 : q.by === 'you' ? 4 : 2; if (j.key) bring('bass'); set('build', n * bar, { base: j.degree }); j.looks.push({ who: 'all', at: b + n * bar, from: b + n * bar - Math.min(4, bar), what: 'land', text: 'Now', by: q.by }); }
    else if (q.kind === 'drop') { if (this.mode.kind === 'build') { this.land(b); } else { set('break', bar); j.looks.push({ who: 'all', at: b + bar, from: b + 0.5, what: 'land', text: 'Now', by: q.by }); } }
    else if (q.kind === 'break') { set('break', bar); j.looks.push({ who: 'all', at: b + bar, from: b + 0.5, what: 'land', text: 'Now', by: q.by }); }
    else if (q.kind === 'all') { set('groove', Infinity); bring('bass', 'keys'); this.hold = { min: 4, max: 6, to: b + 4 * bar }; j.degree = Math.max(j.degree, 4); j.crash = true; }
    else if (q.kind === 'solo') { bring('lead'); set('solo', 4 * this.length, { tune: this.tune(b) }); this.hold = { min: Math.max(j.degree, 3), max: 6, to: b + 4 * this.length }; }
    else if (q.kind === 'trade') { bring('lead'); set('trade', Infinity, { rounds: 2, turn: null }); }
    else if (q.kind === 'chord') this.chord = { from: b, to: b + bar, chord: q.chord };
    else if (q.kind === 'stop') { set('end', bar); }
  }
  over(b) {
    const j = this.jam, was = this.mode, d = this.done.findLast(x => x.kind === was.kind); if (d && !d.to) d.to = b; if (was.kind === 'end') { j.finish(); return; } if (was.kind === 'build' || was.kind === 'break') return this.land(b); this.mode = { kind: 'groove', from: b, to: Infinity }; this.since = b; this.lead = []; j.looks = j.looks.filter(l => l.at <= b || !['yours', 'mine'].includes(l.what)); j.say('back', { from: was.kind });
    if (was.kind === 'down' || was.kind === 'drums') { j.crash = true; j.degree = Math.max(j.degree, 3); }
  }
  land(b) { const j = this.jam, d = this.done.at(-1); if (d && !d.to) d.to = b; this.mode = { kind: 'groove', from: b, to: Infinity }; this.since = b; j.say('land'); j.looks = j.looks.filter(l => l.at <= b || l.what !== 'land'); j.crash = true; j.degree = 5; this.hold = { min: 5, max: 6, to: b + 2 * j.bar }; j.mark(b, 'drop'); }
  tune(b) { const j = this.jam, len = this.length; for (const back of [len, 2 * len, 3 * len]) { const p = phraseOf(j.notes.slice(-200), b - back, len, j.per); if (p.length >= 3) return p; } return []; }
  about(b, len) { const j = this.jam; return { len, per: j.per, notes: j.tones, chord: q => j.chordOf(b + q) || j.knownAt(b + q), seed: j.seed + this.twist++ }; }
  turns(b) {
    const m = this.mode, j = this.jam, len = this.length, t = m.turn; if (t?.who === 'you' && b === t.to - 2 && phraseOf(j.notes.slice(-200), t.from, len, j.per).length > 1) j.looks.push({ who: 'lead', at: t.to, from: b, what: 'mine', text: 'My answer', by: 'band' }); if (t && b < t.to) return; if (t?.who === 'lead' && m.rounds <= 0) { return this.over(b); }
    if (!t || t.who === 'you') { const quiet = t && phraseOf(j.notes.slice(-200), b - len, len, j.per).length < 2; if (quiet) return this.over(b); if (t) j.mark(b, 'trade'); m.rounds--; this.lead = answer(this.tune(b), this.about(b, len)).map(x => ({ ...x, b: b + x.q })); m.turn = { who: 'lead', from: b, to: b + len }; if (m.rounds > 0) j.looks.push({ who: 'lead', at: b + len, from: b + len - 2, what: 'yours', text: 'Your turn', by: 'band' }); else j.looks.push({ who: 'all', at: b + len, from: b + len - Math.min(4, j.bar), what: 'back', text: 'Back to the groove', by: 'band' }); }
    else { m.turn = { who: 'you', from: b, to: b + len }; this.lead = []; j.say('yours'); }
  }
  /** too polite is a backing track: now and then the band leads. Never while a groove is being kept, never into something the person asked for */
  dare(b) {
    if (this.follow(b)) return; const j = this.jam, bar = j.bar; if (!j.on.keys || j.lost || this.queue.length || (this.lock ?? -1) > b || mod(b - j.one, bar) || j.you.quiet > 2 * bar || j.pulse.sure < 0.35) return; const patience = (this.moves ? 8 + Math.floor(luck(this.moves, j.seed) * 4) : 4) * bar; if (b - Math.max(this.since, j.keysAt) < patience) return;
    const at = this.head(b, Math.min(4, bar), 2), hot = j.heat.value > 0.3, order = this.moves === 0 ? ['trade'] : hot ? ['build', 'break', 'trade', 'chord'] : ['chord', 'trade', 'build', 'break'], last = this.last?.slice(-2) || []; this.move(order.find(k => !last.includes(k) && !(k === 'chord' && j.chordal)), at);
  }
  move(kind, at) {
    const j = this.jam, bar = j.bar; if (kind === 'chord') { const where = at + bar, heard = new Map(); for (let i = 0; i < bar * j.per && j.riff; i++) for (const [n, w] of j.riff[mod(Math.round((where - j.one) * j.per) + i, j.riff.length)].ns) heard.set(mod(n, 12), (heard.get(mod(n, 12)) || 0) + w); const chord = surprise(j.knownAt(where), j.key, heard); if (chord) this.plan('chord', where, 'band', { chord }); else kind = 'trade'; } if (kind !== 'chord') this.plan(kind, at, 'band'); (this.last ||= []).push(kind); this.moves++; this.since = at;
  }
  /** a plan from outside, bars already turned into beats. While it lasts the band dares nothing else; what comes too late to be announced is left out */
  brief(moves, until) { this.script = moves.filter(m => CAN.includes(m.kind)).sort((a, b) => a.at - b.at); this.until = until; }
  follow(b) {
    const j = this.jam, lead = Math.min(4, j.bar); while (this.script?.length && this.script[0].at < b + 2) this.script.shift(); if (!this.script) return false; if (!this.script.length && b >= this.until) { this.script = null; return false; }
    const m = this.script[0]; if (m && m.at <= b + lead && !this.queue.length && (this.lock ?? -1) <= b && j.on.keys && !j.lost && j.you.quiet <= 2 * j.bar) { this.script.shift(); this.move(m.kind, m.at); } return true;
  }
  chordAt(b) { const c = this.chord || this.queue.find(q => q.kind === 'chord' && b >= q.at && b < q.at + this.jam.bar); return c && b >= (c.from ?? c.at) - 1e-6 && b < (c.to ?? c.at + this.jam.bar) - 1e-6 ? c.chord : null; }
  bend(d) { return this.hold ? Math.min(Math.max(d, this.hold.min), this.hold.max) : d; }
  plays(who, b) { const { kind, from } = this.mode, on = this.jam.on[who]; if (kind === 'down') return who === 'bass' ? on : who === 'drums' ? b >= from + 4 * this.jam.bar : false; if (kind === 'drums') return who === 'drums'; if (who === 'lead') return on && (kind === 'solo' || kind === 'trade'); return on; }
  shape(b) {
    const m = this.mode, out = {}; if (m.kind === 'build') { out.long = m.to - m.from; out.build = (b - m.from) / out.long; } else if (m.kind === 'break') out.stop = b - m.from; else if (m.kind === 'end') out.end = b - m.from; else if (m.kind === 'down') { out.hats = true; out.sing = true; } else if (m.kind === 'solo' || (m.kind === 'trade' && m.turn?.who === 'lead')) out.under = true; return out;
  }
  melody(b) {
    const m = this.mode; if (m.kind === 'solo') { const len = this.length, k = Math.floor((b - m.from) / len); if (m.part !== k) { m.part = k; const of = Math.round((m.to - m.from) / len), at = m.from + k * len; this.lead = solo(m.tune, k, of, this.about(at, len)).map(x => ({ ...x, b: at + x.q })); } } return this.lead.filter(x => x.b >= b - 1e-6 && x.b < b + 0.5 - 1e-6);
  }
}
