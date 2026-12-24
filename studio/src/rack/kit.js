import { Stand } from '../jam/stand.js';
import * as M from '../model.js';
import { SCALE } from './voices.js';

// the clicks stand on their own: they have to be heard over a song
const click = high => ({ len: 0.1, row: high ? 0 : 1, layers: [{ y: 'beep', m: 'x', amp: high ? 1.2 : 0.77, a: { attack: 0.001, release: 0.05, note: 0 }, dn: high ? 31 : 24 }] });
// A sound context of its own: the page's player looks a third of a second ahead, too late under a finger.
export class Kit extends Stand {
  // a tap is as loud as the same hit in the loop afterwards
  get loud() { return 1; }
  async take(project, id) {
    const kit = M.index(project).tracks.get(id), { duck: _, solo: __, mute: ___, ...track } = kit; this.next = { ...project, master: [], mix: undefined, patterns: [], clips: [], scale: { beep: SCALE.beep, ...project.scale }, tracks: [{ ...track, id: 'kit' }, { id: 'click', name: 'Click', role: 'drums', kind: 'drums', color: '#ffffff', fx: [], rows: ['High', 'Low'], voices: [click(true), click(false)] }] };
    if (!this.session) { this.project = this.next; this.tracks = new Map(this.project.tracks.map(t => [t.id, t])); await this.wake(); }
    if (this.project !== this.next || this.status !== 'ready') { const p = this.next; await this.engine.prepare(p); if (p !== this.next) return; const old = this.session; this.project = p; this.tracks = new Map(p.tracks.map(t => [t.id, t])); this.open(); this.engine.send(old.fade(0.2)); setTimeout(() => this.engine.send(old.close()), 400); }
  }
  hit(row, v, n = 60, at = this.now(), l = 0.25) { if (!this.session) return; const x = Math.max(this.tracks.get('kit').voices.findIndex(k => (k.row ?? 0) === row), 0); this.send('kit', { t: 0, n, l, v, x }, at, this.project.bpm); }
  tick(high, at) { this.send('click', { t: 0, n: 60, l: 0.1, v: 1, x: high ? 0 : 1 }, at, 60); }
}
