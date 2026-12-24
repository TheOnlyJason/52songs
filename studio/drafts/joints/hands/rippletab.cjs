// the offer lies behind the bar of the change: what do Tab, Shift Tab, H and Esc do then?
const { start, limit } = require('./lib.cjs'); limit(150);
(async () => {
  for (const key of ['Tab', 'Shift+Tab', 'h', 'Escape']) {
    const s = await start('big'); const { page, ev, shot, wait } = s;
    await page.click('#rail [data-v=arrange]'); await wait(900); await page.locator('.tool.arrange button', { hasText: /^Shorter$/ }).click(); await wait(300); await page.click('.tool.arrange [data-k=make]'); await wait(1200); await page.click('#tool-close'); await wait(400);
    await ev(() => { studio.set({ panel: 'song' }); const c = studio.index.lanes.get('bass')[4]; studio.do.blocks.open(c.id); }); await wait(400);
    // a real press on a note, then the arrow up
    const n = await ev(() => { const v = studio.views.notes, o = v.open, q = o.q.notes[3], r = v.stick.getBoundingClientRect(); return { x: r.left + v.x(q.t) + 6, y: r.top + v.y(v.rowOf(o, q)) + v.rowH / 2 }; }); await page.mouse.click(n.x, n.y); await wait(200); await page.keyboard.press('ArrowUp'); await wait(1800);
    const st = () => ev(() => { const p = studio.project, bass = p.patterns.filter(q => q.track === 'bass'); return { steps: studio.model.past.length, label: studio.model.past.at(-1)?.label, next: document.querySelector('#next').hidden ? null : document.querySelector('.next-text').textContent, playing: studio.player.playing || studio.player.status === 'loading', say: say_(), focus: document.activeElement.className }; }); const seen = await ev(() => { const w = document.querySelector('.next-text').getBoundingClientRect(); return under_(w.left + w.width / 2, w.top + w.height / 2); });
    const a = await st(); await page.keyboard.press(key); await wait(700); const b = await st(); console.log(`${key}: where the offer is written lies ${seen.slice(0, 60)}\n    ${JSON.stringify(a)}\n -> ${JSON.stringify(b)}`); await shot(`rippletab-${key.replace('+', '')}`); if (s.errors.length) console.log(s.errors.slice(0, 2)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
