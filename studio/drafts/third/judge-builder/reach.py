import sys, glob, os, json; sys.path.insert(0, '/tmp/claude-0/s/704629355729/scratchpad/third/record/an'); sys.path.insert(0, '/tmp/claude-0/s/704629355729/scratchpad/third/record/py')
from lib import *
D = '/tmp/claude-0/s/704629355729/scratchpad/third/judge-builder/stems/'
rd = lambda f: np.fromfile(f, dtype='<i2').reshape(-1, 2) / 32768
phone = [sg.butter(4, 300, 'highpass', fs=FS), sg.butter(2, 10000, 'lowpass', fs=FS)]
def small(x):
    m = x.mean(axis=1, keepdims=True).repeat(2, axis=1)
    for b, a in phone: m = sg.lfilter(b, a, m, axis=0)
    return m
def moment(x): t = lufs(np.convolve(tenths(x), np.ones(4) / 4, 'valid')); return np.percentile(t, 95)
for f in sys.argv[1:]:
    n = os.path.basename(f).replace('.json', ''); P = json.load(open(D + n + '.parts')); g = lambda w, k: rd(D + f'{n}~{w}~{k}.s16'); hook = g('hook', 'mix'); H = integrated(tenths(hook)); V = integrated(tenths(g('verse', 'mix'))) if os.path.exists(D + f'{n}~verse~mix.s16') else None
    b = g('border', 'mix'); h = len(b) // 2; step = integrated(tenths(b[h:])) - integrated(tenths(b[:h])); bass = [k for k, p in P.items() if p == 'bass'][0]; tune = [k for k, p in P.items() if p in ('lead', 'vocal')]; B = small(g('hook', bass)); ph = integrated(tenths(B)) - integrated(tenths(small(hook)))
    T = max((moment(g('hook', k)) for k in tune), default=None); oth = {k: round(moment(g('hook', k)) - T, 1) for k, p in P.items() if p in ('backing', 'keys', 'chords', 'pad', 'arp') and T and moment(g('hook', k)) > -60}
    print(f'{n:12s} hook {H:6.1f} LUFS, over verse {"-" if V is None else round(H - V, 1)}, step into a hook {step:+.1f}, bass on a phone {ph:6.1f} LU, loud moments against the tune {oth}')
