const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export const markOf = p => p.brain?.finish || null;
export const finished = p => Boolean(markOf(p)) && same(markOf(p).made, p.mix || {});
/** is any of it still in the whole mix, whatever the person has changed there since? */
export const remains = p => Boolean(markOf(p)) && !same(unfinished(p).mix, p.mix);
/** The song without the finish, else a second one would be laid over the first. What the person has set on the whole mix since then is theirs and stays. */
export function unfinished(p) {
  const f = markOf(p); if (!f) return p; const { made, before = {} } = f, mix = { ...p.mix }, rack = (mix.rack || []).filter(u => !made.rack?.some(m => same(m, u)) || before.rack?.some(b => same(b, u))), strip = { ...mix.strip };
  (before.rack || []).forEach((b, k) => { if (!made.rack?.some(m => same(m, b))) rack.splice(k, 0, b); });
  for (const k in strip) if (same(strip[k], made.strip?.[k])) { if (before.strip?.[k] === undefined) delete strip[k]; else strip[k] = before.strip[k]; }
  if (same(mix.vol, made.vol)) { if (before.vol === undefined) delete mix.vol; else mix.vol = before.vol; }
  if (same(mix.lines, made.lines)) { if (before.lines === undefined) delete mix.lines; else mix.lines = before.lines; }
  delete mix.rack; delete mix.strip; if (rack.length) mix.rack = rack; if (Object.keys(strip).length) mix.strip = strip;
  const { finish: _, ...brain } = p.brain, { mix: __, brain: ___, ...rest } = p; return { ...rest, ...(Object.keys(mix).length ? { mix } : {}), ...(Object.keys(brain).length ? { brain } : {}) };
}
