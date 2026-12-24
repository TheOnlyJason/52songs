// the same take, put right by the page's own "Make it sit in the song", and what is reachable from the chat
const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => { studio.select([]); studio.do.song.to(studio.project.sections.find(s => s.name === 'Hook 1').t); }); await page.waitForTimeout(300);
  const [input] = await Promise.all([page.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), page.evaluate(async () => { const F = await import('/find.js'); F.entries(studio).find(e => e.label === 'Add a sound file').run(); })]); await input.setFiles('/tmp/claude-0/s/704629355729/scratchpad/third/coder/my-voice.wav'); await page.waitForTimeout(4000);
  const level = () => page.evaluate(async () => { const { renderParts } = await import('/render.js'), { measure, told } = await import('/chat/listen.js'), p = studio.project, a = await renderParts(p, { from: 16, to: 48 }); return told(p, [await measure(p, a)], ['Hook 1']).split('\n').filter(s => /voice|Hook/.test(s)).join('\n'); });
  console.log('before:\n' + await level());
  const clip = await page.evaluate(() => studio.project.clips.find(c => studio.index.tracks.get(studio.index.pats.get(c.p).track).kind === 'audio').id); const t0 = Date.now(); const r = await page.evaluate(async id => { const r = await studio.tune.finish(id); return typeof r === 'object' ? Object.keys(r || {}) : r; }, clip); await page.waitForTimeout(500); console.log('finish took', Date.now() - t0, 'ms', JSON.stringify(r)); console.log('page says:', await page.evaluate(() => document.querySelector('#say')?.innerText), '| bar:', await page.evaluate(() => document.querySelector('#take')?.innerText.replace(/\s+/g, ' ').slice(0, 200))); console.log('after:\n' + await level()); await l.shot('voice-3.png');
  // the sung notes the page has found
  console.log('notes found:', await page.evaluate(async () => { const t = studio.tune; return [Object.keys(t), typeof t.voice]; }));
  // can one say it in the chat?
  await page.evaluate(() => studio.undo()); for (const w of ['fix my vocals to the key', 'tune my voice', 'make my voice sit in the song', 'autotune the vocal']) { const n = await page.evaluate(() => asked.length); const rec = await l.wish(w, { calls: [], answer: 'x' }); console.log(w.padEnd(34), rec ? '-> asked Claude' : `-> page did it: ${(await l.chat()).split('\n').filter(Boolean).slice(-1)}`); }
  console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
