// node studio/test/tools/visits.cjs [runs]   the code that saves, with several windows, devices and slow lines in virtual time: first the scenes in which something was lost once, then random visits
const { spawnSync } = require('node:child_process'), path = require('node:path');
const world = path.join(__dirname, '../world'), runs = +process.argv[2] || 12, node = (...args) => spawnSync(process.execPath, ['--no-warnings', '--experimental-vm-modules', ...args], { cwd: world, encoding: 'utf8', maxBuffer: 1e8 });
let failed = 0; const said = (what, r, bad) => { process.stdout.write(r.stdout); if (r.status || bad) { failed++; console.log(`FAIL ${what}: ${(bad || r.stderr || r.stdout).trim().split('\n').slice(0, 3).join(' | ')}`); } };
said('scenes', node('scenes.mjs'));
for (const kind of ['one', 'two', 'devices', 'mix']) { const r = node('play.mjs', kind, '1', String(runs)); said(`random visits, ${kind}`, r, r.stdout.includes('## ') ? r.stdout.slice(r.stdout.indexOf('## ')) : ''); }
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
