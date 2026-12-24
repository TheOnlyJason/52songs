#!/usr/bin/env python3
"""Recorded instruments with several strengths and several takes of every note, from freely licensed collections.

python3 tools/studio_notes.py FOLDER [name ... | --fetch [name ...]]     FOLDER as for studio_drums.py, whose helpers it uses

Like tools/studio_instruments.py one MP3 for each and its zones in studio/data/instruments.json; two zones with the same notes and the same `v` are two takes.
"""
import concurrent.futures, json, os, re, subprocess, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio_drums import CLICK, KITS, LEAD, MIDDLE, OUT, RATE, TABLE, cloned, dulled, fetch, loud, pressed, read, shelf

KITS |= {'bass': 'sfzinstruments/karoryfer.black-and-blue-basses', 'archtop': 'sfzinstruments/karoryfer.shinyguitar', 'electric': 'sfzinstruments/karoryfer.black-and-green-guitars', 'grand': 'sfzinstruments/SplendidGrandPiano', 'tine': 'sfzinstruments/jlearman.jRhodes3d'}
GAP = 0.02
EDGES = {1: [0, 9], 2: [0, 0.85, 9], 3: [0, 0.68, 1.1, 9], 4: [0, 0.5, 0.8, 1.12, 9]}
NAMES = {n: i for i, n in enumerate('c db d eb e f gb g ab a bb b'.split())}


def number(name):
    m = re.fullmatch(r'([a-g]b?)(\d)', name)
    return NAMES[m[1]] + 12 * (int(m[2]) + 1)


# name: (collection, lowest and highest note it plays, seconds at middle C, notes that are kept, files of a note: strengths x takes, stereo, shelves)
LIST = {
    'live-bass': ('bass', 28, 67, 1.7, 'e2 ab2 c3 e3 ab3 c4', lambda n: [[f'Samples/darkblack/reg/darkblack_{n}_{s}_rr{r}.wav' for r in (1, 2, 3)] for s in ('p', 'mf', 'f')], False, dict(high=(1800, 3))),
    'live-pick-bass': ('bass', 28, 67, 1.7, 'e2 ab2 c3 e3 ab3 c4', lambda n: [[f'Samples/babyblue/reg/babyblue_{n}_{s}_rr{r}.wav' for r in (1, 2, 3)] for s in ('f', 'ff')], False, dict(high=(1800, 3))),
    'live-steel': ('archtop', 38, 88, 1.8, 'e2 a2 eb3 gb3 c4 gb4 c5 a5', lambda n: [[f'Samples/acoustic/{n}_vl{v}_rr{r}_1.wav' for r in (1, 2, 3)] for v in (1, 3, 4)], False, {}),
}


def pitch(x, near):
    """how far, in semitones, a note is from where its name says"""
    mono = x.mean(axis=1)[int(0.08 * RATE):int(1.1 * RATE)]
    size = 1 << 18
    p, f = np.abs(np.fft.rfft(mono * np.hanning(len(mono)), size)) ** 2, RATE / size
    at = weight = 0
    for h in range(1, 7):
        hz = 440 * 2 ** ((near - 69) / 12) * h
        if hz > RATE / 3:
            break
        a, b = int(hz * 2 ** (-0.6 / 12) / f), int(hz * 2 ** (0.6 / 12) / f) + 2
        k = a + int(np.argmax(p[a:b]))
        at += p[k] * 12 * np.log2(k * f / hz)
        weight += p[k]
    return at / weight


def note(path, file, seconds, shape):
    x = read(os.path.join(path, file))
    level = np.abs(x).max(axis=1)
    start = max(int(np.argmax(level > level.max() * 0.06)) - 40, 0)
    x = x[start:start + int(seconds * RATE)].copy()
    for k in ('low', 'high'):
        if k in shape:
            x = shelf(x, *shape[k], k == 'high')
    x[:30] *= np.linspace(0, 1, 30)[:, None]
    fade = int(min(0.35, len(x) / RATE / 3) * RATE)
    x[-fade:] *= (np.linspace(1, 0, fade) ** 2)[:, None]
    return x / np.abs(x).max() * 0.75


def instrument(folder, name):
    kit, lo, hi, seconds, roots, files, stereo, shape = LIST[name]
    path, roots = cloned(folder, kit), roots.split()
    fetch(path, [f for n in roots for l in files(n) for f in l])
    numbers, at, parts, zones, off = [number(n) for n in roots], LEAD, [], [], []
    for i, n in enumerate(roots):
        here = numbers[i]
        low = lo if i == 0 else (numbers[i - 1] + here) // 2 + 1
        high = hi if i == len(roots) - 1 else (here + numbers[i + 1]) // 2
        layers = files(n)
        for k, takes in enumerate(layers):
            for f in takes:
                x = note(path, f, seconds * 2 ** ((60 - here) / 24), shape)
                x = x if stereo else np.repeat(x.mean(axis=1)[:, None], 2, axis=1)
                d = pitch(x, here)
                off.append(d)
                strong = MIDDLE[len(layers)][k]
                z = dict(lo=low, hi=high, root=round(here + d, 3), start=round(at, 6), end=round(at + len(x) / RATE, 6))
                if len(layers) > 1:
                    z['v'] = EDGES[len(layers)][k:k + 2]
                z['_'] = loud(dulled(x, 0, strong))
                zones.append(z)
                parts.append((at, x))
                at += len(x) / RATE + GAP
    middle = float(np.median([z['_'] for z in zones]))
    for z in zones:
        z['gain'] = round(10 ** ((middle - z.pop('_')) / 20), 3)
    channels = 2 if stereo else 1
    whole = np.zeros((int((at + 0.1) * RATE), 2))
    whole[int(CLICK * RATE)] = 0.9
    for t, x in parts:
        i = int(round(t * RATE))
        whole[i:i + len(x)] += x
    file = os.path.join(OUT, f'{name}.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', str(channels), '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '160k' if stereo else '96k', file], input=(np.clip(whole[:, :channels], -1, 1) * 32767).astype('<i2').tobytes(), check=True)
    print(f'{name}: {len(roots)} notes, {len(zones)} recordings, {at:.0f} s, {os.path.getsize(file) / 1e3:.0f} KB, off by {min(off):.2f} to {max(off):.2f} semitones, gains {min(z["gain"] for z in zones)}-{max(z["gain"] for z in zones)}')
    return dict(dur=round(at, 3), src=f'sounds/instruments/{name}.mp3', channels=channels, zones=zones)


def main():
    if sys.argv[2:3] == ['--fetch']:
        for name in sys.argv[3:] or LIST:
            kit, _, _, _, roots, files, *_ = LIST[name]
            fetch(cloned(sys.argv[1], kit), [f for n in roots.split() for l in files(n) for f in l])
        return
    names, table = sys.argv[2:] or list(LIST), json.load(open(TABLE))
    with concurrent.futures.ProcessPoolExecutor(3) as pool:
        for name, row in zip(names, pool.map(instrument, [sys.argv[1]] * len(names), names)):
            table['real_' + name.replace('-', '_')] = row
    with open(TABLE, 'w') as f:
        f.write('{\n' + ',\n'.join(f"{json.dumps(k)}: {json.dumps(table[k], separators=(',', ':'))}" for k in sorted(table)) + '\n}\n')


if __name__ == '__main__':
    main()
