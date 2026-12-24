// What Mix Doctor finds in the loops new songs begin with: node test/tools/seeds-doctor.cjs [styles]. Not part of the test run: it takes minutes.
const { open } = require('../page.cjs');
(async () => {
  const t = await open({}), { page } = t, only = process.argv.slice(2), list = await page.evaluate(async only => { const { STYLES, turnsOf } = await import('./rack/styles.js'); return STYLES.filter(s => s.id !== 'empty' && (!only.length || only.includes(s.id))).flatMap(s => Array.from({ length: turnsOf(s.id) }, (_, turn) => [s.id, turn])); }, only);
  for (const [style, turn] of list) { const found = await page.evaluate(async ([style, turn]) => { const { build } = await import('./rack/styles.js'), { check } = await import('./doctor/checkup.js'), r = await check(build({ style, turn }), { fixes: false, sections: false }); r.close(); return r.found.map(x => x.title); }, [style, turn]); console.log(`${style} ${turn}: ${found.join('; ') || 'nothing'}`); }
  await t.close(); process.exit(0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
