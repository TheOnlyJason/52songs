// opens the real page with a stand-in for Claude whose answers a script plays: window.play = async tools => 'text'
const { open } = require((process.env.STUDIO || '/tmp/claude-0/s/704629355729/scratchpad/online/studio') + '/test/page.cjs');
exports.start = async (o = {}) => {
  const t = await open({ width: 1366, height: 768, claude: true, path: 'test/none', ...o }), { page } = t; page.setDefaultTimeout(8000);
  await page.addInitScript(({ strict }) => {
    window.asked = []; window.toolsSeen = null;
    const sample = async (turns, o = {}) => {
      window.toolsSeen = (o.tools || []).map(x => ({ name: x.name, bytes: new TextEncoder().encode(x.description).length, schema: new TextEncoder().encode(JSON.stringify(x.inputSchema || {})).length }));
      if (strict) { const bad = window.toolsSeen.find(x => x.bytes > 1024 || x.schema > 4096); if (bad) throw { code: 'invalid_request', message: `tools: the description of "${bad.name}" is longer than 1 KB` }; }
      asked.push(turns); const tools = Object.fromEntries((o.tools || []).map(x => [x.name, async i => { try { return String(await x.execute(i, { signal: o.signal || new AbortController().signal })); } catch (e) { return `Error: ${e.message}`; } }]));
      const text = await window.play(tools, turns); o.onText?.({ text }); return { text };
    };
    sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { ...(window.mockMore || {}), sample }; window.play ||= async () => 'fine';
  }, { strict: Boolean(o.strict) });
  await page.goto(`${t.url}index.html`);
  await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.has('chat') && studio.record && studio.doctor && studio.tune?.finish && studio.arranger && studio.menus.export().some(i => i?.label === 'MP3 file') && studio.tunes, null, { timeout: 40000 }); t.errors.length = 0;
  const say = async (words, { via = 'chat', wait = 15000 } = {}) => {
    await page.evaluate(() => { const d = document.querySelector('#dialog'); if (d.open) d.close(); studio.shell.show('chat'); }); const n = await page.evaluate(() => { window.lastMsg = studio.chat.log.at(-1); return [asked.length]; });
    await page.fill('.chat textarea', words); await page.press('.chat textarea', 'Enter'); await page.waitForFunction(() => !studio.chat.busy && studio.chat.log.at(-1) !== window.lastMsg && studio.chat.log.at(-1)?.who === 'claude', null, { timeout: wait });
    return { asked: await page.evaluate(n => asked.length > n, n[0]), ...await page.evaluate(() => { const m = studio.chat.log.at(-1); return { text: m.text, trouble: m.trouble || '', pressed: m.pressed || [], buttons: (m.buttons || []).map(b => `${b.name}${b.to ? ` ${b.to}` : ''}${b.bars ? ` ${b.bars}` : ''}`), change: m.change ? { title: m.change.title, lines: m.change.lines } : null, tool: studio.state.tool, desk: studio.state.desk, dialog: document.querySelector('#dialog').open ? document.querySelector('#dialog h2')?.textContent || 'dialog' : '' }; }) };
  };
  return { ...t, say, play: f => page.evaluate(s => { window.play = eval(`(${s})`); }, String(f)) };
};
exports.shot = (page, name) => page.screenshot({ path: `/tmp/claude-0/s/704629355729/scratchpad/joints/claude/${name}.png` });
