// FL keys on, a change is open (from the Arranger): C is told to lead to the next part of the change
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s;
  for (const fl of [false, true]) {
    if (fl) { await page.click('#help'); await page.click('#all-keys'); await wait(200); await shot('flc-allkeys'); await page.click('#dialog .body button'); await wait(200); await shot('flc-allkeys-on'); await page.keyboard.press('Escape'); await wait(200); await shot('flc-after-dialog'); console.log('fl', await ev(() => studio.flKeys.fl), 'message', await ev(() => say_())); }
    // a change by a tool: the menu of the notes, Ghostwriter, Finish this loop is not there in a finished song; a change by words is
    await ev(() => studio.shell.show('arrange')); await wait(900); await shot(`flc-arrange-${fl}`);
    await page.locator('.tool.arrange button', { hasText: /^Shorter$/ }).click(); await wait(300); await page.click('.tool.arrange [data-k=make]'); await wait(1500);
    console.log('open change:', await ev(() => studio.takes.open && { title: studio.takes.open.title, versions: studio.takes.open.versions.length, pieces: studio.takes.pieces().length })); await shot(`flc-take-${fl}`);
    await ev(() => studio.shell.hide()); await s.block('Drums', 1); const at = await ev(() => { const c = studio.index.clips.get(studio.state.clip); studio.do.song.to(c.t + 2); return { id: c.id, t: c.t, len: c.len }; }); await wait(200); await ev(() => studio.player.pause());
    for (const k of ['c', 'c', 'Shift+c']) { const was = await ev(() => ({ n: studio.project.clips.length, at: studio.takes.at, past: studio.model.past.length })); await page.keyboard.press(k); await wait(400); console.log(`fl ${fl}  ${k}`.padEnd(20), JSON.stringify(was), '->', JSON.stringify(await ev(() => ({ n: studio.project.clips.length, at: studio.takes.at, past: studio.model.past.length, label: studio.model.past.at(-1)?.label }))), 'bar says:', await page.textContent('#take .takes-what small')); }
    await shot(`flc-c-${fl}`); await ev(() => { studio.takes.takeBack(); }); await wait(400);
  }
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
