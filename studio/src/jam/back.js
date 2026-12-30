// Hands that hesitate: the pause was meant for nobody, and the next chord is the one that was due. The band knows the riff, so it knows which one that is, and goes on from there.
import { alike } from './pulse.js';
const mod = (a, n) => ((a % n) + n) % n, OFF = 0.17, LOOK = 44;

export function strikes(notes, from) {
  const out = []; for (let i = notes.length - 1; i >= 0 && notes[i].b !== null && notes[i].b > from; i--) { const m = notes[i], o = out.at(-1); if (o && o.t - m.t < 0.07) { o.ns.push(m.n); o.t = m.t; o.b = m.b; } else out.push({ t: m.t, b: m.b, ns: [m.n] }); } return out.reverse();
}
/** what is usually struck at each place of the riff (known) or of the bar */
function table(l, { one, per, cycle, size }) {
  const T = Array.from({ length: size }, () => ({ n: 0, all: [] })), first = l[0].b, end = l.at(-1).b; for (const h of l) { const x = (h.b - one) * per, k = Math.round(x); if (Math.abs(x - k) / per > OFF) continue; const c = T[mod(k, size)]; if (c.last !== undefined && h.b - c.last < 0.6 / per) continue; c.n++; c.last = h.b; c.all.push(h.ns); }
  for (let k = 0; k < size; k++) { const at = one + k / per, runs = Math.floor((end + 0.1 - at) / cycle) - Math.ceil((first - 0.1 - at) / cycle) + 1; T[k].likely = runs > 0 ? T[k].n / runs : 0; } return T;
}
const fits = (T, h, s, { one, per, size, known }, least = 0.5) => { const x = (h.b - s - one) * per; let best = 0; for (const k of [Math.floor(x), Math.ceil(x)]) { if (Math.abs(x - k) / per > OFF) continue; const c = T[mod(k, size)]; if (c.likely >= least) best = Math.max(best, !known ? 0.6 : c.all.some(ns => alike({ ns }, h)) ? 1 : 0); } return best; };

function search(all, cycle, known, { one, per, fresh }) {
  // just after it has found somebody again, the band may have got only half of it: what was before the pause is still the measure
  const again = all.at(-1).t - fresh < 6, before = again ? all.filter(h => h.t < fresh - 0.02) : null;
  const n = all.length, x = all[n - 1], o = { one, per, cycle, known, size: Math.round(cycle * per) }, single = all.slice(-6).every(h => h.ns.length === 1);
  for (const m of [1, 2, 3, 4]) {
    const last = all.slice(n - m), l = before || all.slice(0, n - m), prev = all[n - m - 1]; if (l.length < 7 || last[0].t <= fresh) return null;
    // a riff counts only while the person was in it until just now: what is new to the band looks like being lost, too
    const past = l.slice(0, -5); if (past.length < 3 || past.at(-1).b - past[0].b < cycle * 0.9) return null; const P = table(past, o), wrong1 = m === 1 && !fits(P, l.at(-1), 0, o) ? 1 : 0; if (!again && l.slice(-5 - wrong1, l.length - wrong1).reduce((a, h) => a + (fits(P, h, 0, o) > 0), 0) < 4) continue;
    const T = table(l, o); if (last.reduce((a, h) => a + (fits(T, h, 0, o, 0.12) > 0), 0) > (m > 3 ? 1 : 0)) continue; const list = [];
    // what they play right now may be the wrong chord: it is looked up in what they played before it, never in itself
    // a pause leaves a hole, some strikes ago perhaps, when it was not clear at once what it was; or the wrong chord was put right
    const gaps = list => list.map((h, i, a) => i ? h.b - a[i - 1].b : 0).slice(1), close = Math.min(...gaps(l.slice(-8))), hole = Math.max(...gaps(all.slice(-9))), paused = s => hole > s + 0.6 * close || Math.abs(last[0].b - s - prev.b) < 0.2 && !fits(P, prev, 0, o);
    for (let k = 0; k < o.size; k++) { const c = P[k]; if (c.likely < 0.5 || known && !c.all.some(ns => alike({ ns }, x))) continue; let s = mod(x.b - one - k / per, cycle); if (s > cycle * (m === 1 ? 0.8 : 0.5)) s -= cycle; if (Math.abs(s) < 0.15 || s < (m > 3 ? -2.1 : -1.1)) continue; if (s > 0 && !again && !paused(s)) continue; if (last.reduce((a, h) => a + (fits(P, h, s, o) > 0), 0) >= m - (m > 3 ? 1 : 0)) list.push(s); }
    // a chord that is struck four times fits at four places after a long pause: it is the one that was due
    const due = s => { const place = last[0].b - s; if (place < prev.b - 0.2) return false; for (let q = Math.round((prev.b - one) * per) + 1; q < Math.round((place - one) * per); q++) if (T[mod(q, o.size)].likely >= 0.5) return false; return true; };
    // between the chord on the beat and the one after it there is often only the low note
    const low = ns => Math.min(...ns), exact = s => last.reduce((a, h) => a + (P[mod(Math.round((h.b - s - one) * per), o.size)].all.some(ns => low(ns) === low(h.ns) && ns.length === h.ns.length) ? 1 : 0), 0);
    // hands stop more often than they skip
    const cost = s => (s < 0 ? 0.7 - s : s) - (known && s > 0 && due(s) ? cycle : 0) - (known ? 2 * cycle * exact(s) / m : 0), s = list.sort((a, b) => cost(a) - cost(b))[0]; if (s === undefined) continue;
    if (m === 1) {
      const usual = all.slice(-8, -1).map((h, i, a) => i ? h.b - a[i - 1].b : 9).sort((a, b) => a - b)[3]; if (!known || s < (usual > 1.6 ? 0.22 : 0.4)) continue; const place = x.b - s; if (!due(s)) continue;
      if (Math.abs(place - prev.b) >= 0.2 && Math.abs(s - 0.5) < 0.09 && usual <= 1.1) continue;   // once late by just an eighth can be meant
    } else if (m === 2 && (!known || single) || m === 3 && !known && single) continue;
    return { s, x, at: x.b - s };
  }
  return null;
}
/** where in the riff somebody is, when that is not where the band is: {s: beats the person is behind (below 0: ahead), x: the strike that says so, at: its place in the band's beats}, or null */
export function lostBy(jam) {
  const { one, bar, per } = jam, now = jam.notes.at(-1)?.b ?? 0, all = strikes(jam.notes, now - LOOK); if (all.length < 9) return null; const o = { one, per, fresh: jam.slips.at(-1)?.t ?? -Infinity }, riff = jam.loop && jam.loop % bar === 0 && jam.loop > bar && jam.loop <= 16; if (jam.drumsBars === undefined || jam.drumsBars < 3) return null;
  return riff && search(all, jam.loop, true, o) || search(all, bar, jam.loop === bar && all.slice(-8).every(h => h.ns.length === 1), o);
}
