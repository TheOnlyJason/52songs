import { readFileSync } from 'node:fs';
export const ROOT = { now: '/tmp/claude-0/s/704629355729/scratchpad/review/tree/studio', was: '/tmp/claude-0/s/704629355729/scratchpad/review/before/studio' };
export const mod = (which, path) => import(`${ROOT[which]}/${path}`);
export const json = (which, path) => JSON.parse(readFileSync(`${ROOT[which]}/${path}`));
export async function songs(which = 'now') {
  const M = await mod(which, 'src/model.js'), { STYLES, build } = await mod(which, 'src/rack/styles.js'), { nextSteps } = await mod(which, 'src/ghost/next.js'), { standsOut } = await mod(which, 'src/brain/insight.js'), { load } = await mod(which, 'src/sounds/library.js'), { songOf } = await mod(which, 'src/year/make.js');
  load(json(which, 'src/sounds/library.json'));
  const whole = p => { const q = M.prepare(p); return M.prepare(nextSteps(q, { outstanding: standsOut(q) }).find(x => x.id === 'song').make(0).project); };
  const out = [], year = json(which, 'src/year/songs.json'), weeks = Object.keys(year).filter(w => year[w].style !== 'empty');
  for (const s of STYLES) { try { out.push([`style ${s.id}`, whole(build({ style: s.id, turn: 0, week: 'owhole001' }))]); } catch (e) { console.error(s.id, e.message); } }
  for (let i = 0; i < 8; i++) { const w = weeks[(3 + i * 6) % weeks.length]; try { out.push([`year ${w}`, whole(songOf(year[w], { title: 'x', week: 'owhole001' }))]); } catch (e) { console.error(w, e.message); } }
  for (const w of ['01', '12']) out.push([`week ${w}`, M.prepare(json(which, `songs/w${w}.json`))]);
  return out;
}
