import { readFileSync } from 'node:fs';
export const ROOT = '/tmp/claude-0/s/704629355729/scratchpad/review';
export async function tree(which) {
  const s = `${ROOT}/${which}/studio/src`, imp = f => import(`${s}/${f}`);
  const M = await imp('model.js'), T = { M, which };
  T.styles = await imp('rack/styles.js'); T.seeds = await imp('rack/seeds.js'); T.kits = await imp('rack/kits.js'); T.fresh = await imp('fresh/index.js'); T.next = await imp('ghost/next.js'); T.compile = await imp('compile.js'); T.score = await imp('score.js'); T.facts = await imp('brain/facts.js'); T.checks = await imp('brain/checks.js'); T.harmony = await imp('brain/harmony.js'); T.insight = await imp('brain/insight.js'); T.cast = await imp('arrange/cast.js'); T.forms = await imp('arrange/forms.js'); T.build = await imp('arrange/build.js'); T.again = await imp('arrange/again.js'); T.three = await imp('arrange/three.js'); T.moves = await imp('arrange/moves.js'); T.dress = await imp('feed/dress.js'); T.lib = await imp('sounds/library.js'); T.year = await imp('year/make.js'); T.theory = await imp('theory.js'); T.hooks = await imp('ghost/hooks.js'); T.words = await imp('words/fit.js'); T.gw = await imp('ghost/words.js');
  T.read = p => JSON.parse(readFileSync(`${ROOT}/${which}/studio/${p}`)); T.lib.load(T.read('src/sounds/library.json'));
  T.whole = (p, id = 'song', way = 0) => { const q = M.prepare(p); return M.prepare(T.next.nextSteps(q, { outstanding: T.insight.standsOut(q) }).find(x => x.id === id).make(way).project); };
  return T;
}
export const secs = q => q.sections.map(s => `${s.name} ${+(s.len / q.bar).toFixed(2)}`).join(', ');
export function tuneRow(T, q, role = null) { const F = T.facts.facts(q), t = F.tracks.find(k => (role ? k.id === role : ['vocal', 'lead'].includes(k.part)) && !k.mute); return t; }
export const names = ['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B']; export const nn = n => `${names[((Math.round(n) % 12) + 12) % 12]}${Math.floor(Math.round(n) / 12) - 1}`;
export function bars(T, q, id, from = 0, to = Infinity) { const l = T.score.sounding(q, id, from, to), out = new Map(); for (const h of l) { const b = Math.floor(h.t / q.bar + 0.004); if (!out.has(b)) out.set(b, []); out.get(b).push(h); } return out; }
export const barText = (q, b, l) => (l || []).map(h => `${+(h.t - b * q.bar + 1).toFixed(2)}:${nn(h.n)}/${+h.m.l.toFixed(2)}${h.m.w ? `(${h.m.w})` : ''}`).join(' ') || '-';
