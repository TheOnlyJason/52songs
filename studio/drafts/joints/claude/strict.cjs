const { start, shot } = require('./lib.cjs');
(async () => {
  const t = await start({ strict: true }); let r = await t.say('make the hook hit harder'); console.log('what the page offers Claude:', JSON.stringify(await t.page.evaluate(() => toolsSeen))); console.log('the person reads:', JSON.stringify(r)); r = await t.say('why is verse 2 so boring'); console.log('the next question:', JSON.stringify([r.text, r.trouble])); await shot(t.page, 'strict'); console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
