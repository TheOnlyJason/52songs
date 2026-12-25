const OLD = 'hz', NEW = 'open', other = x => Math.round((1 - x) * 1e4) / 1e4;
/** The knob of the low-pass filter used to run from open to closed, so that a curve drawn upwards closed it (`fx3.hz`). Now up is open, under a key of its own (`fx3.open`), and what was saved before is turned round when it is opened: it sounds as it did */
export function upright(p) {
  const one = o => {
    if (!o?.rack || !(o.lines || o.moves)) return o; const old = o.rack.filter(u => u.fx === 'studio_filter' && !u.a.high && (o.lines?.[`fx${u.i}.${OLD}`] || o.moves?.[`fx${u.i}.${OLD}`])); if (!old.length) return o; const names = new Map(old.map(u => [`fx${u.i}.${OLD}`, `fx${u.i}.${NEW}`]));
    const turned = (all, fn) => Object.fromEntries(Object.entries(all).map(([k, v]) => names.has(k) ? [names.get(k), fn(v)] : [k, v])); return { ...o, ...(o.lines ? { lines: turned(o.lines, l => l.map(([b, x]) => [b, other(x)])) } : {}), ...(o.moves ? { moves: turned(o.moves, m => ({ ...m, by: -m.by })) } : {}) };
  }, all = l => { const q = l.map(one); return q.some((o, i) => o !== l[i]) ? q : l; }, tracks = all(p.tracks), groups = p.groups && all(p.groups), mix = one(p.mix);
  return tracks === p.tracks && groups === p.groups && mix === p.mix ? p : { ...p, tracks, ...(groups ? { groups } : {}), ...(mix ? { mix } : {}) };
}
