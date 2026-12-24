// a MIDI file dropped on the timeline, and in the Sound Finder
const { run, at, withClaude, drop } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300); const n = await page.evaluate(() => studio.project.tracks.length);
  await drop(page, __dirname + '/snd/chords.mid', 'chords.mid'); await page.waitForTimeout(2500); console.log('dropped on the timeline:', await t.say(), 'new instruments', await page.evaluate(n => studio.project.tracks.length - n, n)); await t.shot('e3-midi');
  await page.locator('#rail [data-v=sounds]').click(); await page.waitForTimeout(500); const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add sounds from my device' }).click()]); await fc.setFiles([__dirname + '/snd/chords.mid']); await page.waitForTimeout(2500); console.log('in the Sound Finder:', await t.say()); 
  await page.click('#export'); await page.waitForTimeout(200); const [f2] = await Promise.all([page.waitForEvent('filechooser'), t.item(/Open a project file/)]); await f2.setFiles([__dirname + '/snd/chords.mid']); await page.waitForTimeout(1500); console.log('as a project file:', await t.say());
});
