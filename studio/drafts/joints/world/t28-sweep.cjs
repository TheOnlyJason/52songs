// node t28-sweep.cjs webkit|firefox   every entry of "Find anything" pressed once in these browsers; what throws there?
const fs = require('fs'), { run, check, wait } = require('./drive.cjs'), code = fs.readFileSync(`${__dirname}/sweep-page.js`, 'utf8');
run(async (b, booted) => {
  console.log('opened', await booted()); const { js } = b; await js(c => { const s = document.createElement('script'); s.textContent = c; document.head.append(s); }, code); await js(() => { window.result = null; window.sweep().then(r => { window.result = r; }, e => { window.result = [['sweep', String(e.stack || e), []]]; }); }); const ok = await b.until(() => window.result, 240000); console.log('pressed', await js(() => `${window.swept} of ${window.sweeping}`), ok); for (const r of await js(() => window.result) || []) console.log('  ', JSON.stringify(r).slice(0, 330)); await js(() => { window.wrong = []; });
});
