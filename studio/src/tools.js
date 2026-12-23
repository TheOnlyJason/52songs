// The tools of the studio, each in a folder of its own with an index.js that exports install(app). studio/PLAN.md says who does what.
const FIRST = ['brain', 'takes', 'sounds'], REST = ['chat', 'ghost', 'arrange', 'doctor', 'rack', 'mixer', 'record', 'split', 'tune', 'jam'];
const load = (name, app) => import(`./${name}/index.js`).then(m => m.install?.(app)).catch(e => { console.error(`${name}: ${e.stack || e}`); });
/** the first three are what the others stand on. One that fails does not take the page with it */
export async function install(app) { for (const n of FIRST) await load(n, app); await Promise.all(REST.map(n => load(n, app))); }
