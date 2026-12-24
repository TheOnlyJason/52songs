// Pure: other clips out of the same hook. Each gives a song that is played and drawn like any other: {p, from, to, names}
import { index } from '/model.js';
import { sounding } from '/score.js';

/** the blocks of a stretch, cut to it and moved to beat `at` */
function piece(p, a, b, at, keep, mark) {
  const pats = index(p).pats, out = []; for (const c of p.clips) { const q = pats.get(c.p); if (c.mute || c.t >= b - 1e-6 || c.t + c.len <= a + 1e-6 || !keep(q.track)) continue; const t = Math.max(c.t, a), end = Math.min(c.t + c.len, b); out.push({ ...c, id: `${c.id}^${mark}`, t: at + t - a, len: end - t, ...(t > c.t ? { off: ((c.off || 0) + t - c.t) % q.len } : {}) }); } return out;
}
/** a line that only begins at the very end of a stretch (its upbeat) is left out: it belongs to what comes next */
const whole = (p, lead, to) => { const h = sounding(p, lead.id, to - p.bar, to).filter(x => x.c.t >= to - p.bar && x.c.t + x.c.len > to + 0.5); return h.length ? Math.min(...h.map(x => x.t)) : to; };
const sung = p => p.tracks.find(t => t.role === 'vocal') || p.tracks.find(t => t.role === 'lead');
/** where the band is in: a bar of clicks in front of the hook is left out */
const first = (p, from, to) => { for (let b = from; b < to; b += p.bar) if (new Set(p.clips.filter(c => !c.mute && c.t < b + p.bar - 1e-6 && c.t + c.len > b + 1e-6).map(c => index(p).pats.get(c.p).track)).size > 2) return b; return from; };
/** beats that the voice comes in before the bar */
const pickup = (p, lead, a) => { const t = Math.min(...sounding(p, lead.id, a - p.bar, a).filter(h => h.c.t + h.c.len > a + 0.1).map(h => a - h.t).map(x => -x)); return Number.isFinite(t) ? -t : 0; };
/** instrument by instrument, two bars each, then the hook as it is */
export function built(p, from, to) {
  const lead = sung(p), a = first(p, from, to), room = b => (b * p.bar * 60) / p.bpm; to = Math.min(to, a + p.bar * (room(8) > 18 ? 4 : 8)); const step = p.bar * (p.bar * 60 / p.bpm > 1.9 ? 1 : 2), at = t => p.clips.some(c => !c.mute && c.t < a + step && c.t + c.len > a && index(p).pats.get(c.p).track === t.id), order = ['drums', 'perc', 'bass', 'chords', 'keys', 'pad', 'lead', 'backing'], band = p.tracks.filter(t => t.id !== lead.id && !t.mute && at(t) && order.includes(t.role)).sort((x, y) => order.indexOf(x.role) - order.indexOf(y.role)).slice(0, 5), names = [], clips = []; let now = 0; const on = new Set();
  band.forEach((t, i) => { on.add(t.id); clips.push(...piece(p, a, a + step, now, id => on.has(id), `b${i}`)); names.push({ from: now, to: now + step, text: `${i ? '+ ' : ''}${t.name.toLowerCase()}`, color: t.color }); now += step; }); const up = pickup(p, lead, a); clips.push(...piece(p, a, to, now, id => id !== lead.id, 'h'), ...piece(p, a - up, whole(p, lead, to), now - up, id => id === lead.id, 'h')); const len = now + to - a; names.at(-1).to -= Math.min(up, 1);
  return { p: { ...p, clips, length: len, sections: [{ name: 'Clip', t: 0, len, hook: true, i: 0 }], times: undefined }, from: 0, to: len, names };
}
/** the hook, then the same without the voice: for the one who answers with a video of their own */
export function turn(p, from, to) {
  const lead = sung(p), a = first(p, from, to); to = Math.min(to, a + p.bar * (p.bar * 8 * 60 / p.bpm > 16 ? 4 : 8)); const len = to - a, up = Math.min(pickup(p, lead, a), a), clips = [...piece(p, a, to, 0, id => id !== lead.id, 'a'), ...piece(p, a, whole(p, lead, to), 0, id => id === lead.id, 'a'), ...piece(p, a, to, len, id => id !== lead.id, 'b')]; return { p: { ...p, clips, length: len * 2, sections: [{ name: 'Clip', t: 0, len: len * 2, hook: true, i: 0 }], times: undefined }, from: 0, to: len * 2, names: [{ from: len, to: len * 2, text: 'your turn', color: lead.color }] };
}
/** the line with the title comes first; what stood before it in the hook goes to the end, so nothing is lost and the clip closes there */
export function titled(p, from, to) {
  const lead = sung(p), flat = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ''), name = flat(p.title.replace(/\(.*?\)/g, '')), line = p.clips.filter(c => c.t >= from - 0.01 && c.t < to && index(p).pats.get(c.p).track === lead.id).sort((a, b) => a.t - b.t).find(c => flat(index(p).pats.get(c.p).notes.map(n => n.w || '').join('')).includes(name)); const a = line && from + Math.floor((line.t - from) / p.bar + 1e-6) * p.bar; if (!line || a <= from) return { p, from, to, names: [] };
  const len = to - from, clips = [...piece(p, a, to, 0, () => true, 'a'), ...piece(p, from, a, to - a, () => true, 'b')]; return { p: { ...p, clips, length: len, sections: [{ name: 'Clip', t: 0, len, hook: true, i: 0 }], times: undefined }, from: 0, to: len, names: [] };
}
