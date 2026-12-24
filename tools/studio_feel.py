#!/usr/bin/env python3
"""How recorded drummers place and weigh their hits: the measurements behind studio/src/players/drummers.js.

python3 tools/studio_feel.py [style ...]     needs numpy and mido; fetches the Groove MIDI Dataset (Magenta, CC BY 4.0, 3 MB) into studio/.cache
"""
import collections, csv, io, os, sys, urllib.request, zipfile
import mido
import numpy as np

URL = 'https://storage.googleapis.com/magentadata/datasets/groove/groove-v1.0.0-midionly.zip'
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'studio', '.cache', 'groove.zip')
DRUM = {36: 'kick', 38: 'snare', 40: 'snare', 37: 'rim', 42: 'hat', 22: 'hat', 46: 'open', 26: 'open', 51: 'ride', 53: 'ride', 59: 'ride'}


def performances():
    if not os.path.exists(CACHE):
        os.makedirs(os.path.dirname(CACHE), exist_ok=True)
        urllib.request.urlretrieve(URL, CACHE)
    z = zipfile.ZipFile(CACHE)
    base = next(n for n in z.namelist() if n.endswith('info.csv')).rsplit('/', 1)[0]
    out = collections.defaultdict(list)
    for row in csv.DictReader(io.StringIO(z.read(f'{base}/info.csv').decode())):
        if row['beat_type'] != 'beat' or row['time_signature'] != '4-4' or float(row['duration']) < 12:
            continue
        midi, t, hits = mido.MidiFile(file=io.BytesIO(z.read(f"{base}/{row['midi_filename']}"))), 0, []
        for m in mido.merge_tracks(midi.tracks):
            t += m.time
            if m.type == 'note_on' and m.velocity > 0 and m.note in DRUM:
                hits.append((DRUM[m.note], t / midi.ticks_per_beat, m.velocity))
        out[row['style'].split('/')[0]].append((60000 / float(row['bpm']), hits))
    return out


def report(name, plays):
    places = lambda: collections.defaultdict(lambda: [[] for _ in range(4)])
    late, level, hand, pairs = places(), places(), collections.defaultdict(list), []
    for ms, hits in plays:
        q = [(k, round(b * 4), (b * 4 - round(b * 4)) / 4 * ms, 40 * np.log10(v / 127)) for k, b, v in hits]
        q = [h for h in q if abs(h[2]) < ms / 4 * 0.4]
        ones = [h[2] for h in q if h[0] == 'kick' and h[1] % 16 == 0]
        if len(ones) < 3:
            continue
        rest = {}
        for k in {h[0] for h in q}:
            own = [h for h in q if h[0] == k]
            if len(own) < 16:
                continue
            top = np.percentile([h[3] for h in own], 75)
            for place in range(16):
                here = [h for h in own if h[1] % 16 == place]
                if len(here) < 3:
                    continue
                late[k][place % 4].append(np.median([h[2] for h in here]) - np.median(ones))
                level[k][place % 4].append(np.median([h[3] for h in here]) - top)
                usual = np.mean([h[2] for h in here])
                rest.update({(k, h[1]): h[2] - usual for h in here})
            row = np.array([v for (d, _), v in sorted(rest.items(), key=lambda x: x[0][1]) if d == k])
            if len(row) > 20:
                hand[k].append((row.std(), np.corrcoef(row[:-1], row[1:])[0, 1], np.corrcoef(row[:-4], row[4:])[0, 1]))
        both = [(rest[k, i], rest['hat', i]) for k, i in rest if k in ('kick', 'snare') and ('hat', i) in rest]
        if len(both) > 12:
            pairs.append(np.corrcoef(np.array(both).T)[0, 1])
    print(f'{name}: {len(plays)} performances' + (f', hits on the same step share {np.median(pairs):.2f} of their place' if pairs else ''))
    middle = lambda table: [round(float(np.median(x)), 1) if len(x) >= 3 else None for x in table]
    for k in ('kick', 'snare', 'hat', 'open', 'ride', 'rim'):
        if hand[k]:
            print(f'  {k:6s} ms after the kick on one {middle(late[k])}  dB against its loud hits {middle(level[k])}  hand %.0f ms, like the hit before %.2f, like the one a beat before %.2f' % tuple(np.median(np.array(hand[k]), 0)))


if __name__ == '__main__':
    styles = performances()
    report('all', [p for l in styles.values() for p in l])
    for s in sys.argv[1:] or sorted(styles, key=lambda s: -len(styles[s]))[:11]:
        report(s, styles[s])
