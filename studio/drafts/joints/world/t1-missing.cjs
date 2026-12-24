// a file does not arrive when a part opens for the first time; then the line is back and the person tries again
const { world, wait, loopWav, W } = require('./kit.cjs');
const only = process.argv.slice(2);
const seen = p => p.evaluate(() => ({ say: document.querySelector('#say.on')?.textContent || document.querySelector('#say')?.textContent || '', dialog: document.querySelector('#dialog')?.open ? document.querySelector('#dialog').innerText.slice(0, 300) : '', tool: studio.state.tool && document.querySelector('#tool-body .tool:not([hidden])')?.innerText.slice(0, 200), stage: Boolean(document.querySelector('.stage')) }));
const exportItem = async (page, label) => { await page.click('#export'); await page.click(`#menu >> text=${label}`); };
const sectionItem = async (page, i, label) => { await page.evaluate(k => studio.menu(studio.views.song.sectionMenu(k), 300, 300), i); await page.click(`#menu >> text=${label}`); };
const PARTS = {
  clip: { files: ['/clip/panel.js'], press: async p => { await p.click('#rail [data-v=clip]'); }, again: async p => { await p.click('#rail [data-v=clip]'); await wait(300); await p.click('#rail [data-v=clip]'); }, works: () => Boolean(studio.clip.panel) },
  mp3: { files: ['/export/sheet.js'], press: p => exportItem(p, 'MP3 file'), works: () => /MP3/.test(document.querySelector('#dialog')?.open ? document.querySelector('#dialog').innerText : '') },
  link: { files: ['/export/link.js'], press: p => exportItem(p, 'Send a link'), works: () => /link/i.test(document.querySelector('#dialog')?.open ? document.querySelector('#dialog').innerText : '') },
  midi: { files: ['/export/midi.js'], press: p => exportItem(p, 'MIDI, Sonic Pi'), works: () => mock.saved.length > 0 },
  part: { files: ['/clip/part.js'], press: p => sectionItem(p, 3, 'Save as a sound file'), works: () => Boolean(document.querySelector('#part-who')) },
  find: { files: ['/find.js'], press: p => p.click('#find'), works: () => Boolean(document.querySelector('#find-field')) },
  styles: { files: ['/feed/stage.js'], press: async p => { if (!await p.evaluate(() => studio.state.tool === 'feed')) await p.click('#rail [data-v=feed]'); await p.click('.feed-start'); }, works: () => Boolean(studio.feed.stage) },
  jam: { files: ['/jam/stage.js'], press: async p => { if (!await p.evaluate(() => studio.state.tool === 'jam')) await p.click('#rail [data-v=jam]'); await p.click('.jam-start'); }, works: () => Boolean(studio.jam.stage) },
  doctor: { files: ['/doctor/checkup.js'], press: async p => { if (!await p.evaluate(() => studio.state.tool === 'doctor')) await p.click('#rail [data-v=doctor]'); await wait(200); await p.click('.doctor .main'); }, works: () => studio.doctor?.panel?.state === 'done' || /Listening|listening|%/.test(document.querySelector('.doctor')?.innerText || '') },
  video: { files: ['/vendor/clip/mediabunny.js'], press: async p => { if (!await p.evaluate(() => studio.state.tool === 'clip')) { await p.click('#rail [data-v=clip]'); await wait(1500); } await p.click('.clip .main'); }, works: () => { const c = studio.clip.panel; return Boolean(c && (c.file() || c.now?.at > 0)); } },
  pictures: { files: ['/clip/pictures-worker.js'], press: async p => { if (!await p.evaluate(() => studio.state.tool === 'clip')) { await p.click('#rail [data-v=clip]'); await wait(1500); } await p.click('.clip .main'); }, works: () => { const c = studio.clip.panel; return Boolean(c && (c.file() || c.now?.at > 0.1)); } },
  mp3worker: { files: ['/mp3-worker.js'], press: p => exportItem(p, 'MP3 file'), settle: 45000, works: () => /MP3 is ready|Writing/.test(document.querySelector('#dialog')?.open ? document.querySelector('#dialog').innerText : '') },
};
(async () => {
  for (const [name, P] of Object.entries(PARTS)) {
    if (only.length && !only.includes(name)) continue; const w = await world({ shared: false, missing: [] }), a = await w.win(), { page } = a;
    try {
      w.missing.push(...P.files); await P.press(page); if (P.settle) await page.waitForFunction(() => !/Playing|Loading|Writing/.test(document.querySelector('#dialog')?.open ? document.querySelector('#dialog').innerText : ''), null, { timeout: P.settle }).catch(() => {}); await wait(2500); const first = await seen(page); await page.screenshot({ path: `${W}/shots/missing-${name}-1.png` }); const e1 = a.errors.splice(0);
      console.log(`== ${name}: without ${P.files}\n   sees: ${JSON.stringify(first)}\n   errors: ${JSON.stringify(e1.slice(0, 2))}`);
      w.missing.length = 0; w.log.length = 0; await page.evaluate(() => { const d = document.querySelector('#dialog'); if (d.open) d.close(); }); await (P.again || P.press)(page); await wait(3500); const second = await seen(page), works = await page.evaluate(P.works); await page.screenshot({ path: `${W}/shots/missing-${name}-2.png` });
      console.log(`   the line is back, pressed again: works=${works}; asked for the file again=${w.log.some(u => P.files.some(f => u.includes(f)))}\n   sees: ${JSON.stringify(second)}\n   errors: ${JSON.stringify(a.errors.slice(0, 2))}`);
    } catch (e) { console.log(`== ${name}: ${e.message.split('\n')[0]}`); await page.screenshot({ path: `${W}/shots/missing-${name}-x.png` }).catch(() => {}); }
    await w.close();
  }
})().catch(e => { console.error('FAIL', e); process.exit(1); });
