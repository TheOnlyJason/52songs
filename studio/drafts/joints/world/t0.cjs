const { world, wait } = require('./kit.cjs');
(async () => {
  const w = await world(), a = await w.win(), b = await w.win('old/index.html');
  console.log('new', await a.ev(() => [studio.project.title, studio.shell.tools.size, studio.state.save]), a.errors.slice(0, 3));
  console.log('old', await b.ev(() => [studio.project.title, studio.shell.tools.size, studio.state.save, Boolean(studio.words)]), b.errors.slice(0, 3));
  await w.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
