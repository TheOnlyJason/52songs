// Whole songs for readers who do not know who made them: node test/tools/whole-songs.mjs FOLDER ROUND writes eight songs the page builds, with weeks 1 and 12 hidden among them by letter, and prints the key. Then node test/tools/whole-levels.cjs FOLDER measures how loud every section is and writes the sheets.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import { facts } from '../../src/brain/facts.js';
import { standsOut } from '../../src/brain/insight.js';
import { parseKey } from '../../src/brain/keys.js';
import { bare, dress, tuneOf } from '../../src/feed/dress.js';
import { fresh, guests } from '../../src/fresh/index.js';
import { nextSteps } from '../../src/ghost/next.js';
import { KITS } from '../../src/rack/kits.js';
import { STYLES, build, styleOf } from '../../src/rack/styles.js';
import { sounding } from '../../src/score.js';
import { load } from '../../src/sounds/library.js';
import { noteName } from '../../src/theory.js';
import { songOf } from '../../src/year/make.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const HUMMED = [[0, 60, 0.5], [0.5, 62, 0.5], [1, 64, 1], [2, 67, 1], [3, 64, 0.5], [3.5, 62, 0.5], [4, 60, 1.5], [6, 57, 1.5], [8, 60, 0.5], [8.5, 62, 0.5], [9, 64, 1], [10, 69, 1], [11, 67, 1], [12, 64, 1], [13, 62, 1], [14, 60, 1.5]];
export function hummed(style) {
  const k = KITS['real-grand'], e = M.emptySong({ title: 'x', bpm: styleOf(style).bpm, key: 'C major', bar: 4, meter: '4/4 (bar = 4 beats)', bars: 4, week: 'owhole001' }), p = M.prepare({ ...e, scale: { ...e.scale, ...k.scale }, samples: { ...e.samples, ...k.samples }, tracks: [{ id: 'hum', name: 'Piano', role: 'chords', kind: 'notes', color: '#888888', voices: [k.voice], fx: [] }], patterns: [{ id: 'hum-1', track: 'hum', name: 'Hum', len: 16, notes: HUMMED.map(([t, n, l]) => ({ t, n, l })) }], clips: [{ id: 'hum-1@0', p: 'hum-1', t: 0, len: 16 }] });
  return M.prepare(dress(bare(p, tuneOf(p)), STYLES.find(s => s.id === style), 0));
}
export const whole = p => { const q = M.prepare(p); return M.prepare(nextSteps(q, { outstanding: standsOut(q) }).find(x => x.id === 'song').make(0).project); };
const own = (style, seed) => build({ style, own: fresh(styleOf(style), seed, { tune: guests(styleOf(style))[seed % guests(styleOf(style)).length] }), week: 'owhole001' }), week = 'owhole001';
/** the same eight kinds in every round; the round chooses the tunes */
// in the first round trap and boom bap were lent the same tune, which readers took for the page's fault; later rounds keep them apart
export function eight(round = 1) {
  load(read('../../src/sounds/library.json')); const year = read('../../src/year/songs.json'), weeks = Object.keys(year).filter(w => year[w].style !== 'empty'), t = round - 1;
  return { pop: build({ style: 'pop', turn: t % 3, week }), trap: own('trap', 70 + round), rnb: build({ style: 'rnb', turn: (t + 1) % 3, week }), folk: build({ style: 'folk', turn: t % 3, week }), house: build({ style: 'house', turn: (t + 1) % 3, week }), boombap: own('boombap', 40 + round + (round > 1 ? 3 : 0)), [`year ${weeks[(5 + t * 11) % weeks.length]}`]: songOf(year[weeks[(5 + t * 11) % weeks.length]], { title: 'x', week }), hummed: hummed(['synthwave', 'afro', 'disco'][t % 3]) };
}

const KIND = { intro: 'Intro', verse: 'Verse', pre: 'Build', hook: 'Hook', bridge: 'Bridge', break: 'Break', outro: 'Outro', other: 'Part' }, PART = { vocal: 'Tune', lead: 'Tune', backing: 'Second voice', drums: 'Drums', bass: 'Bass', pad: 'Pad', chords: 'Chords', keys: 'Keys', arp: 'Figure', perc: 'Percussion' };
const spans = l => { const out = []; for (const n of l) { const o = out.at(-1); if (o && o[1] === n - 1) o[1] = n; else out.push([n, n]); } return out.map(([a, b]) => a === b ? `${a}` : `${a}-${b}`).join(','); };
/** every bar of every instrument: bars that are equal stand together, bars that were played before in the same way name the first one */
export function sheet(p, title, levels = null, rings = null) {
  const F = facts(p), key = parseKey(p.key), steps = p.bar === 4 ? 16 : 12, seen = new Map(), named = new Map(); let out = `# ${title}: ${p.key}, ${p.bpm} BPM, bar = ${p.bar} beats, ${F.seconds.toFixed(0)} s\n`;
  for (const t of F.tracks) { const n = PART[t.part] || t.part, k = [...named.values()].filter(x => x.replace(/ \d+$/, '') === n).length; named.set(t.id, k ? `${n} ${k + 1}` : n); }
  F.sections.forEach((s, i) => {
    out += `\n## Section ${i + 1}: ${KIND[s.kind]}, bars ${s.bars[0]}-${s.bars[1]}${levels ? `, loudness ${levels[i].toFixed(1)} dB` : ''}\n`; const chords = []; for (const c of (F.chords || []).filter(c => c.at >= s.from - 0.01 && c.at < s.to - 0.01)) chords.push(c.name); for (const t of F.tracks) {
      if (t.mute || t.part === 'fx') continue; const track = M.index(p).tracks.get(t.id), drums = track.kind === 'drums', l = sounding(p, t.id, s.from, s.to).filter(m => m.t >= s.from - 1e-3 && (drums || track.voices[m.m.x || 0].layers.some(a => a.y[0] !== '*' || a.m === 's' || a.dn !== undefined || track.kind === 'notes'))), rows = new Map();
      for (let b = s.bars[0]; b <= s.bars[1]; b++) {
        const from = (b - 1) * p.bar, hits = l.filter(m => m.t >= from - 1e-3 && m.t < from + p.bar - 1e-3); let text; if (!hits.length) text = '-';
        else if (drums) { const own = {}; for (const m of hits) { const r = track.rows[track.voices[m.m.x || 0]?.row || 0]; (own[r] ||= Array(steps).fill('-'))[Math.min(Math.round((m.t - from) / p.bar * steps), steps - 1)] = 'x'; } text = Object.entries(own).sort().map(([n, x]) => `${n} ${x.join('')}`).join(', '); }
        else { const at = []; for (const m of hits) { const h = at.at(-1); if (h && Math.abs(h.t - m.t) < 0.05) h.n.push(m.n); else at.push({ t: m.t, l: m.m.l, n: [m.n] }); } text = at.map(h => `${+(h.t - from + 1).toFixed(2)}:${h.n.map(n => noteName(n, key)).join('+')}/${+h.l.toFixed(1)}`).join(' '); }
        if (!rows.has(text)) rows.set(text, []); rows.get(text).push(b);
      }
      if (rows.size === 1 && rows.has('-')) continue; out += `${named.get(t.id)}: ${[...rows].map(([text, at]) => { const k = `${t.id} ${text}`, was = seen.get(k); if (!was) seen.set(k, at[0]); return `[${spans(at)}] ${was && text !== '-' ? `= bar ${was}` : text}`; }).join(' | ')}\n`;
    }
  }); return out + (rings === null ? '' : `\nAfter the last bar line it rings on for ${rings.toFixed(1)} s.\n`);
}
export const ASK = file => `You are an experienced producer and songwriter. Read only this file: ${file} (one song; no scripts, nothing else in any folder). It is a complete instrumental song as a sheet. Notes are "position in the bar : pitches / length in beats"; "= bar 9" means: the same as that instrument played in bar 9; drums are step strings; loudness is measured from the finished sound. You are not told who made it.`;

if (process.argv[1]?.endsWith('whole-songs.mjs')) {
  const [folder, round = '1'] = process.argv.slice(2); if (!folder) { console.error('node test/tools/whole-songs.mjs FOLDER [ROUND]'); process.exit(1); } mkdirSync(folder, { recursive: true });
  let s = +round * 7919 + 13; const roll = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, all = [...Object.entries(eight(+round)).map(([n, p]) => [n, whole(p)]), ...['01', '12'].map(w => [`week ${w}`, M.prepare(read(`../../songs/w${w}.json`))])].map(x => [roll(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  writeFileSync(`${folder}/key.json`, JSON.stringify(Object.fromEntries(all.map(([n], i) => [String.fromCharCode(65 + i), n])))); all.forEach(([n, p], i) => { const c = String.fromCharCode(65 + i); writeFileSync(`${folder}/${c}.json`, JSON.stringify(M.pack(p))); console.log(c, n, p.sections.map(k => `${k.name} ${Math.round(k.len / p.bar)}`).join(', ')); });
}
