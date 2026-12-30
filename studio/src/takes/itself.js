const KEY = '52songs-studio/plays', REST = 400, TYPED = 2500, ENOUGH = 3;   // ms
// what somebody has just played, turned or chosen by ear needs no showing
const OWN = new Set(['two', 'then', 'sing', 'record', 'mixer', 'tune']);
/** Whoever says yes to everything has never heard the difference: a change can play by itself, before and after. A first sound that nobody has asked for is a fright at night, so the page asks once; never into something else */
export class Itself {
  constructor(app, takes) {
    Object.assign(this, { app, takes, run: null, typed: 0 }); addEventListener('keydown', e => { if (e.target.closest?.('input, textarea')) this.typed = performance.now(); if (e.key === 'Enter') this.typed = 0; }, true);
    app.player.on(what => { if (what === 'stop') this.stopped(); }); app.adds.more.push(() => [{ label: 'Changes play by themselves', on: this.on, run: () => this.set(!this.on) }]);
  }
  /** 'yes', 'no', or how often the question was passed over */
  get said() { try { return localStorage.getItem(KEY) || '0'; } catch { return 'no'; } }
  get on() { return this.said === 'yes'; }
  set(on) { this.keep(on ? 'yes' : 'no'); this.asked = null; this.takes.tell(); }
  keep(what) { try { localStorage.setItem(KEY, what); } catch { /* asked again in the next window */ } }
  /** the change that the question stands beside */
  get asks() { return this.asked && this.asked === this.takes.open && !this.takes.compare.on ? this.asked : null; }
  answer(yes) { const t = this.asked; this.set(yes); if (yes && t) this.play(t); }
  free(t) { const { app, takes } = this, field = document.activeElement?.closest?.('input, textarea'); return takes.open === t && !t.pressed && !t.silent && !t.of && !OWN.has(t.tool) && !app.readOnly && !app.engaged && !app.wishing && !app.chat?.ear?.active() && !app.player.playing && !takes.compare.on && !document.hidden && navigator.userActivation?.hasBeenActive !== false && !(field?.value && performance.now() - this.typed < TYPED); }
  soon(t) {
    clearTimeout(this.wait); this.asked = null; const { said } = this; if (said === 'no' || !this.free(t)) return; if (said === 'yes') { this.wait = setTimeout(() => this.free(t) && this.play(t), REST); return; }
    this.asked = t; this.counted = false; this.takes.tell();
  }
  passed() { if (this.counted || !this.asked) return; this.counted = true; const n = Number(this.said) + 1; this.keep(n < ENOUGH ? `${n}` : 'no'); }
  play(t) { this.run = t; this.takes.compare.start(t, { itself: true }); }
  /** decided while it plays: the page has begun it, so the page ends it */
  decided(t) { clearTimeout(this.wait); const { run } = this; this.run = this.asked = null; if (run === t && this.app.player.playing) this.app.player.pause(); }
  /** a press on something else: from then on it is the person who plays */
  taken() { clearTimeout(this.wait); this.run = null; }
  stopped() { const { run } = this; this.run = null; if (run) this.app.say('Changes play by themselves', { label: 'Switch that off', now: true, run: () => this.set(false) }, 6000); }
}
