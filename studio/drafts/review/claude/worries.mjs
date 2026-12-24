import { songs, mod } from './lib.mjs';
const which = process.argv[2] || 'now', verbose = process.argv[3];
const l = await songs('now'), O = await mod(which, 'src/ops.js'), C = await mod(which, 'src/chat/check.js'), S = await mod(which, 'src/sounds/index.js'), M = await mod(which, 'src/model.js');
const wishes = {
  'tempo -10%': p => [{ op: 'tempo', bpm: Math.round(p.bpm * 0.9) }], 'tempo +10%': p => [{ op: 'tempo', bpm: Math.round(p.bpm * 1.1) }], 'tempo -20%': p => [{ op: 'tempo', bpm: Math.max(40, Math.round(p.bpm * 0.8)) }],
  'swing 30 on drums': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, swing: 30 }],
  'swing 60 on drums': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, swing: 60 }],
  'swing 50 on all played': p => [{ op: 'groove', tracks: p.tracks.filter(t => t.kind !== 'audio').map(t => t.name), swing: 50 }],
  'loosen 10 drums': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, loosen: 10 }],
  'loosen 15 drums': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, loosen: 15 }],
  'loosen 20 drums': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, loosen: 20 }],
  'tighten 100 drums': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, tighten: 100 }],
  'tighten 50 drums': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, tighten: 50 }],
  'push drums 15': p => [{ op: 'groove', tracks: p.tracks.find(t => t.kind === 'drums').name, push: 15 }],
  'key +2': () => [{ op: 'key', by: 2 }], 'key -3': () => [{ op: 'key', by: -3 }],
  'repeat a section': p => [{ op: 'repeat_section', section: p.sections[Math.floor(p.sections.length / 2)].name }],
  'remove a section': p => [{ op: 'remove_section', section: p.sections[Math.floor(p.sections.length / 2)].name }],
  'last section +1 semitone': p => { const s = p.sections.filter(s => s.hook).at(-1); return [{ op: 'transpose', tracks: p.tracks.filter(t => t.kind === 'notes').map(t => t.name), bars: s.name, by: 1 }]; },
  'louder bass': p => [{ op: 'level', tracks: p.tracks.find(t => t.role === 'bass').name, db: 2 }],
};
const sum = {}; for (const [w, f] of Object.entries(wishes)) { let any = 0, heavy = 0; const say = []; for (const [n, p0] of l) { const p = M.prepare(p0); let r; try { r = O.apply(p, f(p)); } catch (e) { console.log(n, e.message); continue; } if (r.failed.length) { console.log(w, n, 'FAILED', r.failed[0].why.slice(0, 120)); continue; } const bad = C.worries(p, r.project, { moved: r.moved }), hv = bad.heavy || bad; if (bad.length) any++; if (hv.length) { heavy++; say.push(`${n}: ${hv.slice(0, 2).join(' || ')}`); } }
  console.log(`${w}: ${heavy} of ${l.length} songs with an alarm that holds the answer back, ${any} with any`); if (verbose) for (const s of say.slice(0, +verbose)) console.log('    ', s.slice(0, 420)); }
