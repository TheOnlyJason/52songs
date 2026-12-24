import { ops, OPS } from './base.mjs'; import * as X from './songs.mjs';
for (const op of Object.keys(OPS)) { const r = ops.apply(X.one, [{ op, zzz: 1 }]); console.log(op.padEnd(16), (r.failed[0]?.why || JSON.stringify(r.done)).replace(/.*It takes /, '')); }
