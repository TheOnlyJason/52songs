// node sweep.mjs [style|year|own] : builds every source in every form and looks for what must not be there
import { readFileSync } from 'node:fs';
import { build } from '../../../src/arrange/build.js';
import { FORMS, plan } from '../../../src/arrange/forms.js';
import { best } from '../../../src/arrange/cast.js';
import { checks } from '../../../src/brain/checks.js';
import * as M from '../../../src/model.js';
import { STYLES, build as starter } from '../../../src/rack/styles.js';
import { SEEDS } from '../../../src/rack/seeds.js';
import { sounding } from '../../../src/score.js';
import { load } from '../../../src/sounds/library.js';
import { verse } from '../../../src/words/fit.js';
import { songOf } from '../../../src/year/make.js';
load(JSON.parse(readFileSync(new URL('../../../src/sounds/library.json', import.meta.url))));
const E = 1e-3, YEAR = JSON.parse(readFileSync(new URL('../../../src/year/songs.json', import.meta.url)));
export const styles = () => STYLES.filter(s => SEEDS[s.id]).flatMap(s => [0, 1, 2].map(turn => [`${s.id} ${turn}`, starter({ style: s.id, turn, week: 'osweep0001' })]));
export const year = () => Object.entries(YEAR).map(([w, c]) => [`week ${w}`, songOf(c, { title: `w${w}`, week: 'osweep0002' })]);
export const tuneOf = p => p.tracks.find(t => t.kind === 'notes' && ['lead', 'vocal'].includes(t.role));
// the loop as somebody's own: only so many bars, nothing in reserve, the tune with one note changed
export function owned(p, bars, how = '') {
  const len = bars * p.bar, live = new Set(p.clips.map(c => c.p)), t = tuneOf(p); let q = { ...p, sections: [{ name: 'Part 1', t: 0, len, i: 0 }], length: len }, patterns = [], clips = []; for (const k of p.tracks) { const l = sounding(p, k.id, 0, len).filter(m => m.t >= -E && m.t < len - E); if (!l.length) continue; const tr = k.tr || 0, id = `own-${k.id}`.slice(0, 40); patterns.push({ id, track: k.id, name: k.name, len, notes: l.map((m, i) => ({ ...m.m, t: M.round(m.t), n: m.m.n, l: M.round(Math.min(m.m.l, len - m.t)), i })) }); clips.push({ id: `c-${id}`.slice(0, 44), p: id, t: 0, len, ...(m => m ? { tr: m } : {})(p.clips.find(c => M.index(p).pats.get(c.p).track === k.id)?.tr) }); } void live;
  q = { ...q, patterns, clips }; q = { ...q, patterns: q.patterns.map(k => k.track === t?.id ? { ...k, notes: k.notes.map((m, i) => i === 1 ? { ...m, t: M.round(m.t), l: m.l * 0.9 } : m) } : k) }; q = M.prepare(q);
  if (how === 'words' && t) q = M.prepare(verse(q, t.id, [{ from: 0, to: len }], 'I left the light on for you\nand every night I hear the rain\nthe kettle and the open door\nyou never said my name again').project);
  if (how === 'no drums') { const d = new Set(q.tracks.filter(k => ['drums', 'perc'].includes(k.role) || k.kind === 'drums').map(k => k.id)); for (const id of d) q = M.removeTrack(q, id); }
  if (how === 'muted bass') q = { ...q, tracks: q.tracks.map(k => k.role === 'bass' ? { ...k, mute: true } : k) };
  if (how === 'recording') q = M.addAudio(q, { src: 'own:sweep', dur: len * 60 / q.bpm, name: 'My voice', role: 'vocal', t: 0 })[0];
  if (how === 'tune in the bass' && t) q = { ...q, tracks: q.tracks.filter(k => k.role !== 'bass').map(k => k.id === t.id ? { ...k, tr: (k.tr || 0) - 24 } : k), patterns: q.patterns.filter(k => q.tracks.find(o => o.id === k.track)?.role !== 'bass'), clips: q.clips.filter(c => q.tracks.find(o => o.id === M.index(q).pats.get(c.p).track)?.role !== 'bass') };
  return M.prepare(q);
}
export const own = () => { const l = []; for (const s of ['pop', 'folk', 'boombap', 'rnb', 'ballad', 'house', 'trap', 'poppunk']) { const p = starter({ style: s, turn: 1, week: 'osweep0003' }); for (const n of [2, 3, 4, 5, 6, 8]) l.push([`${s}, ${n} bars`, owned(p, n)]); for (const h of ['words', 'no drums', 'muted bass', 'recording', 'tune in the bass']) for (const n of [4, 8]) l.push([`${s}, ${n} bars, ${h}`, owned(p, n, h)]); } return l; };
export const SETS = { style: styles, year, own };
export function look(p, pl, q) {
  const out = [], bar = q.bar, say = (k, t, text) => out.push([k, Math.floor(t / bar + E) + 1, text]), t = tuneOf(q), S = pl.sections, at = q.sections, tr = new Map(q.tracks.map(x => [x.id, x])), of = (id, a, b) => sounding(q, id, a, b).filter(m => m.t >= a - E && m.t < b - E), notes = q.tracks.filter(x => x.kind !== 'audio' && !x.mute && x.role !== 'fx');
  if (S.length !== at.length || Math.abs(q.length - S.reduce((n, s) => n + s.bars, 0) * bar) > E) say('length', 0, `${q.length}`);
  if (t) { const had = sounding(p, t.id).map(m => m.n), hi = Math.max(...had), lo = Math.min(...had); for (const m of sounding(q, t.id)) { if (m.n > Math.max(79, hi)) { say('above', m.t, m.n); break; } } for (const m of sounding(q, t.id)) if (m.n < Math.min(57, lo)) { say('below', m.t, m.n); break; } }
  S.forEach((s, i) => { const a = at[i].t, z = a + at[i].len;
    if (s.breath) { const b = z - bar; for (const x of notes) { const starts = of(x.id, b + 0.05, z - 1 - E); if (starts.length) say('breath: starts', b, `${x.name} ${starts.map(m => (m.t - b).toFixed(2)).join(' ')}`); if (x.kind !== 'drums') { const ring = sounding(q, x.id, b - 8 * bar, b).filter(m => m.t < b - E && m.t + Math.min(m.m.l, m.c.t + m.c.len - m.t) > b + 0.3); if (ring.length) say('breath: rings', b, `${x.name} ${ring.map(m => (m.t + m.m.l - b).toFixed(2)).join(' ')}`); } } }
    for (let b = a; b < z - E; b += bar) if (!notes.some(x => sounding(q, x.id, b, b + bar).length)) say('silent bar', b, `${s.name}${s.breath && b > z - bar - E ? ' (breath)' : ''} ${JSON.stringify(s.with || {}).slice(0, 80)}`); });
  for (const x of notes) { if (x.kind === 'drums') continue; const src = sounding(p, x.id), mono = l => { let n = 0; const o = [...l].sort((a, b) => a.t - b.t); for (let i = 1; i < o.length; i++) if (o[i].t - o[i - 1].t < 0.12) n++; return n; }; if (mono(src) > 0) continue; const l = [...sounding(q, x.id)].sort((a, b) => a.t - b.t); for (let i = 1; i < l.length; i++) if (l[i].t - l[i - 1].t < 0.12 && (l[i].n - l[i - 1].n) % 12) { say('two at once', l[i].t, `${x.name} ${l[i - 1].n}+${l[i].n}`); break; } }
  const was = new Set(checks(p).map(c => c.kind)); for (const c of checks(q)) if (!was.has(c.kind) || c.kind === 'rub') say(`check ${c.kind}`, (c.bar - 1) * bar, c.text);
  if (t) { const w = l => l.filter(m => m.m.w && m.m.w !== '~').length; if (w(sounding(p, t.id)) && !w(sounding(q, t.id))) say('words gone', 0, ''); }
  return out;
}
if (process.argv[1].endsWith('sweep.mjs')) {
  const all = {}, many = {}; let n = 0; for (const [name, p0] of SETS[process.argv[2] || 'style']()) { const p = M.prepare(M.checked(p0)); for (const f of FORMS) { n++; try { const b = best(p), pl = plan(p, { take: [b.from, b.to], form: f.id }), q = M.prepare(M.checked(build(p, pl))); for (const [k, bar, text] of look(p, pl, q)) { (all[k] ||= []).push(`${name}, ${f.id}, bar ${bar}: ${text}`); (many[k] ||= new Set()).add(`${name} ${f.id}`); } } catch (e) { (all.error ||= []).push(`${name}, ${f.id}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); (many.error ||= new Set()).add(`${name} ${f.id}`); } } }
  console.log(`${n} songs`); for (const [k, l] of Object.entries(all)) console.log(`\n${k}: ${many[k].size} songs\n  ${l.slice(0, 8).join('\n  ')}`);
}
