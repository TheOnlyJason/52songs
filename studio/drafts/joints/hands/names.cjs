const { start, limit } = require('./lib.cjs'); limit(120);
const SAMPLE = () => { const sample = async () => ({ text: 'x', stop: 'end' }); sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample }; };
(async () => {
  const s = await start('big', { init: SAMPLE }); const { page, ev, wait } = s; await s.block('Lead vocal', 1);
  const l = await ev(async () => { const m = await import('/find.js'); const e = m.entries ? m.entries(studio) : null; return e && e.map(x => `${x.label} [${x.group || x.kind || x.what || ''}]${x.key ? ` (${x.key})` : ''}`); }); console.log(l ? l.length : 'no list'); console.log((l || []).join('\n'));
  await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
