// slot.sh node details.cjs : the person opens "and 5 more" on the card and then presses Before
(async () => { const t = await require('./page.cjs')(), { page, play, ask, idle, ev } = t;
  await play(async T => { await T.change({ title: 'Nine small things', ops: ['Bass', 'Drums', 'Guitars', 'Synth chords', 'Synth answer', 'Harmony', 'Gang shouts', 'Effects', 'Lead vocal'].map((tracks, i) => ({ op: 'level', tracks, db: i % 2 ? 1 : -1 })), answer: 'Nine levels are different now.' }); return 'Nine levels are different now.'; });
  await ask('balance it a little, it is all over the place'); await idle(); await page.waitForTimeout(500);
  const state = () => ev(() => { const d = document.querySelector('.chat .change details'); return d ? `${d.querySelector('summary').textContent}: ${d.open ? 'open' : 'closed'}` : 'no list'; });
  await page.click('.chat .change summary'); console.log('after the click:', await state()); const bar = await ev(() => [...document.querySelectorAll('#take button')].filter(b => b.offsetParent).map(b => b.textContent.trim())); console.log('green bar:', bar.join(' | '));
  await page.click('#take button:text-is("Before")').catch(async () => { await page.keyboard.press('b'); }); await page.waitForTimeout(400); console.log('after Before:', await state());
  await page.click('.chat .change summary').catch(() => {}); console.log('opened again:', await state()); await ev(() => studio.player.play()); await page.waitForTimeout(700); console.log('after Play:', await state()); await ev(() => studio.player.stop());
  console.log('errors', t.errors.slice(0, 3)); await t.close(); })().catch(e => { console.error(e); process.exit(1); });
