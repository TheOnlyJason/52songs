import { M, C, J, again, disk, diffKeys, heardText } from './lib.mjs';
import { dice, dressed, DEEDS } from './everything.mjs';
const [from, to] = process.argv.slice(2).map(Number), bad = new Map(), note = (what, seed, more) => { const e = bad.get(what) || bad.set(what, { n: 0, seeds: [], more }).get(what); e.n++; if (e.seeds.length < 6) e.seeds.push(seed); };
for (let s = from; s < to; s++) {
  const r = dice(s); let p, did; try { [p, did] = dressed(r, r.int(5, 25)); } catch (e) { note(`dressing throws: ${e.message}`, s, e.stack.split('\n').slice(1, 4).join(' | ')); continue; }
  let q; try { q = again(p); } catch (e) { note(`cannot be opened again: ${e.message}`, s, did.join()); continue; }
  const plain = x => JSON.parse(J(x)), d = diffKeys(plain(M.prepare(p)), plain(q)); if (d.length) note(`not the same after saving: ${d[0].replace(/\d+/g, '#').slice(0, 120)}`, s, d.slice(0, 3).join(' ; '));
  if (!M.same(p, q)) note('same() says it differs after saving', s);
  if (J(heardText(p)) !== J(heardText(q))) note('sounds different after saving', s);
}
for (const [k, e] of bad) console.log(e.n, k, '| seeds', e.seeds.join(','), '|', e.more || '');
console.log('done', to - from);
