// node t11-retry-others.cjs webkit|firefox   a part's file does not arrive at the first press; the line comes back, the person does what the page says
const { run, check, wait } = require('./drive.cjs');
run(async (b, booted, url, { missing, log }) => {
  console.log('opened', await booted()); const { js } = b, panel = () => js(() => document.querySelector('#tool-body .tool:not([hidden])')?.innerText.slice(0, 140) || ''), said = () => js(() => document.querySelector('#say').textContent), dlg = () => js(() => document.querySelector('#dialog').open ? document.querySelector('#dialog').innerText.replace(/\n+/g, ' | ').slice(0, 160) : '');
  missing.push('/clip/panel.js'); await b.press('#rail button', 'Clip'); await wait(2500); console.log('Clip, file missing:', JSON.stringify(await panel()));
  missing.length = 0; log.length = 0; for (let i = 1; i <= 2; i++) { await b.press('#rail button', 'Clip'); await wait(700); await b.press('#rail button', 'Clip'); await wait(3500); console.log(`line back, closed and opened again (${i}):`, JSON.stringify(await panel()), 'file asked for:', log.filter(u => /clip\/panel/.test(u)).length); }
  await js(() => studio.shell.hide()); await wait(300);
  missing.push('/export/sheet.js'); await b.press('#export'); await wait(400); await b.press('#menu button', 'MP3 file'); await wait(2500); console.log('MP3, file missing:', JSON.stringify(await said())); missing.length = 0; log.length = 0;
  for (let i = 1; i <= 2; i++) { await b.press('#export'); await wait(400); await b.press('#menu button', 'MP3 file'); await wait(2500); console.log(`line back, MP3 again (${i}):`, JSON.stringify(await dlg()), JSON.stringify(await said()), 'file asked for:', log.filter(u => /export\/sheet/.test(u)).length); await js(() => { const d = document.querySelector('#dialog'); if (d.open) d.querySelector('button').click(); }); await wait(500); }
  await js(() => { window.wrong = []; });
});
