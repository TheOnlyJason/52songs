// Kind of section: does the name on the timeline follow? is there any way to type a name for a section, to cut a section in two?
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  const sec = () => page.evaluate(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(); return studio.project.sections.map((s, i) => ({ name: s.name, kind: studio.brain.facts.sections[i].kind, hook: s.hook, x: r.left + v.x(s.t) + 20, y: r.top + v.mini + v.parts / 2, bars: s.len / studio.project.bar })); });
  let s = await sec(); console.log(JSON.stringify(s));
  await page.mouse.click(s[0].x, s[0].y); await page.waitForTimeout(250); await t.item(/Kind of section/); await page.waitForTimeout(250); await page.locator('[role^=menuitem]', { hasText: /^Chorus$/ }).click(); await page.waitForTimeout(500); console.log('after "Chorus":', JSON.stringify(await sec()), await t.say()); await t.shot('d4-kind');
  // simple wishes in the chat
  for (const w of ['rename this section to Hook', 'call this section Hook', 'add a marker at bar 5', 'split this section at bar 5', 'insert 4 empty bars at the start', 'set the tempo to 90 at bar 5', 'make bar 8 a 2/4 bar', 'sidechain the 808 to the kick', 'pan the hat left', 'humanize the hats', 'strum the choir', 'automate the filter of the keys', 'record the filter', 'swing 60', 'bounce the melody', 'layer the melody with a bell', 'save this sound', 'make the melody brighter', 'put a delay on the melody', 'reverse the melody', 'half time drums', 'double time hats', 'add a flam to the clap', 'make the hats 1/32 at the end of bar 4']) {
    const r = await page.evaluate(async w => { const { understood } = await import('./chat/plain.js'); const u = understood(studio.project, w, { sel: { kind: 'section', section: 'Part 1' }, sounds: studio.sounds.library() }); return u; }, w); console.log(`"${w}" ->`, r ? JSON.stringify(r).slice(0, 160) : 'Claude');
  }
});
