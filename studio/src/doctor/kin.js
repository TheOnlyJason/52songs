// The voices of the person are one to them: what they sang, in however many recordings, and the doubles and echoes this page has made of it (IDS in sing/made.js, not imported here: a worker loads this file).
const MADE = /^voice-(?:left|right|high|low|echo)$/;
export const made = id => MADE.test(id);
export const voicesOf = p => p.tracks.filter(t => made(t.id) || t.kind === 'audio' && t.role === 'vocal').map(t => t.id);
/** the instrument with all that belongs to it */
export const kin = (p, id) => { const l = voicesOf(p); return l.includes(id) ? l : [id]; };
export const called = (p, id) => voicesOf(p).includes(id) ? 'Your voice' : p.tracks.find(t => t.id === id)?.name ?? id;
export const names = (p, ids) => [...new Set(ids.map(id => called(p, id)))];
