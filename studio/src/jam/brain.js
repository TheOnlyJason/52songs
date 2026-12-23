import { chordName, keyName } from './ear.js';
import { CAN } from './leader.js';
const EVERY = 12, AHEAD = 4, FAR = 16, MOST = 8, REST = 25, LATE = 30, NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], round = x => Math.round(x * 100) / 100;
const ROLE = `You lead a small live band (drums, bass, keys, lead) that improvises with one person, right now. They play a riff; the band already follows their beat, key, chords and loudness by itself. You decide the bigger moves of the next bars, so that it feels like playing with people who listen: give the riff time to breathe, answer what the person does, build towards something, surprise them now and then, and leave a groove alone when they liked it or are digging in.
Moves: "trade" the lead throws their phrase back with a twist and they take turns, "solo" the lead plays 8 bars over them, "build" 2 bars of rising tension and a landing, "break" one bar of silence together, "chord" one unexpected chord under the riff, "down" only the bass for a while, "drums" only the drums for a while.
Reply with JSON only: {"moves": [{"bar": 8, "do": "build"}], "say": "..."}. bar: ${AHEAD} to ${FAR}, counted from now, at most 3 moves and at least 4 bars apart; none is a fine answer. say: at most 10 plain words to the player about what you heard in their playing, without exclamation marks.`;
/** what is told about the jam: music only, nothing about the person */
export function report(jam, b) {
  const { bar } = jam, ago = x => Math.round((b - x) / bar), chords = [], riff = jam.notes.filter(n => n.b !== null && n.b > b - 4 * bar).slice(-48); for (let x = b - 8 * bar; x < b; x += bar) { const c = x >= jam.came && jam.chordOf(x); chords.push(c ? chordName(c, jam.key) : '-'); }
  const loud = [4, 3, 2, 1].map(k => { const l = jam.notes.filter(n => n.b !== null && n.b > b - 4 * k * bar && n.b <= b - 4 * (k - 1) * bar); return { notes_per_bar: round(l.length / 4), loudness: l.length ? round(l.reduce((a, n) => a + n.v, 0) / l.length) : 0 }; });
  return JSON.stringify({ tempo: Math.round(60 / jam.clock.p), key: jam.key && keyName(jam.key), beats_per_bar: bar, bars_together: ago(jam.came), last_16_bars_of_the_person_in_fours: loud, last_8_chords: chords, their_last_4_bars: riff.map(n => [round(n.b - (b - 4 * bar)), `${NAMES[n.n % 12]}${Math.floor(n.n / 12) - 1}`, round(n.l)]), moves_so_far: jam.boss.done.slice(-8).map(d => ({ do: d.kind, bars_ago: ago(d.b), wanted_by: d.by === 'you' ? 'the person' : 'the band' })), they_said_nice_bars_ago: jam.marks.filter(m => m.kind === 'nod').slice(-3).map(m => ago(m.b)) });
}
/** the answer is text from outside: only known moves in reachable bars count. b: the first beat of the bar the question was asked in */
export function readPlan(a, jam, b) {
  const out = []; for (const m of Array.isArray(a?.moves) ? a.moves.slice(0, 12) : []) { const bar = Math.round(Number(m?.bar)); if (!CAN.includes(m?.do) || !(bar >= AHEAD && bar <= FAR) || out.length === 3 || out.some(x => Math.abs(x.bar - bar) < 4)) continue; out.push({ bar, at: b + bar * jam.bar, kind: m.do }); }
  return { moves: out, say: typeof a?.say === 'string' ? a.say.replace(/\s+/g, ' ').replace(/!/g, '.').trim().slice(0, 90) : '' };
}
export class Brain {
  /** ask: ask.js; onChange(state): 'on' | 'asking' | 'off'; onSay(text) */
  constructor({ ask, onChange, onSay }) { Object.assign(this, { ask, onChange, onSay }); this.on = false; this.asked = this.missed = 0; }
  /** the first question belongs to the click: that is when Claude may ask the person for permission */
  start(jam, b, now) { this.on = true; if (jam !== this.jam) this.asked = 0; this.jam = jam; this.missed = 0; if (this.asked >= MOST) { this.enough(); return; } this.onChange('on'); this.question(b, now); }
  enough() { this.onSay('Claude has planned enough for this jam. The band goes on by itself'); this.stop(); }
  stop() { this.stopping?.abort(); this.stopping = null; if (!this.on) return; this.on = false; this.onChange('off'); }
  /** call it often */
  tick(jam, now) {
    if (!this.on) return; if (jam !== this.jam) return this.stop(); if (!jam.clock) return; const b = jam.beatOf(now), first = jam.one + Math.floor((b - jam.one) / jam.bar) * jam.bar;
    if (jam.boss !== this.boss) { this.boss = jam.boss; this.at = first; if (this.stopping) { const old = this.stopping; this.stopping = null; old.abort(); this.onChange('on'); } }   // after a new tempo the beats are counted from the beginning
    if (this.stopping) { if (now - this.when > LATE) this.stopping.abort(); return; }
    if (b - this.at < EVERY * jam.bar || now - this.when < REST || jam.lost || !jam.on.keys || jam.you.quiet > jam.bar || (jam.boss.lock ?? -1) > b || !['groove', 'trade'].includes(jam.boss.mode.kind)) return; if (this.asked >= MOST) return this.enough(); this.question(first, now);
  }
  async question(b, now) {
    const { jam } = this, first = jam.one + Math.floor((b - jam.one) / jam.bar) * jam.bar, stop = this.stopping = new AbortController(), boss = this.boss = jam.boss, done = boss.done.length; this.at = first; this.when = now; this.asked++; this.onChange('asking');
    try {
      const a = await this.ask([{ role: 'user', content: `${ROLE}\n\n${report(jam, first)}` }], { json: true, tier: 'quick', signal: stop.signal }); if (this.stopping !== stop) return; this.stopping = null; this.missed = 0; this.onChange('on');
      const p = readPlan(a, jam, first); if (jam.boss !== boss || jam.boss.done.slice(done).some(d => d.by === 'you') || boss.queue.some(q => q.by === 'you')) return; boss.brief(p.moves, first + EVERY * jam.bar); if (p.say) this.onSay(`Claude: ${p.say}`);
    } catch (e) { if (this.stopping !== stop) return; this.stopping = null; if (e?.stopped && !(++this.missed > 1)) { this.onChange('on'); return; } this.onSay(e?.stopped ? 'Claude takes too long. The band goes on by itself' : `${e?.message || 'Claude did not answer.'} The band goes on by itself`); this.stop(); }
  }
}
