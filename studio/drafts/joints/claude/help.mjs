const S = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/';
await import(S + 'ops.js');
for (const m of ['mixer/index.js','tune/ops.js','arrange/op.js','sounds/index.js']) { try { const x = await import(S + m); if (m === 'mixer/index.js') {} } catch (e) { console.log(m, 'FAILED', e.message); } }
const { HELP, OPS } = await import(S + 'ops.js');
for (const k in HELP) console.log(k, '=>', HELP[k], '\n');
console.log(Object.keys(OPS));
