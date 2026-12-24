// node slip.mjs : Claude writes one bar and slips by a semitone in one note, with its answer in the same call. Who learns of it?
import { songs, mod } from './lib.mjs';
const N = { 0: 'C', 1: 'C#', 2: 'D', 3: 'D#', 4: 'E', 5: 'F', 6: 'F#', 7: 'G', 8: 'G#', 9: 'A', 10: 'A#', 11: 'B' }, name = n => `${N[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
const doubtful = l => l.filter(t => /\brubs\b|semitone apart|at once|hard to sing/.test(t));   // what index.js puts on the card for the person
for (const role of ['bass', 'chords']) for (const which of ['was', 'now']) {
  const l = await songs('now'), { Turn } = await mod(which, 'src/chat/turn.js'), R = await mod(which, 'src/score.js'), M = await mod(which, 'src/model.js'), C = await mod(which, 'src/chat/check.js'); let n = 0, held = 0, silent = 0, card = 0; const ex = [];
  for (const [song, p0] of l) { const p = M.prepare(p0), t = p.tracks.find(t => t.role === role && t.kind === 'notes'), s = p.sections.filter(s => s.hook)[0] || p.sections[1]; if (!t) continue; const b = Math.round(s.t / p.bar) + 1, was = R.sounding(p, t.id, s.t, s.t + p.bar); if (!was.length) continue; const low = was.reduce((a, h) => h.m.l > a.m.l ? h : a), root = low.n;
    const other = p.tracks.filter(x => x.kind === 'notes' && x.id !== t.id && x.role !== 'fx').flatMap(x => R.sounding(p, x.id, s.t, s.t + p.bar)).map(h => ((h.n % 12) + 12) % 12), up = [1, -1].map(d => root + d).find(x => !other.includes(((x % 12) + 12) % 12)); if (up === undefined) continue;
    const len = R.counts(p), notes = role === 'bass' ? `${b}: 1 ${name(up)} ${len}` : `${b}: 1 ${was.filter(h => Math.abs(h.t - was[0].t) < 0.03).map(h => name(h.n === root ? up : h.n)).join('+')} ${len}`;
    let shown = null; const turn = new Turn(p, { on: (w, d) => { if (w === 'finished') { shown = d.text; return true; } } }), out = await Promise.race([turn.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'write', track: t.name, notes }], answer: 'Done.' }, {}), new Promise(ok => setTimeout(() => ok(null), 250))]);
    n++; const w = C.worries(p, turn.now), person = doubtful(w); if (shown === null) held++; if (person.length) card++; if (shown && !person.length) { silent++; if (ex.length < 3) ex.push(`${song}, ${t.name}: "${notes}" | the check found: ${w.join('; ') || 'nothing'}`); } }
  console.log(`${role}, ${which === 'was' ? 'before today' : 'now         '}: ${n} songs; Claude is told in ${held}, the person in ${card}, nobody in ${silent}`); if (which === 'now') for (const e of ex) console.log('     ', e.slice(0, 260));
}
