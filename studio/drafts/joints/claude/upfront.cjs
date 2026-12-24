// "bring the lead vocal up front": Claude takes the ready setting of that name. Measured with Claude's own tool "listen"
const { start, shot } = require('./lib.cjs');
(async () => {
  const t = await start(), { page, say } = t; const line = s => s.split('\n').filter(l => /Lead vocal/.test(l)).join(' ').trim();
  await t.play(async tools => { const a = await tools.listen({ bars: 'Chorus 1' }); const c = await tools.change({ title: 'Lead vocal up front', ops: [{ op: 'effect', tracks: 'Lead vocal', named: 'up front' }] }); const b = await tools.listen({ bars: 'Chorus 1' }); window.got = [a, c, b]; return 'The lead vocal stands up front now, dry and near.'; });
  const r = await say('the singer drowns in the chorus, bring her up front', { wait: 90000 }); console.log('Claude is asked:', r.asked, '| the card:', JSON.stringify(r.change)); const g = await page.evaluate(() => got); console.log('before:', line(g[0])); console.log('the operation answers:', g[1].split('\n').join(' / ')); console.log('after: ', line(g[2])); await shot(page, 'upfront'); console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(String(e).slice(0, 500)); process.exit(1); });
