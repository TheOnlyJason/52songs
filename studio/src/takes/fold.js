import { hunks, tracksOf } from './pieces.js';
import { squeeze, thaw, unsqueeze } from './keep.js';

const HEAVY = ['came', 'lines', 'pairs', 'ears'], WHOLE = 2, NEAR = 2, marks = new WeakMap();
const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return `${s.length} ${a >>> 0} ${b >>> 0}`; };
const brief = p => ({ tracks: p.tracks.map(({ id, name, role, kind, rows }) => ({ id, name, role, kind, ...(rows ? { rows } : {}) })) });

/**
 * Changes that are done stay in reach, but not as whole songs in memory: each is a text with its differences to the song as it was opened, and is read again when somebody asks for its songs.
 * To the rest of the page such a take looks like any other.
 */
export class Folds {
  constructor(takes) { this.takes = takes; this.near = []; this.due = 0; }
  soon() { this.due ||= setTimeout(() => this.tidy(), 1200); }
  /** one at a time, so that nothing waits for it */
  tidy() { this.due = 0; const { takes } = this, l = takes.list.filter(t => t !== takes.open), t = l.slice(0, -WHOLE || undefined).find(t => !t.folded); if (!t) return; this.fold(t); this.due = setTimeout(() => this.tidy(), 30); }
  fold(t) {
    const base = this.takes.app.model.original, a = t.came[0], { before, ...row } = this.takes.row(t), text = JSON.stringify({ ...row, base: squeeze(base, a) });
    const hide = (k, value) => Object.defineProperty(t, k, { value, configurable: true, writable: true, enumerable: false }); hide('cast', this.cast(t)); hide('touched', this.touched(t)); hide('marks', t.came.map(p => this.mark(p))); hide('folded', { text, base });
    this.takes.plain?.delete(t);
    for (const k of HEAVY) if (k in t) Object.defineProperty(t, k, { get: () => this.read(t)[k], set: v => { this.unfold(t); t[k] = v; }, configurable: true, enumerable: true });
  }
  read(t) {
    const had = this.near.find(x => x.t === t); if (had) return had.is; const { text, base } = t.folded, row = JSON.parse(text), is = this.takes.revive(row, unsqueeze(base, row.base)); is.lines = this.takes.lumped(is); this.near = [{ t, is }, ...this.near].slice(0, NEAR); return is;
  }
  unfold(t) { if (!t.folded) return; const is = this.read(t); for (const k of HEAVY) { delete t[k]; if (is[k] !== undefined) t[k] = is[k]; } delete t.folded; this.near = this.near.filter(x => x.t !== t); }
  forget() { clearTimeout(this.due); this.due = 0; this.near = []; }
  // what is asked for every sentence and every list, without reading a song
  cast(t) { return t.cast || t.came.map(brief); }
  touched(t) { return t.touched || [...new Set(t.came.slice(1).flatMap(p => hunks(t.came[0], p)).flatMap(tracksOf))]; }
  mark(p) { if (!marks.has(p)) marks.set(p, hash(JSON.stringify(squeeze(this.takes.app.model.original, p)))); return marks.get(p); }
  markOf(t, i) { return t.marks ? t.marks[i] : this.mark(t.came[i]); }
}
