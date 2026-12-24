const KEY = '52songs-studio/plays', REST = 400, TYPED = 2500, EARLY = 15000, ENOUGH = 3;   // ms
// what somebody has just played, turned or chosen by ear needs no showing
const OWN = new Set(['two', 'then', 'sing', 'record', 'mixer', 'tune']);
/** Whoever says yes to everything has never heard the difference: a change plays by itself, before and after, and the song goes on. Never into something else, and never again for somebody who has stopped it three times */
export class Itself {
  constructor(app, takes) {
    Object.assign(this, { app, takes, run: null, typed: 0 }); addEventListener('keydown', e => { if (e.target.closest?.('input, textarea')) this.typed = performance.now(); if (e.key === 'Enter') this.typed = 0; }, true);
    app.player.on(what => { if (what === 'stop') this.stopped(); }); app.adds.more.push(() => [{ label: 'Changes play by themselves', on: this.on, run: () => this.set(!this.on) }]);
  }
  get stops() { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } }
  set stops(n) { try { localStorage.setItem(KEY, String(n)); } catch { /* then it is asked again in the next window */ } }
  get on() { return this.stops < ENOUGH; }
  set(on) { this.stops = on ? 0 : ENOUGH; }
  free(t) { const { app, takes } = this, field = document.activeElement?.closest?.('input, textarea'); return this.on && takes.open === t && !t.pressed && !t.silent && !t.of && !OWN.has(t.tool) && !app.readOnly && !app.engaged && !app.player.playing && !takes.compare.on && !document.hidden && navigator.userActivation?.hasBeenActive !== false && !(field?.value && performance.now() - this.typed < TYPED); }
  soon(t) { clearTimeout(this.wait); if (this.free(t)) this.wait = setTimeout(() => { if (!this.free(t)) return; this.run = { t, at: performance.now() }; this.takes.compare.start(t, { itself: true }); }, REST); }
  /** decided while it plays: the page has begun it, so the page ends it */
  decided(t) { clearTimeout(this.wait); const { run } = this; this.run = null; if (run?.t === t && this.app.player.playing) this.app.player.pause(); }
  /** a press on something else: from then on it is the person who plays */
  taken() { clearTimeout(this.wait); this.run = null; }
  stopped() {
    const { run } = this; this.run = null; if (!run || performance.now() - run.at > EARLY) return; this.stops++; if (!this.on) this.app.say('Changes will not play by themselves any more', { label: 'Let them', now: true, run: () => this.set(true) }, 8000);
  }
}
