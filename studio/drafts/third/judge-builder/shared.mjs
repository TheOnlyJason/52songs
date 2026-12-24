// the staged songs again, but the reverb inside every instrument is gone and the shared room does its work; the width effect only where the sound is mono and long
import { readFileSync, writeFileSync } from 'fs';
for (const s of ['pop', 'trap', 'house', 'poppunk']) {
  const p = JSON.parse(readFileSync(`proj/${s}-B.json`, 'utf8')); let n = 0;
  const q = { ...p, scale: { ...p.scale, fx_level: ['amp_slide'] }, tracks: p.tracks.map(t => ({ ...t, send: t.fx.some(u => u.fx === 'reverb') ? Math.max(t.send || 0, 0.2) : t.send, fx: t.fx.map(u => u.fx === 'reverb' ? (n++, { fx: 'level', a: { amp: 1 }, kd: 1, ...(u.up !== undefined ? { up: u.up } : {}) }) : u) })) };
  writeFileSync(`proj/${s}-C.json`, JSON.stringify(q));
  const a = JSON.parse(readFileSync(`proj/${s}-A.json`, 'utf8')); writeFileSync(`proj/${s}-A0.json`, JSON.stringify({ ...a, scale: { ...a.scale, fx_level: ['amp_slide'] }, tracks: a.tracks.map(t => ({ ...t, fx: t.fx.map(u => u.fx === 'reverb' ? { fx: 'level', a: { amp: 1 }, kd: 1, ...(u.up !== undefined ? { up: u.up } : {}) } : u) })) }));
  console.log(s, 'reverbs replaced', n);
}
