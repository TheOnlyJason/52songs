// node sheets.mjs DIR ROUND SEED   DIR/NAME/before.json and DIR/NAME-aROUND.json -> DIR/sheet-ROUND-K.txt for four readers, DIR/key-ROUND.json
import { readFileSync, writeFileSync } from 'node:fs';
import { chordsOf } from '../../../src/brain/harmony.js';
import { dice } from '../../../src/ghost/context.js';
import { answered, five, hookOf } from '../../../src/ghost/hooks.js';
import { strikes } from '../../../src/ghost/idea.js';
import { facts } from '../../../src/brain/facts.js';
import { checked, prepare } from '../../../src/model.js';
import { sounding } from '../../../src/score.js';
import { noteName } from '../../../src/theory.js';

// the page and a model write lengths differently (1.43 against 1.5): on one grid they do not give away who wrote a tune
const [dir, round, seed] = process.argv.slice(2), NAMES = Object.keys(JSON.parse(readFileSync(`${dir}/cases.json`))), num = x => String(+x.toFixed(2)), key = {}, songs = {};
for (const name of NAMES) {
  const p = prepare(checked(JSON.parse(readFileSync(`${dir}/${name}/before.json`)))), H = hookOf(p), page = five(p, H), said = JSON.parse(/[[{][^]*[\]}]/.exec(JSON.parse(readFileSync(`${dir}/${name}-a${round}.json`)).text)[0]), claude = answered(p, H, said, page), before = five(p, H, { old: true }).filter(c => +round > 1 && p.bar === 4 && H.bars === 8 && ['chant', 'off'].includes(c.kind)), all = [...before.map(c => ({ by: 'before', id: c.kind, title: c.title, notes: c.notes })), ...page.map(c => ({ by: 'page', id: c.kind || c.id, title: c.title, notes: c.notes })), ...(claude ? [{ by: 'claude', id: 'claude', title: claude.title, notes: claude.notes }] : [])];
  const chords = chordsOf(p), bars = Array.from({ length: H.bars }, (_, b) => b), at = (b, t) => t >= b * p.bar - 0.01 && t < (b + 1) * p.bar - 0.01, hit = bars.flatMap(b => strikes(p, sounding, facts, H.from + b * p.bar).map(t => t + b * p.bar)), step = p.bar === 2 ? 1 / 6 : 1 / 4;
  const lines = { head: `${p.genre}, ${p.key}, ${Math.round(p.bpm)} beats a minute, ${num(p.bar)} beats in a bar${p.bar === 2 ? ' (each beat falls into three)' : ''}, ${H.bars} bars, sung once and then once more`, chords: bars.map(b => `bar ${b + 1}: ${chords.filter(c => c.name && c.at < H.from + (b + 1) * p.bar - 0.01 && c.at + c.len > H.from + b * p.bar + 0.01).map(c => `${c.name} (from ${num(Math.max(c.at - H.from - b * p.bar, 0) + 1)})`).join(', ')}`).join(' | '), kick: hit.length ? bars.map(b => hit.filter(t => at(b, t)).map(t => num(t - b * p.bar + 1)).join(' ') || '-').map((k, b) => `bar ${b + 1}: ${k}`).join(' | ') : 'there is none' };
  songs[name] = { lines, all: all.map(c => ({ ...c, text: bars.map(b => `    bar ${b + 1}: ${c.notes.filter(m => at(b, m.t)).map(m => `${num(m.t - b * p.bar + 1)} ${noteName(m.n, H.key)} (${num(Math.max(Math.round(m.l / step), 1) * step)})`).join(', ') || 'rest'}`).join('\n') })) };
}
for (const k of [1, 2, 3, 4]) {
  const roll = dice(+seed * 10 + k), mixed = l => l.map(x => [roll(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); key[k] = {}; let text = '';
  mixed(NAMES).forEach((name, i) => { const { lines, all } = songs[name], l = mixed(all); key[k][`${i + 1}`] = { name, tunes: Object.fromEntries(l.map((c, j) => ['ABCDEFGHI'[j], { by: c.by, id: c.id, title: c.title }])) }; text += `\n\n=== HOOK ${i + 1} ===\n${lines.head}\nChords: ${lines.chords}\nKick drum: ${lines.kick}\n${l.map((c, j) => `\n  TUNE ${i + 1}${'ABCDEFGHI'[j]}\n${c.text}`).join('\n')}`; }); writeFileSync(`${dir}/sheet-${round}-${k}.txt`, `Every note: the beat in the bar where it begins (the first beat is 1), its pitch, in brackets its length in beats.${text}\n`);
}
writeFileSync(`${dir}/key-${round}.json`, JSON.stringify(key, null, 1));
