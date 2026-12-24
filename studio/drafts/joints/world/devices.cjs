// several devices (own storage each) with one database and one file store between them
const { world, wait } = require('./kit.cjs');
exports.house = async (opts = {}) => {
  const w = await world({ shared: false, ...opts }), docs = new Map(), files = new Map(), list = []; let lag = 60;
  const device = async (name, { at = 'index.html', role = 'owner', init, boot = true, ctx } = {}) => {
    const c = await w.context({ ctx, init: `window.mockMore = { user: { can: async () => ${role === 'owner' ? 'true' : role === 'outside' ? 'null' : 'false'}, id: async () => ${role === 'owner' ? "'me'" : 'null'} }${role === 'owner' ? `, assets: { upload: async (f, o) => { if (window.noRoom) throw { code: 'quota_or_state' }; return { id: await keepFile(await f.text(), o?.type || f.type) }; }, delete: async id => { await dropFile(id); } }` : ''} };
      { const u = window.claude.use, away = () => window.offline; let db; const use = async n => { const x = await u(n); if (${role !== 'owner'} && n === 'downloads') return null; if (n !== 'db' || !x) return x; return db ||= { collection: p => { const q = x.collection(p); return { ...q, get: async () => { if (away()) await new Promise(() => {}); return q.get(); } }; }, doc: p => { const d = x.doc(p); return { ...d, get: async () => { if (away()) await new Promise(() => {}); return d.get(); }, set: async v => { if (away()) await new Promise(() => {}); if (${role !== 'owner'}) throw { code: 'invalid_argument', message: 'no' }; await d.set(v); await sentOut(p, v); }, delete: async () => { if (away()) await new Promise(() => {}); await d.delete(); await sentOut(p, null); } }; } }; }; Object.defineProperty(window, 'claude', { configurable: true, value: Object.freeze({ use }) }); }
      ${typeof init === 'function' ? `(${init})()` : init || ''}` });
    const me = { name, c, out: null }; list.push(me);
    await c.exposeFunction('sentOut', async (p, v) => { if (v) docs.set(p, v); else docs.delete(p); await wait(lag); for (const o of list) if (o !== me && o.win && !o.gone) await o.win.page.evaluate(([a, b]) => { if (window.mock && b && !window.offline) mock.put(a, b); }, [p, v]).catch(() => {}); });
    await c.exposeFunction('keepFile', (text, type) => { const id = `f${files.size + 1}`; files.set(id, { text, type }); return id; }); await c.exposeFunction('dropFile', id => files.delete(id));
    await c.route('**/_blob/*', r => { const f = files.get(r.request().url().split('/').pop()); return f ? r.fulfill({ body: f.text, contentType: f.type }) : r.fulfill({ status: 404, body: '' }); });
    await c.addInitScript(d => { try { sessionStorage.getItem('mock-docs') || sessionStorage.setItem('mock-docs', JSON.stringify(d)); } catch {} }, Object.fromEntries(docs));
    me.win = await w.win(at, { boot, c }); me.leave = async () => { me.gone = true; await c.close(); }; return Object.assign(me.win, { leave: me.leave });
  };
  return { ...w, docs, files, device, set lag(v) { lag = v; } };
};
