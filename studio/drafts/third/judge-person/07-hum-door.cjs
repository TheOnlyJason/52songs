// newcomer with a tune in the head: "Sing or play into it", "Play on keys" on the start page; then an empty song: is there a way to hum a melody into it?
const { start } = require('./j.cjs');
(async () => {
  for (const door of ['Sing or play into it', 'Play on keys', 'Hear a finished song', 'Jam with a band', 'Take a song apart']) {
    const t = await start({ fresh: true }), { page } = t;
    const b = page.getByRole('button', { name: new RegExp(door) }).first(); await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(1500);
    console.log(door, '->', JSON.stringify(await page.evaluate(() => ({ song: studio.project.title, week: studio.state.week, tool: studio.state.tool, desk: studio.state.desk, stage: !!document.querySelector('dialog[open], .stage'), playing: studio.player.playing, panel: document.querySelector('#tool')?.innerText.replace(/\s+/g, ' ').slice(0, 260) }))));
    await t.shot('07-' + door.split(' ')[0]); console.log('errors', t.errors); await t.close();
  }
})();
