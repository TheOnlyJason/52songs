// One voice for the whole page: everything that has something to say hands it over here, and one sentence at a time stands in the line below the song (line.js). Pure: no page, no clock of its own.

/** what stands in the line first. A lower one waits */
export const WEIGHTS = { lost: 1, done: 2, question: 3, next: 4, hint: 5 };
const LAST = 12, READ = 45, TIRED = 30000, STALE = 8000, OPENING = 1000, STOOD = 45000;
/** long enough to be read, longer with a button that may be wanted */
const lasting = (text, buttons) => Math.min(Math.max(1600 + text.length * READ, buttons.length ? 9000 : 2600), 15000);

/**
 * partner.say({
 *   text      one sentence, or a function that gives it (asked again by handle.renew())
 *   buttons   at most three: {label, run, title?, no?: this is "not now", stays?: the sentence stays after the press}. The first one is the one that is meant
 *   weight    1 something is about to be lost, 2 what came of the last press or wish, 3 a question about an open change, 4 the next step, 5 a hint
 *   id        what it is about. A new sentence with the same id takes the place of the old one; one of weight 4 or 5 that was passed over is not said again (4: in this song, 5: ever)
 *   until     how long it holds: ms on the screen, 'change' (the next edit of the song), 'song' (another song is opened), or a function that says whether it still holds.
 *             An array: whatever comes first. Without it: 1, 3 and 4 until they are taken away, 2 and 5 as long as reading takes
 *   again     the giver keeps in mind itself what was passed over
 *   from      who says it, for the memory: 'doctor', 'words' ...
 *   gone      called once when it is over: gone('pressed' | 'no' | 'time' | 'change' | 'song' | 'replaced' | 'taken' | 'stale')
 * }) -> {take(), renew(patch), shown, over}
 */
export class Partner {
  /** asked(): whether somebody has pressed something just now: what comes of that is said at any time, a button that seems dead is worse than a word.
   *  silent(): 'all' while somebody records, sings or jams (only what is about to be lost is said), 'still' while they type, have a window open or have just pressed (what stands there stays, answers to a press come), or '' */
  constructor({ draw = () => {}, now = () => performance.now(), later = (f, ms) => setTimeout(f, ms), cancel = t => clearTimeout(t), silent = () => '', asked = () => false, store = null, song = () => null } = {}) {
    Object.assign(this, { draw, now, later, cancel, silent, asked, store, song, items: [], shown: null, log: [], serial: 0, passed: new Map(), subs: new Set() }); for (const id of store?.get() || []) this.passed.set(id, null);
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }

  say({ text, buttons = [], weight = 2, id = null, until, from = '', gone = null, again = false }) {
    const list = buttons.filter(Boolean); if (list.length > 3) throw new Error(`three buttons at most: ${list.map(b => b.label).join(', ')}`); if (!(weight >= 1 && weight <= 5)) throw new Error(`no such weight: ${weight}`);
    const it = { text, buttons: list, weight, id, from, gone, again, until: [until ?? []].flat(), at: this.now(), n: ++this.serial, over: false, seen: 0, answer: weight === 2 && this.asked(), since: null }, handle = { take: () => this.end(it, 'taken'), renew: patch => this.renew(it, patch), get shown() { return it.shown === true; }, get over() { return it.over; } }; it.handle = handle;
    if (id !== null && weight >= 4 && !again && this.wasPassed(id, weight)) { it.over = true; return handle; }
    const same = id !== null && this.items.find(o => o.id === id); it.next = Boolean(same && (same === this.shown || same.seen || same.next)); if (same) this.end(same, 'replaced', true);
    // what came of the last press is about the last press: an older answer has no place any more
    if (weight === 2) for (const o of this.items.filter(k => k.weight === 2)) this.end(o, 'replaced', true);
    this.items.push(it); this.settle(); return handle;
  }
  renew(it, patch = {}) {
    if (it.over) return; const { text, buttons, until } = patch; if (text !== undefined) it.text = text; if (buttons) it.buttons = buttons.filter(Boolean).slice(0, 3); if (until !== undefined) it.until = [until].flat(); if (it === this.shown) this.show(it, true); else this.settle();
  }
  wasPassed(id, weight) { if (!this.passed.has(id)) return false; const where = this.passed.get(id); return where === null || weight === 4 && where === this.song(); }
  pass(it) { if (it.id === null || it.weight < 4 || it.again) return; const ever = it.weight === 5; this.passed.set(it.id, ever ? null : this.song()); if (ever) this.store?.set([...this.passed].filter(([, where]) => where === null).map(([id]) => id)); }

  words(it) { return typeof it.text === 'function' ? it.text() : it.text; }
  /** what holds it: how long it has stood there, and whether it is still true */
  holds(it) { return it.until.every(u => typeof u !== 'function' || u()); }
  time(it) { const ms = it.until.find(u => typeof u === 'number'); return ms !== undefined ? ms : it.weight === 2 || it.weight === 5 ? lasting(this.words(it), it.buttons) : Infinity; }

  settle() {
    this.cancel(this.timer); this.timer = null; if (this.settling) return void (this.again = true); this.settling = true;
    try {
      const now = this.now(), quiet = this.silent();
      for (const it of [...this.items]) {
        if (!this.holds(it)) this.end(it, 'change', true); else if (it === this.shown && it.seen + now - it.since >= this.time(it)) this.end(it, 'time', true);
        else if (it.weight === 2 && it !== this.shown && this.time(it) < Infinity && now - it.at > (it.buttons.length ? TIRED : STALE)) this.end(it, 'stale', true);
      }
      const may = this.items.filter(it => quiet !== 'all' || it.weight === 1 || it.answer), rank = it => it.weight === 4 && it.seen + (it === this.shown ? now - it.since : 0) >= STOOD ? 6 : it.weight, first = may.sort((a, b) => rank(a) - rank(b) || (a.weight === 5 ? a.n - b.n : b.n - a.n))[0] || null;
      // a next step nearly always stands there: one that nobody has answered for long lets a hint speak, else no hint ever would
      // under a hand that writes or has just pressed nothing new appears, but the next word on the same matter; what stands there may go
      const wait = quiet === 'still' && first && first !== this.shown && first.weight > 2 && !first.next && !first.seen; if (!wait || this.shown && !this.items.includes(this.shown)) this.show(wait ? null : first);
      const left = this.shown && this.time(this.shown) - this.shown.seen - (now - this.shown.since), next = Math.min(Number.isFinite(left) && this.shown ? Math.max(left, 0) + 1 : Infinity, this.items.length && quiet ? 100 : Infinity, this.shown?.weight === 4 && this.items.some(it => it.weight === 5) ? 1000 : Infinity, this.items.some(it => it.until.some(u => typeof u === 'function')) ? 1000 : Infinity); if (next < Infinity) this.timer = this.later(() => this.settle(), next);
    } finally { this.settling = false; } if (this.again) { this.again = false; this.settle(); }
  }
  show(it, renewed = false) {
    const now = this.now(), old = this.shown; if (it === old && !renewed) return; if (old && it !== old) { old.seen += now - old.since; old.since = null; old.shown = false; }
    this.shown = it; if (it) {
      if (it !== old) { it.since = now; it.shown = true; } const text = this.words(it), last = it.entry; if (!last || last.text !== text) { it.entry = { n: it.n, at: Date.now(), from: it.from, weight: it.weight, text, buttons: it.buttons.map(b => b.label), pressed: null }; if (last) this.log.splice(this.log.indexOf(last), 1); this.log.push(it.entry); if (this.log.length > LAST) this.log.shift(); }
    }
    const view = it && { text: this.words(it), buttons: it.buttons, weight: it.weight, id: it.id, from: it.from, back: Boolean(it.seen), press: k => this.press(k, it) }; this.draw(view); for (const fn of this.subs) fn(view);
  }
  end(it, why, inside = false) {
    const k = this.items.indexOf(it); if (k < 0) return; this.items.splice(k, 1); it.over = true; if (it.entry && !it.entry.pressed) it.entry.pressed = why === 'no' || why === 'pressed' ? it.entry.pressed : `(${why})`; if (why === 'no' || why === 'time' && it.weight === 5) this.pass(it); if (!inside) this.settle(); it.gone?.(why);
  }
  /** button k of the sentence in the line. Gives back what its work gives back */
  press(k = 0, it = this.shown) {
    const b = it?.buttons[k]; if (!b || it.over) return undefined; if (it.entry) it.entry.pressed = b.label; if (!b.stays) this.end(it, b.no ? 'no' : 'pressed'); return b.run?.();
  }

  /** the song was edited: what was only true until then goes */
  changed() { for (const it of this.items.filter(o => o.until.includes('change'))) this.end(it, 'change', true); this.settle(); }
  /** another song: what was said about the last one goes, but not what was said while this one was being opened */
  opened() { for (const it of this.items.filter(o => o.until.includes('song') || o.weight === 3 || o.weight === 2 && this.now() - o.at > OPENING)) this.end(it, 'song', true); this.settle(); }
  /** "Yes", "no", "undo": an answer to the sentence in the line, typed or spoken somewhere else. True when it was one */
  answer(words) {
    const it = this.shown, s = String(words || '').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim(); if (!it?.buttons.length || !s) return false; const named = it.buttons.findIndex(b => b.label.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim() === s), no = it.buttons.findIndex(b => b.no);
    const k = named >= 0 ? named : /^(yes|yeah|yep|ok|okay|sure|do it|please do|yes please|go ahead)$/.test(s) && it.weight >= 3 ? 0 : /^(no|nope|not now|no thanks|leave it)$/.test(s) && it.weight >= 3 ? no : -1; if (k < 0) return false; this.press(k); return true;
  }
  /** the answer that holds now, also while something weightier stands in the line */
  last() { const it = this.items.find(o => o.weight === 2); return it ? this.words(it) : ''; }
  /** the last twelve sentences and what became of them, for Claude: the newest last */
  told() { return this.log.map(e => ({ said: e.text, ...(e.from ? { from: e.from } : {}), ...(e.buttons.length ? { buttons: e.buttons } : {}), answer: e.pressed || (this.shown?.entry === e ? 'stands there now' : 'nothing') })); }
}
