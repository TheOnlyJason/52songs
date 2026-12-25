import { compile, defOf, engineArgs } from './compile.js';
import { SHARED, Session, timeline } from './session.js';
import { RATE, compute } from './side.js';

// A long song is computed in pieces side by side (side.js), each from some bars before the place where it is needed: by then every reverb, echo and compressor is where it would be in the whole.
// Where the cuts are goes by the song alone, never by the computer, so the same song gives the same file everywhere
const TAIL = 1, PIECE = 20, PAST = 4, QUIET = 90, JOIN = 220, ZONE = 11025, EPS = 1e-4;
// Notes begin where the engine begins its next 128 samples, and the limiter at the end looks at 441 at a time. A piece that begins at a multiple of both has them where the whole has them
const EVEN = 128 * 441, SEED = 128 * 21;   // SEED: as often studio_seed sets the random numbers anew; EVEN is a multiple of it

/** seconds after which an effect has forgotten what went in: its echoes are QUIET dB lower */
function memory(u, spb, scale) {
  const a = engineArgs(u.a || {}, `fx_${u.fx}`, { scale }, spb), fades = (every, by) => by <= 0 ? 0 : by >= 0.999 ? Infinity : every * QUIET / (-20 * Math.log10(by));
  switch (u.fx) {
    case 'studio_reverb': return 0.5 * 12 ** (a.size ?? 0.5) * QUIET / 60;
    case 'studio_delay': return fades(a.time ?? 0.375, a.feedback ?? 0.35);
    case 'reverb': return fades(0.037, 0.7 + 0.28 * (a.room ?? 0.6));
    case 'gverb': return (a.release ?? 3) * QUIET / 60 + 1;
    case 'echo': return (a.decay ?? 2 * spb) * QUIET / 60 + (a.phase ?? 0.25 * spb);
    case 'ping_pong': return fades(a.phase ?? 0.25 * spb, a.feedback ?? 0.5);
    default: return 0;
  }
}
const units = p => [...p.master, ...(p.mix?.rack || []), ...(p.groups || []).flatMap(g => g.rack || []), ...p.tracks.flatMap(t => [...t.fx || [], ...t.rack || []])].filter(u => !u.off);
// Sonic Pi's own effects that swing begin when they are switched on, and nothing tells them how much of the song has passed: a piece has to begin where they begin a new round. Beats of one round
const ROUND = { slicer: 0.25, panslicer: 0.25, wobble: 0.5, tremolo: 4, flanger: 4, ixi_techno: 4 };
/** where to cut, in beats: [{from: computed from here, a, b: needed from a to b}, ...] */
export function pieces(p, c, from, end) {
  const { spb } = c, secs = (end - from) * spb, one = [{ from, a: from, b: end }]; if (secs < 1.6 * PIECE) return one;
  const past = ZONE / RATE / spb + Math.max(PAST, ...units(p).map(u => memory(u, spb, p.scale)), p.mix?.room || p.tracks.some(t => t.send) ? memory({ fx: 'studio_reverb', a: p.mix?.room || { size: 0.55 } }, spb, p.scale) : 0) / spb, size = Math.max(PIECE / spb, past), rounds = units(p).filter(u => ROUND[u.fx]).map(u => u.a?.phase ?? ROUND[u.fx]), { bar } = p, settle = 0.5 / spb, l = [...one];
  // a sound that is still there at the cut, or was a moment ago, has to begin within the piece, and not among its first: those get other random numbers than in the whole, where older notes sound with them. So do the effects of its own block
  const sounds = [...c.notes.map(n => [n.was?.t ?? n.t, n.end]), ...c.insts.map(i => [i.t0, i.t1])].sort((x, y) => x[0] - y[0]);
  const start = cut => { let s = cut - past; for (const [t, e] of sounds) { if (t >= s + settle) break; if (e > cut - past) { s = t - settle; break; } } s = Math.floor((s + EPS) / bar) * bar; while (s > from && rounds.some(r => Math.abs((s - from) / r - Math.round((s - from) / r)) > EPS)) s -= bar; return s; };
  for (let at = from + size; at < end - 0.6 * size;) {
    let best = null; for (let b = Math.ceil((at - 0.2 * size) / bar) * bar; b <= at + 0.2 * size && b < end - 0.4 * size; b += bar) { const s = start(b), costs = b - s + 0.3 * Math.abs(b - at); if (b > from && (!best || costs < best.costs - EPS)) best = { b, s, costs }; }
    if (!best || best.s <= from || best.b - best.s > 1.5 * size + past) { at += size; continue; } l.at(-1).b = best.b; l.push({ from: best.s, a: best.b, b: end }); at = best.b + size;
  } return l;
}
/** Two pieces overlap by 2 * ZONE samples and change over within JOIN of them, where they differ least: nearly always they are the same, but auto-tune stands elsewhere after another past, and is best joined in a breath */
function joined(before, after) {
  const n = 2 * ZONE, far = new Float64Array(n + 1); for (let i = 0; i < n; i++) { let d = 0; for (let k = 0; k < before.length; k++) d += (before[k][i] - after[k][i]) ** 2; far[i + 1] = far[i] + d; }
  let at = ZONE, least = far[ZONE + JOIN] - far[ZONE]; if (least > 1e-9) for (let i = 0; i <= n - JOIN; i++) { const d = far[i + JOIN] - far[i]; if (d < least) { least = d; at = i; } }
  return before.map((x, k) => { const y = after[k], out = x.slice(0, n); for (let i = 0; i < JOIN; i++) { const f = i / JOIN; out[at + i] = x[at + i] * (1 - f) + y[at + i] * f; } out.set(y.subarray(at + JOIN, n), at + JOIN); return out; });
}
/** beats `from` to `end` as one or several pieces: outs Float32Arrays that begin at `from`. opts: how compile() is asked */
async function whole(project, c, { from, end, tail = 0, opts = {}, outs = 2, make = Session, cut = true, roll = 0, signal, onProgress }) {
  const { spb } = c, l = cut ? pieces(project, c, from, end) : [{ from, a: from, b: end }], n = Math.round(((end - from) * spb + tail) * RATE), out = Array.from({ length: outs }, () => new Float32Array(n)), done = l.map(() => 0), sum = l.reduce((s, x) => s + x.b - x.from, 0), ends = l.map(() => ({})), stop = new AbortController(), halt = () => stop.abort(); signal?.addEventListener('abort', halt); if (signal?.aborted) halt();
  const join = i => { const { before, after } = ends[i]; if (!before || !after) return; joined(before, after).forEach((x, k) => out[k].set(x, ends[i].at)); ends[i] = null; };
  const one = async (x, i) => {
    const last = i === l.length - 1, spot = b => Math.round((b - from) * spb * RATE), at = Math.floor(spot(x.from) / EVEN) * EVEN, a = i ? spot(x.a) - ZONE : 0, b = last ? n : spot(x.b) + ZONE, late = (x.from - from) * spb - at / RATE, past = from * spb + at / RATE;
    const seed = Math.round((from * spb * RATE + at) / SEED) + (roll + 1) * 1e5, events = ({ bufs, alloc }) => { const l = timeline(project, i ? compile(project, { ...opts, from: x.from, chase: true }) : c, new make(project, { bufs, alloc, past })).map(([t, m], k) => [k ? t + late : 0, m]); l[0][1].push(['/s_new', 'studio_seed', alloc.node(), 0, 0, 'first', seed]); return l; };   // the first is what opens the channels
    const { tape } = await compute(project, { outs, skip: a - at, length: b - at, events, signal: stop.signal, onProgress: v => { done[i] = v * (x.b - x.from) / sum; onProgress?.(done.reduce((s, v) => s + v, 0)); } });
    const p = i ? 2 * ZONE : 0, q = b - a - (last ? 0 : 2 * ZONE); tape.forEach((y, k) => out[k].set(y.subarray(p, q), a + p)); if (i) { ends[i].after = tape.map(y => y.slice(0, p)); ends[i].at = a; join(i); } if (!last) { ends[i + 1].before = tape.map(y => y.slice(q)); join(i + 1); }
  };
  try { await Promise.all(l.map(one)); } catch (e) { halt(); throw e; } finally { signal?.removeEventListener('abort', halt); } return out;
}
class Apart extends Session {
  open(levels) { const m = super.open(levels); if (this.whole) m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), 3, this.mixer, 'in_bus', this.songBus, 'out_bus', 2, 'amp', 1]); return m; }
  openRoom() {
    const fresh = !this.room, m = super.openRoom(), k = this.apart.indexOf(SHARED), s = m[0]; if (!fresh || !s || k < 0) return m; const own = this.bus(), i = s.indexOf('out_bus'), to = s[i + 1]; s[i + 1] = own;
    for (const out of [to, 2 + 2 * k + (this.whole ? 2 : 0)]) m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), 3, this.room.id, 'in_bus', own, 'out_bus', out, 'amp', 1]); return m;
  }
  /** heard apart, an instrument goes through a copy of its group's effects, so that it is what the song has of it */
  grouped(t, g, from, m) {
    const band = t.group && this.bands().find(b => b.id === t.group); if (!band) return from; const chain = { id: band.id, units: [] }; for (const u of this.slots(band)) { const to = this.bus(), id = this.node(); m.push(['/s_new', defOf(`fx_${u.fx}`), id, TAIL, g, ...Object.entries(u.a).filter(([, v]) => typeof v === 'number').flat(), 'in_bus', from, 'out_bus', to]); chain.units.push({ ...u, id }); from = to; }
    const to = this.bus(); chain.strip = this.node(); m.push(this.strip(band, chain.strip, TAIL, g, { in_bus: from, out_bus: to, amp: band.vol ?? 1 })); (this.copies ||= []).push(chain); return to;
  }
  get chains() { return [...super.chains, ...this.copies || []]; }
  openTrack(t, level) {
    const m = super.openTrack(t, level), k = this.apart.indexOf(t.id), strip = m.find(x => x[0] === '/s_new' && x[2] === this.lanes.get(t.id).chain.strip); if (k < 0 && !this.aside?.includes(t.id)) return m;
    let own = this.bus(); const i = strip.indexOf('out_bus'), to = strip[i + 1], g = strip[4]; strip[i + 1] = own; if (k < 0) return m;   // heard in another run, and never in the mix
    if (!this.aside?.includes(t.id)) m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), TAIL, g, 'in_bus', own, 'out_bus', to, 'amp', 1]); own = this.grouped(t, g, own, m); m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), TAIL, g, 'in_bus', own, 'out_bus', 2 + 2 * k + (this.whole ? 2 : 0), 'amp', 1]); return m;
  }
}
export const MOST = 15;   // instruments in one go: browsers compute at most 32 channels
/** the song as it sounds, start to last echo: {left, right, rate}. onProgress(0..1); cut: false computes it in one go, to compare (test/tools/render-pieces.cjs) */
export async function renderSong(project, { onProgress = () => {}, signal, cut } = {}) { const c = compile(project), [l, r] = await whole(project, c, { from: 0, end: c.end, tail: 6, cut, onProgress, signal }); return trim(l, r, 0); }
/**
 * A stretch of the song (beats) with every instrument apart: {rate, from, to, mix: [left, right], tracks: {id: [left, right]}}, Float32Arrays that begin at `from` and end `tail` seconds after `to`.
 * tracks: which ones (all). More than MOST take several runs. Muted ones are silent. aside: tracks that are heard apart only and are not in the mix (another version of an instrument, to compare). whole: true gives {whole: [left, right]} as well, the mix with its effects but before its level and before Sonic Pi's output stage with its filters and limiter; for at most 14 tracks.
 * roll: another number, other noise. For parts of a song that are computed without the rest and added up afterwards: with the same noise at the same moment, clap and hi-hat together would be too loud.
 * Whoever needs several at once asks for all of them together: they wait here for a free processor core.
 */
export async function renderParts(project, { from = 0, to, tracks, aside, whole: bare = false, tail = 1, cut, roll, onProgress = () => {}, signal } = {}) {
  const all = tracks || project.tracks.map(t => t.id), opts = { from, to, chase: true }, c = compile(project, opts), end = to ?? c.end, out = { rate: RATE, from, to: end, mix: null, tracks: {} }, more = bare ? 2 : 0, runs = Math.max(Math.ceil(all.length / MOST), 1), done = Array(runs).fill(0);
  await Promise.all(done.map(async (_, r) => {
    const apart = all.slice(r * MOST, (r + 1) * MOST), make = class extends Apart { get apart() { return apart; } get aside() { return aside; } get whole() { return bare; } };
    const l = await whole(project, c, { from, end, tail, opts, cut, roll, outs: 2 + 2 * apart.length + more, make, signal, onProgress: x => { done[r] = x; onProgress(done.reduce((s, v) => s + v, 0) / runs); } }); if (!r) { out.mix = [l[0], l[1]]; if (bare) out.whole = [l[2], l[3]]; } apart.forEach((id, k) => { out.tracks[id] = [l[2 + more + 2 * k], l[3 + more + 2 * k]]; });
  })); onProgress(1); return out;
}

function trim(l, r, from) {
  let to = l.length; const quiet = 0.0005; while (to > from + RATE && Math.abs(l[to - 1]) < quiet && Math.abs(r[to - 1]) < quiet) to--;
  to = Math.min(to + RATE / 5, l.length); const left = l.slice(from, to), right = r.slice(from, to), n = left.length, f = Math.min(RATE / 4, n);
  for (let i = 0; i < f; i++) { const g = i / f; left[n - 1 - i] *= g; right[n - 1 - i] *= g; }
  return { left, right, rate: RATE };
}

export function encodeMp3(audio, { kbps = 192, title = '', signal, onProgress = () => {} } = {}) {
  return new Promise((ok, bad) => {
    const w = new Worker(new URL('./mp3-worker.js', import.meta.url)), end = (fn, x) => { w.terminate(); fn(x); };
    if (signal) signal.addEventListener('abort', () => end(bad, new DOMException('cancelled', 'AbortError')), { once: true });
    w.onerror = e => end(bad, new Error(e.message || 'the MP3 encoder did not start'));
    w.onmessage = ({ data }) => data.progress !== undefined ? onProgress(data.progress) : end(ok, concat([id3(title), ...data.parts]));
    w.postMessage({ left: audio.left, right: audio.right, rate: audio.rate, kbps }, [audio.left.buffer, audio.right.buffer]);
  });
}
function concat(parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let k = 0; for (const p of parts) { out.set(p, k); k += p.length; } return out; }
function id3(title) {
  if (!title) return new Uint8Array(0);
  const text = [1, 0xff, 0xfe, ...[...title].flatMap(ch => { const c = ch.codePointAt(0); return c > 0xffff ? [63, 0] : [c & 255, c >> 8]; })], n = text.length, total = n + 10;
  return new Uint8Array([73, 68, 51, 3, 0, 0, (total >> 21) & 127, (total >> 14) & 127, (total >> 7) & 127, total & 127, 84, 73, 84, 50, n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255, 0, 0, ...text]);
}
