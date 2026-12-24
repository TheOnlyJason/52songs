export const S = '/tmp/claude-0/s/704629355729/scratchpad/joints/words/try/studio';
export const M = await import(`${S}/src/model.js`);
export const { build, STYLES } = await import(`${S}/src/rack/styles.js`);
export const { apply } = await import(`${S}/src/ops.js`);
(await import(`${S}/src/arrange/op.js`)).install();
export const three = await import(`${S}/src/arrange/three.js`);
export const score = await import(`${S}/src/score.js`);
export const { linesOf, sounding } = score;
export const F = await import(`${S}/src/words/fit.js`);
export const { nextSteps } = await import(`${S}/src/ghost/next.js`);
export const hooks = await import(`${S}/src/ghost/hooks.js`);
export const sing = await import(`${S}/src/sing/lines.js`);
export const stretch = await import(`${S}/src/clip/stretch.js`);
export const scene = await import(`${S}/src/clip/scene.js`);
export const { readFileSync } = await import('node:fs');
export const sound = await import(`${S}/src/words/sound.js`);
sound.learn(readFileSync(`${S}/src/words/table.txt`, 'utf8'));
export const song = w => M.prepare(JSON.parse(readFileSync(`${S}/songs/${w}.json`, 'utf8')));
export const nameOf = (p, l) => p.sections[F.sectionOf(p, l)].name;
export const show = (p, opt = {}) => { const o = linesOf(p, 0, Infinity, opt); for (const l of o) console.log(`${nameOf(p, l).padEnd(16)} ${p.tracks.find(t => t.id === l.track).name.padEnd(12)} ${l.c.id.padEnd(16)} ${l.q.id.padEnd(16)} b${(l.from / p.bar + 1).toFixed(2).padStart(6)}-${(l.to / p.bar + 1).toFixed(2)}  ${l.syl.length} syl  "${l.text}"`); return o; };
export const sects = p => p.sections.map(s => `${s.name}${s.hook ? '*' : ''}[${s.t / p.bar + 1}-${(s.t + s.len) / p.bar}]`).join(' ');
export const { facts } = await import(`${S}/src/brain/facts.js`);
export const say = await import(`${S}/src/clip/say.js`);
const T = ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song', 'so call me when you can', 'I will be right here', 'waiting by the door', 'until the morning comes'];
/** words onto every line of one stretch, as somebody would type them in Words: line after line with the usual places */
export function typed(p, track, s, texts = T) { let q = p, n = 0; const all = o => linesOf(o, 0, Infinity, { track, tune: true }); for (const l of all(p).filter(l => !s || (l.from >= s.t - 0.6 && l.from < s.t + s.len - 0.01 && F.sectionOf(p, l) === p.sections.indexOf(s)))) { const now = all(q).find(x => Math.abs(x.from - l.from) < 1e-3); if (!now || now.text) continue; q = F.lay(q, now, texts[n++ % texts.length]).project; } return M.prepare(q); }
export const starter = (style, turn = 0) => M.prepare(build({ style, turn, week: 'o1234567', title: 'Roof' }));
export const built = (style, way = 0, turn = 0) => M.prepare(nextSteps(starter(style, turn)).find(s => s.id === 'song').make(way).project);
export const words = (o, from = 0, to = Infinity) => linesOf(o, from, to).map(l => l.text).join(' / ');
export function clipOf(p, among) { const span = stretch.choose(p, facts(p), among), c = stretch.sing(p, { from: span.from, to: span.to }), sc = scene.sceneOf(c, {}); return { span, c, sc, words: sc.lines.map(l => scene.textOf(l)).join(' / '), post: say.post(c.p, sc) }; }
