// E: like D, but the lift is a volume curve of the whole mix, which lies behind the limiter of the finish: verse and intro 1.8 dB down, the build climbs from 3.5 dB down, a dip of half a bar before the hook
import { readFileSync, writeFileSync } from 'fs';
const { facts } = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/brain/facts.js'), M = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/model.js');
const g = d => Math.round(10 ** (d / 20) * 1000) / 1000;
for (const s of ['pop', 'trap', 'house', 'poppunk']) {
  const p = JSON.parse(readFileSync(`proj/${s}-D.json`, 'utf8')), F = facts(M.prepare(JSON.parse(JSON.stringify(p)))), vol = [];
  F.sections.forEach((x, i) => { const a = x.from, b = x.to - 0.02, next = F.sections[i + 1]; if (x.hook) vol.push([a, 1], [b, 1]); else if (next?.hook) vol.push([a, g(-3.5)], [b - 2, g(-1)], [b - 1.98, g(-6)], [b, g(-6)]); else vol.push([a, g(-1.8)], [b, g(-1.8)]); });
  writeFileSync(`proj/${s}-E.json`, JSON.stringify({ ...p, mix: { ...p.mix, lines: { vol } } }));
}
