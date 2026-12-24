import * as M from '../model.js';

const near = (a, b, d = 0.01) => Math.abs(a - b) < d, J = JSON.stringify;

/** the notes of the open block that differ from the song before: lone (gone), pairs [was, is] and fresh (new). null while there is nothing to compare */
export function apart(takes, o) {
  const m = takes.marks, t = takes.open; if (!m || !o?.c || !t || t.shown < 0) return null; const { q, c, base, drums } = o, old = M.index(takes.other), row = n => o.t.voices[n.x || 0]?.row; let gone = [], left;
  const c0 = old.clips.get(c.id), q0 = c0 && old.pats.get(c0.p), t0 = q0 && old.tracks.get(q0.track);
  if (q0 && q0.track === o.t.id && q0.len === q.len && (c0.off || 0) === (c.off || 0)) {
    // the same block in both: note against note, each only once. By their sound alone, one that was moved onto another would count as that one
    const up = (c0.tr || 0) + (t0.tr || 0) - o.shift, like = (n, by, voices) => { const { i, x, ...r } = n; return J([M.round(n.t), M.round(drums ? n.n : n.n + by), voices[x || 0], ...Object.keys(r).filter(k => k !== 't' && k !== 'n').sort().map(k => [k, r[k]])]); };
    const was = q0.notes.map(n => ({ note: n, k: like(n, up, t0.voices) })), is = q.notes.map(n => ({ n, k: like(n, 0, o.t.voices) })), drop = fits => { for (const a of [...was]) { const b = is.findIndex(x => x.k === a.k && fits(a.note, x.n)); if (b >= 0) { is.splice(b, 1); was.splice(was.indexOf(a), 1); } } }; drop((a, b) => a.i === b.i); drop(() => true);
    gone = was.map(({ note }) => ({ note, t: M.round(note.t), n: drums ? note.n : M.round(note.n + up), row: t0.voices[note.x || 0]?.row, voice: t0.voices[note.x || 0] })); left = is.map(x => x.n);
  } else {
    const seen = new Set(); for (const g of m.gone) {
      if (g.track !== o.t.id || g.t < c.t - 1e-3 || g.t > c.t + c.len - 1e-3) continue; const at = M.round(((g.t - base) % q.len + q.len) % q.len), key = `${at} ${g.n} ${g.row} ${g.i}`; if (seen.has(key)) continue; seen.add(key);
      const note = old.pats.get(old.clips.get(g.clip)?.p)?.notes.find(n => n.i === g.i); if (note) gone.push({ note, t: at, n: drums ? note.n : M.round(g.n - o.shift), row: g.row, voice: old.tracks.get(g.track).voices[note.x || 0] });
    }
    left = q.notes.filter(n => m.notes.has(`${c.id} ${n.i}`));
  }
  const pairs = [], lone = [], same = (g, n) => drums ? g.row === row(n) : near(g.n, n.n);
  const steps = [(g, n) => g.note.i === n.i && (near(g.t, n.t) || same(g, n)), (g, n) => near(g.t, n.t) && same(g, n), (g, n) => !drums && near(g.t, n.t), (g, n) => same(g, n) && Math.abs(g.t - n.t) < 0.3]; let rest = gone;
  for (const fits of steps) rest = rest.filter(g => { const k = left.findIndex(n => fits(g, n)); if (k < 0) return true; pairs.push([g, left.splice(k, 1)[0]]); return false; }); lone.push(...rest); return { lone, pairs, fresh: left };
}
const voiceOf = (t, g) => { const k = t.voices.findIndex(v => J(v) === J(g.voice)); return k >= 0 ? k : Math.max(t.voices.findIndex(v => v.row === g.row), 0); };
const asWas = (o, g, i) => { const { x, ...n } = g.note, k = voiceOf(o.t, g); return { ...n, i, t: g.t, n: g.n, ...(k ? { x: k } : {}) }; };
/** the open loop with these notes as they were: gone ones come back, changed ones change back, new ones go */
export function before(p, o, { lone = [], pairs = [], fresh = [] }) {
  const out = new Set(fresh.map(n => n.i)), was = new Map(pairs.map(([g, n]) => [n.i, asWas(o, g, n.i)])); let i = o.q.notes.reduce((m, n) => Math.max(m, n.i), -1);
  return M.setNotes(p, o.q.id, [...o.q.notes.filter(n => !out.has(n.i)).map(n => was.get(n.i) || n), ...lone.map(g => asWas(o, g, ++i))]);
}

/** the bar lies over the lowest rows of the notes: the first one that differs goes to the top */
export function toDifference(app, takes) {
  const v = app.views.notes, o = v.open, d = takes.open && apart(takes, o); if (!d) return; const rows = [...d.lone.map(g => o.drums ? g.row : 108 - Math.round(g.n + o.shift)), ...[...d.pairs.map(x => x[1]), ...d.fresh].map(n => v.rowOf(o, n))], h = takes.pieces().find(x => x.id === takes.at), row = h?.row !== undefined && o.drums ? h.row : Math.min(...rows); if (Number.isFinite(row)) v.scroll.scrollTop = Math.max((row - 0.5) * v.rowH, 0);
}
export function notes(app, takes) {
  const v = app.views.notes, put = (some, text) => { const o = v.open; if (app.edit('note as before', p => before(p, o, some), { quiet: true })) app.say(text, { label: 'Undo', now: true, run: takes.directions.stay(() => app.undo()) }, 4000); };
  const word = (o, n) => o.drums ? n > 1 ? 'hits' : 'hit' : n > 1 ? 'notes' : 'note', back = h => put({ lone: [h.gone] }, `The ${word(v.open, 1)} is back`);
  const size = (o, g) => [v.x(g.t), Math.round(v.y(o.drums ? g.row : Math.min(Math.max(108 - Math.round(g.n + o.shift), 0), v.rows - 1))) + 1, o.drums ? v.hitW : Math.max(g.note.l * v.zx - 1.5, 3), v.rowH - 3];
  v.layers.push({
    hit(p) {
      const o = v.open, d = !app.readOnly && takes.open && apart(takes, o); if (!d || p.y < v.top || p.y > v.H - v.bottom || p.x < v.gutter) return null; const wide = p.touch ? 8 : 0, g = d.lone.find(g => { const [x, y, w, h] = size(o, g); return p.x >= x - wide && p.x <= x + w + wide && p.y >= y && p.y <= y + h; }); if (!g || !/^(empty|out)$/.test(v.hit(p)?.kind)) return null;
      return { kind: 'gone', gone: g };
    },
    click: back, cursor: () => 'pointer',
    menu(h, p) { const o = v.open, all = apart(takes, o).lone; app.menu([{ label: `Bring this ${word(o, 1)} back`, run: () => back(h) }, all.length > 1 && { label: `Bring all ${all.length} back that are gone here`, run: () => put({ lone: all }, `${all.length} ${word(o, all.length)} are back`) }].filter(Boolean), p.ev.clientX, p.ev.clientY); },
  });
  app.adds.notes.push(() => {
    const o = v.open, d = !app.readOnly && o && apart(takes, o), S = app.state.notes; if (!d) return []; const pairs = d.pairs.filter(([, n]) => S.has(n.i)), fresh = d.fresh.filter(n => S.has(n.i)), n = pairs.length + fresh.length;
    return [n && { label: `${n > 1 ? `These ${n} ${word(o, n)}` : `This ${word(o, 1)}`} as before the change`, run: () => put({ pairs, fresh }, 'As before the change') }, d.lone.length && { label: `Bring back what is gone here (${d.lone.length})`, run: () => put({ lone: d.lone }, `${d.lone.length} ${word(o, d.lone.length)} ${d.lone.length > 1 ? 'are' : 'is'} back`) }].filter(Boolean);
  });
}
