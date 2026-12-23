const FIRST = ['brain', 'takes', 'sounds'], REST = ['chat', 'ghost', 'arrange', 'doctor', 'rack', 'mixer', 'record', 'split', 'tune', 'jam'];
const load = (name, app) => import(`./${name}/index.js`).then(m => m.install?.(app)).catch(e => { console.error(`${name}: ${e.stack || e}`); });
// one after the other: the rest reads app.brain, app.takes and app.sounds while it installs
export async function install(app) { for (const n of FIRST) await load(n, app); await Promise.all(REST.map(n => load(n, app))); }
