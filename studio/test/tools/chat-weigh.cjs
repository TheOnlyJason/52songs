// the balance is measured with the real engine after a change of Claude's, and the card says it
const { open, SLACK } = require('../page.cjs'); let bad = 0; const ok = (c, m, x) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c || x === undefined ? '' : ` ${JSON.stringify(x)}`}`); if (!c) bad++; };
(async () => {
  for (const [name, o] of [['desk', { width: 1366, height: 768 }], ['small', { width: 900, height: 700 }], ['phone', { width: 390, height: 844, touch: true }], ['narrow', { width: 360, height: 640, touch: true }]]) {
    const t = await open({ ...o, claude: true, weigh: true, path: 'test/none' }), { page } = t, ev = (f, a) => page.evaluate(f, a);
    await page.addInitScript(() => {
      const sample = async (turns, o = {}) => { let off; const gone = new Promise((_, no) => { off = () => no({ code: 'cancelled', message: 'stopped' }); o.signal?.addEventListener('abort', off); }); gone.catch(() => {}); const T = Object.fromEntries((o.tools || []).map(x => [x.name, i => x.execute(i, { signal: o.signal })])); return Promise.race([gone, window.play(T).then(text => ({ text }))]); };
      sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample };
    });
    await page.goto(`${t.url}index.html`); await page.waitForFunction(() => window.studio?.booted && studio.chat && studio.shell.tools.has('chat'), null, { timeout: 15000 * SLACK });
    await ev(() => { window.play = async T => { window.gave = await T.change({ title: 'A lighter bass and a new line', ops: [{ op: 'write', track: 'Bass', notes: '35: 1 E2 1 12%, 3 E2 1 12%\n36: 1 E2 1 12%, 3 E2 1 12%\n37: 1 A1 1 12%, 3 A1 1 12%\n38: 1 A1 1 12%, 3 A1 1 12%' }, { op: 'level', tracks: 'Guitars', bars: '35-38', db: -2 }] }); return 'The bass plays short, light notes in bars 35 to 38.'; }; studio.shell.show('chat'); });
    await page.waitForSelector('.chat textarea', { timeout: 15000 * SLACK }); t.errors.length = 0; await ev(() => { studio.chat.send('a lighter bass in the first chorus', true); }); await page.waitForFunction(() => !studio.chat.busy && document.querySelector('.chat .change'), null, { timeout: 60000 * SLACK });
    const gave = await ev(() => window.gave), card = await ev(() => document.querySelector('.chat .change').textContent), phone = o.touch;
    ok(phone ? !/MEASURED/.test(gave) : /MEASURED after the change:[^]*Bass: [\d.]+ dB quieter than before in Chorus 1/.test(gave), `${name}: ${phone ? 'a phone does not measure' : 'Claude is told what the change did to the balance'}`, gave); ok(phone ? !/Measured/.test(card) : /Measured in Chorus 1: [^.]*Bass quieter[^.]*\./.test(card), `${name}: the card says it in plain words`, card); ok(/Bass, Chorus 1, bars 35–38: new notes/.test(card) && !/\d gone/.test(card), `${name}: no counting of notes`, card);
    ok(await ev(() => { const c = document.querySelector('.chat .change'); return c.scrollWidth <= c.clientWidth + 1; }), `${name}: nothing runs out of the card`); await page.screenshot({ path: `${__dirname}/../out/chat-weigh-${name}.png` }); ok(!t.errors.length, `${name}: no errors`, t.errors); await t.close();
  }
  console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
