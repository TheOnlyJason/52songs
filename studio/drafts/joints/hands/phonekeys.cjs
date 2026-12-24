// a phone in an own song with a change open: write a line in Words while the keyboard of the phone takes the lower half
const { start, limit } = require('./lib.cjs'); limit(150);
(async () => {
  const s = await start('phone'); const { page, ev, shot, wait } = s; const tap = async l => { const b = await l.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await wait(350); };
  await ev(() => { studio.takes.propose({ tool: 'arrange', title: 'Shorter', versions: [{ title: 'Shorter', project: { ...studio.project, mix: { vol: 0.9 }, tracks: studio.project.tracks.map((x, i) => i < 3 ? { ...x, vol: 0.6 } : x) } }] }); }); await wait(900);
  await tap(page.locator('#tabs [data-v=words]')); await wait(400); const line = page.locator('.words .ln .show', { hasText: 'Know' }).first(); await line.scrollIntoViewIfNeeded(); await wait(200); await tap(line); await tap(page.locator('.words .ln .show', { hasText: 'Know' }).first()); await wait(300); await shot('phonekeys-1');
  console.log('writing', await ev(() => studio.words.sheet.editing), 'field', await ev(() => studio.words.sheet.field?.value)); await page.setViewportSize({ width: 390, height: 430 }); await wait(600); await shot('phonekeys-2'); await page.keyboard.type(' and more'); await wait(500); await shot('phonekeys-3');
  const r = await ev(() => { const f = studio.words.sheet.field.getBoundingClientRect(), a = document.querySelector('.words .acts').getBoundingClientRect(), t = document.querySelector('#take').getBoundingClientRect(), at = document.elementFromPoint(f.left + 20, f.top + f.height / 2); return { field: [f.top, f.bottom], acts: [a.top, a.bottom], take: [t.top, t.bottom], seen: at?.className, h: innerHeight }; }); console.log(r);
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
