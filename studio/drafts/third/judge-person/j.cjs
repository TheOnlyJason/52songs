// shared helpers for the judge's scripts
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
const P = '/tmp/claude-0/s/704629355729/scratchpad/third/judge-person/pics/';
async function start(o = {}) {
  const phone = o.phone, t = await open({ ...(phone ? { width: 390, height: 780, touch: true } : { width: o.width || 1366, height: o.height || 768 }), claude: true, fresh: o.fresh !== false, init: o.init });
  const { page } = t; page.setDefaultTimeout(o.timeout || 20000);
  await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 60000 });
  await page.waitForTimeout(700);
  t.shot = n => page.screenshot({ path: P + n + '.png' });
  t.t0 = Date.now();
  t.at = () => ((Date.now() - t.t0) / 1000).toFixed(1) + ' s';
  return t;
}
module.exports = { start, P };
