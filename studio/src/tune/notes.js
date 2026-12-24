import * as M from '../model.js';
import { gridBeats, stepInKey } from '../theory.js';

const LEAST = 0.04, SPREAD = 0.03, near = (a, b) => Math.abs(a - b) < 0.02, fresh = q => { let i = q.notes.reduce((m, n) => Math.max(m, n.i), -1); return () => ++i; };
const starts = (notes, which) => { const out = []; for (const n of notes.filter(n => which.has(n.i)).sort((a, b) => a.t - b.t || a.n - b.n)) { const g = out.at(-1); if (g && near(g[0].t, n.t)) g.push(n); else out.push([n]); } return out; };

/** each note becomes k equal ones; a drum hit, which has no length of its own, fills one step of the grid with k hits. -> [project, numbers of the new notes] */
export function chop(p, id, which, k, step = 0) {
  const q = M.index(p).pats.get(id), next = fresh(q), made = [], notes = q.notes.flatMap(n => { const l = (step || n.l) / k; if (!which.has(n.i) || l < LEAST) return [n]; return Array.from({ length: k }, (_, j) => { const { s: _s, w: _w, ...o } = n, i = j ? next() : n.i; made.push(i); return { ...o, i, t: M.round(n.t + j * l), l: step ? n.l : M.round(l) }; }).filter(n => n.t < q.len - 1e-4); }); return [made.length ? M.setNotes(p, id, notes) : p, made];
}
/** thirds of the key on top of each note. shift: how much higher it is heard */
export function chord(p, id, which, count, key, shift = 0) {
  const q = M.index(p).pats.get(id), next = fresh(q), made = [], notes = q.notes.flatMap(n => { if (!which.has(n.i)) return [n]; made.push(n.i); const more = Array.from({ length: count - 1 }, (_, j) => stepInKey(n.n + shift, 2 * (j + 1), key) - shift).filter(v => v + shift <= 108 && !q.notes.some(m => near(m.t, n.t) && Math.round(m.n) === Math.round(v))); return [n, ...more.map(v => { const i = next(), { s: _, w: __, ...o } = n; made.push(i); return { ...o, i, n: v }; })]; }); return [notes.length > q.notes.length ? M.setNotes(p, id, notes) : p, made];
}
/** notes that begin together begin one after the other: a few hundredths of a second (strum), or one step of the grid each, round and round as long as the chord lasts */
export function strum(p, id, which, down = false) {
  const q = M.index(p).pats.get(id), late = new Map(); for (const g of starts(q.notes, which)) (down ? g.reverse() : g).forEach((n, j) => { const d = Math.min(j * SPREAD * p.bpm / 60, n.l * 0.8); if (d) late.set(n.i, d); }); return late.size ? M.setNotes(p, id, q.notes.map(n => late.has(n.i) ? { ...n, t: M.round(n.t + late.get(n.i)), l: M.round(n.l - late.get(n.i)) } : n)) : p;
}
export function arpeggio(p, id, which, step) {
  const q = M.index(p).pats.get(id), next = fresh(q), gone = new Set(), made = [], add = []; for (const g of starts(q.notes, which)) { if (g.length < 2) continue; const len = Math.max(...g.map(n => n.l)), k = Math.max(Math.round(len / step), 1); g.forEach(n => gone.add(n.i)); for (let j = 0; j < k; j++) { const { s: _, w: __, ...n } = g[j % g.length], t = M.round(g[0].t + j * step); if (t > q.len - 1e-4) break; const i = j < g.length ? n.i : next(); made.push(i); add.push({ ...n, i, t, l: M.round(step) }); } } return [gone.size ? M.setNotes(p, id, [...q.notes.filter(n => !gone.has(n.i)), ...add]) : p, made];
}

export function more(app) {
  const o = app.views.notes.open; if (!o || app.readOnly) return []; const { q, drums, shift } = o, sel = app.state.notes, off = !sel.size, step = gridBeats(app.project, app.state.rsnap) || gridBeats(app.project, '16');
  const run = (label, fn, none) => () => { let made; if (app.edit(label, p => { const r = fn(p); [p, made] = Array.isArray(r) ? r : [r]; return p; })) { if (made) app.set({ notes: new Set(made) }); app.hear?.(); } else app.say(none); }, together = 'Select notes that begin together first';
  return [{ label: 'Straighten half way', run: () => app.do.notes.straighten(0.5) }, { label: 'Hands', run: () => q.notes.length ? app.hands(q.id, [...(sel.size ? [['The selected notes', sel]] : []), ['The whole loop', undefined]]) : app.say('There are no notes yet') }, { label: 'Show the selected notes large', off, run: () => app.views.notes.seek(true) }, { label: 'Cut into equal parts', off, sub: () => [2, 3, 4, 6, 8].map(k => ({ label: `${k} parts`, run: run(`cut into ${k}`, p => chop(p, q.id, sel, k, drums ? step : 0), 'These notes are too short for that') })) },
    ...(drums ? [] : [{ label: 'Make a chord of it', off, sub: () => [sel.size === 1 && { label: 'Choose a chord', run: () => app.chordBox({ id: q.id, note: q.notes.find(n => sel.has(n.i)), shift, beat: o.base + q.notes.find(n => sel.has(n.i)).t, clip: o.c, track: o.t.id }) }, ...[[3, 'Three notes'], [4, 'Four notes']].map(([k, label]) => ({ label, run: run('make a chord', p => chord(p, q.id, sel, k, app.key, shift), 'The chord is there already') }))] }, { label: 'Play the chord as', off, sub: () => [{ label: 'Strummed upwards', run: run('strum', p => strum(p, q.id, sel), together) }, { label: 'Strummed downwards', run: run('strum down', p => strum(p, q.id, sel, true), together) }, { label: 'One note after the other', run: run('one note after the other', p => arpeggio(p, q.id, sel, step), together) }] }])];
}
