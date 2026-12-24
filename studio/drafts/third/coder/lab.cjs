// lab.cjs: opens the online page with a stand-in for Claude that plays what a scene tells it to, and writes down everything that was asked, answered and seen
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'); const fs = require('fs'), path = require('path');
const OUT = '/tmp/claude-0/s/704629355729/scratchpad/third/coder';
async function lab({ width = 1366, height = 768, touch = false, fresh = false, quick = true } = {}) {
  const t = await open({ width, height, touch, claude: true, fresh, path: 'test/none' }), { page } = t;
  await page.addInitScript(() => {
    window.asked = []; window.script = [];   // script: one entry for each question: {calls: [[name, input], ...] or [[..parallel..]], answer, wait}
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const sample = async (turns, o = {}) => {
      const rec = { at: performance.now(), turns: structuredClone(turns), tools: (o.tools || []).map(({ execute, ...x }) => x), results: [], tier: o.modelTier || null, json: false }; asked.push(rec);
      let off; const gone = new Promise((_, no) => { off = () => no({ code: 'cancelled', message: 'stopped' }); if (o.signal?.aborted) off(); o.signal?.addEventListener('abort', off); }); gone.catch(() => {});
      const tools = Object.fromEntries((o.tools || []).map(x => [x.name, x])); let all = ''; const say = s => { all += s; o.onText?.({ text: all, delta: s }); };
      const go = async () => { const s = window.script.shift() || { answer: '(no script)' }; for (const c of s.calls || []) { await sleep(s.wait ?? 60); const [name, input] = c, at = performance.now(); let r; try { r = tools[name] ? String(await tools[name].execute(structuredClone(input), { signal: o.signal || new AbortController().signal })) : `Error: there is no tool "${name}"`; } catch (e) { r = `Error: ${e.message}`; } rec.results.push({ name, input, took: Math.round(performance.now() - at), result: r }); } await sleep(s.wait ?? 60); for (const w of (s.answer || '').match(/[^ ]+ ?|\n+/g) || []) { say(w); if (s.slow) await sleep(s.slow); } return { text: all, truncated: false }; };
      const r = await Promise.race([gone, go()]); rec.done = performance.now(); rec.answer = all; return r;
    };
    sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 }, modelTiers: ['quick', 'balanced', 'deep'] });
    sample.json = async (turns, o = {}) => { const rec = { at: performance.now(), turns: structuredClone(turns), json: true, tier: o.modelTier || null, results: [] }; asked.push(rec); await sleep(200); const s = window.script.shift() || { json: {} }; return s.json; };
    window.mockMore = { ...(window.mockMore || {}), sample };
  });
  await page.goto(`${t.url}index.html`); t.errors.length = 0;
  await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.has('chat') && studio.takes && studio.shell.tools.size > 10, null, { timeout: 40000 }); await page.waitForTimeout(500);
  const shot = async (n, clip) => { const f = path.join(OUT, n); await page.screenshot({ path: f, ...(clip ? { clip } : {}) }); return f; };
  const write = (n, s) => fs.writeFileSync(path.join(OUT, n), typeof s === 'string' ? s : JSON.stringify(s, null, 1));
  const idle = () => page.waitForFunction(() => !studio.chat.busy, null, { timeout: 90000 });
  const chat = () => page.evaluate(() => document.querySelector('.chat .talk')?.innerText || '');
  /** types a wish into the panel as a person does; returns what was asked of Claude, or null when the page did it itself */
  const wish = async (words, script) => { await page.evaluate(s => { window.script = s ? [s] : []; }, script || null); if (!await page.evaluate(() => studio.state.tool === 'chat')) await page.click('#rail [data-v=chat]'); const n = await page.evaluate(() => asked.length); await page.fill('.chat textarea', words); await page.press('.chat textarea', 'Enter'); await page.waitForTimeout(80); await idle(); await page.waitForTimeout(250); const rec = await page.evaluate(n => asked[n] || null, n); return rec; };
  const prompt = rec => rec ? `${rec.turns.map(x => `===== ${x.role.toUpperCase()} =====\n${x.content}`).join('\n\n')}\n\n===== TOOLS =====\n${rec.tools.map(x => JSON.stringify(x)).join('\n')}\n` : 'nothing asked: the page did it itself';
  return { t, page, shot, write, idle, chat, wish, prompt, errors: t.errors, close: () => t.close() };
}
/** a rough count of tokens without a tokenizer: words of up to 5 letters 1, longer ones 1 more per 4 letters, numbers 1 per 3 digits, every sign 1 */
const tokens = s => { let n = 0; for (const m of s.matchAll(/[A-Za-z]+|\d+|[^\sA-Za-z\d]+/g)) { const w = m[0]; if (/[A-Za-z]/.test(w)) n += w.length <= 6 ? 1 : 1 + Math.ceil((w.length - 6) / 4); else if (/\d/.test(w)) n += Math.ceil(w.length / 3); else n += Math.ceil(w.length / 2) + (w.length > 6 ? 0 : 0); } n += (s.match(/\n/g) || []).length * 0.5; return Math.round(n); };
module.exports = { lab, tokens, OUT };
