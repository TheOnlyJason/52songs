import * as X from './songs.mjs'; import { M, digest } from './base.mjs';
for (const s of X.styles.STYLES) { const p = X.style(s.id); console.log(s.id, p.bpm, p.key, p.meter, p.tracks.map(t => `${t.name}/${t.role}/${t.kind}`).join(', '), '| sections', p.sections.map(s => `${s.name}@${s.t}+${s.len}`).join(','), 'len', p.length); }
