const { start } = require('./lib.cjs');
(async () => {
  const t = await start(), { page, say } = t; await t.play(async () => 'CLAUDE'); const st = () => page.evaluate(() => JSON.stringify({ aim: studio.chat.aim().label, kind: studio.chat.aim().kind, loop: studio.state.loop, looping: studio.state.looping, sel: [...studio.state.sel].slice(0, 3), about: studio.chat.about, mode: studio.state.mode }));
  console.log('start', await st());
  for (const s of ['where is the hook', 'how do i loop the chorus', 'where is my song', 'where is the kick silent', 'can i record here', 'can i export this', 'can i undo that', 'can i delete this']) { const r = await say(s); await page.waitForTimeout(300); console.log(`${s} -> ${r.asked ? 'CLAUDE' : r.text}`, await st()); }
  await t.close();
})().catch(e => { console.error(e); process.exit(1); });
