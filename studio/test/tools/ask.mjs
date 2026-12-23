// A stand-in for Claude in the panel: prints exactly what Claude would get, takes its tool calls and its answer, and tells what came out. For trials, by hand or by someone who plays Claude.
//   node studio/test/tools/ask.mjs new DIR --song 01 --say "make verse 2 less busy" [--section "Verse 2" | --track Bass | --bars 35-38 | --at 40] [--spoil ops.json]
//   node studio/test/tools/ask.mjs call DIR change < input.json       the answer of the tool, as Claude would get it
//   node studio/test/tools/ask.mjs answer DIR < answer.txt            ends the turn: what the person sees, and a report (DIR/report.txt)
//   node studio/test/tools/ask.mjs next DIR --say "..." [--back]      the next question in the same conversation; --back: the last change was taken back
// DIR/prompt.txt: all that Claude reads, tools included. --spoil: operations carried out on the song first, which nobody tells Claude about.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as M from '../../src/model.js';
import { apply, places, tracksNamed } from '../../src/ops.js';
import * as sounds from '../../src/sounds/index.js';
import { aim } from '../../src/chat/digest.js';
import { parted, situation, standing, turnsOf } from '../../src/chat/prompt.js';
import { Turn } from '../../src/chat/turn.js';
import { worries } from '../../src/chat/check.js';
import { toText } from '../../src/score.js';

const [cmd, dir, ...rest] = process.argv.slice(2), opt = k => { const i = rest.indexOf(`--${k}`); return i < 0 ? undefined : rest[i + 1]; }, here = f => path.join(dir, f), read = f => fs.readFileSync(here(f), 'utf8'), stdin = () => fs.readFileSync(0, 'utf8');
sounds.load(JSON.parse(fs.readFileSync(new URL('../../src/sounds/library.json', import.meta.url))));
const save = s => fs.writeFileSync(here('state.json'), JSON.stringify(s)), load = () => { const s = JSON.parse(read('state.json')); s.project = M.prepare(s.project); return s; };
/** measuring needs the engine: a browser for a moment */
async function render(project, { from, to }) { const { open } = createRequire(import.meta.url)('../page.cjs'), t = await open(); try { await t.page.waitForFunction(() => window.studio?.booted); const r = await t.page.evaluate(async ([p, from, to]) => { const { renderParts } = await import('/render.js'), M = await import('/model.js'), a = await renderParts(M.prepare(p), { from, to }), b64 = x => { const u = new Uint8Array(x.buffer, x.byteOffset, x.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }; return { ...a, mix: a.mix.map(b64), tracks: Object.fromEntries(Object.entries(a.tracks).map(([k, v]) => [k, v.map(b64)])) }; }, [project, from, to]), un = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }; return { ...r, mix: r.mix.map(un), tracks: Object.fromEntries(Object.entries(r.tracks).map(([k, v]) => [k, v.map(un)])) }; } finally { await t.close(); } }
const turnOf = s => new Turn(s.project, { sounds: sounds.find, note: t => t, render });
/** the calls so far, once more: every command is a process of its own */
async function replay(s) { const turn = turnOf(s), tools = turn.tools(); let last = ''; for (const c of s.calls) { if (c.name === 'listen' && c.said) { last = c.said; continue; } const t = tools.find(x => x.name === c.name); try { last = t ? String(await t.execute(structuredClone(c.input), {})) : `Error: there is no tool "${c.name}"`; } catch (e) { last = `Error: ${e.message}`; } if (c.name === 'listen') c.said = last; } return [turn, last]; }
function prompt(s) {
  const p = s.project, sp = s.bars && places(p, s.bars)[0], a = aim(p, { about: s.section ? { section: p.sections.findIndex(x => x.name === s.section) } : s.track ? { track: tracksNamed(p, s.track)[0].id } : null, loop: sp ? [sp.from, sp.to] : null, spot: s.at ? (s.at - 1) * p.bar + 0.1 : null });
  const turns = [{ role: 'user', content: standing() }, ...turnsOf(s.log), { role: 'user', content: situation(p, { words: s.say, aim: a }).text }], tools = turnOf(s).tools().map(({ execute, ...t }) => t); s.about = ['here', 'song'].includes(a.kind) ? '' : a.label;
  const text = `${turns.map(t => `===== ${t.role.toUpperCase()} =====\n${t.content}`).join('\n\n')}\n\n===== TOOLS =====\n${tools.map(t => JSON.stringify(t)).join('\n')}\n`; fs.writeFileSync(here('prompt.txt'), text); console.log(`${here('prompt.txt')}: ${text.length} characters`);
}

if (cmd === 'new') {
  fs.mkdirSync(dir, { recursive: true }); let p = M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${opt('song') || '01'}.json`, import.meta.url))));
  if (opt('spoil')) { const r = apply(p, JSON.parse(fs.readFileSync(opt('spoil'), 'utf8'))); if (r.failed.length) throw new Error(JSON.stringify(r.failed)); p = r.project; } const s = { project: p, say: opt('say'), section: opt('section'), track: opt('track'), bars: opt('bars'), at: +opt('at') || 0, log: [], calls: [] }; prompt(s); save(s);
} else if (cmd === 'call') {
  const s = load(), raw = stdin(); let input; try { input = JSON.parse(raw); } catch (e) { console.log(`Error: the input is not JSON: ${e.message}`); process.exit(1); } s.calls.push({ name: rest[0], input }); const [, last] = await replay(s); save(s); console.log(last);
} else if (cmd === 'answer') {
  const s = load(), [turn] = await replay(s), { text, next } = parted(stdin()), l = turn.settle() || [], out = [`WISH: ${s.say}`, `TOOLS USED: ${s.calls.map(c => c.name).join(', ') || 'none'}`, '', 'ANSWER', text, '', `NEXT: ${next.join(' | ') || '(none)'}`]; if (turn.kept) out.push('', `WRITTEN DOWN: ${turn.kept.join('; ')}`);
  l.forEach((v, k) => {
    out.push('', `CHANGE${l.length > 1 ? ` ${k + 1}` : ''}: ${v.title}`, ...v.lines.map(x => `- ${x}`), '', 'What is different in the song:', ...M.changes(s.project, v.project).slice(0, 30).map(x => `- ${x}`)); const w = worries(s.project, v.project, { moved: v.moved }); out.push('', `Checks: ${w.length ? w.join(' / ') : 'nothing new'}`);
    if (!v.moved) for (const t of v.project.tracks) { const old = s.project.tracks.find(x => x.id === t.id), bars = []; for (let b = 0; b < Math.round(v.project.length / v.project.bar); b++) { const span = [[b * v.project.bar, (b + 1) * v.project.bar]], a = old ? toText(s.project, t.id, span).join() : '', z = toText(v.project, t.id, span).join(); if (a !== z) bars.push(b); } if (bars.length) { const spans = bars.map(b => [b * v.project.bar, (b + 1) * v.project.bar]); out.push('', `${t.name}, before`, ...(old ? toText(s.project, t.id, spans) : ['not there']), `${t.name}, after`, ...toText(v.project, t.id, spans)); } }
  });
  fs.writeFileSync(here('report.txt'), out.join('\n')); console.log(out.join('\n')); s.log.push({ who: 'you', text: s.say, ...(s.about ? { about: s.about } : {}) }, { who: 'claude', text, ...(l[0] ? { change: { title: l[0].title, lines: l[0].lines, fate: 'in' } } : {}) }); s.before = s.project; if (l[0]) s.project = l[0].project; s.calls = []; save(s);
} else if (cmd === 'next') {
  const s = load(); if (rest.includes('--back')) { s.project = M.prepare(s.before); s.log.at(-1).change.fate = 'out'; } Object.assign(s, { say: opt('say'), section: opt('section'), track: opt('track'), bars: opt('bars'), at: +opt('at') || 0, calls: [] }); prompt(s); save(s);
} else { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 7).join('\n')); process.exit(2); }
