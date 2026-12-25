import { parseKey } from '../theory.js';
import { makerOf } from '../maker.js';
import { shapeOf } from '../arrange/shape.js';
import { facts } from './facts.js';

const LAST = 8, MOST = 200, mod = (a, n) => ((a % n) + n) % n, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), num = x => typeof x === 'number' && Number.isFinite(x), some = l => l.length ? l.reduce((a, x) => a + x, 0) / l.length : 0;
/** What a person would call an instrument. The sound itself is asked first: a row keeps its name when it gets another sound */
const FAMILIES = [['strings', /string|violin|viola|cello|orchest/], ['voices', /ooh|aah|voice|vocal|choir|gang|\bhum/], ['harp', /harp(?!si)/], ['bells', /bell|glock|celesta|music ?box|vibra|marimba|kalimba|xylo|glass/], ['organ', /organ/], ['electric piano', /tine|rhodes|wurl|electric (piano|keys)|keys-electric|keyselectric/], ['piano', /piano|grand|harpsi/], ['guitar', /guitar|ukulele|banjo|mandolin/], ['wind', /flute|clarinet|oboe|whistle|recorder|bassoon|\bwind|\bsax|english[ -]?horn|cor[ -]anglais/], ['brass', /brass|trumpet|horn|trombone/], ['808', /808|boom/], ['bass', /bass|\bsub/], ['plucks', /pluck/], ['pads', /pad/], ['synth', /lead|synth|saw|square|arp/]];
const BY_PART = { vocal: 'voices', lead: 'synth', backing: 'synth', arp: 'synth', keys: 'keys', chords: 'keys', pad: 'pads', bass: 'bass' }, SAID = { keys: 'keys', synth: 'synths', pads: 'pads', bass: 'bass', 808: '808s', piano: 'piano', guitar: 'guitars' };
export const called = f => SAID[f] || f;
export function familyOf(t, part = t.role) {
  if (t.kind === 'drums' || part === 'fx' || part === 'drums' || part === 'perc') return null; if (t.kind === 'audio') return null; const layer = t.voices?.[0]?.layers?.[0]?.y || ''; for (const text of [t.sound || '', layer.startsWith('*') ? layer.slice(1).replace(/_/g, ' ') : '', t.name || '']) { const x = text.toLowerCase(), hit = x && FAMILIES.find(([, re]) => re.test(x)); if (hit) return hit[0]; } return BY_PART[part] || null;
}
const degree = (c, tonic) => `${mod(c.root - tonic, 12)}${/^m(?!aj)|min|dim/.test(c.kind || '') || /^[A-G][#b]?m(?!aj)/.test(c.name || '') ? 'm' : ''}`;
const chordsIn = (f, s, tonic) => { const out = []; for (const c of f.chords) if (s && c.root !== null && c.at >= s.from - 0.01 && c.at < s.to - 0.01) { const d = degree(c, tonic); if (out.at(-1) !== d) out.push(d); } return out.slice(0, 8).join(' '); };

/** What a song is made of, as far as it matters for the next one. No word that somebody wrote is in it. */
export function recordOf(p, at = Date.now()) {
  const f = facts(p), key = parseKey(p.key), minor = !key.pcs.has((key.tonic + 4) % 12), hook = f.sections.find(s => s.hook) || f.sections[0], verse = f.sections.find(s => s.kind === 'verse'), plays = new Set(f.tracks.filter(t => t.plays.length && !t.mute).map(t => t.id)), part = new Map(f.tracks.map(t => [t.id, t.part])), band = [...new Set(p.tracks.filter(t => plays.has(t.id)).map(t => { const fam = familyOf(t, part.get(t.id)); return fam && `${['vocal', 'lead'].includes(part.get(t.id)) ? 'tune' : part.get(t.id)}:${fam}`; }).filter(Boolean))].sort();
  const kit = p.tracks.filter(t => t.kind === 'drums' && t.role !== 'fx' && plays.has(t.id)).flatMap(t => t.sounds && Object.keys(t.sounds).length ? Object.values(t.sounds) : (t.rows || []).map(r => r.toLowerCase())).slice(0, 12), tunes = p.patterns.filter(q => ['vocal', 'lead'].includes(part.get(q.track)) && q.notes.length), sung = p.tracks.some(t => t.kind === 'audio' && t.role === 'vocal' && plays.has(t.id));
  return { w: p.week, at, style: (p.genre || '').slice(0, 40), key: p.key.split(' ')[0].slice(0, 3), mode: minor ? 'minor' : 'major', bpm: Math.round(p.bpm), meter: (p.meter || '4/4').split(' ')[0].slice(0, 8), band, kit, hook: chordsIn(f, hook, key.tonic), verse: chordsIn(f, verse, key.tonic), form: f.sections.map(s => `${s.hook ? 'C' : { intro: 'I', verse: 'V', pre: 'P', bridge: 'B', break: 'K', outro: 'O' }[s.kind] || 'X'}${s.bars[1] - s.bars[0] + 1}`).join(' ').slice(0, 120), ...(p.sections.length > 3 ? { course: shapeOf(p).slice(0, 80) } : {}), began: tunes.some(q => makerOf(q)?.who === 'me') ? 'tune' : p.tracks.some(t => t.kind === 'audio' && !sung) ? 'sound' : 'style', ...(sung ? { sung: 1 } : {}) };
}
const families = band => new Set((band || []).map(b => b.split(':')[1]));
/** A record goes on with what the one before knew: what the page had put in (`given`), and so what the person took out and what they added */
export function continued(was, now, { byPage = false } = {}) {
  const have = families(now.band), given = new Set(was ? was.given || [] : have), gone = new Set(was?.out || []); if (byPage) for (const f of have) if (!families(was?.band).has(f)) given.add(f);
  for (const f of have) gone.delete(f); if (was) for (const f of families(was.band)) if (!have.has(f) && given.has(f) && !byPage) gone.add(f); const mine = [...have].filter(f => !given.has(f)), key = was?.mine_key || Boolean(was && !byPage && (was.mode !== now.mode || was.key !== now.key));
  return { ...now, given: [...given].sort(), ...(gone.size ? { out: [...gone].sort() } : {}), ...(mine.length ? { mine: mine.sort() } : {}), ...(key ? { mine_key: true } : {}), n: Math.min((was?.n || 0) + (byPage ? 0 : 1), 999) };
}
const TEXTS = ['style', 'key', 'mode', 'meter', 'hook', 'verse', 'form', 'course', 'began'], LISTS = ['band', 'kit', 'given', 'out', 'mine'];
/** from the browser or the database: only what is as it should be */
export function mendedSongs(o) {
  const out = {}; for (const [w, r] of Object.entries(plain(o) ? o : {}).sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0)).slice(0, MOST)) if (/^o[a-z0-9]{6,12}$/.test(w) && plain(r) && num(r.at) && num(r.bpm) && r.bpm > 0 && TEXTS.every(k => r[k] === undefined || typeof r[k] === 'string' && r[k].length <= 200) && LISTS.every(k => r[k] === undefined || Array.isArray(r[k]) && r[k].length <= 40 && r[k].every(x => typeof x === 'string' && x.length <= 60)) && Array.isArray(r.band)) out[w] = { ...r, w }; return out;
}
export const mergedSongs = (a, b) => mendedSongs(Object.fromEntries([...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].map(w => { const x = a?.[w], y = b?.[w]; return [w, !x || y && y.at > x.at ? y : x]; })));
export const lastSongs = (d, but = null) => Object.values(d.songs || {}).filter(r => r.w !== but && r.at > (d.cut?.['*'] || 0)).sort((a, b) => b.at - a.at);

/** the courses of the other songs, as the Arranger writes them (arrange/shape.js), the latest last */
export const coursesOf = (d, but = null) => lastSongs(d, but).map(r => r.course).filter(Boolean).slice(0, 12).reverse();
/** worked on, or only a style that was pressed and listened to */
export const isWork = r => r.n > 0 || r.began !== 'style' || Boolean(r.sung);
/** The last eight they worked on, and what they tried in between: that was heard, too, but ten tries of an evening are not ten songs. [{r, weight}] */
function recent(d, but) { const out = []; let age = 0, work = 0, tries = 0; for (const r of lastSongs(d, but)) { const own = isWork(r); if (own ? work++ >= LAST : tries++ >= LAST) continue; out.push({ r, weight: 0.8 ** age * (own ? 1 : 0.4) }); age += own ? 1 : 0.3; } return out; }

const share = (a, b) => { const x = new Set(a), y = new Set(b), all = new Set([...x, ...y]).size; return all ? [...x].filter(v => y.has(v)).length / all : 0; }, same = (a, b) => a === b ? 1 : 0, words = s => String(s || '').split(' ').filter(Boolean);
// how much each of these makes two songs sound like one: who plays and which chords, before key and tempo
const LIKE = { band: [3, share], kit: [1, share], hook: [2, (a, b) => a === b ? 1 : 0.5 * share(words(a), words(b))], verse: [1, (a, b) => a === b ? 1 : 0.5 * share(words(a), words(b))], mode: [1.2, same], form: [0.8, (a, b) => a === b ? 1 : 0.6 * share(words(a), words(b))], key: [0.5, same], bpm: [0.5, (a, b) => Math.max(0, 1 - Math.abs(Math.log(a / b)) / 0.12)], style: [0.6, same] };
/** 0 (nothing in common) to 1. Only what both tell counts, so an option may say as much as it knows */
export function likeness(a, b) { let sum = 0, all = 0; for (const [k, [w, fn]] of Object.entries(LIKE)) if (a[k] !== undefined && b[k] !== undefined && a[k].length !== 0 && b[k].length !== 0) { all += w; sum += w * fn(a[k], b[k]); } return all ? sum / all : 0; }

/** How they feel about each family of instruments, -1 to 1: {strings: {no: 3, yes: 0, like: -0.7}}. Taking out counts, and turning down what had it; that it stayed says little */
export function likings(d) {
  const out = {}, of = f => out[f] ||= { no: 0, yes: 0, kept: 0 }, since = f => d.off?.[`songs.not.${f}`] || d.off?.[`songs.like.${f}`] ? Infinity : Math.max(d.cut?.['*'] || 0, d.cut?.[`songs:${f}`] || 0);
  for (const r of lastSongs(d)) { for (const f of r.out || []) if (r.at > since(f)) of(f).no++; for (const f of r.mine || []) if (r.at > since(f)) of(f).yes++; if (r.n >= 3) for (const f of r.given || []) if (!(r.out || []).includes(f) && r.at > since(f)) of(f).kept++; }
  for (const x of d.log) if (x.e === 'refuse' && typeof x.what === 'string' && x.at > since(x.what)) of(x.what).no += 0.7; for (const l of Object.values(out)) l.like = Math.round((l.yes + 0.2 * l.kept - l.no) / (l.yes + 0.2 * l.kept + l.no + 1.5) * 100) / 100; return out;
}
/** -1 major to 1 minor, only from songs whose key was theirs: their own tune, or changed by hand */
export function leaning(d) { const l = lastSongs(d).filter(r => r.began === 'tune' || r.mine_key), m = l.filter(r => r.mode === 'minor').length; return (2 * m - l.length) / (l.length + 2); }

/**
 * The options in a new order: least like the last songs, most like what they keep. An option is anything with the fields of a record that it knows ({band: ['pad:strings'], mode, bpm, hook ...}), of itself or under `traits`.
 * [{option, score, like: how much the last songs have of it 0..1, for: liked, against: refused}]
 */
export function chosen(d, options, { but = null } = {}) {
  const last = recent(d, but), feel = likings(d), lean = leaning(d), all = last.reduce((a, x) => a + x.weight, 0);
  return options.map((option, i) => {
    const t = option.traits || option, each = last.map(({ r }) => likeness(t, r)), like = last.length ? 0.6 * each.reduce((a, x, k) => a + x * last[k].weight, 0) / all + 0.4 * Math.max(...each.map((x, k) => isWork(last[k].r) ? x : 0.8 * x)) : 0, fams = [...families(t.band)], bad = fams.filter(f => feel[f]?.like < -0.15), good = fams.filter(f => feel[f]?.like > 0.15);
    const taste = bad.reduce((a, f) => a + 1.6 * feel[f].like, 0) + Math.min(good.reduce((a, f) => a + 0.4 * feel[f].like, 0), 0.6) + (t.mode ? 0.35 * lean * (t.mode === 'minor' ? 1 : -1) : 0); return { option, score: Math.round((taste - 2 * like) * 1000) / 1000, like: Math.round(like * 100) / 100, for: good, against: bad, i };
  }).sort((a, b) => b.score - a.score || a.i - b.i).map(({ i, ...x }) => x);
}

const and = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '', BEGAN = { tune: 'their own tune', sound: 'a recording or a loop', style: 'a style' };
/** Five lines at most, for Claude: '' while there is nothing to tell */
export function knownOf(d, but = null) {
  const last = lastSongs(d, but).filter(isWork), out = []; if (!last.length) return ''; const near = last.slice(0, 5), feel = Object.entries(likings(d)), often = near.length >= 3 ? [...new Set(near.flatMap(r => [...families(r.band)]))].filter(f => !['808', 'bass'].includes(f) && near.filter(r => families(r.band).has(f)).length >= Math.ceil(near.length * 0.6)) : [];
  out.push(`Their last songs: ${last.slice(0, 3).map(r => `${r.style || 'a song'}, ${r.mode}, ${r.bpm} BPM, with ${and([...families(r.band)].filter(f => f !== 'bass').slice(0, 5).map(called)) || 'drums alone'}`).join('; ')}.`);
  if (near.length >= 3) { const modes = new Set(near.map(r => r.mode)), stale = [...(often.length ? [and(often.slice(0, 5).map(called))] : []), ...(modes.size === 1 ? [`a ${near[0].mode} key`] : []), ...(new Set(near.map(r => r.hook).filter(Boolean)).size === 1 && near[0].hook ? ['the same chords in the chorus'] : [])]; if (stale.length) out.push(`Most of these had ${and(stale)}: a new song should sound different, unless they ask for the same.`); }
  const no = feel.filter(([, l]) => l.like <= -0.35).sort((a, b) => a[1].like - b[1].like), yes = feel.filter(([, l]) => l.yes >= 2 && l.like > 0.3).sort((a, b) => b[1].like - a[1].like); if (no.length) out.push(`They take out ${and(no.slice(0, 3).map(([f]) => called(f)))}: use them only when they ask.`); if (yes.length) out.push(`They like to add ${and(yes.slice(0, 3).map(([f]) => called(f)))}.`);
  const began = last.slice(0, 10), top = Object.entries(BEGAN).map(([k, t]) => [t, began.filter(r => r.began === k).length]).sort((a, b) => b[1] - a[1])[0], lean = leaning(d); if (began.length >= 3 && top[1] >= began.length * 0.6 && top[0] !== BEGAN.style || Math.abs(lean) >= 0.5) out.push([began.length >= 3 && top[1] >= began.length * 0.6 && top[0] !== BEGAN.style ? `They mostly begin with ${top[0]}.` : '', Math.abs(lean) >= 0.5 ? `Left to themselves they write in ${lean > 0 ? 'minor' : 'major'}.` : ''].filter(Boolean).join(' ')); return out.slice(0, 5).join('\n');
}
