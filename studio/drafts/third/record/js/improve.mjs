// what is tried on a finished project; every function takes a project (JSON) and returns another one. Only settings the format has already.
import { readFileSync, writeFileSync } from 'fs';
const S = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/', M = await import(S + 'model.js'), { facts } = await import(S + 'brain/facts.js'), { kindOf } = await import(S + 'rack/groove.js');
export const load = f => M.prepare(JSON.parse(readFileSync(f, 'utf8')));
const parts = p => Object.fromEntries(facts(p).tracks.map(t => [t.id, t.part])), kinds = p => { const F = facts(p); return p.sections.map((s, i) => ({ ...s, kind: s.hook ? 'hook' : F.sections[i]?.kind || 'other' })); };
const need = (p, ...keys) => ({ ...p, scale: { ...p.scale, ...Object.fromEntries(keys.map(k => [k, p.scale[k] || []])) } });
/** without the finish, so that it can be made anew */
export function raw(p) { const { mix, brain, ...rest } = p, { finish, ...b } = brain || {}; return { ...rest, brain: b }; }
/** one room for everybody: drums, voices and instruments send into the shared reverb that the format has (mix.room) */
export function room(p, { size = 0.42, dark = 0.35, pre = 0.018, drums = 0.14, lead = 0.1, music = 0.1, bass = 0 } = {}) {
  const P = parts(p); return { ...need(p, 'fx_studio_reverb'), mix: { ...p.mix, room: { size, dark, pre } }, tracks: p.tracks.map(t => { const x = P[t.id], send = t.kind === 'drums' && x !== 'fx' ? drums : x === 'bass' ? bass : ['lead', 'vocal', 'backing'].includes(x) ? lead : music; return send ? { ...t, send } : t; }) };
}
/** places from left to right: the tune, bass, kick and snare stay in the middle, everything else gets a side and some width */
export function wide(p, { spread = 0.45, mix = 0.6, hats = 0.3 } = {}) {
  const P = parts(p); let side = -1; const next = () => (side = -side); let q = { ...p, tracks: p.tracks.map(t => {
    const x = P[t.id]; if (t.kind === 'drums') { let k = -1; return { ...t, voices: t.voices.map(v => { const kind = kindOf(t.rows[v.row ?? 0]); if (['kick', 'snare', 'ghost'].includes(kind) || x === 'fx') return v; const at = { hat: hats, open: hats * 0.8, ride: -hats, shaker: -hats * 1.5, crash: -hats, tom: (k = -k) * hats, perc: (k = -k) * hats * 1.5 }[kind] ?? hats; return { ...v, layers: v.layers.map(la => ({ ...la, a: { ...la.a, pan: Math.max(-1, Math.min(1, at)) } })) }; }) }; }
    if (['bass', 'lead', 'vocal'].includes(x)) return t; const rack = [...(t.rack || [])], i = Math.max(-1, ...rack.map(u => u.i)) + 1; rack.push({ i, fx: 'studio_wide', a: { mix } }); return { ...t, pan: x === 'pad' ? 0 : next() * spread * (x === 'backing' ? 0.6 : 1), rack };
  }) }; return need(q, 'fx_studio_wide');
}
/** the sections breathe: the accompaniment steps back in the verse, opens through the build and stands in full in the hook. Curves the timeline has already (track.lines) */
export function ride(p, { verse = -3, drums = -1.5, build = -4, tone = 0.72, last = 0.8 } = {}) {
  const P = parts(p), S = kinds(p), g = d => Math.round(10 ** (d / 20) * 1000) / 1000, hooks = S.filter(s => s.kind === 'hook'); return { ...p, tracks: p.tracks.map(t => {
    const x = P[t.id]; if (['bass', 'lead', 'vocal'].includes(x) || x === 'fx' && t.id === 'transitions') return t; const vol = [], tn = [], put = (l, a, v, b, w) => l.push([a, v], [b, w]), D = t.kind === 'drums';
    for (const s of S) { const a = s.t, b = s.t + s.len - 0.02, v = s.kind === 'verse' || s.kind === 'intro' ? g(D ? drums : verse) : s.kind === 'pre' ? null : s === hooks.at(-1) ? g(last) : 1; if (v === null) { put(vol, a, g(D ? drums : build), b, 1); if (!D) put(tn, a, tone, b, 1); } else { put(vol, a, v, b, v); if (!D) put(tn, a, s.kind === 'verse' || s.kind === 'intro' ? (1 + tone) / 2 : 1, b, s.kind === 'verse' || s.kind === 'intro' ? (1 + tone) / 2 : 1); } }
    return { ...t, lines: { ...t.lines, vol, ...(D ? {} : { tone: tn }) } };
  }) };
}
/** what a mixing engineer does to every channel: a compressor and warmth on drums, bass and tune */
export function press(p, { drums = 0.16, bass = 0.14, lead = 0.06 } = {}) {
  const P = parts(p); return { ...p, tracks: p.tracks.map(t => { const x = P[t.id]; if (t.id === 'transitions') return t; if (t.kind === 'drums') return { ...t, strip: { ...t.strip, drive: drums } }; if (x === 'bass') return { ...t, strip: { ...t.strip, drive: bass } }; if (['lead', 'vocal'].includes(x)) return { ...t, strip: { ...t.strip, drive: lead, comp: [-14, 3, 6, 110, 2] } }; return t; }) };
}
/** hands: how far beside the beat and how evenly each drum and each player plays (read by the patched compile.js) */
export const HANDS = {
  played: { kick: { late: 0, loose: 5, level: 0.9, tune: 0.05 }, snare: { late: 7, loose: 5, level: 0.9, tune: 0.08, dull: 4 }, ghost: { late: 4, loose: 8, level: 2, tune: 0.15, dull: 6 }, hat: { late: -2, loose: 7, level: 1.4, accent: [0.8, -3.2, -0.8, -3.8], tune: 0.12, dull: 5 }, open: { late: 0, loose: 6, level: 1 }, ride: { late: 0, loose: 6, level: 1.4 }, shaker: { late: 3, loose: 7, level: 1.4, accent: [0.8, -2.4, -0.4, -2.8], tune: 0.2, dull: 4 }, perc: { late: 2, loose: 8, level: 1.6, tune: 0.15 }, tom: { late: 3, loose: 6, level: 1.2 }, bass: { late: 4, loose: 4, level: 0.8 }, music: { late: 3, loose: 7, level: 1.1, strum: 9 }, lead: { late: 8, loose: 9, level: 1.2 } },
  machine: { kick: { late: 0, loose: 0, level: 0.25 }, snare: { late: 1, loose: 0.8, level: 0.5, tune: 0.05 }, hat: { late: 0, loose: 1.5, level: 1, accent: [0.6, -2.2, -0.6, -2.8], tune: 0.12, dull: 5 }, open: { late: 0, loose: 1, level: 0.6 }, shaker: { late: 2, loose: 3, level: 1.2, accent: [0.6, -2, -0.4, -2.4], tune: 0.15 }, perc: { late: 1, loose: 3, level: 1.2, tune: 0.1 }, bass: { late: 0, loose: 0, level: 0.4 }, music: { late: 1, loose: 4, level: 0.9, strum: 5 }, lead: { late: 4, loose: 5, level: 1 } },
};
export const hands = (p, { how = 'played' } = {}) => ({ ...p, hands: HANDS[how] });
const EDGE = [[1.12, 4], [0.8, 3], [0.5, 2], [0, 1]], AT = { 4: 1.3, 3: 1, 2: 0.65, 1: 0.35 };
/** recorded drums with several strengths and takes in the place of the ones that have a single recording; gain: dB for each drum, from a comparison of single hits */
export function kit(p, { rows = ['kick', 'snare', 'hat', 'open'], gain = {} } = {}) {
  const K = JSON.parse(readFileSync('/tmp/claude-0/s/704629355729/scratchpad/third/record/kit/kit.json', 'utf8')), samples = { ...p.samples }, of = {}; for (const h of K) (of[h.kind] ||= []).push(h); let patterns = p.patterns;
  const tracks = p.tracks.map(t => { if (t.kind !== 'drums' || t.id === 'transitions') return t; const voices = [...t.voices], slot = {}, count = {};
    t.rows.forEach((name, row) => { const kind = kindOf(name); if (!rows.includes(kind) || /clap|snap|rim|side|stick/i.test(name) || !of[kind]) return; const l = {}; for (const h of of[kind]) { const top = Math.max(...of[kind].map(x => x.layer)), layer = top === 4 ? h.layer : h.layer === top ? 4 : 2, same = of[kind].filter(x => x.layer === h.layer), mean = same.reduce((a, x) => a + x.rms30, 0) / same.length, ref = of[kind].filter(x => x.layer === (top === 4 ? 3 : top)).reduce((a, x, _, z) => a + x.rms30 / z.length, 0), n = `try_${kind}_${h.layer}_${h.take}`; samples[n] = { dur: h.dur, players: ['basic_stereo_player'], src: `trykit/${h.file.split('/').pop()}`, channels: 2 }; const want = 20 * Math.log10(AT[layer]) * 1.35, amp = 10 ** ((want - (mean - ref) - 20 * Math.log10(AT[layer]) + (gain[kind] || 0)) / 20); (l[layer] ||= []).push(voices.push({ len: Math.min(h.dur, 1) * p.bpm / 60, row, layers: [{ y: `*${n}`, m: 'x', amp: Math.round(amp * 1e4) / 1e4, a: {}, p: 'basic_stereo_player' }] }) - 1); } slot[row] = l; });
    patterns = patterns.map(q => q.track !== t.id ? q : { ...q, notes: q.notes.map(n => { const row = t.voices[n.x || 0].row ?? 0, l = slot[row]; if (!l) return n; const v = (n.v ?? 1); let k = EDGE.find(([e]) => v >= e)[1]; while (!l[k]) k = k > 2 ? k - 1 : k + 1; if (!l[k]) k = +Object.keys(l)[0]; const i = count[`${row} ${k}`] = (count[`${row} ${k}`] ?? -1) + 1; return { ...n, x: l[k][i % l[k].length] }; }) }); return { ...t, voices, sounds: Object.fromEntries(Object.entries(t.sounds || {}).filter(([r]) => !slot[r])) }; });
  return need({ ...p, samples, tracks, patterns }, 'basic_stereo_player');
}
/** everybody on a floor of their own: open chords instead of close ones (the second note from the top goes down an octave), and the crowd between 500 Hz and 1 kHz steps back */
export function floors(p, { cut = -4, hz = 700, warm = 2 } = {}) {
  const P = parts(p), chordy = p.tracks.filter(t => t.kind === 'notes' && ['chords', 'keys', 'pad'].includes(P[t.id])), first = chordy.find(t => P[t.id] === 'chords') || chordy.find(t => t.role === 'keys') || chordy[0]; return { ...p, patterns: p.patterns.map(q => { if (q.track !== first?.id) return q; const at = new Map(); for (const n of q.notes) { const k = Math.round(n.t * 8); (at.get(k) || at.set(k, []).get(k)).push(n); } const down = new Set(); for (const l of at.values()) { if (l.length < 3) continue; const s = [...l].sort((a, b) => b.n - a.n); if (s[1].n - 12 >= 46) down.add(s[1]); } return { ...q, notes: q.notes.map(n => down.has(n) ? { ...n, n: n.n - 12 } : n) }; }),
    tracks: p.tracks.map(t => { if (t.kind !== 'notes' || P[t.id] === 'bass') return t; const s = { ...t.strip }, x = P[t.id]; if (['chords', 'keys', 'pad', 'backing'].includes(x)) s.a = [hz, cut, 0.7]; if (t.id === first?.id && !s.low) s.low = [190, warm]; if (['lead', 'vocal'].includes(x)) s.a = [hz, cut / 2, 0.8]; return { ...t, strip: s }; }) };
}
/** a bass that a phone can play: overtones made from the bass itself, above 200 Hz, the deep part untouched */
export function phone(p, { amount = 0.55, tone = 2600, mix = 0.42, bell = [850, 4, 0.7] } = {}) { const P = parts(p); return need({ ...p, tracks: p.tracks.map(t => { if (P[t.id] !== 'bass') return t; const rack = [...(t.rack || [])], i = Math.max(-1, ...rack.map(u => u.i)) + 1; rack.push({ i, fx: 'studio_drive', a: { amount, hard: 0.15, tone, mix } }); return { ...t, rack, strip: { ...t.strip, b: bell } }; }) }, 'fx_studio_drive'); }
/** levels by the moment and not by the average: by (LU each supporting instrument is above its place under the tune, from jump.py) */
export function levels(p, by = {}) { return { ...p, tracks: p.tracks.map(t => by[t.id] ? { ...t, vol: Math.round((t.vol ?? 1) * 10 ** (-by[t.id] / 20) * 1000) / 1000 } : t) }; }
if (process.argv[2] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [, , file, out, ...what] = process.argv; let p = load(file); for (const w of what) { const [name, json] = w.split(/=(.*)/s); p = { raw, room, wide, ride, press, hands, kit, floors, phone, levels }[name](p, json ? JSON.parse(json) : undefined); } M.prepare(p); writeFileSync(out, JSON.stringify(p)); console.log(out, what.join(' '));
}
