// smoke test: the song plays, pause, silence
const { start, show, run } = require('./lib.cjs');
run(async () => {
  const { t, page, ev, snap, listen, wait, close, sounds } = await start();
  show('at rest', await snap()); show('peak at rest', await listen(500));
  await page.keyboard.press('Space'); show('sounds', await sounds()); await wait(1000); show('playing', await snap()); show('peak', await listen(1000));
  await page.keyboard.press('Space'); await wait(300); show('paused', await snap()); show('peak', await listen(1000)); show('errors', t.errors); await close();
});
