// what the page itself makes of a sentence, without Claude. As atonce.js does it: understood() first, then named()
import { M, plain, named, sounds, deed } from './base.mjs'; import * as X from './songs.mjs';
export const answer = (p, s, sel = {}) => {
  const clicks = /\b(?:click(?:ing)?|metronome|ticking)\b/i.test(s) && !/\bstick\b/i.test(s) && !p.tracks.some(t => /^(?:click|metronome)$/i.test(t.name));
  const it = clicks ? null : plain.understood(p, s, { sel, sounds: sounds.library() }); if (it) { let d = null; if (!['undo', 'redo', 'stop', 'play', 'chords'].includes(it.act)) { try { d = deed.carried(p, it, sel); } catch (e) { d = { said: `CRASH ${e.message}` }; } if (!d) return `Claude (page understood ${JSON.stringify(it)} but left it)`; } return `PAGE ${it.act}: ${d ? d.text || d.said : JSON.stringify(it)}`; }
  const n = named.named(p, s, { sel }); return n ? `PAGE-NAMED ${JSON.stringify(n)}` : 'Claude';
};
if (process.argv[1].endsWith('sent.mjs')) {
  const own = X.whole('pop'), sets = JSON.parse((await import('node:fs')).readFileSync(process.argv[2])); for (const [where, sel, list] of sets) { const p = where === 'one' ? X.one : where === 'own' ? own : X.twelve; console.log(`\n== ${where} ${JSON.stringify(sel)}`); for (const s of list) console.log(`${s.padEnd(64)} ${answer(p, s, sel)}`); }
}
