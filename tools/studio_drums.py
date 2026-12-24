#!/usr/bin/env python3
"""Recorded drums with several strengths and several takes of each, mixed from the microphones of freely licensed kits (CC0).

python3 tools/studio_drums.py FOLDER [piece ... | --fetch [kit ...]]     FOLDER holds clones of the repositories in KITS (made there when missing); needs numpy, scipy, soundfile, ffmpeg

Writes one MP3 for each drum into studio/src/sounds/instruments and its zones into studio/data/instruments.json. A zone with the same `v` as another one is another take of it (src/zones.js).
"""
import concurrent.futures, json, os, subprocess, sys
import numpy as np
import scipy.signal as sg
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT, TABLE = os.path.join(ROOT, 'studio/src/sounds/instruments'), os.path.join(ROOT, 'studio/data/instruments.json')
RATE, CLICK, LEAD, GAP = 44100, 0.05, 0.15, 0.03
KITS = {'pop': 'sfzinstruments/virtuosity_drums', 'rock': 'sfzinstruments/karoryfer.big-rusty-drums', 'dusty': 'sfzinstruments/karoryfer.unruly-drums', 'hand': 'sgossner/VCSL'}
# where one strength ends and the next begins, as levels of a hit: ghost notes, soft, usual, accents
# a softer hit is darker than its microphones say once it is as loud as the others: low-pass in Hz from the softest strength up, 0: none
TONE = {'body': {2: (9000, 0), 3: (5500, 11000, 0), 4: (3800, 7000, 13000, 0)}, 'metal': {2: (12000, 0), 3: (12000, 16000, 0), 4: (11000, 14000, 17000, 0)}}
MIDDLE = {1: (1,), 2: (0.6, 1.2), 3: (0.5, 0.9, 1.3), 4: (0.3, 0.6, 1, 1.3)}
EDGES = {2: [0.8], 3: [0.62, 1.12], 4: [0.4, 0.75, 1.14]}



def microphones(*rows):
    """rows: (path with {v} and {r}, dB, high-pass in Hz, side -1..1) -> what one hit is mixed from"""
    return lambda v, r: [(p.format(v=v, r=r), g, hp, side) for p, g, hp, side in rows]


def grid(strengths, takes):
    return [[(v, r) for r in takes] for v in strengths]


def near(*middles):
    """a kit without takes, but with many strengths: neighbours stand in for takes"""
    return [[(m + d, 0) for d in (0, 2, -1, 1)] for m in middles]


# piece: (kit, drum number, seconds, how much the room is brought up 0..1, microphones, strengths x takes, words for CREDITS)
PIECES = {
    'pop-kick': ('pop', 36, 0.55, 0.3, microphones(('Samples/kickmic/kick/kickmic_kick_snoff_vl{v}_rr{r}.flac', 0, 30, 0), ('Samples/oh/kick/oh_kick_snoff_vl{v}_rr{r}.flac', -7, 70, 0), ('Samples/room/kick/room_kick_snoff_vl{v}_rr{r}.flac', -7, 70, 0)), grid((2, 3, 4), (1, 2, 3, 4))),
    'pop-snare': ('pop', 38, 0.8, 0.5, microphones(('Samples/snaremic/snare/snaremic_snare_center_vl{v}.flac', 0, 90, 0), ('Samples/oh/snare/oh_snare_center_vl{v}.flac', 2, 200, 0), ('Samples/room/snare/room_snare_center_vl{v}.flac', 4, 160, 0)), near(6, 15, 24, 32)),
    'pop-stick': ('pop', 37, 0.4, 0.4, microphones(('Samples/snaremic/snare/snaremic_snare_crossstick_vl{v}.flac', 0, 120, 0), ('Samples/oh/snare/oh_snare_crossstick_vl{v}.flac', 2, 200, 0), ('Samples/room/snare/room_snare_crossstick_vl{v}.flac', 2, 200, 0)), near(4, 9, 14)),
    'pop-hat': ('pop', 42, 0.3, 0.2, microphones(('Samples/oh/hh/oh_hh_closed_vl{v}_rr{r}.flac', 0, 350, 0), ('Samples/mid/hh/mid_hh_closed_vl{v}_rr{r}.flac', -3, 500, 0)), grid((1, 2, 3, 4), (1, 2, 3, 4))),
    'pop-open': ('pop', 46, 0.8, 0.2, microphones(('Samples/oh/hh/oh_hh_open_vl{v}_rr{r}.flac', 0, 350, 0), ('Samples/mid/hh/mid_hh_open_vl{v}_rr{r}.flac', -3, 500, 0)), grid((1, 2, 3), (1, 2, 3))),
    'pop-foot': ('pop', 44, 0.25, 0.2, microphones(('Samples/oh/hh/oh_hh_pedal_vl{v}_rr{r}.flac', 0, 350, 0), ('Samples/mid/hh/mid_hh_pedal_vl{v}_rr{r}.flac', -3, 500, 0)), grid((1, 2, 3), (1, 2, 3, 4))),
    'pop-ride': ('pop', 51, 1.4, 0.1, microphones(('Samples/oh/ride/oh_ride_ride_vl{v}_rr{r}.flac', 0, 250, 0), ('Samples/mid/ride/mid_ride_ride_vl{v}_rr{r}.flac', -4, 400, 0)), grid((1, 2, 3), (1, 2, 3, 4))),
    'rock-kick': ('rock', 36, 0.6, 0.4, microphones(('Samples/kick_24/kick/kick/k_vl{v}_rr{r}.flac', 0, 30, 0), ('Samples/kick_24/kick/oh/k_vl{v}_rr{r}.flac', -3, 70, 0)), grid((6, 10, 13), (1, 2, 3, 4))),
    'rock-snare': ('rock', 38, 0.8, 0.6, microphones(('Samples/snare_14/center/top/sn_center_vl{v}_rr{r}.flac', 0, 90, 0), ('Samples/snare_14/center/btm/sn_center_vl{v}_rr{r}.flac', -7, 200, 0), ('Samples/snare_14/center/oh/sn_center_vl{v}_rr{r}.flac', 3, 180, 0)), grid((3, 6, 8, 10), (1, 2, 3, 4))),
    'rock-hat': ('rock', 42, 0.35, 0.3, microphones(('Samples/hihat_14/cl/cl/ht_cl_vl{v}_rr{r}.flac', -4, 350, 0), ('Samples/hihat_14/cl/oh/ht_cl_vl{v}_rr{r}.flac', 0, 350, 0)), grid((2, 4, 5, 6), (1, 2, 3, 4))),
    'rock-open': ('rock', 46, 0.9, 0.3, microphones(('Samples/hihat_14/open/cl/ht_open_vl{v}_rr{r}.flac', -4, 350, 0), ('Samples/hihat_14/open/oh/ht_open_vl{v}_rr{r}.flac', 0, 350, 0)), grid((2, 4, 6), (1, 2, 3, 4))),
    'rock-crash': ('rock', 49, 2.2, 0.1, microphones(('Samples/crash_17/cr/cl/cr_vl{v}_rr{r}.flac', -5, 250, 0), ('Samples/crash_17/cr/oh/cr_vl{v}_rr{r}.flac', 0, 250, 0)), grid((3, 5), (1, 2, 3, 4))),
    'rock-tom-high': ('rock', 48, 0.9, 0.4, microphones(('Samples/tom_14/center/cl/t14_vl{v}_rr{r}.flac', 0, 60, 0), ('Samples/tom_14/center/oh/t14_vl{v}_rr{r}.flac', 1, 90, 0)), grid((2, 4, 6), (1, 2, 3, 4))),
    'rock-tom-low': ('rock', 45, 1.0, 0.4, microphones(('Samples/tom_18/center/cl/t18_vl{v}_rr{r}.flac', 0, 45, 0), ('Samples/tom_18/center/oh/t18_vl{v}_rr{r}.flac', 1, 70, 0)), grid((3, 5, 8), (1, 2, 3, 4))),
    'dusty-kick': ('dusty', 36, 0.5, 0.4, microphones(('Samples/k20/in/rr{r}/kick_dirty_vl{v}_rr{r}.flac', 0, 30, 0), ('Samples/k20/out/rr{r}/kick_dirty_vl{v}_rr{r}.flac', 0, 30, 0), ('Samples/k20/oh/rr{r}/kick_dirty_vl{v}_rr{r}.flac', -6, 90, 0)), grid((3, 5, 7), (1, 2, 3, 4))),
    'dusty-snare': ('dusty', 38, 0.65, 0.6, microphones(('Samples/s13/top/rr{r}/s13_center_vl{v}_rr{r}.flac', 0, 100, 0), ('Samples/s13/btm/rr{r}/s13_center_vl{v}_rr{r}.flac', -6, 200, 0), ('Samples/s13/ohl/rr{r}/s13_center_vl{v}_rr{r}.flac', 1, 180, -0.8), ('Samples/s13/ohr/rr{r}/s13_center_vl{v}_rr{r}.flac', 1, 180, 0.8)), grid((2, 4, 6, 8), (1, 2, 3, 4))),
    'dusty-stick': ('dusty', 37, 0.35, 0.4, microphones(('Samples/s13/top/rr{r}/s13_sstick_vl{v}_rr{r}.flac', 0, 120, 0), ('Samples/s13/ohl/rr{r}/s13_sstick_vl{v}_rr{r}.flac', 1, 180, -0.8), ('Samples/s13/ohr/rr{r}/s13_sstick_vl{v}_rr{r}.flac', 1, 180, 0.8)), grid((2, 4, 6), (1, 2, 3, 4))),
    'dusty-hat': ('dusty', 42, 0.28, 0.3, microphones(('Samples/h14/cl/rr{r}/hh_closed_tip_vl{v}_rr{r}.flac', -4, 350, 0), ('Samples/h14/ohl/rr{r}/hh_closed_tip_vl{v}_rr{r}.flac', 0, 350, -0.7), ('Samples/h14/ohr/rr{r}/hh_closed_tip_vl{v}_rr{r}.flac', 0, 350, 0.7)), grid((2, 4, 5, 6), (1, 2, 3, 4))),
    'dusty-open': ('dusty', 46, 0.7, 0.3, microphones(('Samples/h14/cl/rr{r}/hh_half_tip_vl{v}_rr{r}.flac', -4, 350, 0), ('Samples/h14/ohl/rr{r}/hh_half_tip_vl{v}_rr{r}.flac', 0, 350, -0.7), ('Samples/h14/ohr/rr{r}/hh_half_tip_vl{v}_rr{r}.flac', 0, 350, 0.7)), grid((2, 4, 6), (1, 2, 3, 4))),
}
HAND = 'Idiophones/Struck Idiophones/'
SKIN = 'Membranophones/Struck Membranophones/Conga/'


def listed(*layers):
    """layers of files named one by one"""
    return [[(f, 0) for f in l] for l in layers]


one = lambda folder: lambda v, r: [(folder + v, 0, 150, 0)]
PIECES |= {
    'hand-shaker': ('hand', 70, 0.22, 0, one(HAND + 'Shaker, Small/Mid_Shaker'), listed(*[[f'{kind}_{way}_rr{r}.wav' for r in (1, 2) for way in ('Down', 'Up')] for kind in ('LowFaster', 'HighFaster', 'Double')])),
    'hand-tambourine': ('hand', 54, 0.35, 0, one(HAND), listed(['Tambourine 2/Tamb2_Shake_rr3_Mid.wav', 'Tambourine 2/Tamb2_Shake_rr4_Mid.wav'], ['Tambourine 1/Tamb1_Shake_rr1_Mid.wav', 'Tambourine 1/Tamb1_Shake_rr2_Mid.wav', 'Tambourine 1/Tamb1_Hit_v1_rr1_Mid.wav', 'Tambourine 2/Tamb2_Hit_v1_rr1_Mid.wav'], ['Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav', 'Tambourine 2/Tamb2_Hit_v2_rr2_Mid.wav'])),
    'hand-claps': ('hand', 39, 0.4, 0, one(HAND + 'Claps/'), listed([f'Clap_rr{r}.wav' for r in range(1, 7)])),
    'hand-conga': ('hand', 63, 0.5, 0, one(SKIN), listed(*[[f'Conga_HitN_v{v}_rr{r}_Sum.wav' for r in (1, 2)] for v in (1, 2, 3)])),
    'hand-conga-high': ('hand', 62, 0.4, 0, one(SKIN), listed(*[[f'Quinto_HitN_v{v}_rr{r}_Sum.wav' for r in (1, 2)] for v in (1, 2, 3)])),
}


# what an engineer does to each: shelves (Hz, dB), and how hard the peak is rounded off, so that it can be loud without standing out
SHAPE = {
    'pop-kick': dict(high=(3000, 5), clip=1.6), 'rock-kick': dict(low=(110, 5), high=(3500, 2), clip=3), 'dusty-kick': dict(low=(110, 5), clip=3),
    'pop-snare': dict(high=(4500, 7), clip=1.8), 'rock-snare': dict(high=(5000, 4), clip=1.8), 'dusty-snare': dict(high=(5000, 4), clip=2.2), 'pop-stick': dict(high=(4000, 5)), 'dusty-stick': dict(high=(4000, 3)), 'hand-claps': dict(high=(5000, 4), clip=2.5),
    'pop-hat': dict(low=(1800, -10), high=(7500, 9), clip=2.2), 'pop-open': dict(low=(1800, -10), high=(7500, 9), clip=2.2), 'pop-foot': dict(low=(1500, -8), high=(7500, 7), clip=2.2), 'pop-ride': dict(low=(1000, -6), high=(7000, 6), clip=2.2), 'rock-hat': dict(low=(1500, -8), high=(7500, 7), clip=2.2),
    'rock-open': dict(low=(1500, -8), high=(7500, 7), clip=2.2), 'rock-crash': dict(low=(900, -6), high=(7500, 6), clip=2.2), 'dusty-hat': dict(low=(1500, -7), high=(7000, 5), clip=2.2), 'dusty-open': dict(low=(1500, -7), high=(7000, 5), clip=2.2), 'hand-tambourine': dict(high=(8000, 3), clip=2.2),
}


def shelf(x, hz, gain, top):
    k = 10 ** (gain / 20)
    f = np.fft.rfftfreq(len(x), 1 / RATE) / hz
    share = f ** 4 / (1 + f ** 4) if top else 1 / (1 + f ** 4)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * (1 + (k - 1) * share)[:, None], len(x), axis=0)


def cloned(folder, kit):
    path = os.path.join(folder, KITS[kit].split('/')[1])
    if not os.path.isdir(path):
        subprocess.run(['git', 'clone', '-q', '--depth', '1', '--filter=blob:none', '--no-checkout', f'https://github.com/{KITS[kit]}', path], check=True)
    return path


def fetch(path, files):
    lack = sorted({f for f in files if not os.path.exists(os.path.join(path, f))})
    if lack:
        if subprocess.run(['git', '-C', path, 'checkout', 'HEAD', '--', *lack]).returncode:
            sys.exit(f'{path}: files are missing')


def read(path):
    x, rate = sf.read(path, always_2d=True)
    x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x[:, :2]
    return x if rate == RATE else sg.resample_poly(x, *(lambda g: (RATE // g, rate // g))(np.gcd(RATE, rate)), axis=0)


def pressed(x, threshold, ratio=4, attack=0.004, release=0.09):
    peak, env, v = np.abs(x).max(axis=1), np.zeros(len(x)), 0.0
    a, r = np.exp(-1 / (attack * RATE)), np.exp(-1 / (release * RATE))
    for i, s in enumerate(peak):
        v = a * v + (1 - a) * s if s > v else r * v + (1 - r) * s
        env[i] = v
    return x * 10 ** (-np.maximum(20 * np.log10(env + 1e-9) - threshold, 0) * (1 - 1 / ratio) / 20)[:, None]


def hit(path, rows, seconds, room, shape):
    n, y, start = int(seconds * RATE), None, None
    for file, gain, low, side in rows:
        x = read(os.path.join(path, file))
        if start is None:
            peak = np.abs(x).max(axis=1)
            start = max(int(np.argmax(peak > peak.max() * 0.12)) - 60, 0)
            y = np.zeros((n, 2))
        x = sg.sosfilt(sg.butter(2, low, 'high', fs=RATE, output='sos'), x, axis=0)[start:start + n] * 10 ** (gain / 20)
        if side:
            x = x * np.array([np.sqrt((1 - side) / 2), np.sqrt((1 + side) / 2)]) * 1.414
        y[:len(x)] += x
    y /= np.abs(y).max()
    if room:
        y += pressed(y, -24, 8) * 10 ** (6 / 20) * room
        y /= np.abs(y).max()
    for k in ('low', 'high'):
        if k in shape:
            y = shelf(y, *shape[k], k == 'high')
    y /= np.abs(y).max()
    if 'clip' in shape:
        y = np.tanh(y * shape['clip']) / np.tanh(shape['clip'])
    fade = int(0.35 * n)
    y[-fade:] *= (np.linspace(1, 0, fade) ** 2)[:, None]
    y[:20] *= np.linspace(0, 1, 20)[:, None]
    live = np.nonzero(np.abs(y).max(axis=1) > 10 ** (-58 / 20))[0][-1]
    return y[:min(live + 200, n)]


def loud(x):
    """A-weighted level of the loudest 60 ms"""
    f = np.fft.rfftfreq(len(x), 1 / RATE) ** 2
    w = 12194 ** 2 * f * f / ((f + 20.6 ** 2) * np.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2)) * (f + 12194 ** 2))
    y, k = np.fft.irfft(np.fft.rfft(x, axis=0) * w[:, None], len(x), axis=0), int(0.06 * RATE)
    e = np.convolve((y ** 2).sum(axis=1), np.ones(k) / k)
    return 10 * np.log10(e.max() + 1e-12)


def dulled(x, tone, level):
    """as studio_sampler plays it at this level: the low-pass of the zone, lower for soft notes"""
    f = np.fft.rfftfreq(len(x), 1 / RATE) / ((tone or 20000) * 2 ** (-2.2 * min(max((1 - level) * 0.9, 0), 1)))
    return np.fft.irfft(np.fft.rfft(x, axis=0) / np.sqrt(1 + f ** 4)[:, None], len(x), axis=0)


def brightness(x):
    p = (np.abs(np.fft.rfft(x[:int(0.2 * RATE)].sum(axis=1))) ** 2)
    return float((p * np.fft.rfftfreq(min(len(x), int(0.2 * RATE)), 1 / RATE)).sum() / p.sum())


def piece(folder, name):
    kit, key, seconds, room, mics, layers = PIECES[name]
    path = cloned(folder, kit)
    fetch(path, [f for l in layers for v, r in l for f, *_ in mics(v, r)])
    cuts = [0, *EDGES.get(len(layers), []), 9]
    at, parts, zones, report = LEAD, [], [], []
    for k, takes in enumerate(layers):
        sounds = [hit(path, mics(v, r), seconds, room, SHAPE.get(name, {})) for v, r in takes]
        report.append(f'{np.mean([brightness(x) for x in sounds]):.0f}')
        for x in sounds:
            x = x * 0.8
            z = dict(lo=0, hi=127, root=60, start=round(at, 6), end=round(at + len(x) / RATE, 6), key=key)
            if len(layers) > 1:
                z['v'] = [cuts[k], cuts[k + 1]]
            tone = TONE['metal' if key in (42, 44, 46, 49, 51, 54, 70) else 'body'].get(len(layers), (0,))[k]
            if tone:
                z['tone'] = tone
            z['_'] = loud(dulled(x, tone, MIDDLE[len(layers)][k]))
            zones.append(z)
            parts.append((at, x))
            at += len(x) / RATE + GAP
    top = max(z['_'] for z in zones)
    for z in zones:
        z['gain'] = round(10 ** ((top - z.pop('_')) / 20), 3)
    whole = np.zeros((int((at + 0.1) * RATE), 2))
    whole[int(CLICK * RATE)] = 0.9
    for t, x in parts:
        i = int(round(t * RATE))
        whole[i:i + len(x)] += x
    file = os.path.join(OUT, f'{name}.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '160k', file], input=(np.clip(whole, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
    print(f"{name}: {len(layers)} strengths, {len(zones)} hits, {at:.0f} s, {os.path.getsize(file) / 1e3:.0f} KB, middle of the spectrum soft to loud {' '.join(report)} Hz, gains {min(z['gain'] for z in zones)}-{max(z['gain'] for z in zones)}")
    return dict(dur=round(at, 3), src=f'sounds/instruments/{name}.mp3', channels=2, zones=zones)


def main():
    if sys.argv[2:3] == ['--fetch']:
        for kit in sys.argv[3:] or KITS:
            path = cloned(sys.argv[1], kit)
            fetch(path, [f for k, *_, mics, layers in PIECES.values() if k == kit for l in layers for v, r in l for f, *_ in mics(v, r)])
        return
    table = json.load(open(TABLE))
    names = sys.argv[2:] or list(PIECES)
    with concurrent.futures.ProcessPoolExecutor(3) as pool:
        for name, row in zip(names, pool.map(piece, [sys.argv[1]] * len(names), names)):
            table['real_' + name.replace('-', '_')] = row
    with open(TABLE, 'w') as f:
        f.write('{\n' + ',\n'.join(f"{json.dumps(k)}: {json.dumps(table[k], separators=(',', ':'))}" for k in sorted(table)) + '\n}\n')


if __name__ == '__main__':
    main()
