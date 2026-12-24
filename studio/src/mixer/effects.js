import { isCompound } from '../theory.js';
import { groupOf } from './groups.js';

export const MIX = 'mix', TOP = 1.6, FULL = 10;   // model.js refuses a song with more effects than FULL in one channel (RACK)
const M3 = x => Math.round(x * 1000) / 1000, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const pc = { unit: '%' }, hz = { unit: 'Hz', curve: 'log' };
/** dB taken away at the end on average, while something sounds. A limiter that somebody has put there, by hand or with the finish: up to `usual` as in any loud record, beyond `much` too much; the finish stays below it (AIM in doctor/finish.js), because the hook is pressed more than the rest. Without one, `over`: the mix is louder than fits, which nobody wanted. The Mixer and the Mix Doctor's check both go by it */
export const PRESSED = { usual: 3, much: 6, over: 0.15 };
/** knobs: k: the argument, name, lo, hi; curve: 'log' for frequencies and times; unit '%': shown as a share of the way from lo to hi; beats: a note value, at the most `most` seconds; unit 'out': a level as it is after the song's own level (0.3); choices: [[name, value], ...]. The first one is what "amount" turns */
export const EFFECTS = [
  { id: 'reverb', name: 'Reverb', fx: 'studio_reverb', about: 'Puts the sound into a room', a: { mix: 0.3, size: 0.45, dark: 0.4, pre: 0.015 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'size', name: 'Room size', lo: 0, hi: 1, ...pc }, { k: 'dark', name: 'Darkness', lo: 0, hi: 1, ...pc }, { k: 'pre', name: 'Pause before it', lo: 0.001, hi: 0.12, unit: 's' }] },
  { id: 'delay', name: 'Delay', fx: 'studio_delay', about: 'Echoes in time with the song', scale: ['time'], a: { mix: 0.3, time: 0.75, feedback: 0.35, tone: 4500, wide: 1 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 0.9, ...pc }, { k: 'time', name: 'Time', beats: true, most: 3 }, { k: 'feedback', name: 'Repeats', lo: 0, hi: 0.85, ...pc }, { k: 'tone', name: 'Brightness', lo: 700, hi: 14000, ...hz }, { k: 'wide', name: 'Side to side', choices: [['Off', 0], ['On', 1]] }] },
  { id: 'distortion', name: 'Distortion', fx: 'studio_drive', about: 'From warm to rough, as loud as before', a: { amount: 0.35, hard: 0, tone: 7000, mix: 1 }, knobs: [{ k: 'amount', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'hard', name: 'Roughness', lo: 0, hi: 1, ...pc }, { k: 'tone', name: 'Brightness', lo: 900, hi: 16000, ...hz }, { k: 'mix', name: 'Mix', lo: 0, hi: 1, ...pc }] },
  { id: 'overtones', name: 'Overtones', fx: 'studio_over', about: 'A bass that is heard on a phone, too', a: { mix: 0.3, hz: 320, tone: 2600, dry: 1 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'hz', name: 'From', lo: 150, hi: 900, ...hz }, { k: 'tone', name: 'Brightness', lo: 900, hi: 8000, ...hz }] },
  { id: 'chorus', name: 'Chorus', fx: 'studio_chorus', about: 'Makes one sound several', a: { mix: 0.5, rate: 0.6, depth: 0.5 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'rate', name: 'Speed', lo: 0.08, hi: 4, ...hz }, { k: 'depth', name: 'Depth', lo: 0, hi: 1, ...pc }] },
  { id: 'flanger', name: 'Flanger', fx: 'studio_flanger', about: 'A jet passing through the sound', a: { mix: 0.6, rate: 0.2, depth: 0.6, feedback: 0.4 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'rate', name: 'Speed', lo: 0.03, hi: 3, ...hz }, { k: 'depth', name: 'Depth', lo: 0, hi: 1, ...pc }, { k: 'feedback', name: 'Sharpness', lo: 0, hi: 0.8, ...pc }] },
  { id: 'phaser', name: 'Phaser', fx: 'studio_phaser', about: 'A soft swirl', a: { mix: 0.8, rate: 0.3, depth: 0.7, feedback: 0.4 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'rate', name: 'Speed', lo: 0.03, hi: 4, ...hz }, { k: 'depth', name: 'Depth', lo: 0, hi: 1, ...pc }, { k: 'feedback', name: 'Sharpness', lo: 0, hi: 0.75, ...pc }] },
  { id: 'lowpass', name: 'Low-pass filter', fx: 'studio_filter', about: 'Darker, further off', a: { hz: 1500, res: 0.2, high: 0, mix: 1 }, knobs: [{ k: 'hz', name: 'Amount', lo: 14000, hi: 180, ...hz }, { k: 'res', name: 'Edge', lo: 0, hi: 0.85, ...pc }] },
  { id: 'highpass', name: 'High-pass filter', fx: 'studio_filter', about: 'Thinner, lighter', a: { hz: 500, res: 0.1, high: 1, mix: 1 }, knobs: [{ k: 'hz', name: 'Amount', lo: 30, hi: 4000, ...hz }, { k: 'res', name: 'Edge', lo: 0, hi: 0.85, ...pc }] },
  { id: 'sweep', name: 'Filter sweep', fx: 'studio_sweep', about: 'A filter that opens and closes in time', scale: ['time'], sync: true, a: { mix: 1, time: 4, low: 350, high: 7000, res: 0.3 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'time', name: 'One round', beats: true }, { k: 'low', name: 'Lowest', lo: 80, hi: 2000, ...hz }, { k: 'high', name: 'Highest', lo: 800, hi: 15000, ...hz }, { k: 'res', name: 'Edge', lo: 0, hi: 0.85, ...pc }] },
  { id: 'tremolo', name: 'Tremolo', fx: 'studio_pulse', about: 'The level swells in time with the song', scale: ['time'], sync: true, a: { mix: 0.6, time: 0.5, shape: 0, pan: 0 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'time', name: 'One round', beats: true }] },
  { id: 'gate', name: 'Gate', fx: 'studio_pulse', about: 'Chops the sound in time with the song', scale: ['time'], sync: true, a: { mix: 0.9, time: 0.5, shape: 1, pan: 0 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'time', name: 'One round', beats: true }] },
  { id: 'autopan', name: 'Auto-pan', fx: 'studio_pulse', about: 'Wanders from side to side in time', scale: ['time'], sync: true, a: { mix: 0.6, time: 4, shape: 0, pan: 1 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'time', name: 'One round', beats: true }] },
  { id: 'bitcrusher', name: 'Bit crusher', fx: 'studio_crush', about: 'Old computer sound', a: { bits: 7, rate: 11000, mix: 1 }, knobs: [{ k: 'bits', name: 'Amount', lo: 14, hi: 3, ...pc }, { k: 'rate', name: 'Sample rate', lo: 1500, hi: 40000, ...hz }, { k: 'mix', name: 'Mix', lo: 0, hi: 1, ...pc }] },
  { id: 'width', name: 'Width', fx: 'studio_wide', about: 'Wider or narrower; safe on one loudspeaker', a: { mix: 0.5 }, knobs: [{ k: 'mix', name: 'Amount', lo: -1, hi: 1, unit: '±' }] },
  { id: 'shape', name: 'Sound knobs', fx: 'studio_shape', about: 'Brighter, dirtier, wider: the knobs of the Sound Finder', a: { bright: 0.4, dirt: 0, wide: 0, hz: 1200, mix: 1 }, knobs: [{ k: 'bright', name: 'Brighter', lo: -1, hi: 1, unit: '±' }, { k: 'dirt', name: 'Dirtier', lo: 0, hi: 1, ...pc }, { k: 'wide', name: 'Wider', lo: -1, hi: 1, unit: '±' }] },
  { id: 'autotune', name: 'Auto-tune', fx: 'studio_tune', about: 'Pulls a single voice to the nearest note', a: { mix: 1, speed: 0.03, keys: 0 }, knobs: [{ k: 'mix', name: 'Amount', lo: 0, hi: 1, ...pc }, { k: 'speed', name: 'Speed', choices: [['Hard', 0.003], ['Fast', 0.03], ['Natural', 0.12]] }, { k: 'keys', name: 'Notes', choices: [["The song's key", 0], ['All twelve', 4095]] }] },
  { id: 'limiter', name: 'Limiter', fx: 'studio_limit', about: 'Louder, but never over the top', a: { push: 4, top: 9.5, mix: 1 }, knobs: [{ k: 'push', name: 'Push', lo: 0, hi: 15, unit: 'dB' }, { k: 'top', name: 'Ceiling', lo: -8, hi: 10.4, unit: 'out' }] },
  { id: 'final', name: 'Final limiter', fx: 'studio_end', whole: true, about: 'Always the very last of the whole mix, wherever it stands here', a: { push: 4, top: -1.5 }, knobs: [{ k: 'push', name: 'Push', lo: -12, hi: 20, unit: 'dB' }, { k: 'top', name: 'Ceiling', lo: -12, hi: -0.5, unit: 'dB' }] },
];
/** a number as people type it ("-4.5", "1.2k", "180 Hz", "30 % darker"), within the range of the knob; null: not a number */
export function typed(n, text) {
  const s = String(text).replace(/[−–]/g, '-').replace(',', '.'), m = /-?\d*\.?\d+/.exec(s); if (!m) return null; let v = +m[0]; const lo = Math.min(n.lo, n.hi), hi = Math.max(n.lo, n.hi);
  if (n.unit === '%') return valueAt(n, v / 100); if (n.unit === '±') v = v / 100 * (/dark|narrow/.test(s) ? -1 : 1); else if (n.unit === 'out') v += 10.46; else if (n.unit === 's') v /= 1000; else if (n.unit === 'Hz' && /\dk|\d k/i.test(s)) v *= 1000; return clamp(v, lo, hi);
}
const byId = new Map(EFFECTS.map(e => [e.id, e])), ALSO = { echo: 'delay', pingpong: 'delay', drive: 'distortion', overdrive: 'distortion', saturation: 'distortion', fuzz: 'distortion', crusher: 'bitcrusher', bitcrush: 'bitcrusher', lofi: 'bitcrusher', filter: 'lowpass', lowpassfilter: 'lowpass', highpassfilter: 'highpass', lpf: 'lowpass', hpf: 'highpass', filtersweep: 'sweep', wah: 'sweep', pan: 'autopan', panner: 'autopan', slicer: 'gate', trancegate: 'gate', stutter: 'gate', widener: 'width', widening: 'width', stereowidth: 'width', stereo: 'width', pitchcorrection: 'autotune', tune: 'autotune', hall: 'reverb', room: 'reverb', limit: 'limiter', maximizer: 'limiter' };
export const effectNamed = s => { const w = String(s).toLowerCase().replace(/[^a-z]+/g, ''); return byId.get(w) || byId.get(ALSO[w]) || null; };
/** several share one engine effect and differ in a fixed argument; null: a tool brought one that is not in this list */
export const effectOf = u => EFFECTS.find(e => e.fx === u.fx && Object.entries(e.a).every(([k, v]) => e.knobs.some(n => n.k === k) || (u.a[k] ?? v) === v)) || null;

export const lengths = p => isCompound(p) ? [['1/16', 1 / 6], ['1/8', 1 / 3], ['1/4', 2 / 3], ['1/4 dotted', 1], ['1 bar', p.bar], ['2 bars', 2 * p.bar]]
  : [['1/32', 0.125], ['1/16', 0.25], ['1/8 triplet', 1 / 3], ['1/8', 0.5], ['1/8 dotted', 0.75], ['1/4', 1], ['1/4 dotted', 1.5], ['1/2', 2], ...(p.bar > 2 ? [['1 bar', p.bar]] : []), ['2 bars', 2 * p.bar]];
const nearest = (l, v) => l.reduce((a, b) => Math.abs(Math.log(b[1] / v)) < Math.abs(Math.log(a[1] / v)) ? b : a);
export const steps = (n, p) => n.beats ? lengths(p).filter(([, b]) => b * 60 / p.bpm <= (n.most || 99)) : n.choices || null;
export const share = (n, v) => clamp(n.curve === 'log' ? Math.log(v / n.lo) / Math.log(n.hi / n.lo) : (v - n.lo) / (n.hi - n.lo), 0, 1);
export const valueAt = (n, x) => { const v = n.curve === 'log' ? n.lo * (n.hi / n.lo) ** clamp(x, 0, 1) : n.lo + (n.hi - n.lo) * clamp(x, 0, 1); return Math.abs(v) >= 100 ? Math.round(v) : M3(v); };
export const herz = v => v >= 1000 ? `${(v / 1000).toFixed(v >= 9950 ? 0 : 1)} kHz` : `${v < 10 ? Math.round(v * 100) / 100 : Math.round(v)} Hz`;
export const decibels = (v, plus = true) => v < 1e-4 ? '−∞ dB' : signedDb(20 * Math.log10(v), plus);
export const signedDb = (d, plus = true) => { const r = Math.round(d * 10) / 10; return `${r < 0 ? '−' : r > 0 && plus ? '+' : ''}${Math.abs(r).toFixed(1)} dB`; };
export function reading(n, v, p) {
  const l = steps(n, p); if (n.beats) { const e = nearest(lengths(p), v); return Math.abs(e[1] - v) < 0.01 ? e[0] : `${M3(v)} beats`; } if (l) return l.reduce((a, b) => Math.abs(b[1] - v) < Math.abs(a[1] - v) ? b : a)[0];
  if (n.unit === '±') return v ? `${Math.round(Math.abs(v) * 100)} % ${n.k === 'bright' ? v < 0 ? 'darker' : 'brighter' : v < 0 ? 'narrower' : 'wider'}` : 'as it is'; if (n.unit === 'Hz') return herz(v); if (n.unit === 'dB') return signedDb(v, false); if (n.unit === 'out') return signedDb(v - 10.46, false); if (n.unit === 's') return `${Math.round(v * 1000)} ms`; return `${Math.round(share(n, v) * 100)} %`;
}

export const channelOf = (p, id) => id === MIX ? p.mix || {} : p.tracks.find(t => t.id === id) || groupOf(p, id);
const bare = o => { const out = {}; for (const k in o) if (o[k] !== undefined && o[k] !== null) out[k] = o[k]; return out; }, empty = o => !o || !Object.keys(o).length;
export function setChannel(p, id, patch) {
  if (patch.duck && !patch.duck.by) { const { duck, ...rest } = patch; patch = rest; }   // a song with a "make room" for nobody cannot be opened again
  if (('rack' in patch || ('duck' in patch && !patch.duck)) && (channelOf(p, id)?.lines || channelOf(p, id)?.moves)) { const { rack } = patch, duck = 'duck' in patch && !patch.duck; p = still(p, id, k => { const fx = /^fx(\d+)\./.exec(k); return fx && 'rack' in patch ? !rack?.some(u => u.i === +fx[1] && u.fx === slotsOf(p, id).find(o => o.i === u.i)?.fx) : duck && k.startsWith('duck.'); }); }   // the number of an effect is given out again
  if (patch.lines?.send || patch.moves?.send) p = withRoom(p); const next = c => bare({ ...c, ...patch, ...('strip' in patch ? { strip: empty(bare(patch.strip || {})) ? undefined : bare(patch.strip) } : {}), ...('rack' in patch ? { rack: patch.rack?.length ? patch.rack : undefined } : {}) });
  if (id !== MIX && groupOf(p, id)) return { ...p, groups: p.groups.map(g => g.id === id ? next(g) : g) };
  if (id !== MIX) return { ...p, tracks: p.tracks.map(t => t.id === id ? next(t) : t) }; const mix = next(p.mix || {}), { mix: _, ...rest } = p; return empty(mix) ? rest : { ...rest, mix };
}
/** the shared reverb needs its synth, also when nothing but a curve sends into it */
export const withRoom = p => p.scale?.fx_studio_reverb ? p : { ...p, scale: { fx_studio_reverb: [], ...p.scale } };
export const setStrip = (p, id, patch) => { const gone = Object.keys(patch).filter(k => patch[k] === undefined).map(k => k === 'comp' || k === 'drive' ? k : `eq.${k}`), q = setChannel(p, id, { strip: { ...channelOf(p, id).strip, ...patch } }); return gone.length ? still(q, id, key => gone.some(g => key === g || key.startsWith(`${g}.`))) : q; };
export function still(p, id, fits) { const o = channelOf(p, id), cut = l => { if (!l) return l; const left = Object.entries(l).filter(([k]) => !fits(k)); return left.length === Object.keys(l).length ? l : left.length ? Object.fromEntries(left) : undefined; }, lines = cut(o?.lines), moves = cut(o?.moves); return lines === o?.lines && moves === o?.moves ? p : setChannel(p, id, { lines, moves }); }
const setRack = (p, id, fn) => setChannel(p, id, { rack: fn(channelOf(p, id).rack || []) });
export const slotsOf = (p, id) => channelOf(p, id)?.rack || [];
export function addEffect(p, id, e, a = {}) {
  if (slotsOf(p, id).length >= FULL || e.whole && (id !== MIX || slotsOf(p, id).some(u => u.fx === e.fx))) return [p];
  const i = slotsOf(p, id).reduce((m, u) => Math.max(m, u.i), -1) + 1, now = { ...e.a, ...a }; for (const n of e.knobs) if (n.beats) now[n.k] = nearest(steps(n, p), now[n.k])[1];
  const q = { ...p, scale: { ...p.scale, [`fx_${e.fx}`]: e.scale || [] } }; return [setRack(q, id, l => [...l, { i, fx: e.fx, a: now }]), i];
}
/** the room all instruments can share: they send into it behind their channel, it plays into the whole mix */
export const ROOM = { size: 0.55, dark: 0.4, pre: 0.02 };
// Sonic Pi's own effects mix fully unless told otherwise, its reverbs at 0.4
const fully = u => /^g?verb|reverb$/.test(u.fx) ? 0.4 : 1, builtList = (p, id) => (id === MIX ? p.master : channelOf(p, id)?.fx) || [];
/** the effects a sound was made with, one entry for each kind: {fx, v: how much of it is heard, timed: only at some places of the song, parts: some of it is} */
export const builtIn = (p, id) => { const out = new Map(); for (const u of builtList(p, id)) if (u.fx !== 'level') { const o = out.get(u.fx) || { fx: u.fx, v: 0, timed: true, parts: false }; o.v = Math.max(o.v, mixOf(u)); o.timed &&= Boolean(u.on); o.parts ||= Boolean(u.on); out.set(u.fx, o); } return [...out.values()]; };
export const mixOf = u => u.a.mix ?? fully(u);
export function turnedBuilt(list, fx, v) { const now = Math.max(0, ...list.filter(u => u.fx === fx).map(mixOf)); return list.map(u => u.fx === fx ? { ...u, a: { ...u.a, mix: M3(clamp(now > 0.001 ? mixOf(u) * v / now : v, 0, 1)) } } : u); }
export function setBuilt(p, id, fx, v) { const l = turnedBuilt(builtList(p, id), fx, v); return id === MIX ? { ...p, master: l } : setChannel(p, id, { fx: l }); }
/** without equalizer, compressor, effects and "make room"; the whole mix: all channels */
export const plain = (p, id) => { const off = (q, k) => still(setChannel(bareChannel(q, k), k, { duck: undefined, send: undefined }), k, x => x === 'send'); return id === MIX ? [...p.tracks, ...p.groups || []].reduce((q, t) => off(q, t.id), bareChannel(p, MIX)) : off(p, id); };
/** equalizer, compressor and effects away, with all that moved them */
export const bareChannel = (p, id) => still(setChannel(p, id, { strip: undefined, rack: undefined }), id, k => /^(eq|comp|drive|fx\d+)(\.|$)/.test(k));
/** how much of a channel goes into the room that all share, 0..1 */
export const setSend = (p, id, v) => { const q = setChannel(p, id, { send: v > 0.004 ? M3(Math.min(v, 1)) : undefined }); return v > 0.004 ? withRoom(q) : q; };
export const setRoom = (p, patch) => setChannel(p, MIX, { room: { ...p.mix?.room, ...patch } });
export const settingsOf = (p, id) => { const { strip, rack } = channelOf(p, id) || {}; return { strip, rack }; };
export const setEffect = (p, id, i, a) => setRack(p, id, l => l.map(u => u.i === i ? { ...u, a: { ...u.a, ...a } } : u));
export const switchEffect = (p, id, i, on) => setRack(p, id, l => l.map(u => { if (u.i !== i) return u; const { off, ...rest } = u; return on ? rest : { ...rest, off: 1 }; }));
export const removeEffect = (p, id, i) => setRack(p, id, l => l.filter(u => u.i !== i));
export const moveEffect = (p, id, i, by) => setRack(p, id, l => { const k = l.findIndex(u => u.i === i), to = clamp(k + by, 0, l.length - 1), out = [...l]; if (k < 0) return l; out.splice(to, 0, ...out.splice(k, 1)); return out; });
export const amountOf = (e, u) => Math.round(share(e.knobs[0], u.a[e.knobs[0].k] ?? e.a[e.knobs[0].k]) * 100);

export const squeeze = a => a > 0.004 ? [Math.round((-6 - 18 * a) * 10) / 10, M3(1.5 + 4.5 * a), 10, 120, Math.round(80 * a) / 10] : undefined;
export const squeezed = c => c ? clamp((-6 - c[0]) / 18, 0, 1) : 0;

/** has to match the filters in studio_strip.py: mixer-effects.cjs compares them */
export function toneAt(s = {}, f, rate = 44100) {
  const w = 2 * Math.PI * f / rate, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w); let db = 0;
  const add = ([b0, b1, b2, a0, a1, a2]) => { const nr = b0 + b1 * c1 + b2 * c2, ni = b1 * s1 + b2 * s2, dr = a0 + a1 * c1 + a2 * c2, di = a1 * s1 + a2 * s2; db += 10 * Math.log10(Math.max((nr * nr + ni * ni) / (dr * dr + di * di), 1e-12)); };
  const at = hz => { const x = 2 * Math.PI * Math.min(hz, rate * 0.49) / rate; return [Math.cos(x), Math.sin(x)]; };
  const pass = (hz, rq, high) => { const [c, n] = at(hz), al = n * 0.5 * rq, k = high ? 1 + c : 1 - c; add([k / 2, high ? -k : k, k / 2, 1 + al, -2 * c, 1 - al]); };
  const bell = ([hz, d, q = 1]) => { const [c, n] = at(hz), A = 10 ** (d / 40), al = n * 0.5 / Math.max(q, 0.1); add([1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]); };
  const shelf = ([hz, d], high) => { const [c, n] = at(hz), A = 10 ** (d / 40), al = 2 * Math.sqrt(A) * n * 0.5 * Math.SQRT2, h = high ? -1 : 1; add([A * (A + 1 - h * (A - 1) * c + al), h * 2 * A * (A - 1 - h * (A + 1) * c), A * (A + 1 - h * (A - 1) * c - al), A + 1 + h * (A - 1) * c + al, -h * 2 * (A - 1 + h * (A + 1) * c), A + 1 + h * (A - 1) * c - al]); };
  if (s.hp > 15) { pass(clamp(s.hp, 15, 18000), 0.7654, true); pass(clamp(s.hp, 15, 18000), 1.8478, true); } if (s.lp > 15) pass(clamp(s.lp, 60, 19000), 1.4142, false);
  if (s.low) shelf(s.low, false); if (s.a) bell(s.a); if (s.b) bell(s.b); if (s.high) shelf(s.high, true); return db;
}
