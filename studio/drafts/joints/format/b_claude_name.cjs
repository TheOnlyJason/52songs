// Week 1: ask Claude for a new title, and for a new name of a drum; the stand-in does it with the real tool "change"
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
const stand = page => page.addInitScript(() => {
  const sample = async (turns, o = {}) => { const tools = Object.fromEntries((o.tools || []).map(t => [t.name, i => Promise.resolve(t.execute(i, { signal: o.signal || new AbortController().signal })).catch(e => `Error: ${e.message}`)])); let all = ''; const say = t => { all += t; o.onText?.({ text: all, delta: t }); }; const text = await window.play({ tools, say }); if (typeof text === 'string') all = text; return { text: all, truncated: false }; };
  sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample };
});
(async () => {
  const t = await open({ width: 1366, height: 900, claude: true, path: 'test/none' }), { page } = t; await stand(page); await page.goto(`${t.url}index.html`); t.errors.length = 0;
  try {
    await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.has('chat'), null, { timeout: 30000 }); await page.click('#rail [data-v=chat]'); const idle = () => page.waitForFunction(() => !studio.chat.busy);
    for (const [words, title, ops] of [['please give this song the title Midnight Run', 'New title', [{ op: 'rename', song: true, to: 'Midnight Run' }]], ['name the snare Handclap, please', 'New name for the snare', [{ op: 'rename', track: 'Snare', to: 'Handclap' }]], ['make the bass red so I can find it', 'Bass in red', [{ op: 'colour', tracks: 'Bass', to: 'red' }]]]) {
      await page.evaluate(([title, ops]) => { window.play = async ({ tools }) => { window.got = await tools.change({ title, ops }); return 'Done, it is called that now.'; }; }, [title, ops]); await page.fill('.chat textarea', words); await page.press('.chat textarea', 'Enter'); await page.waitForTimeout(150); await idle(); await page.waitForTimeout(300);
      console.log(`you: ${words}`); console.log('  the tool told Claude:', JSON.stringify(await page.evaluate(() => String(got).slice(0, 160)))); console.log('  the panel says:', JSON.stringify((await page.evaluate(() => document.querySelector('.chat .talk').innerText)).split('\n').filter(Boolean).slice(-4))); console.log('  in the song:', await page.evaluate(() => JSON.stringify({ title: studio.project.title, snare: studio.project.tracks.find(x => x.id === 'drums').rows[1], bass: studio.project.tracks.find(x => x.id === 'bass').color })));
    }
    await page.screenshot({ path: 'b_claude_name.png' });
  } catch (e) { console.log('STOPPED', e.message.slice(0, 700)); await page.screenshot({ path: 'b_err.png' }); }
  console.log('errors', t.errors.slice(0, 3)); await t.close();
})();
