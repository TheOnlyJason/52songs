import { dice, pick, seedFor } from './dice.js';

// Questions of two bars, each made in one piece: beat:step of the scale, `r` where the breath begins. Rhythm and line belong together; taken from two tunes, only the rhythm would come back and never the figure.
const SLOW = ['0:4 1.5:2 2:4 2.5:5 3r 4:4 5:1 5.5:2 6.5r', '.5:0 1:0 1.5:4 3:3 3.5:2 4:3 5.5:0 6.5r', '0:0 1:3 1.5:4 2:3 3.5:1 4:2 6r', '0:7 1.5:4 2:5 3:4 4r 4.5:2 5:3 5.5:4 6:1 7r', '.5:4 1:4 1.5:4 2.5:6 3.5:4 4:3 5:1 6r', '0:2 .75:2 1.5:6 3:5 3.5:4 4r 5:3 5.5:4 6:2 7.5r', '1:0 1.5:2 2:4 2.5:7 4:6 4.5:5 5.5:4 7r', '0:4 .5:3 1:4 2.5:0 4r 4.5:0 5:1 5.5:3 6:2 7.5r', '0:3 .5:4 1.5:1 3:0 4:4 4.5:3 5.5:1 7r', '0:7 .75:7 1.5:4 2.5:5 3r 4:4 4.75:4 5.5:1 6.5r', '.5:2 1:3 1.5:4 2:0 3.5:-1 4:0 5.5r', '0:0 .5:4 1.5:3 2:4 3.5:0 4r 4.5:5 5.5:4 6:2 7r', '1.5:4 2:5 2.5:4 3:7 4.5:4 5:5 6r', '0:5 1:4 1.5:1 2.5:2 3.5:0 4:1 6r', '0:2 .5:0 1:2 1.5:5 3:4 4:2 4.5:0 5:1 6.5r', '0:0 .75:1 1.5:4 2.25:4 3:2 4r 4.5:4 5:2 5.5:1 6:0 7r', '.5:7 1.5:6 2:4 3:2 4.5:3 5.5:4 7r', '0:1 1.5:4 2:3 2.5:1 3.5:0 4:0 5:4 6.5r', '0:3 .5:3 1:0 2r 2.5:3 3:3 3.5:5 4:4 6r', '1:4 1.5:2 2.5:4 3:2 3.5:1 4.5:4 5.5:0 7r', '0:0 1.5:5 2:4 2.5:2 4:3 4.5:2 5.5:-1 7r', '.5:1 1:4 2:3 2.5:4 3.5:6 4.5:4 5.5:3 7r'];
const FAST = ['0:0 3:4 4:3 7r', '0:4 2:7 3:5 4:4 6:2 7r', '0:0 2:4 3:5 3.5:4 4:2 6:1 7.5r', '.5:0 1:4 3:3 4:4 5.5:2 6:0 7.5r', '0:7 2:4 3.5:5 4:3 6:4 7.5r', '0:2 1.5:5 3:4 4:0 5.5:3 7r', '0:4 .5:4 1:7 3:6 4:4 5:3 7r', '0:0 1:4 2:0 3:5 4:4 7r', '0:4 1:0 2:4 3:6 3.5:5 4:4 6.5r', '0:0 1.5:0 2:7 3.5:5 4:4 5:2 6r', '0:4 2:4 2.5:5 3:2 4:3 6r', '0:5 1.5:4 2:1 4:2 5.5:4 6:4 7.5r', '1:0 2:4 3:3 3.5:4 4.5:6 6:4 7.5r', '0:0 2:5 3:4 3.5:3 4:4 6r'];
// the last two bars when they are not made from the question: steps from the highest note, `*`
const ENDS = ['0:-4 .5:-3 1:-1 1.5:0* 3.5:-1 4:-3 6.5r', '.5:-5 1:-3 2:0* 3.5:-2 4:-3 5:-4 7r', '0:-2 1:-3 1.5:-1 2.5:0* 4:-2 5:-4 6.5r', '0:-4 1.5:0* 3:-1 3.5:-2 4:-4 6.5r', '0:-3 .75:-2 1.5:0* 3:-2 4:-1 4.75:-3 5.5:-4 7.5r', '0:-1 .5:-2 1:-1 2:0* 4r 4.5:-4 5:-2 5.5:-3 7.5r', '1:-3 1.5:-4 2:0* 3.5:-3 4:-2 6.5r'], HELD = ['0:-3 2:0* 4:-4 5:-3 7r', '0:-2 .5:-3 1.5:0* 4:-3 7r', '0:-4 1:-2 2:0* 4:-2 6:-3 7.5r'];
const EPS = 1e-6, mod = (a, n) => ((a % n) + n) % n, at = (chords, t) => chords.findLast(c => c.at <= t + EPS) || chords[0];
const read = text => { const out = []; for (const w of text.split(' ')) { if (w.endsWith('r')) { out.at(-1).l = +w.slice(0, -1) - out.at(-1).t; continue; } const [t, s] = w.split(':'), top = s.endsWith('*'); if (out.length && !out.at(-1).l) out.at(-1).l = +t - out.at(-1).t; out.push({ t: +t, s: parseInt(s, 10), ...(top ? { top } : {}) }); } return out.map(m => ({ ...m, l: Math.min(m.l, 3) })); };
const steps = key => { const scale = [...key.pcs].map(p => mod(p - key.tonic, 12)).sort((a, b) => a - b); return { up: k => key.tonic + 12 * Math.floor(k / 7) + scale[mod(k, 7)], of: n => { const d = mod(n - key.tonic, 12), i = scale.findLastIndex(x => x <= d); return Math.floor((n - key.tonic) / 12) * 7 + i; } }; };

/** what a note costs over its chord: 0 in it, little where it leans on the next one, much where it stays and rubs */
function sour(m, next, c, key) {
  const pc = mod(m.n, 12); if (c.pcs.includes(pc)) return 0; const rub = c.pcs.some(p => mod(pc - p, 12) === 1) || c.pcs.some(p => !key.pcs.has(p) && [1, 11].includes(mod(p - pc, 12))), leads = next && Math.abs(next.n - m.n) <= 2 && next.t - m.t - m.l < 0.3, heavy = mod(m.t, 2) < 0.01; if (m.l >= 1.5) return rub ? 9 : heavy ? leads ? 1.2 : 9 : 1.6; if (heavy && m.l >= 1 && !leads || m.l >= 0.75 && rub && !leads) return 9; return leads ? 0.15 : 0.7;
}
const cost = (l, chords, key, low, high) => l.reduce((a, m, i) => a + sour(m, l[i + 1], at(chords, m.t), key) + (m.n > high ? (m.n - high) * 3 : m.n < low ? (low - m.n) * 3 : 0), 0);
// a note that cannot stay moves as little as it can, so that what comes back is still known
function mended(l, chords, key, low, high) {
  return l.reduce((out, m, i) => { const c = at(chords, m.t), next = l[i + 1], bad = n => sour({ ...m, n }, next, c, key) >= 5 || n > high || n < low; if (!bad(m.n)) return [...out, m]; const n = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map(d => m.n + d).find(x => (key.pcs.has(mod(x, 12)) || c.pcs.includes(mod(x, 12))) && !bad(x)); return [...out, n === undefined ? m : { ...m, n, moved: true }]; }, []);
}
// the question somewhere in the voice: where its long and heavy notes sit best on the chords
function placed(q, from, chords, key, low, high, roll, wish) {
  const S = steps(key); let best = null; for (let k = S.of(low) - 2; k < S.of(high); k++) { const l = q.map(m => ({ ...m, t: m.t + from, n: S.up(k + m.s) })), c = cost(l, chords, key, low, high - 3) + Math.abs(l.reduce((a, m) => a + m.n, 0) / l.length - wish) * 0.25 + roll() * 0.8; if (!best || c < best.c) best = { c, l, k }; } return best;
}
// the end of the answer goes the other way: a question that ends below is answered above
function twisted(l, key, down) { const S = steps(key), n = l.length, tail = Math.min(2 + (n > 6 ? 1 : 0), n - 2), by = down ? -1 : 1; return l.map((m, i) => i < n - tail ? m : { ...m, n: S.up(S.of(m.n) + by * Math.round(3.4 * (i - n + tail + 1) / tail)) }); }

/** A hook: a question of two bars, its answer, the question again, and a last line that goes higher than all before it. What comes back has the same notes, but for one thing. */
export function hookOfMotifs({ key, chords, low, high, bpm, seed, figure }) {
  const from = dice(seedFor(figure, 'motif')), roll = dice(seedFor(seed, 'motif place')), S = steps(key), fast = bpm > 128, q = read(pick(from, fast ? FAST : bpm > 104 ? [...SLOW, ...FAST] : SLOW)), form = pick(from, ['again', 'again', 'higher', 'reply', 'reply']), last = from() < (fast ? 0.35 : 0.45) ? 'own' : 'line', wish = low + (high - low) * 0.38 + roll() * 2, roof = high - 3;
  const one = placed(q, 0, chords, key, low, high, roll, wish), Q = mended(one.l, chords, key, low, roof); if (cost(Q, chords, key, low, high) > 12) return null;
  const back = (by, change = null) => { const l = Q.map(({ moved, ...m }) => ({ ...m, t: m.t + by })); return mended(change ? change(l) : l, chords, key, low, roof); }, ends = Q.at(-1).n, mean = Q.reduce((a, m) => a + m.n, 0) / Q.length, down = ends > mean;
  const second = form === 'reply' ? (() => { const r = read(pick(from, (fast ? FAST : SLOW).filter(x => read(x)[0].t !== q[0].t))), p = placed(r, 8, chords, key, low, roof, roll, mean - 2); return mended(p.l, chords, key, low, roof); })() : back(8, l => twisted(l, key, down));
  // the third time one thing is different: a higher landing, or the widest leap of the question opens by a step or two
  const leap = Q.reduce((b, m, i) => i && Math.abs(m.n - Q[i - 1].n) > Math.abs(Q[b].n - Q[b - 1].n) ? i : b, 1), wider = l => l.map((m, i) => i === leap && l[i].n > l[i - 1].n ? { ...m, n: S.up(S.of(m.n) + 1) } : m), third = back(16, form === 'higher' ? wider : form === 'reply' && from() < 0.5 ? l => twisted(l, key, down) : null), so = [...Q, ...second, ...third], top = Math.max(...so.map(m => m.n));
  const chordNote = (t, least, most) => { const c = at(chords, t); for (let n = least; n <= most; n++) if (c.pcs.slice(0, 3).includes(mod(n, 12))) return n; return null; };
  let closing; if (last === 'own') {
    // the question once more, and its highest note goes where nobody has been yet
    const l = Q.map(({ moved, ...m }) => ({ ...m, t: m.t + 24 })), peak = l.reduce((b, m, i) => m.n >= l[b].n && i < l.length - 1 ? i : b, 0), n = chordNote(l[peak].t, top + 2, high) ?? chordNote(l[peak].t, top + 1, high); if (n === null) return null; const by = n - l[peak].n; closing = l.map((m, i) => i === peak ? { ...m, n, top: true, l: Math.max(m.l, Math.min(1.5, (l[i + 1]?.t ?? m.t + 2) - m.t)) } : i === peak - 1 && by > 5 ? { ...m, n: S.up(S.of(m.n) + 2) } : i > peak ? { ...m, n: S.up(S.of(m.n) + (i === peak + 1 ? 2 : 1)) } : m);
  } else {
    const l = read(pick(from, fast ? HELD : ENDS)), peak = l.find(m => m.top), n = chordNote(24 + peak.t, top + 2, high) ?? chordNote(24 + peak.t, top + 1, high); if (n === null) return null; closing = l.map(m => ({ ...m, t: m.t + 24, n: m.top ? n : S.up(S.of(n) + m.s) }));
  }
  const summit = closing.find(m => m.top).n, fine = mended(closing, chords, key, low, summit - 1).map((m, i) => closing[i].top ? closing[i] : m), end = fine.at(-1), c = at(chords, end.t), rest = [0, -1, 1, -2, 2, -3, 3, -4, 4].map(d => end.n + d).find(n => c.pcs.slice(0, 3).includes(mod(n, 12)) && n < summit) ?? end.n; fine[fine.length - 1] = { ...end, n: rest };
  const all = [...so, ...fine]; return all.map(({ t, l, n, top: peak }, i) => ({ t, l: Math.min(l, (all[i + 1]?.t ?? 32) - t), n, top: Boolean(peak) }));
}
/** the last hook: the same up to bar 6, then above everything and home */
export function lastOfMotifs({ key, chords, hook, high, seed, figure }) {
  const from = dice(seedFor(figure, 'motif end')), roll = dice(seedFor(seed, 'motif end place')), S = steps(key), before = hook.filter(m => m.t < 24 - EPS), top = Math.max(...hook.map(m => m.n)), l = read(pick(from, [...ENDS, ...HELD])), peak = l.find(m => m.top), c = at(chords, 24 + peak.t); let n = null; for (let x = top + 1; x <= high; x++) if (c.pcs.slice(0, 3).includes(mod(x, 12)) && (n === null || roll() < 0.4)) { n ??= x; break; } if (n === null) return null;
  const line = l.map(m => ({ ...m, t: m.t + 24, n: m.top ? n : S.up(S.of(n) + m.s) })), fine = mended(line, chords, key, 55, n - 1).map((m, i) => line[i].top ? line[i] : m), end = fine.at(-1); let home = end.n; while (mod(home, 12) !== key.tonic) home--; if (end.n - home > 6) home += 12; fine[fine.length - 1] = { ...end, n: home, l: Math.max(end.l, 1.5) };
  const all = [...before, ...fine]; return all.map(({ t, l: len, n: p, top: is }, i) => ({ t, l: Math.min(len, (all[i + 1]?.t ?? 32) - t), n: p, top: Boolean(is) && t >= 24 }));
}
