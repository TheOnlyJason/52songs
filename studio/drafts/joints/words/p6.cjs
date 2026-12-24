const { start } = require('./kit.cjs');
// Claude writes a verse; meanwhile the person goes on working
(async () => {
  const P = await start(), { page } = P; await P.style('pop'); await P.song(); await P.wordsPage(); await P.ev(() => { window.slow = 4000; });
  const verse = async () => (await P.read()).find(s => /Verse 1/.test(s.name)).lines.slice(0, 4);
  const ask = async (what, meanwhile) => { const had = await P.ev(() => asked.length); await P.press(/^Write a verse/, '.words'); await P.press(/^Verse 1/, '#menu'); await P.until(n => asked.length > n, had); await P.wait(800); const waits = await P.say(); await meanwhile(); await P.wait(4500); console.log(`-- ${what}`); console.log('   while waiting:', waits); console.log('   asked Claude', await P.ev(n => asked.length - n, had), 'time; the page says:', await P.say()); console.log('   Verse 1:', JSON.stringify(await verse()), '| a change waits:', await P.ev(() => studio.takes.open?.title || null)); };
  await ask('the volume of the bass is moved', async () => { const s = page.locator('#song input[type=range]').nth(1); const b = await s.boundingBox(); await page.mouse.click(b.x + b.width * 0.3, b.y + b.height / 2); await P.wait(200); console.log('   (bass is at', await P.ev(() => studio.project.tracks.find(t => t.id === 'bass').vol), ')'); });
  await ask('a word is written in the chorus', async () => { await P.write('Chorus 1', ['I left the light on']); });
  await ask('nothing is changed', async () => {}); await P.shot('p6');
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
