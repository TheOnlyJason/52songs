// what "Find anything" answers to the words of somebody with a melody, in an empty song of one's own and at the very first visit
const { phone, singer } = require('./lib.cjs');
const WORDS = ['hum', 'hum it', 'humming', 'sing', 'melody', 'record melody', 'my voice', 'voice memo', 'beatbox', 'lyrics', 'words', 'text', 'write', 'share', 'send', 'send to a friend', 'link', 'metronome', 'chords', 'idea', 'sketch', 'note', 'notes', 'tap tempo', 'tempo', 'key', 'rename', 'verse', 'second verse', 'video', 'tiktok', 'mp3', 'whatsapp', 'headphones', 'offline'];
(async () => {
  const t = await phone({ init: singer, slow: 1 }), { page } = t; await t.wait(500);
  const ask = async title => { console.log(`\n== ${title}`); await t.tap('#find'); await t.wait(300); for (const w of WORDS) { await page.fill('#find-field', w); await t.wait(60); console.log(w.padEnd(18), JSON.stringify(await t.ev(() => [...document.querySelectorAll('#find-list > div')].slice(0, 5).map(e => `${e.children[1].textContent} [${e.children[2].textContent}]`)))); } await t.shot(`08-find-${title.replace(/\W+/g, '-')}`); await page.locator('#find-box button').first().tap(); await t.wait(200); };
  await ask('first visit'); await t.tap('#desk-start .more'); await t.tap('#desk-start [data-style=empty]'); await page.waitForFunction(() => /^o/.test(studio.state.week)); await t.wait(1500); await ask('empty song');
  await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
