const { own, tokens } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; console.log(await page.evaluate(() => ({ playing: studio.player.playing, pos: studio.player.position, open: Boolean(studio.takes.open), sel: [...studio.state.sel] })));
  await l.shot('own-kept.png');
  const W = { boring: 'this is boring', festival: 'make the hook hit like a festival', verse2: 'write me a second verse that answers the first, with words' };
  for (const [k, w] of Object.entries(W)) { const r = await l.wish(w, { answer: 'x' }); const s = l.prompt(r); l.write(`p-own-${k}.txt`, s); console.log(k, 'chars', s.length, 'tokens about', tokens(s), r ? r.turns.map(t => [t.role, t.content.length]) : ''); await page.click('.chat button:text-is("New conversation")'); }
  require('fs').writeFileSync('own-project.json', JSON.stringify(await page.evaluate(() => studio.project)));
  console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
