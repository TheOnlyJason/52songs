// a drum loop cut into its hits: what is there then, can it be played on the letters
const { run, at, withClaude, toWav } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('empty'); await page.waitForTimeout(300);
  await page.locator('#rail [data-v=sounds]').click(); await page.waitForTimeout(500); t.reset();
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add sounds from my device' }).click()]); await fc.setFiles([__dirname + '/snd/zork drum loop.wav']); await page.waitForTimeout(3000);
  await page.locator('.sounds li').first().locator('.opt').click(); await page.waitForTimeout(250); await t.item(/Cut into its/); await page.waitForTimeout(1500); console.log(await t.say()); await t.shot('c8-cut');
  await page.locator('#tool-close').click(); await page.waitForTimeout(500); await t.shot('c8-cut2');
  console.log(JSON.stringify(await page.evaluate(() => { const k = studio.project.tracks.at(-1), q = studio.project.patterns.find(q => q.track === k.id); return { name: k.name, rows: k.rows, len: q.len, notes: q.notes.map(n => [n.t, n.x || 0]), v0: k.voices[1] }; })));
  // Play: the pads for this kit
  await page.locator('#rail [data-v=play]').click(); await page.waitForTimeout(1500); await t.shot('c8-play'); console.log(await page.evaluate(() => document.querySelector('#tool').innerText.replace(/\n+/g, ' | ').slice(0, 900)));
});
