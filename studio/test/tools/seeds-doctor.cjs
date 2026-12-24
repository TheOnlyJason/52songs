// What Mix Doctor finds in the loops new songs begin with: node test/tools/seeds-doctor.cjs [styles]. trap:77 is the song that src/fresh makes of the number 77. Not part of the test run: it takes minutes.
const { open } = require('../page.cjs');
(async () => {
  const t = await open({}), { page } = t, own = process.argv.slice(2).filter(a => a.includes(':')).map(a => a.split(':')), only = process.argv.slice(2), list = own.length ? own : await page.evaluate(async only => { const { STYLES, turnsOf } = await import('./rack/styles.js'); return STYLES.filter(s => s.id !== 'empty' && (!only.length || only.includes(s.id))).flatMap(s => Array.from({ length: turnsOf(s.id) }, (_, turn) => [s.id, turn])); }, only);
  for (const [style, turn] of list) { const found = await page.evaluate(async ([style, turn]) => { const { build, styleOf } = await import('./rack/styles.js'), { fresh } = await import('./fresh/index.js'), { check } = await import('./doctor/checkup.js'), r = await check(typeof turn === 'string' ? build({ style, own: fresh(styleOf(style), +turn) }) : build({ style, turn }), { fixes: false, sections: false }); r.close(); return r.found.map(x => x.title); }, [style, turn]); console.log(`${style} ${turn}: ${found.join('; ') || 'nothing'}`); }
  await t.close(); process.exit(0);
})().catch(e => { console.log(`FAIL ${e.stack}`); process.exit(1); });
