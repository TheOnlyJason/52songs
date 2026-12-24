# drums alone in the hook: how the same drum varies from hit to hit, how much room is behind the snare, how wide the kit is.  python3 hits.py NAME~drums PROJ from ...
from lib import *; from stems import tail_after
import subprocess
def hits_of(pf, frm, to, kinds):
    js = """
import { readFileSync } from 'fs'; const S='/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/'; const { compile } = await import(process.argv[4] || S+'compile.js'), M = await import(S+'model.js'), { kindOf } = await import(S+'rack/groove.js');
const p = M.prepare(JSON.parse(readFileSync(process.argv[1],'utf8'))), [a,b] = [+process.argv[2], +process.argv[3]], c = compile(p,{from:a,to:b}), t = p.tracks.find(x=>x.id==='drums'), out = {};
for (const n of c.notes) if (n.track==='drums') { const r = t.voices[n.note.x||0].row ?? 0, k = kindOf(t.rows[r]); (out[k] ||= []).push([(n.t-a)*60/p.bpm, n.note.v ?? 1, t.rows[r]]); } console.log(JSON.stringify(out));"""
    return json.loads(subprocess.run(['node', '--input-type=module', '-e', js, pf, str(frm), str(to)], capture_output=True, text=True).stdout)
def alone(l, others, gap): return [t for t in l if not any(0.0005 < o - t < gap for o in others)]
if __name__ == '__main__':
    for n in sys.argv[1:]:
        song = n.split('0-')[0].split('-try')[0]; p = proj(f'{song}0-done.json') if os.path.exists(f'{R}/proj/{song}0-done.json') else proj(f'{song}.json'); h = next((s for s in p['sections'] if s.get('hook') and s['len'] >= 8 * p['bar']), next(s for s in p['sections'] if s.get('hook'))); x = load(f'{n}~drums'); H = hits_of(f'{R}/proj/{song}0-done.json', h['t'], h['t'] + min(h['len'], 8 * p['bar']), None); all_ = sorted(t for k, l in H.items() if k not in ('hat', 'shaker', 'crash') for t, _, _ in l)
        sn = [t for t, v, r in H.get('snare', []) if v >= 0.9]; sn = alone(sorted(set(sn)), all_, 0.34); T = tail_after(x, sn) if sn else None; m = (x[:, 0] + x[:, 1]) / 2; s = (x[:, 0] - x[:, 1]) / 2
        print(f"{n:22s} kit side/mid {float(db((s ** 2).mean()) - db((m ** 2).mean())):6.1f} dB  crest {float(20 * np.log10(np.abs(x).max()) - db((x ** 2).mean())):5.1f}  behind the snare at 100, 200, 300 ms: {None if T is None else np.round(T[1:], 1)} dB  ({len(sn)} hits)")
