// The waiting weeks as beginnings of songs: studio/data/year-1.mjs, year-2.mjs, year-figures.mjs, year-hooks.mjs and slate.json -> studio/src/year/songs.json and cards.json, what the wall shows (levels: studio/data/year-levels.json, what Mix Doctor repaired: year-desk.json).
//   node tools/studio_year.mjs [week ...]      without a number all; --look prints what the rules find
import fs from 'node:fs';
import { parseKey } from '../studio/src/theory.js';
import { load, get } from '../studio/src/sounds/library.js';
import { SEEDS } from '../studio/src/rack/seeds.js';
import { STYLES } from '../studio/src/rack/styles.js';
import { recordOf } from '../studio/src/brain/songs.js';
import { prepare } from '../studio/src/model.js';
import { songOf } from '../studio/src/year/make.js';
import { timeline } from '../studio/src/rack/voicing.js';
import { textOf, loud } from '../studio/src/fresh/index.js';
import { writeTune } from '../studio/src/fresh/tunes.js';
import { against } from '../studio/src/fresh/worth.js';
import { faults } from '../studio/src/fresh/check.js';
import { reminds } from '../studio/src/fresh/known.js';
import { seedFor } from '../studio/src/fresh/dice.js';
import { FIRST } from '../studio/data/year-1.mjs';
import { FIGURES } from '../studio/data/year-figures.mjs';
import { HOOKS } from '../studio/data/year-hooks.mjs';
import { SECOND } from '../studio/data/year-2.mjs';

const at = f => new URL(`../${f}`, import.meta.url), json = f => JSON.parse(fs.readFileSync(at(f))); load(json('studio/src/sounds/library.json'));
const slate = new Map(json('slate.json').songs.map(s => [s.week, s])), levels = fs.existsSync(at('studio/data/year-levels.json')) ? json('studio/data/year-levels.json') : {}, fixed = fs.existsSync(at('studio/data/year-desk.json')) ? json('studio/data/year-desk.json') : {}, look = process.argv.includes('--look'), only = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), mod = (a, n) => ((a % n) + n) % n, N = '-'.repeat(16);
const KEYS = { 18: 'C major', 44: 'G major', 50: 'F# minor', 51: 'Db major' }, STEPS = '1234567890', BASE = 57;

/** "5:1 b7':.5 -:2 | ..." in steps of the key: 8 9 0 are 1 2 3 an octave higher, # and b move one by a semitone */
function sung(text, key) {
  const scale = [...key.pcs].map(p => mod(p - key.tonic, 12)).sort((a, b) => a - b), tonic = BASE + mod(key.tonic - BASE, 12), out = []; text.split('|').forEach((bar, b) => { let t = b * 4; for (const w of bar.trim().split(/\s+/)) { const m = /^(-|([#b]?)(\d)(['!]?)):([\d.]+)$/.exec(w); if (!m) throw new Error(`"${w}"`); const l = +m[5]; if (m[1] !== '-') { const i = STEPS.indexOf(m[3]); out.push({ t, l, n: tonic + 12 * Math.floor(i / 7) + scale[i % 7] + (m[2] === '#') - (m[2] === 'b'), v: m[4] === "'" ? 0.7 : m[4] ? 1.15 : 1 }); } t += l; } if (Math.abs(t - (b + 1) * 4) > 1e-6) throw new Error(`bar ${b + 1} has ${t - b * 4} beats`); }); return out;
}
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, HIGHEST = 81;
/** `gap`: a note of the key that the story says is missing; no tune of that week may have it. Bars written by hand (`own`) are taken as they are.
 * The hook of a week: the bars of year-hooks.mjs over those of the plan */
function hookOf(w, key) {
  const over = HOOKS[w.w] || {}, chords = w.h.split(' | '), bars = Array.from({ length: 8 }, (_, b) => over[b + 1] ?? (b === 4 || b === 5 ? over[b - 3] : undefined)), notes = sung(w.t, key).filter(m => bars[Math.floor(m.t / 4)] === undefined);
  bars.forEach((text, b) => { if (text === undefined) return; let t = b * 4; for (const e of text.split(' ')) { const [, note, loud_, l] = /^([A-G]#?\d|-)(!?):([\d.]+)$/.exec(e); if (note !== '-') notes.push({ t, l: +l, n: PITCH[note[0]] + note.includes('#') + 12 * (+note.at(-1) + 1), v: loud_ ? 1.15 : 1, own: Boolean(over[b + 1]) || chords[b] === chords[b - 4] }); t += +l; } if (Math.abs(t - (b + 1) * 4) > 1e-6) throw new Error(`hook, bar ${b + 1}: ${t - b * 4} beats`); }); return notes.sort((a, b) => a.t - b.t);
}
const sayable = (notes, chords) => notes.map(m => { let { n } = m; while (n > HIGHEST) { n--; while (!under(chords, m.t).pcs.includes(mod(n, 12))) n--; } return { ...m, n }; });
const spans = text => timeline(text).map(c => ({ at: c.at, len: c.len, root: c.chord.root, pcs: c.chord.pcs, steps: c.chord.steps }));
const kindOf = id => get(id)?.kind || (id === 'crackle' ? 'texture' : 'perc'), CALM = new Set(['ballad', 'folk', 'lofi', 'rnb', 'boombap']);
function around(kit, style) {
  const verse = {}, build = {}, fill = {}, calm = CALM.has(style), eight = (a, b) => [0, 1, 2, 3].map(i => a[i % a.length]).concat([0, 1, 2, 3].map(i => b[i % b.length])).join('|'), back = kit.findIndex(r => ['snare', 'clap'].includes(kindOf(r[1])) && /X/.test(r[2]));
  kit.forEach(([name, sound, text], i) => {
    const kind = kindOf(sound), bars = text.split('|'), even = b => [...b].map((c, k) => k % 4 ? '-' : /[xXort]/.test(c) ? 'x' : '-').join(''), plain = b => b.replace(/[rt]/g, 'x'), thin = b => `${b[0]}${b.slice(1).replace(/[Xxo]/g, (c, k) => k === 7 ? 'x' : '-')}`, half = b => b.slice(0, 8).padEnd(16, '-');
    if (kind === 'kick') { verse[name] = eight([thin(bars[0])], bars); build[name] = calm ? 'X-------X-------|X---------------' : 'X---X---X---X---|X-X-X-X-XXXX----'; fill[name] = half(bars[0]); }
    else if (kind === 'snare' || kind === 'clap') { verse[name] = eight(i === back ? bars : [N], bars); build[name] = i === back ? calm ? '----------------|--------x-x-xxXX' : 'x---x---x---x---|x-x-x-x-xxxxXXXX' : N; if (i === back) fill[name] = calm ? `${bars[0].slice(0, 8)}----x-xX` : `${bars[0].slice(0, 8)}x-xxXXXX`; }
    else if (kind === 'hat') { verse[name] = eight([even(bars[0])], bars.map(plain)); build[name] = 'x-x-x-x-x-x-x-x-|x-x-x-x---------'; fill[name] = `${plain(bars[0]).slice(0, 12)}----`; }
    else if (['fx', 'texture', 'cymbal'].includes(kind)) { verse[name] = eight([N], [N, N, N, bars.at(-1)]); build[name] = N; } else { verse[name] = eight([N], bars); build[name] = N; }
  }); return { verse, build, fill };
}
const under = (chords, t) => chords.findLast(c => c.at <= t + 0.01) || chords[0];
/** a note that is held or heavy and lies beside the chord */
const rubs = (notes, chords) => notes.filter((m, i) => { const c = under(chords, m.t), pc = mod(m.n, 12); if (c.pcs.includes(pc)) return false; const near = c.pcs.some(p => mod(pc - p, 12) === 1), next = notes[i + 1], step = next && Math.abs(next.n - m.n) <= 2 && next.t - m.t - m.l < 0.3; return m.l >= 1.5 && near || mod(m.t, 2) < 0.01 && m.l >= 1 && !step || m.l >= 0.75 && near && !step; });
const settled = (notes, chords) => { let l = notes; for (let go = 0; go < 4; go++) { const bad = new Set(rubs(l, chords).filter(m => !m.own)); if (!bad.size) break; l = l.map(m => { if (!bad.has(m)) return m; const { pcs } = under(chords, m.t), to = [1, -1, 2, -2, 3, -3].map(d => m.n + d).find(n => pcs.includes(mod(n, 12))); return { ...m, n: to ?? m.n }; }); } return l; };
const against_ = (a, b) => a.reduce((n, x) => n + b.filter(h => { const held = Math.min(x.t + x.l, h.t + h.l) - Math.max(x.t, h.t), d = Math.abs(x.n - h.n); return held > 0.4 && (d % 12 === 1 || d % 12 === 11 || d === 2 && held > 0.9); }).length, 0);
/** one highest note, the one that was meant (louder, longer, later); the others give way to the next note of the chord below */
const peaked = (notes, chords) => { const top = Math.max(...notes.map(m => m.n)), l = notes.filter(m => m.n === top); if (l.length < 3) return notes; const keep = l.reduce((a, b) => (b.v > 1) - (a.v > 1) || b.l - a.l >= 0 ? b : a); return notes.map(m => { if (m.n !== top || m === keep || m.own) return m; const { pcs } = under(chords, m.t); let n = m.n - 1; while (!pcs.includes(mod(n, 12))) n--; return { ...m, n }; }); };
// only the 808 of the styles has voices that slide
const bends = (voice, o) => Object.fromEntries(Object.entries(o).filter(([, l]) => l).map(([k, l]) => [k, voice === 'sub808' ? l : l.map(b => b.replace(/[\^_]/g, ''))]));
/** every band sits in the mixer the same way at first: what is not the bass leaves it room, chords and pads are thinned where they pile up */
const DESK = { pad: { strip: { hp: 260, a: [480, -4, 0.8] } }, chords: { strip: { hp: 170, a: [430, -4, 0.8] } }, keys: { strip: { hp: 190, a: [450, -3.5, 0.8] } }, backing: { strip: { hp: 200, a: [500, -2, 0.8] } }, lead: { strip: { hp: 170, a: [480, -2, 0.8] } } };
const bars4 = fig => { for (const [role, l] of Object.entries(fig)) for (const b of l) { const n = b.split(' ').reduce((s, e) => s + +e.split(':')[1], 0); if (Math.abs(n - 4) > 1e-6) throw new Error(`${role}: ${n} beats in "${b}"`); } return fig; };
const nameOf = (role, id, was) => get(id)?.name || was;
function made(w) {
  const s = slate.get(w.w), key = KEYS[w.w] || s.key, K = parseKey(key), base = SEEDS[w.s], style = STYLES.find(x => x.id === w.s), rows = { chords: w.h, verse: w.v, pre: w.p, bridge: w.b, end: w.e }, H = spans(w.h), E = spans(`${w.h.split(' | ').slice(0, 6).join(' | ')} | ${w.e}`), bpm = w.bpm || s.bpm, twice = Object.keys(w.fig || {}).filter(r => FIGURES[w.w]?.[r]), fig = bars4({ ...FIGURES[w.w], ...w.fig }), hook = peaked(sayable(settled(hookOf(w, K), H), H), H), top = Math.max(...hook.map(m => m.n)), floor = Math.max(Math.min(...hook.map(m => m.n)) - 5, 55);
  if (twice.length) throw new Error(`${twice} stands in the plan and in year-figures.mjs`);
  const best = (part, chords, low, high, more = {}) => { let b = null; for (let i = 0; i < 120; i++) { const notes = writeTune({ part, chords: spans(chords), low, high, key: K, bar: 4, bars: 8, bpm, style: w.s, hook, figure: seedFor(w.w * 7919, 'figure'), seed: seedFor(w.w * 7919, `${part} ${i}`), ...more }); if (!notes) continue; const c = against(part, notes) + (reminds(notes) ? 9 : 0) + 4 * rubs(notes, spans(chords)).length + (part === 'answer' ? 3 * against_(notes, hook) : 0) + (part === 'last' ? (mod(notes.at(-1).n, 12) === K.tonic ? 0 : 8) + (Math.max(...notes.map(m => m.n)) > top ? 0 : 5) : 0) + (part === 'verse2' && notes.slice(1).some((m, i) => Math.abs(m.n - notes[i].n) > 9) ? 2 : 0); if (!b || c < b.c) b = { notes, c }; } if (!b) throw new Error(`no ${part}`); return b.notes; };
  const t = { hook, verse: best('verse', w.v, floor, top - 5), verse2: best('verse2', w.v, floor + 2, top - 2), pre: best('pre', w.p, floor + 2, top - 2), pre2: best('pre2', w.p, floor + 3, top - 1), bridge: best('bridge', w.b, floor + 3, top - 1), answer: best('answer', w.h, floor, top - 4) }; t.last = best('last', `${w.h.split(' | ').slice(0, 6).join(' | ')} | ${w.e}`, floor + 2, top + 3);
  if (w.gap !== undefined) for (const l of Object.values(t)) for (const m of l) if (mod(m.n, 12) === w.gap) m.n += 3;
  const split = (notes, n = 8) => Object.fromEntries(textOf(loud(notes), n).split(' | ').map((b, i) => [i + 1, b])), later = split(t.verse2), end = split(t.last), pre2 = split(t.pre2, 4), drums = around(w.kit, w.s), band = { ...w.band };
  const slotOf = p => p.tune ? 'lead' : p.answer ? 'echo' : p.ornament ? 'fx' : p.role, parts = base.parts.filter(p => !w.without?.includes(slotOf(p))).map(p => { const slot = slotOf(p), voice = (slot === 'bass' && w.bassVoice) || band[slot] || p.voice; return { ...p, voice, name: p.tune ? p.name : p.answer ? p.name : nameOf(p.role, voice, p.name), ...bends(voice, { hook: !p.ornament && !p.tune && !p.answer && fig[p.role] || p.hook, verse: p.verse }) }; }), used = new Set(['Drums']); for (const p of parts) { let n = p.name; for (let i = 2; used.has(n); i++) n = `${p.name} ${i}`; used.add(n); p.name = n; }
  const turn = { chords: w.h, verse: w.v, end: w.e, pre: { chords: w.p, tune: textOf(loud(t.pre), 4), again: { 2: pre2[2], 3: pre2[3], 4: pre2[4] } }, bridge: { chords: w.b, tune: textOf(loud(t.bridge), 8) }, hook: textOf(hook, 8), answer: textOf(t.answer.map(m => ({ ...m, v: 0.7 })), 8), tune: textOf(loud(t.verse), 8), again: { 2: later[2], 5: later[5], 6: later[6], 7: later[7], 8: later[8] }, last: { 7: end[7], 8: end[8] } };
  const wrong = faults(t, rows, K); if (look && wrong.length) console.log(String(w.w).padStart(2), s.title, '|', [...new Set(wrong)].join('; ')); const { fill, ...kit } = drums;
  return { style: w.s, home: key, key, bpm, swing: w.swing ?? style.swing ?? 0, ...(w.meter ? { meter: w.meter } : {}), kit: w.kit.map(([a, b, c, v]) => v === undefined ? [a, b, c] : [a, b, c, v]), fill, gain: levels[w.w]?.gain || [1, ...parts.map(() => 1)], desk: { ...DESK, ...(fixed[w.w] || {}) }, seeds: { kit, ...(base.pre ? { pre: { ...base.pre, ...(base.pre.bass ? { bass: base.pre.bass.map(b => b.replace(/[\^_]/g, '')) } : {}) } } : {}), ...(base.bridge ? { bridge: base.bridge } : {}), parts, turns: [turn] } };
}
const DONE = { 1: 'It is six in the morning on New Year\'s Day, and she starts her running plan over, again. A neighbour with a double pram overtakes her.', 12: 'An app cannot find the tune their mother used to hum. She made it up, the week the baby would not sleep.' };
const plans = new Map([...FIRST, ...SECOND].map(w => [w.w, w])), genre = g => g.replace(/\s*\(.*?\)/g, '').trim(), pairs = l => Array.from({ length: (l || []).length / 2 }, (_, i) => l.slice(2 * i, 2 * i + 2));
const file = at('studio/src/year/songs.json'), all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}; for (const w of [...FIRST, ...SECOND]) if (!only.length || only.includes(w.w)) try { for (const [, id] of w.kit) if (id !== 'crackle' && !get(id)) throw new Error(`no sound "${id}"`); for (const id of Object.values(w.band)) if (!get(id) && id !== 'crackle') throw new Error(`no sound "${id}"`); all[w.w] = made(w); } catch (e) { console.log(`week ${w.w}: ${e.message}`); }
fs.writeFileSync(file, `{\n${Object.keys(all).sort((a, b) => a - b).map(k => `"${k}":${JSON.stringify(all[k])}`).join(',\n')}\n}\n`); console.log(`${Object.keys(all).length} weeks, ${Math.round(fs.statSync(file).size / 1024)} KB`);
// what the Brain compares with the songs somebody has made (src/brain/songs.js)
const traitsOf = week => { const { band, mode, hook } = recordOf(prepare(songOf(all[week], { week: 'oabcdefg' }))); return { band, mode, hook }; };
fs.writeFileSync(at('studio/src/year/cards.json'), `[\n${[...slate.values()].map(s => { const w = plans.get(s.week); return JSON.stringify({ week: s.week, title: s.title, genre: genre(s.genre), say: DONE[s.week] || w.say, line: s.hook_lyric.split(' / ')[0], image: s.central_metaphor.slice(0, 200), bpm: w?.bpm || s.bpm, ...(DONE[s.week] ? { done: 1 } : { stand: pairs(w.sign), traits: traitsOf(s.week) }) }); }).join(',\n')}\n]\n`);
