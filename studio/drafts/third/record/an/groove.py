# how real drummers play: distance from the 16th grid and strength, Groove MIDI Dataset (CC BY 4.0)
from lib import *
import zipfile, io, csv, mido, collections
z = zipfile.ZipFile(f'{R}/groove/groove.zip'); rows = list(csv.DictReader(io.StringIO(z.read('groove/info.csv').decode())))
K = {36: 'kick', 35: 'kick', 38: 'snare', 40: 'snare', 37: 'rim', 42: 'hat', 22: 'hat', 44: 'pedal', 46: 'open', 26: 'open', 51: 'ride', 53: 'ride', 59: 'ride'}
by = collections.defaultdict(lambda: collections.defaultdict(list)); used = collections.Counter()
for r in rows:
    if r['beat_type'] != 'beat' or r['time_signature'] != '4-4' or float(r['duration']) < 12: continue
    m = mido.MidiFile(file=io.BytesIO(z.read('groove/' + r['midi_filename']))); tpb = m.ticks_per_beat; bpm = float(r['bpm']); ms = 60000 / bpm; t = 0; hits = collections.defaultdict(list)
    for msg in mido.merge_tracks(m.tracks):
        t += msg.time
        if msg.type == 'note_on' and msg.velocity > 0 and msg.note in K: hits[K[msg.note]].append((t / tpb, msg.velocity))
    style = r['style'].split('/')[0]; used[style] += 1
    for k, l in hits.items():
        if len(l) < 16: continue
        b = np.array([x for x, _ in l]); v = np.array([x for _, x in l]); off = (b * 4 - np.round(b * 4)) / 4 * ms; near = np.abs(off) < ms / 4 * 0.33; off = off[near]; vv = v[near]
        if len(off) < 12: continue
        amp = 40 * np.log10(vv / 127.0); same = float(np.mean(np.diff(vv) == 0)); loud = vv > np.percentile(vv, 50) * 0.8
        by[style][k].append((off.mean(), off.std(), amp.std(), same, amp[loud].std(), len(off)))
allk = collections.defaultdict(list)
for s in by:
    for k in by[s]: allk[k] += by[s][k]
print('performances', sum(used.values()), dict(used.most_common(12)))
print('all styles: instrument, mean offset ms, SD of timing ms (median), SD of level dB, share of exact repeats of strength, SD of level among the loud hits dB, n')
for k, l in allk.items():
    a = np.array(l); print(f'{k:6s} {np.median(a[:,0]):6.1f} {np.median(a[:,1]):6.1f} {np.median(a[:,2]):6.1f} {np.median(a[:,3]):6.2f} {np.median(a[:,4]):6.1f}  {len(l)} files {int(a[:,5].sum())} hits')
for s in ['hiphop', 'funk', 'rock', 'pop', 'soul', 'latin', 'dance', 'afrobeat', 'punk', 'reggae']:
    if s in by: print(s, {k: [round(float(np.median(np.array(l)[:, i])), 1) for i in (0, 1, 2, 4)] for k, l in by[s].items() if k in ('kick', 'snare', 'hat')})
print('--- the same after taking the usual place of each 16th of the beat off (what is left is the hand)')
res = collections.defaultdict(list); rep = collections.defaultdict(list)
for r in rows:
    if r['beat_type'] != 'beat' or r['time_signature'] != '4-4' or float(r['duration']) < 12: continue
    m = mido.MidiFile(file=io.BytesIO(z.read('groove/' + r['midi_filename']))); tpb = m.ticks_per_beat; ms = 60000 / float(r['bpm']); t = 0; hits = collections.defaultdict(list)
    for msg in mido.merge_tracks(m.tracks):
        t += msg.time
        if msg.type == 'note_on' and msg.velocity > 0 and msg.note in K: hits[K[msg.note]].append((t / tpb, msg.velocity))
    for k, l in hits.items():
        g = collections.defaultdict(list)
        for b, v in l:
            q = round(b * 4); off = (b - q / 4) * ms
            if abs(off) < ms / 4 * 0.4: g[q % 4].append((off, 40 * np.log10(v / 127)))
        a = [x for p_, x in g.items() if len(x) >= 8]
        if a: res[k].append((np.sqrt(np.mean([np.var([o for o, _ in x]) for x in a])), np.sqrt(np.mean([np.var([d for _, d in x if d > np.median([e for _, e in x]) - 8]) for x in a]))))
for k, l in res.items(): a = np.array(l); print(f'{k:6s} timing SD at the same 16th {np.median(a[:,0]):5.1f} ms (quartiles {np.percentile(a[:,0],25):.1f}-{np.percentile(a[:,0],75):.1f}), level SD {np.median(a[:,1]):4.1f} dB, {len(a)} performances')
