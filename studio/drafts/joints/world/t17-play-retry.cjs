// node t17-play-retry.cjs webkit|firefox   the engine's own file was lost while the page warmed up; the line is fine again when the person presses Play
const { run, check, wait } = require('./drive.cjs');
run(async (b, booted, url, { missing, log }) => {
  // the page is opened by run() already: load it again with the file missing
  missing.push('/vendor/engine/client/supersonic.js'); await b.go(url + 'index.html'); console.log('opened', await booted()); await wait(3000); console.log('asked for the engine while opening:', log.filter(u => /supersonic\.js/.test(u)).length); missing.length = 0; log.length = 0; const { js } = b, said = () => js(() => document.querySelector('#say').textContent);
  for (let i = 1; i <= 3; i++) { if (i === 1) await b.press('#play'); else if (await js(() => /Try again/.test(document.querySelector('#say').textContent))) await b.press('#say button', 'Try again'); else await b.press('#play'); const ok = await b.until(() => studio.player.playing, 12000); console.log(`press ${i}: playing ${ok}, status ${await js(() => studio.player.status)}, says ${JSON.stringify(await said())}, file asked for: ${log.filter(u => /supersonic\.js/.test(u)).length}`); if (ok) break; }
  await js(() => { window.wrong = []; });
});
