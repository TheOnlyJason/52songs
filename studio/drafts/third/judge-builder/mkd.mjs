// D: staged with what is cheap: levels, balance, one shared room in place of the reverbs inside the instruments, volume rides, overtones on the bass; width effect on at most two instruments; no equaliser in every channel
import { readFileSync, writeFileSync } from 'fs';
const I = await import('/tmp/claude-0/s/704629355729/scratchpad/third/record/js/improve.mjs'), R = '/tmp/claude-0/s/704629355729/scratchpad/third/record', place = JSON.parse(readFileSync(`${R}/an/place.json`));
for (const s of ['pop', 'trap', 'house', 'poppunk']) {
  const a = JSON.parse(readFileSync(`proj/${s}-A.json`, 'utf8')); let p = I.levels(a, Object.fromEntries(Object.entries(place[`${s}0`] || {}).map(([k, v]) => [k, Math.min(v * 0.7, 5)])));
  p = I.phone(p); p = { ...p, tracks: p.tracks.map(t => { const { b, ...strip } = t.strip || {}; const { strip: _, ...rest } = t; return Object.keys(strip).length ? { ...rest, strip } : rest; }) };
  p = I.wide(p, { spread: 0.5, mix: 0.75 }); let w = 0; p = { ...p, tracks: p.tracks.map(t => ({ ...t, rack: (t.rack || []).filter(u => u.fx !== 'studio_wide' || (['chords', 'pad'].includes(t.role) && w++ < 2)) })) };
  p = I.room(p, { size: 0.42, dark: 0.35, drums: 0.16, lead: 0.2, music: 0.2 }); p = I.ride(p, { verse: -3, drums: -2, build: -4 }); p = { ...p, tracks: p.tracks.map(t => t.lines ? { ...t, lines: { vol: t.lines.vol } } : t) };
  p = { ...p, scale: { ...p.scale, fx_level: ['amp_slide'] }, tracks: p.tracks.map(t => ({ ...t, fx: t.fx.map(u => u.fx === 'reverb' ? { fx: 'level', a: { amp: 1 }, kd: 1, ...(u.up !== undefined ? { up: u.up } : {}) } : u) })) };
  writeFileSync(`proj/${s}-D.json`, JSON.stringify(p)); console.log(s, p.tracks.map(t => `${t.id}:${t.pan || 0}/${t.send || 0}/${(t.rack || []).map(u => u.fx)}`).join(' '));
}
