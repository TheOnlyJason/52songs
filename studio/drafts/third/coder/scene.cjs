// node scene.cjs scenes/NAME.js   plays a scene: {song: 'own' | 'w1', steps: [{before?, about?, say, calls, answer, after?}]} and writes results to out/NAME
const { own, lab, tokens, OUT } = require('./own.cjs'); const fs = require('fs'), path = require('path');
(async () => {
  const file = process.argv[2], S = require(path.resolve(file)), name = path.basename(file, '.js'), dir = path.join(OUT, 'out', name); fs.mkdirSync(dir, { recursive: true });
  const l = S.song === 'own' ? await own({ style: S.style || 'Trap', ...(S.open || {}) }) : await lab(S.open || {}), { page } = l, put = (f, s) => fs.writeFileSync(path.join(dir, f), typeof s === 'string' ? s : JSON.stringify(s, null, 1));
  const log = []; const say = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x, null, 1)).join(' '); log.push(s); console.log(s); };
  try { for (const [i, s] of S.steps.entries()) {
    say(`\n######## ${i + 1}. ${s.say || s.name || '(action)'}`); if (s.before) { const r = await s.before(page, l); if (r !== undefined) say('before:', r); } if (s.about) await page.evaluate(a => { const i = a.section === undefined ? undefined : studio.project.sections.findIndex(x => x.name === a.section); studio.chat.point(a.section === undefined ? a : { section: i }); }, s.about);
    if (s.say) {
      const was = await page.evaluate(() => { window.wasProject = studio.project; return studio.model.project === studio.project; });
      const r = await l.wish(s.say, s.script || { calls: s.calls || [], answer: s.answer || 'x', wait: s.wait }); const text = l.prompt(r); put(`${i + 1}-prompt.txt`, text);
      if (!r) say('NOT ASKED: the page did it itself'); else { say(`question: ${text.length} characters, about ${tokens(text)} tokens; the last turn ${r.turns.at(-1).content.length}; turns ${r.turns.length}`); for (const c of r.results) say(`-- ${c.name} (${c.took} ms, written: ${JSON.stringify(c.input).length} characters, about ${tokens(JSON.stringify(c.input))} tokens)\n${c.result}`); }
      say('PANEL:\n' + (await l.chat()).split('\n').slice(-40).join('\n')); say('BAR: ' + await page.evaluate(() => document.querySelector('#take')?.innerText?.replace(/\s+/g, ' ') || 'none')); await page.screenshot({ path: path.join(dir, `${i + 1}.png`) });
      say('CHANGED: ' + JSON.stringify(await page.evaluate(async () => { const M = await import('/model.js'); return M.changes(window.wasProject, studio.project).slice(0, 30); }), null, 1)); say('CHECKS: ' + JSON.stringify(await page.evaluate(() => studio.brain.checks(studio.project).slice(0, 6).map(c => c.text))));
    }
    if (s.after) { const r = await s.after(page, l); if (r !== undefined) say('after:', r); await page.screenshot({ path: path.join(dir, `${i + 1}-after.png`) }); }
  } } catch (e) { say('SCENE FAILED: ' + e.stack); await page.screenshot({ path: path.join(dir, 'failed.png') }).catch(() => {}); }
  put('project.json', JSON.stringify(await page.evaluate(() => studio.project))); say('\nerrors', l.errors); put('log.txt', log.join('\n')); await l.close();
})();
