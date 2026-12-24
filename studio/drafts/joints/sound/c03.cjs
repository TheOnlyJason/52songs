// something else than the song from its place plays (clip: the Clip panel is open and plays; loop: "Loop" beside Play, only the open loop); in the Mixer the fader of an instrument is pulled down and up, then "Keep it": where in the song does the movement land?
const { start, show, run, pick } = require('./lib.cjs');
const few = x => JSON.stringify(pick(x, 'on', 'whose', 'pos', 'spot', 'at', 'mode', 'button', 'say'));
run(async () => {
  const how = process.argv[2] || 'clip', who = process.argv[3] || 'lead', s = await start(), { t, page, ev, snap, wait, sounds } = s, id = await ev(w => studio.project.tracks.find(x => w === 'lead' ? x.role === 'vocal' : x.id === w).id, who);
  await page.click('#desks [data-v=mixer]'); await wait(500);
  if (how === 'clip') { await page.click('#rail [data-v=clip]'); await page.waitForFunction(() => studio.clip.panel?.live.playing); await sounds(); await wait(800); }
  if (how === 'loop') { await ev(id => { const h = studio.project.sections.find(x => x.hook), c = studio.index.lanes.get(id).find(c => c.t >= h.t); studio.select([c.id]); }, id); await page.click('#mode [data-v=loop]'); await page.keyboard.press('Space'); await sounds(); await wait(800); }
  if (how === 'song') { await page.keyboard.press('Space'); await sounds(); await wait(800); }
  show('before the pull', few(await snap())); show('the open block stands at bar', await ev(() => { const c = studio.index.clips.get(studio.state.clip); return c && +(c.t / studio.project.bar + 1).toFixed(2); }));
  const b = await ev(id => { const e = studio.views.mixer.strips.get(id).el; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.querySelector('.th').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  await page.mouse.move(b.x, b.y); await page.mouse.down(); for (let i = 1; i <= 30; i++) { await page.mouse.move(b.x, b.y + (i < 15 ? i : 30 - i) * 3); await wait(60); } await page.mouse.up(); show('after the pull', few(await snap())); await wait(800); show('the page offers', (await snap()).say); await page.screenshot({ path: `c03-${how}.png` });
  await page.click('#say button'); await wait(400); show('now the volume curve has', await ev(id => JSON.stringify(studio.index.tracks.get(id).lines?.vol?.map(([b, v]) => `bar ${(b / studio.project.bar + 1).toFixed(1)}: ${Math.round(v * 100)} %`)), id)); show('does this instrument play there', await ev(id => { const l = studio.index.tracks.get(id).lines?.vol || [], a = l[1]?.[0] ?? 0, z = l.at(-1)?.[0] ?? 0; return studio.index.lanes.get(id).filter(c => c.t < z && c.t + c.len > a).map(c => `block at bar ${c.t / 4 + 1}`).join(', ') || 'no'; }, id)); show('errors', t.errors); await s.close();
});
