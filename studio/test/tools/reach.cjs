// A tool's style.css must not reach into another tool or the page: today (rules that hit something) or some day (selectors without the tool's name)
const { open } = require('../page.cjs'), fs = require('fs'), path = require('path'); let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
const SRC = path.join(__dirname, '../../src'), PAGE = { takes: /^(\.takes-|\.taking|body\.taking)/, ghost: /^(\.ghost|#ghostwriter|body|\.next)/, jam: /^(\.jam-|\.stage)/, tune: /^(\.tn-|#tn-)/, sing: /^(#singing\b|\.sg-)/, arrange: /^\.arr\b/, chat: /^(\.spot\b|#note-act \.spot-open)/, mixer: /^(\.curvebar\b|#song \.tools:has\(\.curvebar\))/ };   // what a tool puts outside its panel carries its name
PAGE.players = /^#feel\b/; const OLD = { mixer: /^\.ch\b/, rack: /^\.(rr|steps|st|kitline|loop|picture|pic|picker|wide-field|kinds|found|newsong|pads-timing)\b/ };   // general words from before this rule: no new ones
const HOME = { voice: 'tune', play: 'record' };   // panels a tool has besides the one with its name
(async () => {
  for (const id of fs.readdirSync(SRC).filter(d => fs.existsSync(path.join(SRC, d, 'style.css')))) {
    const css = fs.readFileSync(path.join(SRC, id, 'style.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/@keyframes[^{]+\{([^{}]*\{[^{}]*\})*\s*\}/g, ''), out = [];
    for (const [, head] of css.matchAll(/([^{}]+)\{/g)) if (!head.trim().startsWith('@')) for (const s of head.split(/,(?![^(]*\))/).map(x => x.trim())) if (!new RegExp(`(\\.|#|#desk-)${id}\\b`).test(s) && !PAGE[id]?.test(s) && !OLD[id]?.test(s)) out.push(s);
    ok(!out.length, `${id}: every selector carries the tool's name ${out.slice(0, 6).join(' | ')}`);
  }
  const t = await open({ width: 1366, height: 768, claude: true }), { page } = t; await page.waitForFunction(() => window.studio?.booted);
  const hits = await page.evaluate(async ([allowed, home]) => {
    const a = studio, wait = ms => new Promise(r => setTimeout(r, ms)), page = Object.fromEntries(Object.entries(allowed).map(([k, v]) => [k, new RegExp(v)])), out = new Set(); for (const id of a.shell.tools.keys()) { a.shell.show(id); await wait(150); } a.shell.hide(); for (const id of a.shell.desks.keys()) { a.shell.go(id); await wait(100); }
    const owner = e => { const p = e.closest('#tool-body > .tool'); return p ? [...a.shell.tools].find(([, t]) => t.el === p)?.[0] : e.closest('[id^=desk-]')?.id.slice(5) || 'the page'; };
    const walk = (rules, id) => { for (const u of rules) { if (!u.selectorText) { if (u.cssRules) walk(u.cssRules, id); continue; } for (const s of u.selectorText.split(/,(?![^(]*\))/)) { let l = []; try { l = document.querySelectorAll(s.replace(/::[\w-]+/g, '').replace(/:(hover|focus-visible|focus-within|focus|active)/g, '') || 'x'); } catch { continue; } for (const e of l) { const o = owner(e); if ((home[o] || o) !== id && !(o === 'the page' && page[id]?.test(s.trim()))) out.add(`${id}: ${s.trim()} hits ${o}`); } } } };
    for (const sheet of document.styleSheets) { const m = /\/(\w+)\/style\.css$/.exec(sheet.href || ''); if (m) walk(sheet.cssRules, m[1]); } return [...out];
  }, [Object.fromEntries(Object.entries(PAGE).map(([k, v]) => [k, v.source])), HOME]);
  ok(!hits.length, `no rule hits another tool or the page ${hits.slice(0, 8).join(' | ')}`); ok(!t.errors.length, `no errors ${t.errors}`); await t.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
