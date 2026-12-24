import { index } from '../model.js';
import { groupOf, membersOf } from './groups.js';
import { compile } from '../compile.js';
import { spectrum } from '../dsp.js';
import { measure } from '../export/loudness.js';
import { bareChannel, MIX, addEffect, channelOf, effectNamed, setChannel } from './effects.js';

const clamp = (x, a, b) => Math.min(Math.max(x, a), b), r1 = x => Math.round(x * 10) / 10, dB = p => 10 * Math.log10(Math.max(p, 1e-14));
const VOICE = ['vocal', 'backing'], DRUMS = ['drums', 'perc'], LOW = ['bass'], MUSIC = ['keys', 'pad', 'chords', 'lead', 'guitar', 'strings', 'fx'];
/** what an ordinary instrument of the kind is like: used where nothing could be measured. Bands in dB against the whole sound */
const USUAL = { lowest: 80, tallest: 100, body: -4, middle: -6, clear: -14, air: -24, level: -20 };

// how far a band has to go to be `want` dB against the whole sound: never the whole way, since it is a starting point
const toward = (h, band, want, lo, hi) => r1(clamp((want - h[band]) * 0.6, lo, hi));
const press = (h, depth, ratio, attack = 10, release = 120) => [r1(clamp(h.level + 4 - depth, -48, -1)), ratio, attack, release, 0];
const clean = (h, most) => Math.round(clamp(h.lowest * 0.5, 25, most));

/** about: what one hears; roles: whom it is offered to first (none: everybody); level: dB against before; make(h): the strip and the effects for a sound that measures h */
export const NAMES = [
  { id: 'warm vocal', name: 'Warm vocal', about: 'Full and close, no sharpness', roles: VOICE, make: h => ({ strip: { hp: clean(h, 120), low: [240, toward(h, 'body', -2, 1, 5)], high: [6500, toward(h, 'clear', -20, -5, -1)], comp: press(h, 6, 3, 1) }, rack: [['reverb', { mix: 0.12, size: 0.3, dark: 0.6 }]] }) },
  { id: 'clear vocal', name: 'Clear vocal', about: 'Every word in front of the music', roles: VOICE, make: h => ({ strip: { hp: clean(h, 160), a: [350, toward(h, 'body', -7, -5, -1), 1], b: [3200, toward(h, 'clear', -9, 1.5, 6), 0.8], high: [9000, toward(h, 'air', -18, 1, 5)], comp: press(h, 7, 4, 1, 90) }, rack: [['reverb', { mix: 0.1, size: 0.2, dark: 0.3 }]] }) },
  { id: 'dreamy vocal', name: 'Dreamy vocal', about: 'Floats in a long room with echoes', roles: VOICE, make: h => ({ strip: { hp: clean(h, 160), high: [8000, toward(h, 'air', -20, 0, 4)], comp: press(h, 6, 3, 1) }, rack: [['delay', { mix: 0.22, time: 0.75, feedback: 0.4, tone: 3500 }], ['reverb', { mix: 0.38, size: 0.75, dark: 0.45, pre: 0.04 }]] }) },
  { id: 'tuned vocal', name: 'Tuned vocal', about: 'Hard auto-tune, close and dry', roles: VOICE, make: h => ({ strip: { hp: clean(h, 160), b: [3500, toward(h, 'clear', -10, 1, 5), 0.8], comp: press(h, 8, 4, 1, 80) }, rack: [['autotune', { mix: 1, speed: 0.003 }], ['delay', { mix: 0.12, time: 0.5, feedback: 0.25 }]] }) },
  { id: 'radio voice', name: 'Radio voice', about: 'Deep, dense and right at the microphone', roles: VOICE, make: h => ({ strip: { hp: clean(h, 90), low: [180, toward(h, 'body', -1, 2, 6)], b: [4000, toward(h, 'clear', -12, 1, 4), 0.8], comp: press(h, 10, 5, 1, 70) }, rack: [] }) },
  { id: 'tight kick', name: 'Tight kick', about: 'A short, dry thump with nothing around it', roles: DRUMS, make: h => ({ strip: { hp: 30, a: [Math.round(clamp(h.tallest, 45, 110)), 3, 1.4], b: [320, toward(h, 'body', -9, -6, -2), 0.9], comp: press(h, 4, 4, 18, 60) }, rack: [] }) },
  { id: 'punchy drums', name: 'Punchy drums', about: 'Hits come out, the rest steps back', roles: DRUMS, make: h => ({ strip: { hp: 28, low: [90, 2], a: [400, toward(h, 'middle', -9, -4, -1), 0.8], high: [7000, toward(h, 'air', -13, 1, 4)], comp: press(h, 5, 4, 25, 80) }, rack: [] }) },
  { id: 'big room drums', name: 'Big room drums', about: 'Played in a hall', roles: DRUMS, make: h => ({ strip: { hp: 30, comp: press(h, 4, 3, 20, 120) }, rack: [['reverb', { mix: 0.3, size: 0.5, dark: 0.35, pre: 0.02 }]] }) },
  { id: 'dusty drums', name: 'Dusty drums', about: 'From an old sampler', roles: DRUMS, make: h => ({ strip: { hp: 45, high: [6000, toward(h, 'air', -24, -7, -2)], comp: press(h, 7, 4, 15, 100) }, rack: [['bitcrusher', { bits: 9, rate: 15000, mix: 0.6 }], ['distortion', { amount: 0.18, tone: 6000 }]] }) },
  { id: 'round bass', name: 'Round bass', about: 'Deep and even, no click', roles: LOW, make: h => ({ strip: { hp: 28, low: [110, 2.5], a: [300, toward(h, 'body', -8, -4, -1), 0.9], high: [2500, -5], comp: press(h, 6, 4, 20, 150) }, rack: [] }) },
  { id: 'growling bass', name: 'Growling bass', about: 'Rough enough for a small speaker', roles: LOW, make: h => ({ strip: { hp: 30, b: [900, toward(h, 'middle', -10, 1, 5), 0.9], comp: press(h, 7, 4, 12, 100) }, rack: [['distortion', { amount: 0.45, hard: 0.35, tone: 3500, mix: 0.6 }]] }) },
  { id: 'wide and soft', name: 'Wide and soft', about: 'Lies behind the others, on both sides', roles: MUSIC, level: -1.5, make: h => ({ strip: { hp: clean(h, 180), b: [2500, toward(h, 'clear', -18, -5, -1), 0.7] }, rack: [['chorus', { mix: 0.4, rate: 0.4, depth: 0.5 }], ['width', { mix: 0.5 }], ['reverb', { mix: 0.25, size: 0.55 }]] }) },
  { id: 'sparkling', name: 'Sparkling', about: 'Light on top, out of the way below', roles: MUSIC, make: h => ({ strip: { hp: clean(h, 220), a: [350, toward(h, 'body', -8, -4, -1), 0.8], high: [6000, toward(h, 'air', -14, 2, 6)] }, rack: [['chorus', { mix: 0.25, rate: 0.7, depth: 0.35 }]] }) },
  { id: 'lo-fi', name: 'Lo-fi', about: 'A worn tape late at night', roles: MUSIC, make: h => ({ strip: { hp: 90, high: [5000, toward(h, 'air', -30, -8, -3)], comp: press(h, 5, 3) }, rack: [['distortion', { amount: 0.22, tone: 5000 }], ['chorus', { mix: 0.35, rate: 0.9, depth: 0.55 }], ['bitcrusher', { bits: 11, rate: 14000, mix: 0.4 }]] }) },
  { id: 'far away', name: 'Far away', about: 'At the other end of the room', level: -5, make: h => ({ strip: { hp: Math.round(clamp(h.lowest * 1.3, 60, 260)), high: [3500, toward(h, 'clear', -24, -9, -4)] }, rack: [['reverb', { mix: 0.65, size: 0.6, dark: 0.6, pre: 0.002 }]] }) },
  { id: 'up front', name: 'Up front', about: 'Dry, even and near', level: 1.5, make: h => ({ strip: { hp: clean(h, 120), b: [2800, toward(h, 'clear', -10, 1, 4), 0.8], comp: press(h, 7, 4, 2, 90) }, rack: [] }) },
  { id: 'under water', name: 'Under water', about: 'Dull and swaying', make: () => ({ strip: {}, rack: [['lowpass', { hz: 520, res: 0.35 }], ['chorus', { mix: 0.5, rate: 0.35, depth: 0.7 }]] }) },
  { id: 'old radio', name: 'Old radio', about: 'Small, narrow and rough', make: () => ({ strip: { hp: 420, lp: 3200, a: [1400, 4, 1] }, rack: [['distortion', { amount: 0.4, hard: 0.3, tone: 3500 }], ['width', { mix: -1 }]] }) },
  { id: 'glue', name: 'Held together', about: 'The whole song moves as one', roles: [MIX], make: h => ({ strip: { comp: press(h, 2, 2, 30, 200) }, rack: [] }) },
  { id: 'warm tape', name: 'Warm tape', about: 'A little rounder and softer on top', roles: [MIX], make: h => ({ strip: { low: [120, 1], high: [9000, toward(h, 'air', -24, -2.5, -0.5)], comp: press(h, 2, 2, 25, 180) }, rack: [['distortion', { amount: 0.1, tone: 12000, mix: 0.5 }]] }) },
  { id: 'open and bright', name: 'Open and bright', about: 'More air, less mud', roles: [MIX], make: h => ({ strip: { a: [320, toward(h, 'body', -10, -2, -0.5), 0.8], high: [8000, toward(h, 'air', -15, 0.5, 3)] }, rack: [['width', { mix: 0.25 }]] }) },
];
export const nameOf = s => { const w = String(s).toLowerCase().replace(/[^a-z]+/g, ''); return NAMES.find(n => n.id.replace(/[^a-z]+/g, '') === w || n.name.toLowerCase().replace(/[^a-z]+/g, '') === w) || null; };
const like = (role, kind) => [VOICE, DRUMS, LOW, MUSIC].find(l => l.includes(role)) === [VOICE, DRUMS, LOW, MUSIC].find(l => l.includes(kind));
export function offered(p, id) { const lot = membersOf(p, id), roles = [...new Set(lot.map(t => t.role))], role = id === MIX ? MIX : lot.length ? ['vocal', 'drums', 'bass', 'keys'].find(k => roles.every(r => like(r, k))) : p.tracks.find(t => t.id === id)?.role, own = NAMES.filter(n => n.roles?.includes(role)); return id === MIX ? [own, NAMES.filter(n => ['old radio', 'under water'].includes(n.id))] : [own.length ? own : NAMES.filter(n => n.roles === MUSIC), NAMES.filter(n => !n.roles)]; }

// By content, not by object: an instrument that a list of operations brings along is made anew every time the list is applied.
const heard = new Map(), soundOf = (p, id) => { const g = id !== MIX && groupOf(p, id), voices = g ? membersOf(p, id).map(t => t.voices) : channelOf(p, id)?.voices; return id === MIX ? p.clips.map(c => `${c.id} ${c.p} ${c.t} ${c.len} ${c.g ?? 1} ${c.mute ? 1 : 0}`).join() : voices ? JSON.stringify([id, voices]) : null; };
const keep = (key, id, f) => { heard.set(key, (heard.get(key) || new Map()).set(id, f)); if (heard.size > 80) heard.delete(heard.keys().next().value); };
/** listens to every channel that a list of operations gives a ready setting to, so that apply(), which cannot wait, knows how it sounds */
export async function hearFirst(p, wanted, render, signal) { for (const { id, n } of wanted) { const key = soundOf(p, id); if (!key || heard.get(key)?.has(n.id)) continue; try { const f = await fitted(p, id, n, render, signal); if (f) keep(key, n.id, f); } catch (e) { if (e.name === 'AbortError') return; } } }
/** a compressor set for a sound of the usual level makes most instruments 6 to 13 dB softer: without a measurement there is none */
export function named(p, id, n, h, more) {
  const known = !h && heard.get(soundOf(p, id))?.get(n.id); if (known) { h = known.h; more = known.more; } more ??= n.level || 0; const { strip, rack } = n.make(h || USUAL); if (!h) delete strip.comp; const comp = strip.comp || (Math.abs(more) > 0.05 ? [0, 1, 10, 100, 0] : null); if (comp) strip.comp = [...comp.slice(0, 4), r1(clamp(comp[4] + more, -24, 24))];
  let q = setChannel(bareChannel(p, id), id, { strip }); for (const [fx, a] of rack) [q] = addEffect(q, id, effectNamed(fx), a); return q;
}

export function traits([l, r], rate = 44100) {
  const n = 8192, x = l.map((v, i) => (v + r[i]) / 2), s = spectrum(x, { n }), w = rate / n, all = s.reduce((a, b) => a + b, 0), band = (a, b) => { let e = 0; for (let k = Math.ceil(a / w); k < b / w; k++) e += s[k]; return dB(e / Math.max(all, 1e-14)); }; let k = 2, sum = 0, top = 2; while (k < s.length && (sum += s[k]) < all * 0.02) k++; for (let i = 2; i < 2000 / w; i++) if (s[i] > s[top]) top = i;
  const step = Math.round(rate * 0.05), loud = []; for (let a = 0; a + step <= l.length; a += step) { let e = 0; for (let i = a; i < a + step; i++) e += Math.max(l[i] * l[i], r[i] * r[i]); loud.push(e / step); } loud.sort((a, b) => b - a);
  return all < 1e-9 ? null : { lowest: k * w, tallest: top * w, body: band(150, 500), middle: band(300, 1500), clear: band(2000, 6000), air: band(6000, 16000), level: dB(loud[Math.floor(loud.length * 0.1)] || 0) };
}
export function busiest(p, id) {
  const lot = new Set(membersOf(p, id).map(t => t.id));
  const count = new Map(); for (const n of compile(p).notes) if (id === MIX || n.track === id || lot.has(n.track)) { const b = Math.floor((n.on ?? n.t) / p.bar + 1e-6); count.set(b, (count.get(b) || 0) + 1); } let best = 0, at = 0; for (const b of count.keys()) { const c = [0, 1, 2, 3].reduce((s, i) => s + (count.get(b + i) || 0), 0); if (c > best) { best = c; at = b; } } return best ? [at * p.bar, Math.min((at + 4) * p.bar, Math.ceil(p.length / p.bar) * p.bar)] : null;
}
// heard with the fader up and without fades, since the compressor comes before both
export async function fitted(p, id, n, render, signal) {
  if (groupOf(p, id)) return fittedLot(p, id, n, render, signal);
  const alone = q => ({ ...q, mix: id === MIX ? { ...q.mix, vol: 1, lines: undefined } : q.mix, tracks: q.tracks.map(t => { const { mute, solo, lines, group, ...rest } = t; return id === MIX ? t : t.id === id ? { ...rest, vol: 1 } : rest; }), clips: id === MIX ? q.clips : q.clips.filter(c => index(q).pats.get(c.p).track === id).map(({ fi, fo, fa, fz, ...c }) => c) }), plain = alone(p), span = busiest(plain, id); if (!span) return null;
  const hear = async q => { const r = await render(q, { from: span[0], to: span[1], tracks: id === MIX ? [] : [id], tail: 0.3, signal }), x = id === MIX ? r.mix : r.tracks[id]; return id === MIX ? x.map(c => c.map(v => v / 0.3)) : x; }, before = await hear(setChannel(plain, id, { strip: undefined, rack: undefined })), h = traits(before); if (!h) return null;
  const goal = measure(before, 44100).lufs, want = n.level || 0, first = measure(await hear(named(plain, id, n, h, 0)), 44100).lufs, more = Number.isFinite(goal) && Number.isFinite(first) ? r1(clamp(goal + want - first, -18, 18)) : want; return { h, more, put: q => named(q, id, n, h, more) };
}
// a group is heard as a small song of its instruments alone, since it has no sound of its own before it has effects
async function fittedLot(p, id, n, render, signal) {
  const ids = new Set(membersOf(p, id).map(t => t.id)), only = { ...p, master: [], mix: undefined, tracks: p.tracks.map(({ mute, solo, send, lines, ...t }) => t), clips: p.clips.filter(c => ids.has(index(p).pats.get(c.p).track)).map(({ fi, fo, fa, fz, ...c }) => c) }, bare = setChannel(only, id, { strip: undefined, rack: undefined, vol: undefined }), span = busiest(bare, id); if (!span) return null;
  const hear = async q => (await render(q, { from: span[0], to: span[1], tracks: [], tail: 0.3, signal })).mix.map(c => c.map(v => v / 0.3)), before = await hear(bare), h = traits(before); if (!h) return null;
  const goal = measure(before, 44100).lufs, want = n.level || 0, first = measure(await hear(named(bare, id, n, h, 0)), 44100).lufs, more = Number.isFinite(goal) && Number.isFinite(first) ? r1(clamp(goal + want - first, -18, 18)) : want; return { h, more, put: q => named(q, id, n, h, more) };
}
