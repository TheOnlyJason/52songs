const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l;
  const r = await page.evaluate(async () => { const F = await import('/find.js'); const l = F.entries(studio); return l.map(e => `${e.kind}: ${e.label}${e.key ? ` [${e.key}]` : ''}`); });
  const by = {}; for (const s of r) { const k = s.split(':')[0]; by[k] = (by[k] || 0) + 1; } console.log(r.length, JSON.stringify(by)); l.write('commands.txt', r.join('\n')); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
