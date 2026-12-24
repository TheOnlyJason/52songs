import { S, M, built, typed, hooks, words, linesOf, song } from './lib.mjs';
const { sonicPi } = await import(`${S}/src/export/sonicpi.js`), { midiFile } = await import(`${S}/src/export/midi.js`);
let p = built('pop'); const H = hooks.hookOf(p), s = p.sections.find(x => x.t === H.spans[0].t); p = typed(p, H.track, s);
const r = sonicPi(p), t = typeof r === 'string' ? r : r.text || r.code || JSON.stringify(r).slice(0, 200); console.log('Sonic Pi:', t.split('\n').filter(l => /light|came back|VOX/i.test(l)).slice(0, 6).join('\n')); 
const b = midiFile(p), txt = new TextDecoder('latin1').decode(b.buffer ? b : new Uint8Array(b)); const l = [...txt.matchAll(/\xff\x05([\s\S])/g)].map(m => { const n = m[1].charCodeAt(0), at = m.index + 3; return txt.slice(at, at + n); }); console.log('MIDI lyrics:', l.length, JSON.stringify(l.slice(0, 24).join('')));
const bare = t => t.toLowerCase().replace(/[^a-z]/g, ''); const all = linesOf(p).map(l => l.text).join(' '); console.log('same as Words:', bare(l.join('')) === bare(all));
