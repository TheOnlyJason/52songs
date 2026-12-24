import { names } from './chat/plain.js';
import { chordName, chordsOf, readChord } from './brain/harmony.js';
import { index, lengthOf } from './model.js';
import { sounding } from './score.js';
import { parseKey } from './theory.js';

const EPS = 1e-3, PITCH = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, pc = n => ((Math.round(n) % 12) + 12) % 12;
const ASKS = /^(?:(?:show|tell) me |find |list )?(?:where|when|which bars|what bars|in which bars|(?:all |the )?bars (?:with|where|that|in which|having))\b/i, SMALL = new Set('where when which what bars bar in with that having is are does do did the a an all find show me tell list there it song this my play plays playing played have has had use uses used come comes sound sounds sounding note notes chord chords of on to go goes and hear can i we you be'.split(' '));
const SILENT = new Set('silent silence quiet rest rests resting pause pauses paused missing absent off empty out stop stops'.split(' ')), SUNG = /\b(?:sing|sings|sung|say|says|said|word|words|lyric|lyrics)\b/i;
const listed = l => l.reduce((out, b) => { const e = out.at(-1); if (e && e[1] === b - 1) e[1] = b; else out.push([b, b]); return out; }, []);

/**
 * "Where does the bass play Eb", "bars with F minor", "where is the kick silent", "where do we sing again":
 * {title, places: [{bars: [from, to], at: beat}]}, or null when it is no such question or not every word of it is understood.
 */
export function whereIs(p, typed) {
  const said = String(typed).trim().replace(/[?!.]+$/, ''); if (!ASKS.test(said)) return null; const bars = Math.max(Math.round(lengthOf(p) / p.bar), 1), of = beat => Math.floor(beat / p.bar + EPS) + 1, answer = (title, l) => ({ title, places: listed([...new Set(l)].sort((a, b) => a - b).filter(b => b >= 1 && b <= bars)).map(([a, b]) => ({ bars: [a, b], at: (a - 1) * p.bar })) });
  if (SUNG.test(said)) {
    const m = /["“'‘](.+?)["”'’]/.exec(said) || /\b(?:sing|sings|sung|say|says|said|words?|lyrics?)\s+(.+)$/i.exec(said) || /\b(?:is|are)\s+(.+?)\s+sung\b/i.exec(said); if (!m) return null; const bare = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(), want = bare(m[1].replace(/^(?:the )?(?:words?|line) /i, '')); if (!want) return null; const hits = [];
    for (const t of p.tracks) if (t.kind === 'notes' && !t.mute) { let text = ''; const at = []; for (const h of sounding(p, t.id)) { const w = h.m.w; if (!w || w === '~') continue; const more = bare(w.replace(/~/g, '')), joined = /-$/.test(w); for (const ch of more) { text += ch; at.push(h.t); } if (!joined) { text += ' '; at.push(h.t); } } for (let i = ` ${text}`.indexOf(` ${want}`); i >= 0; i = ` ${text}`.indexOf(` ${want}`, i + 1)) hits.push(of(at[i])); }
    return answer(`Sung: ${m[1]}`, hits);
  }
  const called = names(p), x = index(p); let left = ` ${said.toLowerCase().replace(/♭/g, 'b').replace(/♯/g, '#').replace(/[’']/g, '').replace(/[^a-z0-9#/ ]+/g, ' ').replace(/\s+/g, ' ').trim()} `.replace(/ ([a-g][#b]?) (minor|min|major|maj|sharp|flat)(?= )/g, ' $1$2').replace(/ a $/, ' a% ').replace(/ chords?(?= [a-g][#b%]?[^ ]* $)/, ' ').replace(/( [a-g][#b]?[^ ]*) chords? $/, '$1 '), who = null; for (const w of [...called.keys()].sort((a, b) => b.length - a.length)) if (left.includes(` ${w} `)) { if (who || !called.get(w)) return null; who = called.get(w); left = left.replace(` ${w} `, ' '); }
  const words = left.trim().split(' ').filter(w => !SMALL.has(w)).map(w => w.replace('%', '')), silent = words.some(w => SILENT.has(w)) || / not | never | doesnt | isnt /.test(left), rest = words.filter(w => !SILENT.has(w) && !/^(?:not|never|doesnt|isnt)$/.test(w)), track = who && x.tracks.get(who.split('#')[0]), row = who?.includes('#') ? track.rows.indexOf(who.split('#')[1]) : null, name = row === null ? track?.name : `${track.rows[row]} (${track.name})`, heard = (t, r = null) => sounding(p, t.id).filter(h => r === null || h.row === r);
  if (track && !rest.length) { const on = new Set(); for (const h of heard(track, row)) { const end = Math.min(h.t + (track.kind === 'drums' ? 0.01 : h.m.l), h.c.t + h.c.len, bars * p.bar); for (let b = of(h.t); (b - 1) * p.bar < end - 0.05 || b === of(h.t); b++) on.add(b); } return silent ? answer(`${name}: silent`, Array.from({ length: bars }, (_, i) => i + 1).filter(b => !on.has(b))) : answer(`${name}: plays`, [...on]); }
  if (silent || !rest.length || row !== null) return null; const text = rest.join(' '), one = /^([a-g])(#|b|sharp|flat)?(-?\d)?$/.exec(text), key = parseKey(p.key);
  if (one && (track || /\bnotes?\b/i.test(said))) { const n = PITCH[one[1]] + (/#|sharp/.test(one[2] || '') ? 1 : /b|flat/.test(one[2] || '') ? -1 : 0), exact = one[3] === undefined ? null : n + (Number(one[3]) + 1) * 12, label = `${one[1].toUpperCase()}${/#|sharp/.test(one[2] || '') ? '#' : one[2] ? 'b' : ''}${one[3] ?? ''}`; return answer(`${track ? track.name : 'Any instrument'}: ${label}`, (track ? [track] : p.tracks).filter(t => t.kind === 'notes' && !t.mute).flatMap(t => heard(t)).filter(h => exact === null ? pc(h.n) === pc(n) : h.n === exact).map(h => of(h.t))); }
  if (track) return null; const c = readChord(text.replace(/^([a-g])(sharp|flat)/, (_, a, b) => a + (b === 'sharp' ? '#' : 'b')).replace(/^([a-g][#b]?)(minor|min)$/, '$1m').replace(/^([a-g][#b]?)(major|maj)$/, '$1').replace(/^[a-g]/, m => m.toUpperCase())); if (!c) return null;
  // "F minor" also means the bars with an Fm7, and a bare fifth that the key makes minor.
  const third = l => l.has(pc(c.root + 3)) ? 'm' : l.has(pc(c.root + 4)) ? 'M' : '', plain = c.kind === '' || c.kind === 'm', fits = k => k.name && k.root === c.root && (k.kind === c.kind || (plain && third(k.full || k.pcs) === (c.kind === 'm' ? 'm' : 'M'))); return answer(`Chord ${chordName(c, key)}`, chordsOf(p).filter(k => fits(k) && k.len > 0.2).flatMap(k => { const l = []; for (let b = of(k.at); (b - 1) * p.bar < k.at + k.len - 0.05; b++) l.push(b); return l; }));
}
