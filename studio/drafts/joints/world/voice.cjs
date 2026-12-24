// the made-up singer of the page's own test (test/tools/sing.cjs), for my windows
const fs = require('fs'), { O } = require('./kit.cjs'); const src = fs.readFileSync(`${O}/test/tools/sing.cjs`, 'utf8'), a = src.indexOf('const init = () => {'), b = src.indexOf('\n};', a) + 3;
const init = eval(`(${src.slice(a + 'const init = '.length, b - 1)})`), v = src.indexOf('const verse = '), verse = src.slice(v + 'const verse = '.length, src.indexOf('\n', v) - 1);
/** opens "Sing it" for section i through the menu of the section, sings for some seconds, does not stop */
const sing = async (w, i, secs) => { const { page, ev } = w; await ev(k => studio.menu(studio.views.song.sectionMenu(k), 300, 300), i); await page.click('#menu >> text=Sing it'); await page.waitForFunction(() => studio.sing.step === 'ready'); await page.click('.sg-main'); await page.waitForFunction(() => studio.sing.step === 'count', null, { timeout: 30000 }); await ev(`(${verse})().length && singer((${verse})())`); await page.waitForFunction(() => studio.sing.step === 'on', null, { timeout: 20000 }); await page.waitForTimeout(secs * 1000); };
module.exports = { init, verse, sing };
