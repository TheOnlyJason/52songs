import { index } from '../model.js';
import { rework } from '../ops.js';
import { linesOf, sounding } from '../score.js';
import { kindAt, sectionId } from '../brain/facts.js';
import { entitle, fit, put, sectionOf, textOf } from './fit.js';
import { spoken } from './sound.js';

const EPS = 1e-3, plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), count = t => spoken(t).length;
const DROP = 7, SKIP = 1.2;   // what it costs to leave a line of the text, or a line of the tune, out: a line is squeezed or held a good deal before it is given up

function bare(p, id, s, all = false) {
  return linesOf(p, 0, Infinity, { track: id, tune: true }).filter(l => (all || !l.text) && (l.from + l.to) / 2 >= s.from - EPS && (l.from + l.to) / 2 < s.to + EPS).flatMap(l => l.notes.map((e, j) => ({ t: e.t, l: e.l, n: Math.max(...e.all.map(h => h.n)), starts: j === 0, home: `${l.c.id} ${l.k}`, cid: l.c.id, k: l.k, i: e.all[0].m.i })));
}
/** The lines of the tune are joined and cut to the text, not the text to them. A line ends where the tune breathes, if it can, and never goes across two blocks. */
export function shared(p, notes, rows) {
  const spb = 60 / p.bpm, N = notes.length, R = rows.length, size = rows.map(count), memo = Array.from({ length: R + 1 }, () => Array(N + 1).fill(null)); memo[0][0] = { cost: 0 };
  const edge = j => { const a = notes[j - 1], b = notes[j]; if (!b || b.starts || a.home !== b.home) return 0; const rest = (b.t - a.t - a.l) * spb; return rest > 0.25 ? 0.6 : a.l * spb > 0.6 ? 1 : 2.6; };
  const go = (r, j, r2, j2, cost) => { const c = memo[r][j].cost + cost, to = memo[r2][j2]; if (!to || c < to.cost - 1e-9) memo[r2][j2] = { cost: c, from: [r, j] }; };
  for (let r = 0; r <= R; r++) for (let j = 0; j <= N; j++) {
    if (!memo[r][j]) continue; if (r < R) go(r, j, r + 1, j, DROP + (R - r) * 2);   // the first lines are the ones people sing, the last ones wait
    if (j < N) { let z = j + 1; while (z < N && !notes[z].starts && notes[z].home === notes[j].home) z++; go(r, j, r, z, r ? SKIP : SKIP * 2.5); }
    if (r < R) for (let z = j + 1; z <= N && notes[z - 1].home === notes[j].home; z++) {
      const n = z - j, m = size[r], long = (notes[z - 1].t + notes[z - 1].l - notes[j].t) * spb; if (n > m * 2 + 3) break; if (m / Math.max(long, 0.1) > 9) continue; go(r, j, r + 1, z, (n > m ? (n - m) * 0.55 : (m - n) * 1.1 + Math.max(m - n - 2, 0) ** 2 * 0.6) + (m / long > 6.5 ? 3 : 0) + edge(z));
    }
  }
  const out = rows.map(() => null); let at = [R, N]; while (memo[at[0]][at[1]]?.from) { const [r, j] = memo[at[0]][at[1]].from; if (at[0] > r && at[1] > j) out[r] = [j, at[1]]; at = [r, j]; } return out;
}
const alike = (a, b) => a.length === b.length && a.every((m, i) => Math.abs(m.t - a[0].t - b[i].t + b[0].t) < 0.02 && m.n - a[0].n === b[i].n - b[0].n && m.starts === b[i].starts);

/** `spans` are the same part of the song in several places; all: words that are there are written over */
export function settle(p, id, spans, rows, { all = false } = {}) {
  const first = bare(p, id, spans[0], all), cut = shared(p, first, rows), places = spans.map((s, i) => { const notes = i ? bare(p, id, s, all) : first; return { notes, cut: i === 0 || alike(first, notes) ? cut : shared(p, notes, rows) }; }), patches = new Map(); if (!cut.some(Boolean)) return { project: p, rows: rows.map(text => ({ text, lost: true })) };
  for (const { notes, cut } of places) { const starts = new Set(cut.filter(Boolean).map(c => c[0])), ends = new Set(cut.filter(Boolean).map(c => c[1])), held = notes.map((_, j) => cut.some(c => c && j > c[0] && j < c[1])); notes.forEach((m, j) => { if (!patches.has(m.cid)) patches.set(m.cid, new Map()); patches.get(m.cid).set(`${m.k} ${m.i}`, { br: starts.has(j) || !held[j] && (m.starts || ends.has(j)) ? 1 : 0 }); }); }
  // the blocks whose lines are cut anew also hold lines that somebody else sings: those have to say, too, where they begin
  for (const l of linesOf(p, 0, Infinity, { track: id, tune: true })) { const own = patches.get(l.c.id), key = `${l.k} ${l.notes[0].all[0].m.i}`; if (own && !own.has(key)) own.set(key, { br: l.notes[0].all[0].m.br || 1 }); }
  const q = rework(p, id, patches), lines = linesOf(q, 0, Infinity, { track: id, tune: true }), jobs = [], told = rows.map(text => ({ text, lost: true }));
  for (const { notes, cut } of places) cut.forEach((c, r) => { const line = c && lines.find(l => Math.abs(l.from - notes[c[0]].t) < 0.02); if (!line) return; const next = lines.find(l => l.from > line.notes.at(-1).t + EPS), f = fit(q, line, rows[r], { until: next ? next.from : Infinity }); jobs.push({ line, fit: f }); told[r] = { text: rows[r], fit: told[r].fit || f }; });
  return { project: put(q, jobs, lines), rows: told };
}

/** a line in normal spelling, unless somebody has cut its words another way than the page would */
const written = l => count(l.text) === l.syl.filter(s => s.w).length ? l.text : textOf(l);
const number = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six'][n] || String(n), many = (n, word) => `${number(n)} ${word}${n === 1 ? '' : 's'}`;
export function saidOf(rows, where = '') {
  const on = rows.filter(r => !r.lost), off = rows.filter(r => r.lost), tight = rows.map((r, i) => ({ i, d: r.fit ? r.fit.m - r.fit.n : 0 })).filter(r => r.d > 1).sort((a, b) => b.d - a.d)[0], out = []; if (on.length) out.push(`Your ${on.length === 1 ? 'line is' : `${on.length} lines are`} on the new tune`); if (tight && on.length > 1) out.push(`Line ${tight.i + 1} has ${many(tight.d, 'syllable')} more than notes`);
  if (off.length) out.push(on.length ? `${off.length === 1 ? `“${off[0].text.slice(0, 40)}” has` : `${off.length} more have`} no room and ${off.length === 1 ? 'waits' : 'wait'} in Words${where ? `, under ${where}` : ''}` : `Your ${off.length === 1 ? 'line has' : `${off.length} lines have`} no tune now. ${off.length === 1 ? 'It waits' : 'They wait'} in Words${where ? `, under ${where}` : ''}`); return out.join('. ');
}

const sungBlocks = new WeakMap(), blocksOf = p => { if (!sungBlocks.has(p)) { const x = index(p); sungBlocks.set(p, p.clips.filter(c => x.pats.get(c.p).notes.some(m => m.w && m.w !== '~')).map(c => [c, x.pats.get(c.p)])); } return sungBlocks.get(p); };
export const waiting = p => (Array.isArray(p.brain?.words?.rest) ? p.brain.words.rest : []).filter(r => r && typeof r.id === 'string' && typeof r.text === 'string');
export const waitingIn = (p, i) => waiting(p).filter(r => r.id === sectionId(p, i)).map(r => r.text);
export function setWaiting(p, rest) { if (JSON.stringify(rest) === JSON.stringify(waiting(p))) return p; const { rest: _, ...words } = p.brain?.words || {}; return { ...p, brain: { ...p.brain, words: rest.length ? { ...words, rest } : words } }; }

/** a tune that is higher or lower as a whole is the same one, and so is one whose first notes come before the section */
function retuned(before, after, id, b, k) {
  if (!index(before).tracks.has(id) || b < 0) return true; const of = (p, i) => { const s = p.sections[i]; return bare(p, id, { from: s.t, to: s.t + s.len }, true).map(m => ({ t: m.t - s.t, n: m.n })); }, a = of(before, b), z = of(after, k);
  return a.length !== z.length || z.some((m, j) => Math.abs(m.t - a[j].t) > 0.02 || m.n - a[j].n !== z[0].n - a[0].n);
}
/** Lines of which a tool has written only some notes anew, without words: half a line is no line, so the rest of its words is taken off as well and the whole line is laid on again. {project, lines} */
function torn(before, after, lines, away) {
  const at = new Map(after.sections.map((_, i) => [sectionId(after, i), i])), off = new Map(), out = new Set();
  for (const l of lines) {
    const i = sectionOf(before, l), k = at.get(sectionId(before, i)); if (k === undefined || away.has(plain(l.text)) || !index(after).tracks.has(l.track)) continue;
    const d = after.sections[k].t - before.sections[i].t, was = sounding(before, l.track, l.from - EPS, l.to - EPS), is = sounding(after, l.track, l.from + d - EPS, l.to + d - EPS), meets = (h, o) => Math.abs(h.t - o.t - d) < 0.02, old = h => was.find(o => meets(h, o)), sung = is.filter(h => h.m.w);
    if (!sung.length || sung.some(h => old(h)?.m.w !== h.m.w) || !is.some(h => !h.m.w && !old(h)) || was.every(o => !o.m.w || sung.some(h => meets(h, o)))) continue;
    out.add(l); for (const h of sung) { const q = h.c.p; if (!off.has(q)) off.set(q, new Set()); off.get(q).add(h.m.i); }
  }
  return { lines: out, project: off.size ? { ...after, patterns: after.patterns.map(q => off.has(q.id) ? { ...q, notes: q.notes.map(m => { if (!off.get(q.id).has(m.i)) return m; const { w: _, ...bare } = m; return bare; }) } : q) } : after };
}
/**
 * Words outlive the tune they were sung to. `after` is what a change has made of `before`: lines whose notes are gone are laid onto the new tune of their section, and what finds no room waits with the section.
 * {project, said: a sentence or ''}. meant: lines that are to go. stripped: a tool that wrote the same notes without their words has forgotten them; by hand it is meant.
 * Taking words away, writing others in their place, moving, muting or cutting blocks and removing sections stay what they are
 */
export function outlive(before, after, { stripped = false, meant = [] } = {}) {
  const same = { project: after, said: '' }, had = blocksOf(before), rest = waiting(after); if (before === after || !had.length && !rest.length) return same;
  const away = new Set(meant.map(plain)), half = stripped ? torn(before, after, linesOf(before), away) : { lines: new Set() }, given = after; if (half.lines.size) after = half.project;
  const x = index(after), untouched = had.every(([c, q]) => x.clips.get(c.id) === c && x.pats.get(c.p) === q); if (untouched && (!rest.length || before.patterns === after.patterns && before.clips === after.clips)) return same;
  const texts = p => linesOf(p).reduce((m, l) => m.set(plain(l.text), (m.get(plain(l.text)) || 0) + 1), new Map()), was = texts(before), now = texts(after), lines = linesOf(before), at = new Map(after.sections.map((_, i) => [sectionId(after, i), i])), jobs = new Map(), job = i => jobs.get(i) || jobs.set(i, { gone: [], old: [] }).get(i); const there = linesOf(after);
  if (!untouched) before.sections.forEach((s, i) => {
    const k = at.get(sectionId(before, i)), own = k === undefined ? [] : lines.filter(l => sectionOf(before, l) === i); if (!own.length) return; const S = after.sections[k], here = there.filter(l => sectionOf(after, l) === k), have = here.map(l => plain(l.text)), mine = new Set(own.map(l => plain(l.text)));
    const heard = after.tracks.filter(t => t.kind === 'notes').flatMap(t => sounding(after, t.id, S.t, S.t + S.len)), lives = l => l.syl.filter(a => heard.some(h => h.m.w && Math.abs(h.t - S.t - a.t + s.t) < 0.02 && h.m.w.replace(/-$/, '') === a.m.w?.replace(/-$/, ''))).length * 3 >= l.syl.length, still = l => l.syl.filter(a => heard.some(h => Math.abs(h.t - S.t - a.t + s.t) < 0.02 && Math.abs(h.n - a.n) < 0.01)).length * 10 >= l.syl.length * 9;
    const left = l => { if (away.has(plain(l.text))) return false; const j = have.indexOf(plain(l.text)); if (j >= 0) have.splice(j, 1); return j < 0; }, missing = own.filter(left).filter(l => { if (half.lines.has(l)) return true; const c = x.clips.get(l.c.id), text = plain(l.text); return !(c && x.pats.get(c.p).notes.some(m => m.w && m.w !== '~')) && (now.get(text) || 0) < was.get(text) && !lives(l); }), gone = stripped || missing.some(l => !still(l)) ? missing : []; if (!gone.length) return;
    if (here.filter(l => !mine.has(plain(l.text))).length) return;   // the same change brought words of its own
    job(k).gone.push(...gone);
  });
  for (const r of rest) { const i = at.get(r.id); if (i !== undefined) job(i).old.push(r.text); }
  if (!jobs.size) return { project: given, said: '' }; const groups = new Map(), wait = new Map([...jobs].map(([i, j]) => [i, [...j.old]])); let q = after;
  for (const [i, { gone, old }] of jobs) {
    const S = after.sections[i], b = before.sections.findIndex((_, k) => sectionId(before, k) === sectionId(after, i)), B = before.sections[b], known = B ? before.tracks.filter(t => t.kind === 'notes').flatMap(t => sounding(before, t.id, B.t, B.t + B.len)).filter(h => !h.m.w) : [], fresh = m => !known.some(h => Math.abs(h.t - B.t - m.t + S.t) < 0.02 && Math.abs(h.n - m.n) < 0.01), span = { from: S.t, to: S.t + S.len }, rows = [...gone.map(written), ...old];
    const best = after.tracks.filter(t => t.kind === 'notes' && !t.mute && (gone.some(l => l.track === t.id) || /^(?:vocal|lead)$/.test(t.role) && retuned(before, after, t.id, b, i))).map(t => { const notes = bare(after, t.id, span); return { id: t.id, notes, new_: notes.filter(fresh).length + (gone.some(l => l.track === t.id) ? 0.5 : 0) }; }).filter(o => stripped && gone.length ? o.notes.length > 1 : o.new_ >= 2).sort((a, b) => b.new_ - a.new_)[0];
    if (!best) { if (gone.length) wait.set(i, rows); continue; } const key = JSON.stringify([best.id, rows, kindAt(after, i) === 'verse' ? i : '', best.notes.map(m => [Math.round((m.t - S.t) * 24), Math.round(m.n - best.notes[0].n)])]); if (!groups.has(key)) groups.set(key, { id: best.id, rows, spans: [], secs: [], title: gone.find(l => l.title) }); const g = groups.get(key); g.spans.push(span); g.secs.push(i);
  }
  let said = '', most = 0; for (const g of groups.values()) { const r = settle(q, g.id, g.spans, g.rows); q = r.project; for (const i of g.secs) wait.set(i, r.rows.filter(o => o.lost).map(o => o.text)); if (g.title && r.rows.some(o => !o.lost && o.text === written(g.title))) { const l = linesOf(q, g.spans[0].from, g.spans[0].to, { track: g.id }).find(l => plain(l.text) === plain(g.title.text)); if (l) q = entitle(q, l); } if (g.rows.length > most) { most = g.rows.length; said = saidOf(r.rows, after.sections[g.secs[0]].name); } }
  if (!said) { const l = [...jobs].filter(([, j]) => j.gone.length); if (l.length) said = saidOf(l.flatMap(([, j]) => j.gone.map(o => ({ text: o.text, lost: true }))), l.length === 1 ? after.sections[l[0][0]].name : ''); }
  const left = [...rest.filter(r => !at.has(r.id)), ...[...wait].sort((a, b) => a[0] - b[0]).flatMap(([i, l]) => l.map(text => ({ id: sectionId(after, i), text })))]; return { project: setWaiting(q, left), said };
}
/**
 * What a change has done to the lines that were sung, each named once: {gone: nothing is sung there any more, and the line nowhere else, other: another line stands in its place, was: as it stood}.
 * A block that was cut or a word that was changed takes no line away; whoever compares blocks frightens people about lines that are still there
 */
export function unsung(before, after) {
  const words = s => plain(s).split(' ').filter(Boolean), now = linesOf(after), all = ` ${now.map(l => plain(l.text)).join(' ')} `, sets = now.map(l => new Set(words(l.text))), at = new Map(after.sections.map((_, i) => [sectionId(after, i), i])), out = { gone: [], other: [] }, seen = new Set();
  for (const l of linesOf(before)) {
    const text = plain(l.text), w = words(l.text); if (seen.has(text)) continue; if (all.includes(` ${text} `)) { seen.add(text); continue; } const near = w.length > 2 && sets.some(s => w.filter(x => s.has(x)).length * 5 >= w.length * 3); if (near) { seen.add(text); continue; }
    // the same words cut into other lines: a line can end where the next one began before
    if (w.length > 5) { const half = w.length >> 1; if (all.includes(` ${w.slice(0, half).join(' ')} `) && all.includes(` ${w.slice(half).join(' ')} `)) { seen.add(text); continue; } }
    const i = sectionOf(before, l), k = at.get(sectionId(before, i)), d = k === undefined ? null : after.sections[k].t - before.sections[i].t, there = d === null ? null : now.find(o => o.track === l.track && Math.min(o.to, l.to + d) - Math.max(o.from, l.from + d) > (l.to - l.from) * 0.4); const list = there ? out.other : out.gone; seen.add(text); list.push(there ? { was: l.text, is: there.text } : l.text);
  }
  return out;
}
