// Claude's real recorded "change" calls, replayed on the songs they were made for, with both versions of the check
import { mod, json } from '../lib.mjs'; import { readFileSync, existsSync } from 'node:fs';
const REAL = '/tmp/claude-0/s/704629355729/scratchpad/real', DRAFTS = '/tmp/claude-0/s/704629355729/scratchpad/review/tree/studio/drafts/real';
const doubtful = l => l.filter(t => /\brubs\b|semitone apart|at once|hard to sing/.test(t));
const names = Object.keys(JSON.parse(readFileSync(`${DRAFTS}/cases.json`)));
for (const round of ['', 'second/', 'third/']) for (const name of names) {
  const f = `${DRAFTS}/${round}${name}/answers.json`, b = `${REAL}/${name}/before.json`; if (!existsSync(f) || !existsSync(b)) continue; const calls = JSON.parse(readFileSync(f)).flatMap((r, i) => (r.calls || []).filter(c => c.name === 'change').map(c => [i + 1, c.input])); if (!calls.length) continue;
  for (const which of ['was', 'now']) {
    const M = await mod(which, 'src/model.js'), { Turn } = await mod(which, 'src/chat/turn.js'), S = await mod(which, 'src/sounds/index.js'), C = await mod(which, 'src/chat/check.js'); S.load(json(which, 'src/sounds/library.json')); await mod(which, 'src/mixer/op.js').catch(() => {}); const p = M.checked(JSON.parse(readFileSync(b)));
    const turn = new Turn(p, { sounds: S.find, on: (w) => w === 'finished' ? false : undefined });
    for (const [i, input] of calls) { let r; try { r = await turn.change(input); } catch (e) { r = `ERROR ${e.message}`; } const told = r.split('\n'), at = told.findIndex(l => /^Check these/.test(l)), warn = at < 0 ? [] : told.slice(at + 1).filter(l => /^- /.test(l)), failed = /Not done/.test(r); const card = doubtful(C.worries(turn.base, turn.now, { moved: Boolean(turn.versions.get(turn.last)?.moved) }));
      console.log(`${round || 'first/'}${name} round ${i} [${which}] ${input.answer ? 'with answer' : 'no answer'} | failed ops: ${failed} | holds back: ${turn.bad} | warnings ${warn.length}${warn.length ? `: ${warn.slice(0, 4).join(' ').slice(0, 330)}` : ''} | card: ${card.length ? card.slice(0, 2).join('; ').slice(0, 160) : '-'}`); }
  }
}
process.exit(0);
