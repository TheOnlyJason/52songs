// node studio/test/tools/others-memory.cjs [webkit] [renders]   a page in Safari's engine that computes sound again and again gives the memory back each time (memory.cjs asks Chromium)
const fs = require('fs'), { execSync } = require('child_process');
// all.sh calls every test without an argument, and not every machine has this engine
if (!process.argv[2]) { process.argv[2] = 'webkit'; try { execSync('command -v WebKitWebDriver'); } catch { console.log("left out: Safari's engine is not here, tools/setup_browsers.sh brings it"); process.exit(0); } }
const { run, check, wait } = require('../others.cjs'), times = +process.argv[3] || 10;
const below = p => execSync(`pgrep -P ${p} || true`).toString().split(/\s+/).filter(Boolean).flatMap(k => [k, ...below(k)]), read = (p, file) => { try { return fs.readFileSync(`/proc/${p}/${file}`, 'utf8'); } catch { return ''; } };
const mb = () => Math.round(Math.max(...below(process.pid).filter(p => /WebProcess/.test(read(p, 'cmdline'))).map(p => +(/VmRSS:\s+(\d+)/.exec(read(p, 'status'))?.[1] || 0) / 1024), 0));
run(async (b, booted) => {
  const { js } = b; await booted(); await wait(2500); const l = [mb()], sums = new Set();
  for (let i = 0; i < times; i++) {
    await js(() => { window.done = null; import('/render.js').then(({ renderParts }) => renderParts(studio.project, { from: 136, to: 200, tail: 0.2 })).then(async r => { const all = await new Blob([...r.mix, ...Object.values(r.tracks).flat()]).arrayBuffer(); window.done = [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].slice(0, 6).join('.'); }, e => { window.done = `failed: ${e}`; }); });
    await b.until(() => window.done !== null, 60000); sums.add(await js(() => window.done)); await wait(1500); l.push(mb());
  }
  console.log(`MB at the start and after each: ${l.join(' ')}\nthe sound: ${[...sums].join(' | ')}`); check('every time the same sound', sums.size === 1 && !/failed|null/.test([...sums][0]), [...sums]); check('and hardly more memory', l.at(-1) - l[0] < 60 * times && l.at(-1) - l[0] < 600, l);
});
