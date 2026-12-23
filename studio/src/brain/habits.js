// What the person tends to do, worked out from what they did. Pure: a diary goes in, sentences and numbers come out.
// The diary: {v: 1, log: [{e: event, at, id, ...data}], off: {habit: time}, own: [{i, text, at}]}. log: the newest last; what falls out at the front is no longer how they work. off: what is never to be said again. own: what the person says about themselves.
const EACH = 160, ALL = 700, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), num = x => typeof x === 'number' && Number.isFinite(x);
export const empty = () => ({ v: 1, log: [], off: {}, own: [] });
let serial = 0;
/** only short words, numbers and yes or no are kept: nothing the person wrote ends up here */
function small(data) { const out = {}; for (const [k, v] of Object.entries(plain(data) ? data : {}).slice(0, 14)) if (/^[a-z]\w{0,20}$/i.test(k) && !['e', 'at', 'id', 'title', 'text'].includes(k) && (num(v) || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 40))) out[k] = num(v) ? Math.round(v * 1000) / 1000 : v; return out; }
/** a diary from the browser or the database, whatever state it is in */
export function mended(d) {
  if (!plain(d)) return empty(); const log = (Array.isArray(d.log) ? d.log : []).filter(x => plain(x) && typeof x.e === 'string' && num(x.at) && typeof x.id === 'string'), off = Object.fromEntries(Object.entries(plain(d.off) ? d.off : {}).filter(([, t]) => num(t))), own = (Array.isArray(d.own) ? d.own : []).filter(n => plain(n) && typeof n.text === 'string' && typeof n.i === 'string').map(n => ({ i: n.i, text: n.text.slice(0, 200), at: num(n.at) ? n.at : 0, ...(n.gone ? { gone: 1 } : {}) }));
  return { v: 1, log: trim(log), off, own, ...(plain(d.cut) ? { cut: Object.fromEntries(Object.entries(d.cut).filter(([, t]) => num(t))) } : {}) };
}
const trim = log => { const n = new Map(), out = []; for (let i = log.length - 1; i >= 0 && out.length < ALL; i--) { const k = (n.get(log[i].e) || 0) + 1; n.set(log[i].e, k); if (k <= EACH) out.push(log[i]); } return out.reverse(); };
/** `only`: an event with the same value of this field takes the place of the one before: a song counts once, however often it is opened */
/** later than everything that is there, also when the clock of another device is ahead */
const after = (d, at) => Math.max(at, (d.log.at(-1)?.at || 0) + 1, ...Object.values(d.cut || {}).map(t => t + 1));
export function noted(d, event, data, { at = Date.now(), only } = {}) { at = after(d, at); const x = { ...small(data), e: String(event).slice(0, 24), at, id: `${at.toString(36)}${(serial++).toString(36)}${Math.random().toString(36).slice(2, 6)}` }; return { ...d, log: trim([...d.log.filter(o => !(only && o.e === x.e && o[only] === x[only])), x]) }; }
/** what two devices have written down, together; what was forgotten on one is forgotten on both */
export function merged(a, b) {
  const off = { ...a.off }, cut = { ...a.cut }; for (const [k, t] of Object.entries(b.off)) off[k] = Math.max(off[k] || 0, t); for (const [k, t] of Object.entries(b.cut || {})) cut[k] = Math.max(cut[k] || 0, t); const log = new Map([...a.log, ...b.log].map(x => [x.id, x])), own = new Map(); for (const n of [...a.own, ...b.own]) if (!own.has(n.i) || n.gone) own.set(n.i, n);
  const songs = new Map(); for (const x of [...log.values()].sort((x, y) => x.at - y.at)) if (x.e === 'song') { if (songs.has(x.week)) log.delete(songs.get(x.week)); songs.set(x.week, x.id); }
  return { v: 1, log: trim(rests([...log.values()], cut).sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1))), off, own: [...own.values()].sort((x, y) => x.at - y.at), ...(Object.keys(cut).length ? { cut } : {}) };
}
/** what is left of an event after the forgetting: null, or the event without the facts that a forgotten habit was read from */
const left = (x, cut) => { for (const [k, t] of Object.entries(cut || {})) if (x.at <= t && fits(x, k)) { const f = k.split('#')[1]; if (!f) return null; if (f.split(',').some(n => n in x)) { x = { ...x }; for (const n of f.split(',')) delete x[n]; } } return x; }, rests = (log, cut) => log.map(x => left(x, cut)).filter(Boolean);
/** a topic, 'level:part=bass' (these events) or 'ghost#density,than' (these facts of them): what a habit rests on */
const fits = (x, topic) => { const [e, w] = topic.split('#')[0].split(':'); if (e === '*') return true; if (x.e !== e) return false; if (!w) return true; const [k, v] = w.split('='); return String(x[k]) === v; };
/** forget a habit: what it was learnt from is gone, and learning begins again. never: it is not to come back */
export function forgotten(d, id, { never = false, at = Date.now() } = {}) {
  if (d.own.some(n => n.i === id)) return { ...d, own: d.own.map(n => n.i === id ? { i: n.i, text: '', at: n.at, gone: 1 } : n) }; const h = found(d).find(x => x.id === id); if (!h) return d; at = after(d, at); const cut = { ...d.cut, [h.from]: at };
  return { ...d, log: rests(d.log, { [h.from]: at }), cut, off: never ? { ...d.off, [id]: at } : d.off };
}
/** everything, on every device */
export function cleared(d, at = Date.now()) { at = after(d, at); return { v: 1, log: [], off: {}, own: d.own.map(n => ({ i: n.i, text: '', at: n.at, gone: 1 })), cut: { ...d.cut, '*': at } }; }
export const stated = (d, text, at = Date.now()) => { text = String(text).trim().slice(0, 200); return text ? { ...d, own: [...d.own, { i: `own${at.toString(36)}${(serial++).toString(36)}`, text, at }] } : d; };

// ---------------------------------------------------------------- numbers
const sum = l => l.reduce((a, x) => a + x, 0), mid = l => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; }, at = (l, q) => { const s = [...l].sort((a, b) => a - b); return s[Math.round((s.length - 1) * q)]; };
const top = l => { const n = new Map(); for (const x of l) n.set(x, (n.get(x) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
/** one idea or change counts once: kept when at least half of it stayed */
const kept = x => typeof x.kept === 'boolean' ? x.kept : x.of > 0 ? (x.kept || 0) / x.of >= 0.5 : Boolean(x.kept);
const rate = l => ({ k: l.filter(kept).length, n: l.length }), share = r => (r.k + 1) / (r.n + 2);
const normal = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), p = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
/** how sure it is that the first is kept more often than the second */
const more = (a, b) => { const p = share(a), q = share(b); return normal((p - q) / Math.sqrt(p * (1 - p) / (a.n + 2) + q * (1 - q) / (b.n + 2))); };
/** how sure it is that something happens in more than half (or `than`) of the cases */
const often = (r, than = 0.5) => { const p = share(r); return normal((p - than) / Math.sqrt(p * (1 - p) / (r.n + 2))); };
const ratio = x => num(x.density) ? num(x.than) && x.than > 0 ? x.density / x.than : null : x.density === 'sparse' ? 0.6 : x.density === 'busy' ? 1.6 : null;

const ROLE = { vocal: 'the lead vocal', backing: 'backing vocals', lead: 'the lead', arp: 'arpeggios', keys: 'keys', chords: 'chords', pad: 'pads', bass: 'the bass', drums: 'the drums', perc: 'percussion', fx: 'effects', audio: 'recordings' }, TOOL = { chat: 'Claude', claude: 'Claude', ghost: 'Ghostwriter', arrange: 'Arranger', doctor: 'Mix Doctor', sounds: 'Sound Finder', jam: 'Live Jam', rack: 'Channel Rack', tune: 'pitch and time' }, GRID = { bar: 'whole bars', beat: 'beats', 8: '8ths', 16: '16ths', 3: 'triplets', 32: '32nds', off: 'no grid' }, AFTER = { softer: 'turns it down', louder: 'turns it up', shorter: 'makes the notes shorter', longer: 'makes the notes longer', fewer: 'takes notes out', more: 'adds notes', lower: 'puts it lower', higher: 'puts it higher', earlier: 'moves it earlier', later: 'moves it later', slower: 'makes it slower', faster: 'makes it faster' };
const tool = t => Object.hasOwn(TOOL, t) ? TOOL[t] : null, role = r => Object.hasOwn(ROLE, r) ? ROLE[r] : null, of = r => `${r.k} of ${r.n}`, group = (l, k) => { const m = new Map(); for (const x of l) if (x[k] !== undefined) { if (!m.has(x[k])) m.set(x[k], []); m.get(x[k]).push(x); } return [...m]; };
/** habits that rest on enough: [{id, text, evidence, sure 0..1, n, from: topic of the events}], surest first */
export function found(d) {
  const by = e => d.log.filter(x => x.e === e), out = [], say = (id, from, text, evidence, sure, n) => { if (sure >= 0.9 && !d.off[id]) out.push({ id, from, text, evidence, sure: Math.round(sure * 100) / 100, n }); };
  const ideas = by('ghost'), sparse = rate(ideas.filter(x => ratio(x) !== null && ratio(x) <= 0.85)), busy = rate(ideas.filter(x => ratio(x) >= 1.2));
  if (sparse.n >= 4 && busy.n >= 4) { const a = more(sparse, busy), wins = a > 0.5; say(wins ? 'ghost.sparse' : 'ghost.busy', 'ghost#density,than', wins ? 'Keeps sparse ideas' : 'Keeps busy ideas', wins ? `${of(sparse)}, busy ones ${of(busy)}` : `${of(busy)}, sparse ones ${of(sparse)}`, Math.abs(2 * a - 1), sparse.n + busy.n); }
  for (const [r, l] of group(ideas, 'role')) { const mine = rate(l), rest = rate(ideas.filter(x => x.role !== r)); if (!role(r) || mine.n < 5 || rest.n < 5) continue; const a = more(mine, rest); if (a > 0.5) say(`ghost.for.${r}`, `ghost:role=${r}#role`, `Keeps ideas for ${role(r)} more than others`, `${of(mine)}, others ${of(rest)}`, 2 * a - 1, mine.n); else say(`ghost.not.${r}`, `ghost:role=${r}#role`, `Mostly skips ideas for ${role(r)}`, `kept ${of(mine)}, others ${of(rest)}`, 1 - 2 * a, mine.n); }
  const takes = by('take'); for (const [t, l] of group(takes, 'tool')) { const r = rate(l), name = tool(t); if (!name || r.n < 6) continue; const a = often(r, 0.6), b = 1 - often(r, 0.4); if (a > b) say(`take.keep.${t}`, `take:tool=${t}#tool`, `Keeps what ${name} changes`, of(r), a, r.n); else say(`take.back.${t}`, `take:tool=${t}#tool`, `Mostly takes back what ${name} changes`, `kept ${of(r)}`, b, r.n); }
  for (const [k, l] of group(takes, 'about')) { const mine = rate(l), rest = rate(takes.filter(x => x.about !== k)), name = role(k); if (!name || mine.n < 4 || rest.n < 4) continue; const a = 1 - more(mine, rest); say(`take.leave.${k}`, `take:about=${k}#about`, `Likes ${name} left alone`, `changes kept ${of(mine)}, elsewhere ${of(rest)}`, a, mine.n); }
  for (const [w, l] of group(by('after'), 'what')) if (Object.hasOwn(AFTER, w)) for (const [t, m] of group(l, 'tool')) { const n = Math.max(takes.filter(x => x.tool === t && kept(x)).length, m.length), r = { k: m.length, n }; if (r.k >= 4 && tool(t)) say(`after.${t}.${w}`, `after:what=${w}`, `After a change by ${tool(t)}, often ${AFTER[w]}`, of(r), often(r, 0.3), n); }
  for (const [p, l] of group(by('level'), 'part')) { const up = l.filter(x => x.db > 0).length, n = l.length, r = { k: Math.max(up, n - up), n }; if (n < 5 || !role(p)) continue; const d = mid(l.map(x => x.db)); say(`level.${p}`, `level:part=${p}`, `Turns ${role(p)} ${d > 0 ? 'up' : 'down'}`, `${of(r)} times, usually by ${Math.abs(d).toFixed(1).replace(/\.0$/, '')} dB`, often(r, 0.6), n); }
  const songs = by('song'), tempo = songs.map(x => x.bpm).filter(num), minor = songs.filter(x => typeof x.key === 'string'), low = { k: minor.filter(x => /minor|dorian|phrygian/.test(x.key)).length, n: minor.length };
  if (tempo.length >= 4) { const a = at(tempo, 0.15), z = at(tempo, 0.85); if (z / a < 1.35) say('tempo', 'song#bpm', a === z ? `Works at ${a} BPM` : `Works between ${a} and ${z} BPM`, `${tempo.filter(x => x >= a && x <= z).length} of ${tempo.length} own songs`, 0.8 + Math.min(tempo.length, 10) * 0.018, tempo.length); }
  if (low.n >= 5) { const a = often(low), b = 1 - a; say(a > b ? 'key.minor' : 'key.major', 'song#key', a > b ? 'Writes in minor keys' : 'Writes in major keys', `${a > b ? low.k : low.n - low.k} of ${low.n} own songs`, Math.max(a, b), low.n); }
  const swing = by('swing').filter(x => num(x.amount)); if (swing.length >= 5) { const m = Math.round(mid(swing.map(x => x.amount))), r = { k: swing.filter(x => Math.abs(x.amount - m) <= 4).length, n: swing.length }; say('swing', 'swing', m <= 52 ? 'Keeps the beat straight' : `Swings at about ${m} %`, `${of(r)} times`, often(r), r.n); }
  for (const [k, l] of group(by('sound'), 'kind')) { const [name, n] = top(l.map(x => x.name || x.sound).filter(Boolean))[0] || [], r = { k: n || 0, n: l.length }; if (r.k >= 4) say(`sound.${k}`, `sound:kind=${k}#sound,name`, `Goes back to "${name}" for ${k === '808' ? 'an 808' : `the ${k}`}`, `${of(r)} times`, often(r, 0.35), r.n); const warm = l.filter(x => x.wish === 'darker').length, sharp = l.filter(x => x.wish === 'brighter').length, w = { k: Math.max(warm, sharp), n: l.length }; if (w.k >= 4) say(`sound.tone.${k}`, `sound:kind=${k}#wish`, `Looks for a ${warm > sharp ? 'darker' : 'brighter'} ${k}`, `${of(w)} times`, often(w, 0.35), w.n); }
  const grids = by('grid').map(x => String(x.grid)), [g, n] = top(grids)[0] || []; if (grids.length >= 6 && Object.hasOwn(GRID, g) && g !== '16') say('grid', 'grid', `Usually works on a grid of ${GRID[g]}`, `${n} of ${grids.length} times`, often({ k: n, n: grids.length }), grids.length);
  return out.sort((a, b) => b.sure - a.sure || b.n - a.n);
}
/** what the person says about themselves comes first, then what was seen */
export const habitsOf = d => [...d.own.filter(n => !n.gone).map(n => ({ id: n.i, text: n.text, evidence: '', sure: 1, by: 'you' })), ...found(d)];
export const sentence = h => h.evidence ? `${h.text}: ${h.evidence}` : h.text;

/**
 * A number or a word that a tool can use at once; undefined while too little is known (README.md has the list). what: 'ghost.density', 'ghost.keep.bass', 'take.keep.doctor', 'tempo', 'tempo.range', 'key.minor', 'swing', 'grid', 'sound.808', 'level.bass';
 * or any 'event.field': the usual value of a field that was reported at least four times
 */
export function tasteOf(d, what) {
  const [e, f, w] = String(what).split('.'), l = d.log.filter(x => x.e === e), keep = (m, least = 4) => m.length >= least ? Math.round(share(rate(m)) * 100) / 100 : undefined, many = (m, fn = mid) => m.length >= 4 ? fn(m) : undefined, songs = d.log.filter(x => x.e === 'song');
  if (what === 'ghost.density') { const good = l.filter(kept).map(ratio).filter(num), bad = l.filter(x => !kept(x)).map(ratio).filter(num); if (good.length < 4) return undefined; const m = sum(good) / good.length; return Math.round(Math.min(Math.max(bad.length >= 3 ? m + 0.25 * (m - sum(bad) / bad.length) : m, 0.3), 2.5) * 100) / 100; }
  if ((e === 'ghost' || e === 'take') && f === 'keep') return keep(w ? l.filter(x => (e === 'ghost' ? x.role : x.tool) === w) : l);
  if (e === 'tempo') { const t = songs.map(x => x.bpm).filter(num); return f === 'range' ? many(t, m => [at(m, 0.15), at(m, 0.85)]) : many(t); }
  if (what === 'key.minor') { const k = songs.filter(x => typeof x.key === 'string'); return k.length >= 4 ? Math.round((k.filter(x => /minor|dorian|phrygian/.test(x.key)).length / k.length) * 100) / 100 : undefined; }
  if (what === 'swing') return many(l.map(x => x.amount).filter(num)); if (what === 'grid') return many(l.map(x => String(x.grid)), m => top(m)[0][0]);
  if (e === 'sound' && f && w === undefined && !l.some(x => x[f] !== undefined)) { const s = l.filter(x => x.kind === f && x.sound).map(x => x.sound); return many(s, m => top(m)[0][0]); }
  if (e === 'level' && f && w === undefined && !l.some(x => x[f] !== undefined)) return many(l.filter(x => x.part === f).map(x => x.db).filter(num));
  const v = f ? l.map(x => x[f]).filter(x => x !== undefined) : []; return v.length < 4 ? undefined : v.every(num) ? Math.round(mid(v) * 1000) / 1000 : top(v)[0][0];
}
