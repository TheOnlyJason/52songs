import { prepare, trackOf } from './model.js';
import { compile } from './compile.js';

/*
 * What a link gives away: studio/README.md, "A link gives one song".
 * Whoever may read shared/ may also list it, so the name and the content of a copy come from bytes that stand in the link alone. Not from the song's id: that is a time, and can be tried out
 */
const enc = new TextEncoder(), keys = new Map(), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
/** letters and digits only: no messenger cuts them off or makes something else of them */
export const newKey = () => hex(crypto.getRandomValues(new Uint8Array(16))), addressOf = key => `#link-${key}`, keyIn = hash => /^#link-([0-9a-f]{32})$/i.exec(hash)?.[1].toLowerCase() || null;
const lock = secret => { if (!keys.has(secret)) keys.set(secret, (async () => {
  const from = await crypto.subtle.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode('52songs shared') }, from, 384));
  return { path: `shared/${hex(bits.slice(0, 16))}`, key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
})()); return keys.get(secret); };
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const text = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); }, raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const pathOf = async secret => (await lock(secret)).path;
export async function sealed(secret, what) {
  const { key } = await lock(secret), iv = crypto.getRandomValues(new Uint8Array(12)), small = await through(enc.encode(JSON.stringify(what)), new CompressionStream('gzip')), box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, small)); return { v: 1, iv: text(iv), box: text(box) };
}
export async function opened(secret, d) { const { key } = await lock(secret); return JSON.parse(new TextDecoder().decode(await through(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(d.iv) }, key, raw(d.box))), new DecompressionStream('gzip')))); }

const without = (o, ...names) => { const c = { ...o }; for (const k of names) delete c[k]; return c; };
const own = s => s?.src?.startsWith('own:'), SONG = ['format', 'week', 'title', 'genre', 'bpm', 'key', 'meter', 'bar', 'length', 'src', 'master', 'samples', 'scale', 'sections', 'tracks', 'patterns', 'clips', 'groups', 'mix', 'swing', 'feel', 'times'], SAID = ['kinds', 'parts', 'chords', 'key'], pick = (o, names) => Object.fromEntries(names.filter(k => o?.[k] !== undefined).map(k => [k, o[k]]));
/** a recording, its instrument and even the instrument's id are called like the file they came from: here they are not */
function nameless(p) {
  const taken = new Set(p.tracks.map(t => t.id)), now = new Map(); let k = 0; for (const t of p.tracks) if (t.kind === 'audio') { let id; do id = `sound${++k}`; while (taken.has(id)); now.set(t.id, id); }
  const to = id => now.get(id) ?? id, moved = o => o?.moves ? { ...o, moves: Object.fromEntries(Object.entries(o.moves).map(([q, m]) => [q, { ...m, ...(m.of ? { of: to(m.of) } : {}), ...(m.also ? { also: m.also.map(to) } : {}) }])) } : o;
  return prepare({ ...p, patterns: p.patterns.map(q => now.has(q.track) ? { ...q, track: to(q.track), name: 'Recording' } : q), ...(p.times ? { times: p.times.map(e => e.track ? { ...e, track: to(e.track) } : e) } : {}), ...(p.groups ? { groups: p.groups.map(moved) } : {}), ...(p.mix ? { mix: moved(p.mix) } : {}), ...(p.brain?.parts ? { brain: { ...p.brain, parts: Object.fromEntries(Object.entries(p.brain.parts).map(([id, v]) => [to(id), v])) } } : {}),
    tracks: p.tracks.map(moved).map(t => ({ ...t, id: to(t.id), ...(now.has(t.id) ? { name: /^(vocal|backing)$/.test(t.role) ? 'Voice' : 'Recording' } : {}), ...(t.hand ? { hand: { ...t.hand, of: to(t.hand.of) } } : {}), ...(t.duck ? { duck: { ...t.duck, by: to(t.duck.by), ...(t.duck.also ? { also: t.duck.also.map(to) } : {}) } } : {}) })) });
}
/** the song with nothing in it that is not the song: a list of what may go, so that a field somebody adds later stays at home until it is put on it */
export function bare(song) {
  const audio = c => trackOf(song, c.id).kind === 'audio', clips = song.clips.filter(c => !(audio(c) && (c.mute || trackOf(song, c.id).mute))).map(c => without(c, 'h', 'tk')), used = new Set(clips.map(c => c.p)), patterns = song.patterns.filter(q => used.has(q.id)).map(q => without(q, 'by')), plays = new Set(patterns.map(q => q.track));
  const rest = song.tracks.filter(t => t.kind !== 'audio' || plays.has(t.id)), named = JSON.stringify([rest.map(t => [t.duck, t.moves, t.hand]), song.groups, song.mix]), tracks = song.tracks.filter(t => rest.includes(t) || named.includes(JSON.stringify(t.id)));
  const wanted = new Set(tracks.flatMap(t => t.voices.flatMap(v => [...v.layers, ...v.raw || []].map(l => l.y))).filter(y => y[0] === '*').map(y => y.slice(1))), samples = Object.fromEntries(Object.entries(song.samples).filter(([k, s]) => !own(s) || wanted.has(k)).map(([k, s]) => [k, own(s) ? without(s, 'name', 'of', 'beneath') : s]));
  const brain = pick(song.brain, SAID), tr = new Set(tracks.map(t => t.id)); return nameless({ ...pick(song, SONG), clips, patterns, tracks, samples, ...(song.times ? { times: song.times.filter(e => !e.track || tr.has(e.track)) } : {}), ...(Object.keys(brain).length ? { brain } : {}) });
}
const SPARE = 0.05, LEAST = 0.3;
/** Map src -> {dur, spans: [[from, to]] in seconds: what the song plays of this sound, cut: whether there is more in the file than that} */
export function played(p) {
  const out = new Map(), spb = 60 / p.bpm, muted = new Set(p.tracks.filter(t => t.mute).map(t => t.id)); for (const n of compile(p).notes) if (!muted.has(n.track)) for (const la of n.layers) {
    const s = p.samples[la.buf]; if (!own(s)) continue; if (!out.has(s.src)) out.set(s.src, { dur: s.dur, spans: [] }); const { spans } = out.get(s.src), at = (la.a?.start ?? 0) * s.dur, rate = Math.abs(la.a?.rate ?? 1);
    if (la.rec) spans.push([at, at + (n.end - n.t) * spb * rate]); else if (s.zones?.length) for (const z of s.zones) spans.push([Math.min(z.start, z.end), Math.max(z.start, z.end)]); else { const end = (la.a?.finish ?? 1) * s.dur; spans.push([Math.min(at, end), Math.max(at, end)]); }
  }
  for (const o of out.values()) { const l = []; for (const [a, b] of o.spans.map(([a, b]) => [Math.max(a - SPARE, 0), Math.min(b + SPARE, o.dur)]).sort((a, b) => a[0] - b[0])) { const last = l.at(-1); if (last && a <= last[1] + SPARE) last[1] = Math.max(last[1], b); else l.push([a, b]); } o.spans = l.map(s => s.map(v => Math.round(v * 1e3) / 1e3)); o.cut = o.dur - l.reduce((n, [a, b]) => n + b - a, 0) > LEAST; }
  return out;
}
export const resounded = (p, now) => ({ ...p, samples: Object.fromEntries(Object.entries(p.samples).map(([k, s]) => [k, now.has(s.src) ? { ...s, src: now.get(s.src) } : s])) });
