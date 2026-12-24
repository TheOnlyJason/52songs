import sys, glob, os; sys.path.insert(0, '/tmp/claude-0/s/704629355729/scratchpad/third/record/an'); sys.path.insert(0, '/tmp/claude-0/s/704629355729/scratchpad/third/record/py')
from lib import *
D = '/tmp/claude-0/s/704629355729/scratchpad/third/judge-builder/snd/'
rd = lambda f: np.fromfile(f, dtype=np.float32).reshape(-1, 2).astype(float)
def judge(x, y):
    best = None
    for d in range(0, 80, 1) if False else (0, 66, 132):
        a = x[:len(x) - d] if d else x; b = y[d:]; k = (a * b).sum() / (a * a).sum(); r = db(((b - k * a) ** 2).mean() / ((k * a) ** 2).mean()); best = r if best is None else min(best, r)
    return float(best)
for s in ['pop', 'house', 'trap', 'poppunk']:
    clean = rd(D + f'last-{s}-clean.f32'); print(s)
    for f in [D + f'last-{s}-asis.f32'] + sorted(glob.glob(D + f'last-{s}-last*.f32')):
        y = rd(f); n = min(len(y), len(clean)); print(f'   {os.path.basename(f)[len(s) + 6:-4]:10s} {integrated(tenths(y)):6.1f} LUFS  true peak {truepeak(y):5.1f} dB  damage {judge(clean[:n], y[:n]):6.1f} dB')
