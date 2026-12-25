// Claude in the page, answered from outside: somebody (a model in another process) gets exactly what the page sends, and what it answers goes back in, tool by tool. For trying the page's instructions with real answers.
//   node studio/test/outside.cjs serve DIR [PORT]          stays open; DIR holds cases.json: {name: {song: "01" | "style:pop" | "built:pop" | "year:7", build?: true (a sketch becomes a whole song first), before?: "code run in the page first", wish: "what the person types" | wishes: ["the first", "the next, once the first is answered", ...] | press: ["code run in the page that starts a question", ...] (one after another, each when the one before is done)}}
//   node studio/test/outside.cjs begin NAME [PORT]         opens the song, types the wish and prints the question as the model gets it
//   node studio/test/outside.cjs answer NAME FILE [PORT]   FILE: {"text": "...", "calls": [{"name": "...", "input": {...}}]}; prints what the tools gave back, or what the person sees in the end
// Afterwards DIR/NAME has before.json, after.json, seen.txt (the panel), report.txt (what changed, in words and measured) seen.png and words.txt (the words with the notes under them), after every press.
const fs = require('fs'), http = require('http'), path = require('path'), [mode, ...args] = process.argv.slice(2), PORT = 5960, ROUNDS = 6;

const stand = () => {
  window.asking = 0;
  const run = async (said, o = {}) => {
    const turns = typeof said === 'string' ? [{ role: 'user', content: said }] : said;
    const tools = o.tools || [], gone = new Promise((_, no) => { const stop = () => no({ code: 'cancelled', message: 'stopped' }); o.signal?.aborted ? stop() : o.signal?.addEventListener('abort', stop); }); gone.catch(() => {}); let all = '';
    const talk = async () => {
      let said = await window.outside({ turns, tools: tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })), tier: o.modelTier || 'default' });
      for (let round = 1; ; round++) {
        if (said.text) { const t = `${all ? '\n\n' : ''}${said.text}`; all += t; o.onText?.({ text: all, delta: t }); } if (!said.calls?.length) return;
        const results = await Promise.all(said.calls.map(async c => { const t = tools.find(t => t.name === c.name); try { if (!t) throw new Error(`there is no tool ${c.name}`); const r = await t.execute(c.input || {}, { signal: o.signal || new AbortController().signal }); return { name: c.name, result: typeof r === 'string' ? r : JSON.stringify(r) }; } catch (e) { return { name: c.name, result: `Error: ${e?.message || e}` }; } }));
        if (o.signal?.aborted) return; said = await window.outside({ results, last: round >= window.ROUNDS }); if (round >= window.ROUNDS) said.calls = [];
      }
    };
    window.asking++; try { await Promise.race([gone, talk()]); } finally { window.asking--; } return { text: all, truncated: false };
  };
  run.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 }, modelTiers: ['quick', 'default', 'complex'] }); run.json = async (turns, o) => { const { text } = await run(turns, o); const m = /[[{][^]*[\]}]/.exec(text); if (!m) throw { code: 'invalid_json', message: 'no JSON', text }; return JSON.parse(m[0]); };
  window.mockMore = { sample: run };
};
const readable = q => [`(model tier asked for: ${q.tier})`, ...q.turns.map(t => `<<< ${t.role === 'user' ? 'THE PAGE' : 'YOU, EARLIER'} >>>\n${t.content}`), ...(q.tools.length ? ['<<< YOUR TOOLS >>>'] : []), ...q.tools.map(t => `${t.name}: ${t.description}\n  input: ${JSON.stringify(t.inputSchema || {})}`)].join('\n\n');

async function serve(dir, port = PORT) {
  const { open } = require('./page.cjs'), cases = JSON.parse(fs.readFileSync(path.join(dir, 'cases.json'), 'utf8')), live = new Map();
  const project = page => page.evaluate(async () => { const { pack } = await import('/model.js'); return JSON.stringify(pack(studio.project)); }), idle = page => page.waitForFunction(() => !studio.chat.busy && !window.asking, null, { timeout: 900000, polling: 200 });
  const sheet = page => page.evaluate(async () => {
    const { linesOf } = await import('/score.js'), { beats, sectionOf, textOf } = await import('/words/fit.js'), p = studio.project, spb = 60 / p.bpm, name = n => `${['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'][n % 12]}${Math.floor(n / 12) - 1}`; let at = -1;
    return `${p.title} (${p.genre || ''}, ${p.key}, ${Math.round(p.bpm)} BPM). Under every line: syllable, note, seconds; capitals: a strong beat\n${linesOf(p, 0, Infinity).map(l => { const i = sectionOf(p, l), b = beats(p, l.syl), head = i === at ? '' : `\n## ${p.sections[at = i].name}\n`; return `${head}${l.text}${l.title ? '   <- the title' : ''}\n    ${l.syl.map((s, k) => `${b[k].strong ? s.w.toUpperCase() : s.w} ${name(s.n)} ${(s.l * spb).toFixed(1)}`).join(' | ')}`; }).join('\n')}\n`;
  });
  const pressed = async (name, c) => { const code = cases[name].press[c.pressed++], { page } = c.t, heard = new Promise(ok => { c.heard = ok; }); await page.evaluate(`(async () => { ${code} })()`); const q = await Promise.race([heard, page.waitForTimeout(20000)]); c.rounds++; return q ? readable(q) : `Claude was not asked: the page did it by itself.\n\n${await finish(name, c)}`; };
  const say = async (name, c, words) => {
    const { page } = c.t, heard = new Promise(ok => { c.heard = ok; }); await page.evaluate(() => studio.shell.show('chat')); await page.waitForSelector('.chat textarea'); await page.fill('.chat textarea', words); await page.press('.chat textarea', 'Enter'); await page.waitForTimeout(400);
    const q = await Promise.race([heard, idle(page).then(() => null)]); if (q) c.rounds++; return q;
  };
  // A person listens before the next sentence, so the page's own ear has had its time by then.
  const goOn = async (name, c) => {
    const { page } = c.t, { wishes } = cases[name]; let told = ''; while (c.said < wishes.length) {
      await idle(page); await page.waitForFunction(() => !studio.takes.ear?.busy, null, { timeout: 25000 }).catch(() => {}); await page.waitForTimeout(1500); c.turn++; c.done = null; const n = c.said++, seen = await page.evaluate(() => document.querySelector('.chat .talk').innerText); fs.writeFileSync(`${c.out}/after-${n}.json`, await project(page)); fs.writeFileSync(`${c.out}/seen-${n}.txt`, seen);
      told += `THE PERSON NOW SEES:\n\n${seen.slice(-1600)}\n\n======== THEN THE PERSON SAYS (sentence ${n + 1} of ${wishes.length}): ${wishes[n]}\n\n`; const q = await say(name, c, wishes[n]); if (q) return `${told}${readable(q)}`; told += '(The page did that by itself, Claude was not asked.)\n\n';
    } return `${told}${await finish(name, c)}`;
  };
  const finish = async (name, c) => {
    if (cases[name].wishes && c.said < cases[name].wishes.length) return goOn(name, c);
    const more = cases[name].press; if (more) { await c.t.page.waitForTimeout(800); const text = await sheet(c.t.page); fs.writeFileSync(`${c.out}/words${c.pressed > 1 ? `-${c.pressed}` : ''}.txt`, text); if (c.pressed < more.length) return `${text}\n\n(ANOTHER QUESTION)\n\n${await pressed(name, c)}`; }
    const { t: { page, errors }, out } = c; page.setDefaultTimeout(120000); await idle(page).catch(() => {}); await page.waitForTimeout(1200); const after = await project(page), seen = await page.evaluate(() => (['.chat .talk', '.words'].map(x => document.querySelector(x)).find(e => e?.offsetParent) || document.body).innerText); fs.writeFileSync(`${out}/after.json`, after); fs.writeFileSync(`${out}/seen.txt`, seen); await page.screenshot({ path: `${out}/seen.png`, timeout: 60000 }).catch(() => {});
    const report = await page.evaluate(async ([was, now]) => {
      const { checked, changes, index } = await import('/model.js'), { overview, exactNotes } = await import('/chat/digest.js'), { measure, told } = await import('/chat/listen.js'), { renderParts } = await import('/render.js'), { facts } = await import('/brain/facts.js'), a = checked(JSON.parse(was)), b = checked(JSON.parse(now)), words = changes(a, b);
      const F = facts(b), hook = F.sections.find(s => s.hook) || F.sections[0], hear = async p => { try { const from = Math.min(hook.from, p.length - p.bar), to = Math.min(hook.from + 8 * p.bar, p.length), ids = p.tracks.map(x => x.id); return JSON.stringify(await renderParts(p, { from, to, tracks: ids, tail: 0 }).then(r => { const e = x => { let s = 0; for (const l of x) for (const v of l) s += v * v; return Math.round(100 * Math.log10(s / (x.length * x[0].length) + 1e-12)) / 10; }; return { whole: e(r.mix), parts: Object.fromEntries(p.tracks.map(x => [x.name, r.tracks[x.id] ? e(r.tracks[x.id]) : null])) }; })); } catch (e) { return `not measured: ${e.message}`; } };
      return { words, before: overview(a), after: overview(b), hook: hook.name, dbBefore: await hear(a), dbAfter: await hear(b) };
    }, [c.before, after]).catch(e => ({ failed: e.message }));
    fs.writeFileSync(`${out}/report.txt`, `WISH: ${cases[name].wish || (cases[name].wishes || cases[name].press).join('\n')}\n\nWHAT CHANGED:\n${[report.words].flat().join('\n') || 'nothing'}\n\nTHE SONG BEFORE:\n${report.before}\n\nTHE SONG AFTER:\n${report.after}\n\nLEVELS in ${report.hook}, dB RMS, before: ${report.dbBefore}\nafter: ${report.dbAfter}\n${report.failed || ''}\nERRORS OF THE PAGE: ${errors.join('; ') || 'none'}\nROUNDS: ${c.rounds}`); await c.t.close(); live.delete(name); return `THE PAGE HAS ENDED THE QUESTION. The person now sees:\n\n${seen}\n\nThis case is finished.`;
  };
  const next = (name, c) => { const { turn } = c; return Promise.race([new Promise(ok => { c.heard = ok; }).then(q => { c.rounds++; return q.turns ? readable(q) : `${q.results.map(r => `<<< ${r.name} GAVE BACK >>>\n${r.result}`).join('\n\n')}${q.last ? '\n\n(No more tools: the next answer is the last one, words only.)' : ''}`; }), idle(c.t.page).then(() => c.turn === turn ? (c.done ||= finish(name, c)) : new Promise(() => {}))]); };
  const begin = async name => {
    const k = cases[name]; if (!k) throw new Error(`no case ${name}`); const out = path.join(dir, name); fs.mkdirSync(out, { recursive: true }); const week = /^\d\d$/.test(k.song) ? k.song : '01', t = await open({ width: 1366, height: 800, claude: true, weigh: true, path: 'test/none' }), { page } = t, c = { t, out, rounds: 0, turn: 0, said: 1, answer: null, heard: null }; live.set(name, c);
    await page.addInitScript(n => { window.ROUNDS = n; }, ROUNDS); await page.addInitScript(stand); await page.exposeFunction('outside', q => new Promise(ok => { c.answer = ok; c.asked = q; c.heard?.(q); })); await page.goto(`${t.url}index.html#week-${week}`); t.errors.length = 0; await page.waitForFunction(() => window.studio?.booted && studio.shell.all, null, { timeout: 40000 });
    const [how, what] = k.song.split(':'); if (how === 'style' || how === 'built') await page.evaluate(s => studio.songs.make({ style: s, title: 'My song' }), what); if (how === 'year') await page.evaluate(async n => studio.year.start((await (await fetch('./year/cards.json')).json()).find(c => c.week === +n)), what); if (how !== week) await page.waitForFunction(() => /^o/.test(studio.project.week) && studio.project.tracks.length > 2, null, { timeout: 20000 });
    if (how === 'built' || k.build) { await page.waitForSelector('#line[data-from=next] .main', { timeout: 20000 }); await page.click('#line[data-from=next] .main'); await page.waitForFunction(() => studio.takes.open, null, { timeout: 30000 }); await page.evaluate(() => studio.takes.keep()); await page.waitForTimeout(500); }
    if (k.before) await page.evaluate(`(async () => { const M = await import('/model.js'); ${k.before} })()`); await page.evaluate(() => studio.player.pause()); await page.waitForTimeout(700); c.before = await project(page); fs.writeFileSync(`${out}/before.json`, c.before); if (k.press) { c.pressed = 0; return pressed(name, c); }
    const q = await say(name, c, k.wishes?.[0] || k.wish); return q ? readable(q) : `Claude was not asked: the page did it by itself.\n\n${await finish(name, c)}`;
  };
  const answer = async (name, said) => { const c = live.get(name); if (!c?.answer) throw new Error(`${name} waits for no answer`); const more = next(name, c), go = c.answer; c.answer = null; go(said); return more; };
  http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', async () => { try { const { name, said } = JSON.parse(b), text = q.url === '/begin' ? await begin(name) : await answer(name, said); r.end(text); } catch (e) { r.writeHead(500); r.end(`Failed: ${e.message}`); } }); }).listen(+port, '127.0.0.1', () => console.log(`waiting on ${port}, ${Object.keys(cases).length} cases`));
}
const post = (url, body, port = PORT) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: +port, path: url, method: 'POST' }, s => { let b = ''; s.on('data', d => { b += d; }); s.on('end', () => ok(b)); }); r.on('error', no); r.setTimeout(280000); r.end(JSON.stringify(body)); });

if (mode === 'serve') serve(path.resolve(args[0]), args[1]);
else if (mode === 'begin') post('/begin', { name: args[0] }, args[1]).then(console.log);
else if (mode === 'answer') { let said; try { said = JSON.parse(fs.readFileSync(args[1], 'utf8')); } catch (e) { console.log(`${args[1]} is not JSON: ${e.message}`); process.exit(1); } post('/answer', { name: args[0], said }, args[2]).then(console.log); }
