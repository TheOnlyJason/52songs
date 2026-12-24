# a small stereo kit out of Virtuosity Drums (CC0): close microphone, overheads and the room microphone of the same hit, mixed as one would for a pop record
from lib import *
import soundfile as sf, glob, re
B = f'{R}/git/virtuosity_drums/Samples'
def rd(path):
    x, fs = sf.read(path, always_2d=True); x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x[:, :2]
    return sg.resample_poly(x, 147, 160, axis=0) if fs == 48000 else x
def mix(parts, secs, fade=0.15):
    n = int(secs * FS); y = np.zeros((n, 2)); at = None
    for path, g, hp in parts:
        x = rd(path); a = np.argmax(np.abs(x).max(axis=1) > np.abs(x).max() * 0.12) if at is None else at; at = a if at is None else at; x = x[max(a - 60, 0):][:n] * 10 ** (g / 20)
        if hp: x = sg.sosfilt(sg.butter(2, hp, 'high', fs=FS, output='sos'), x, axis=0)
        y[:len(x)] += x
    k = int(fade * secs * FS) + 1; y[-k:] *= np.linspace(1, 0, k)[:, None] ** 2; return y
def comp(x, thr=-14, ratio=4, att=.004, rel=.09):
    """what an engineer's parallel compressor does to a drum bus: the tail and the room come up"""
    e = np.abs(x).max(axis=1); env = np.zeros(len(e)); a, r = np.exp(-1 / (att * FS)), np.exp(-1 / (rel * FS)); v = 0
    for i, s in enumerate(e): v = a * v + (1 - a) * s if s > v else r * v + (1 - r) * s; env[i] = v
    over = np.maximum(20 * np.log10(env + 1e-9) - thr, 0); return x * 10 ** (-over * (1 - 1 / ratio) / 20)[:, None]
out = {}
def keep(name, y, top): out[name] = (y, top); return y
hits = []
for v, layer in ((6, 1), (7, 1), (8, 1), (14, 2), (15, 2), (16, 2), (22, 3), (23, 3), (24, 3), (28, 4), (29, 4), (30, 4)):
    y = mix([(f'{B}/snaremic/snare/snaremic_snare_center_vl{v}.flac', 0, 90), (f'{B}/oh/snare/oh_snare_center_vl{v}.flac', 2, 200), (f'{B}/room/snare/room_snare_center_vl{v}.flac', 4, 160)], 0.75); hits.append(('snare', layer, v, y))
for v in (3, 4):
    for r in (1, 2, 3, 4): hits.append(('kick', v - 2, r, mix([(f'{B}/kickmic/kick/kickmic_kick_snoff_vl{v}_rr{r}.flac', 0, 32), (f'{B}/oh/kick/oh_kick_snoff_vl{v}_rr{r}.flac', -2, 60), (f'{B}/room/kick/room_kick_snoff_vl{v}_rr{r}.flac', 0, 60)], 0.6)))
for v in (1, 2, 3, 4):
    for r in (1, 2, 3, 4): hits.append(('hat', v, r, mix([(f'{B}/oh/hh/oh_hh_closed_vl{v}_rr{r}.flac', 0, 350), (f'{B}/mid/hh/mid_hh_closed_vl{v}_rr{r}.flac', -3, 500)], 0.32)))
for v in (2, 3):
    for r in (1, 2, 3, 4):
        f = f'{B}/oh/hh/oh_hh_open_vl{v}_rr{r}.flac'
        if os.path.exists(f): hits.append(('open', v - 1, r, mix([(f, 0, 350), (f'{B}/mid/hh/mid_hh_open_vl{v}_rr{r}.flac', -3, 500)], 0.9)))
size = 0; table = []
for kind in ('kick', 'snare', 'hat', 'open'):
    top = max(np.abs(y).max() for k, l, r, y in hits if k == kind)
    for k, l, r, y in hits:
        if k != kind: continue
        z = y / top * 0.9; f = f'{R}/kit/{kind}_{l}_{r}.wav'; sf.write(f, z, FS, subtype='PCM_16'); size += os.path.getsize(f); e = tenths(np.vstack([z, np.zeros((FS // 2, 2))])); table.append(dict(kind=kind, layer=l, take=r, file=f, peak=round(float(20 * np.log10(np.abs(z).max())), 1), rms30=round(float(db((z[:1323] ** 2).mean())), 1), dur=len(z) / FS))
json.dump(table, open(f'{R}/kit/kit.json', 'w'))
print(len(table), 'hits', size // 1024, 'KB as WAV'); 
for k in ('kick', 'snare', 'hat', 'open'): print(k, [(t['layer'], t['take'], t['peak'], t['rms30']) for t in table if t['kind'] == k])
