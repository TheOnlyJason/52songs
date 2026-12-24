const BEAT = 5000, MOST = 40, wait = ms => new Promise(r => setTimeout(r, ms)), secs = n => `${n.toFixed(n < 10 ? 2 : 0)} s`, thousandth = s => `${Math.round((s || 0) * 1000)} ms`;
/** What only the person's own computer shows, and only while it happens: the lid closed, headphones in and out, a microphone that changes the loudspeaker. Numbers for the text to copy, kept in this window alone */
export class Diary {
  constructor(app) {
    Object.assign(this, { app, lines: [], ctx: null, wall: Date.now(), page: performance.now() }); setInterval(() => this.beat(), BEAT);
    navigator.mediaDevices?.addEventListener?.('devicechange', () => this.plugged()); Promise.resolve(app.tools).then(() => app.record?.mic?.on(state => this.mic(state)));
  }
  note(text) { this.lines.push(`${new Date().toTimeString().slice(0, 8)} ${text}`); if (this.lines.length > MOST) this.lines.shift(); }
  get out() { const c = this.app.player.ctx; return c ? `out ${thousandth(c.outputLatency)}, base ${thousandth(c.baseLatency)}, ${c.sampleRate} Hz, ${c.state}` : 'no sound yet'; }
  get apart() { return (Date.now() - performance.timeOrigin - performance.now()) / 1000; }
  beat() {
    const wall = (Date.now() - this.wall) / 1000, page = (performance.now() - this.page) / 1000; this.wall = Date.now(); this.page = performance.now(); const { ctx } = this.app.player;
    if (wall > 90 || Math.abs(wall - page) > 1) this.note(`away for ${secs(wall)}, the page's clock counted ${secs(page)}; ${this.out}`);   // hidden, a page is woken once a minute at least: longer is sleep
    if (ctx && ctx !== this.ctx) { this.ctx = ctx; this.note(`sound: ${this.out}`); ctx.addEventListener('statechange', () => this.note(`sound ${ctx.state}`)); }
  }
  /** how long the sound's clock stood still when a loudspeaker came or went */
  async plugged() {
    if (this.busy) return; this.busy = true; const { ctx } = this.app.player, was = this.out; let still = 0, most = 0, t = ctx?.currentTime, at = performance.now();
    for (let i = 0; i < 80; i++) { await wait(50); const now = performance.now(); if (ctx?.state === 'running') { if (ctx.currentTime === t) most = Math.max(most, still += now - at); else still = 0; t = ctx.currentTime; } at = now; } this.note(`sound devices changed: ${was}; after: ${this.out}; its clock stood still for ${Math.round(most)} ms`); this.busy = false;
  }
  async mic(state) {
    if (state === this.was) return; const before = this.was; this.was = state; if (state !== 'on' && before !== 'on') return; const { track, label } = this.app.record.mic; await wait(1500);
    if (state !== 'on') return this.note(`microphone off: ${this.out}`); const set = track?.getSettings?.() || {}, outs = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'audiooutput'), same = outs.filter(d => d.groupId && d.groupId === set.groupId).map(d => d.label);
    this.note(`microphone on: ${label}, ${set.sampleRate} Hz, same device as ${same.length ? `the loudspeaker ${same.join(' and ')}` : 'no loudspeaker'}; ${this.out}`);
  }
  get text() { const held = this.app.player.engine?.slept; return ['Noted in this window, only numbers for us:', `clocks ${secs(this.apart)} apart${held === undefined ? '' : `, ${secs(held)} made up for`}; ${this.out}`, ...this.lines]; }
}
