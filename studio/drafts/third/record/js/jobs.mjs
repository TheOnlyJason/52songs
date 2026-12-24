import { readFileSync, writeFileSync, readdirSync } from 'fs';
const R = '/tmp/claude-0/s/704629355729/scratchpad/third/record', only = process.argv.slice(3), names = readdirSync(`${R}/proj`).filter(f => /^[a-z]+0-done\.json$/.test(f)).map(f => f.replace('-done.json', '')).filter(n => !only.length || only.includes(n)), out = [];
for (const n of names) {
  const p = JSON.parse(readFileSync(`${R}/proj/${n}-done.json`)), hook = p.sections.find(s => s.hook && s.len >= 8 * p.bar) || p.sections.find(s => s.hook), verse = p.sections.find(s => /^verse/i.test(s.name)) || p.sections.find(s => !s.hook && s.t > 0);
  if (process.argv[2] === 'whole') { out.push({ proj: `${n}-done.json`, out: `${n}-done` }); continue; }
  for (const [k, s] of [['hook', hook], ['verse', verse]]) out.push({ proj: `${n}-done.json`, out: `${n}-${k}`, parts: true, from: s.t, to: s.t + Math.min(s.len, 8 * p.bar), whole: true });
}
if (process.argv[2] === 'whole') for (const w of ['w01', 'w12']) out.push({ proj: `${w}.json`, out: `${w}-page` }); else for (const w of ['w01', 'w12']) { const p = JSON.parse(readFileSync(`${R}/proj/${w}.json`)), hook = p.sections.find(s => s.hook), verse = p.sections.find(s => /^verse/i.test(s.name)); for (const [k, s] of [['hook', hook], ['verse', verse]]) out.push({ proj: `${w}.json`, out: `${w}-${k}`, parts: true, from: s.t, to: s.t + Math.min(s.len, 8 * p.bar), whole: p.tracks.length < 15 }); }
writeFileSync(`${R}/an/jobs-${process.argv[2]}.json`, JSON.stringify(out)); console.log(out.length, 'jobs');
