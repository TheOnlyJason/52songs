const { start, limit } = require('./lib.cjs'); limit(200);
(async () => {
  for (const size of ['big', 'low', 'phone', 'side']) {
    const s = await start(size); const { page, ev, shot, wait } = s;
    await shot(`${size}-start`);
    for (const d of await ev(() => [...studio.shell.desks.keys()])) { await ev(id => studio.shell.go(id), d); await wait(400); await shot(`${size}-desk-${d}`); }
    console.log(size, await ev(() => ({ desks: [...studio.shell.desks.keys()], tools: [...studio.shell.tools.keys()], errors: 0 })), s.errors);
    await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
