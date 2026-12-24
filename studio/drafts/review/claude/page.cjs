// opens the studio with a stand-in for Claude: window.play is what "Claude" does with the tools of the page
const which = process.env.WHICH === 'was' ? 'before' : 'tree', { open, SLACK } = require(`/tmp/claude-0/s/704629355729/scratchpad/review/${which}/studio/test/page.cjs`);
module.exports = async ({ width = 1366, height = 768, touch = false } = {}) => {
  const t = await open({ width, height, touch, claude: true, path: 'test/none' }), { page } = t, ev = (f, a) => page.evaluate(f, a); page.setDefaultTimeout(30000);
  await page.addInitScript(() => {
    const sample = async (turns, o = {}) => { window.asked = (window.asked || 0) + 1; window.turns = turns; let off; const gone = new Promise((_, no) => { off = () => no({ code: 'cancelled', message: 'stopped' }); o.signal?.addEventListener('abort', off); }); gone.catch(() => {}); window.gave = []; const T = Object.fromEntries((o.tools || []).map(x => [x.name, async i => { const r = await x.execute(i, { signal: o.signal }); window.gave.push(`${x.name}: ${r}`); return r; }])); return Promise.race([gone, (async () => ({ text: await window.play(T, t => o.onText?.({ text: t, delta: t })) }))()]); };
    sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample };
  });
  await page.goto(`${t.url}index.html`); await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.has('chat') && studio.record && studio.tunes && studio.sing, null, { timeout: 60000 }); t.errors.length = 0;
  const play = f => ev(s => { window.play = eval(`(${s})`); }, String(f)), ask = async w => { await ev(() => studio.shell.show('chat')); await page.fill('.chat textarea', w); await page.press('.chat textarea', 'Enter'); }, idle = () => page.waitForFunction(() => !studio.chat.busy, null, { timeout: 60000 }), card = () => ev(() => [...document.querySelectorAll('.chat .change')].at(-1)?.innerText || '(no card)');
  return { ...t, page, ev, play, ask, idle, card, which };
};
