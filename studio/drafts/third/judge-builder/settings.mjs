import { readFileSync, readdirSync } from 'fs';
const R = '/tmp/claude-0/s/704629355729/scratchpad/third/record/proj/';
for (const f of readdirSync(R).filter(f => /-done\.json$/.test(f))) {
  const p = JSON.parse(readFileSync(R + f, 'utf8'));
  const t = p.tracks, n = k => t.filter(k).length;
  console.log(f.padEnd(24), `tracks ${t.length}, pan ${n(x => x.pan)}, send ${n(x => x.send)}, strip ${n(x => x.strip && Object.keys(x.strip).length)}, rack ${n(x => x.rack?.length)}, duck ${n(x => x.duck)}, lines ${n(x => x.lines)}, loop fx ${t.map(x => x.fx.map(u => u.fx).join('+') || '-').join(' ')}`, '| mix', Object.keys(p.mix || {}).join(), JSON.stringify(p.mix?.rack?.map(u => u.fx)), 'KB', Math.round(JSON.stringify(p).length / 1024));
}
