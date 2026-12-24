// the next day: change the second verse. Which ways are there, how many taps, what is in the way
const { withSong, audit, singer } = require('./lib.cjs');
(async () => {
  const t = await withSong('pop.json', { init: singer }), { page } = t; await t.wait(900); await t.shot('16-0-opened');
  const at = sec => t.ev(n => { const v = studio.views.song, s = studio.project.sections.find(k => k.name === n), r = v.over.getBoundingClientRect(); return { x: r.left + v.x(s.t) + 30, w: innerWidth, y: r.top }; }, sec); console.log('Verse 2 lies at x', JSON.stringify(await at('Verse 2')));
  // the strip of the whole song: a tap on the place of Verse 2
  const o = await t.ev(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(), s = studio.project.sections.find(k => k.name === 'Verse 2'); return { left: r.left, top: r.top, gutter: v.gutter, w: r.width, frac: (s.t + s.len / 2) / studio.project.length }; }); console.log(JSON.stringify(o)); const px = o.left + o.gutter + (o.w - o.gutter) * o.frac * 0.98; await page.touchscreen.tap(px, 291); await t.wait(700); await t.shot('16-1-overview-tap'); console.log('after a tap on the strip: Verse 2 at', JSON.stringify(await at('Verse 2')), 'playhead', await t.ev(() => studio.player.rest / 4 + 1));
  const v = await at('Verse 2'); const secY = await t.ev(() => { const v = studio.views.song, r = v.over.getBoundingClientRect(); return r.top; }); console.log('canvas top', secY); await page.touchscreen.tap(Math.min(Math.max(v.x, 130), 370), 320); await t.wait(700); await t.shot('16-2-section-tapped'); console.log('menu', await t.ev(() => document.querySelector('#menu:not([hidden])')?.innerText.replace(/\n/g, ' | ')), 'loop', await t.ev(() => JSON.stringify([studio.state.looping, studio.state.loop])), 'say', await t.say());
  console.log('taps', await t.taps(), 'errors', t.errors); await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
