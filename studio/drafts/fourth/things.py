# What the second five have on their disk: a folder of samples with two loops of their own, and a film of a face that sings.   python3 things.py DIR
# The samples are the ones that come with Sonic Pi (CC0); the loops are played by this file, tempo and key are known: 88 BPM in G minor, and 101 BPM in E minor under a name that says nothing.
import os, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw
OUT, R, SONIC = sys.argv[1], 44100, '/usr/share/sonic-pi/samples'
rng = np.random.default_rng(7)

def save(name, x):
    x = x / np.max(np.abs(x)) * 0.8; os.makedirs(os.path.dirname(name), exist_ok=True)
    with wave.open(name, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x * 32767).astype('<i2').tobytes())

def tone(n, secs, partials, fall):
    t = np.arange(int(R * secs)) / R; f = 440 * 2 ** ((n - 69) / 12)
    return sum(a * np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k)) * np.exp(-t * fall * (0.6 + 0.4 * k)) for k, a in partials) * np.minimum(1, t / 0.004) * np.minimum(1, (secs - t) / 0.03)

def loop(bpm, bars, notes, partials, fall):
    beat, x = 60 / bpm, np.zeros(int(round(R * 60 / bpm * 4 * bars)))
    for at, length, n, v in notes:
        y = tone(n, length * beat * 1.1, partials, fall) * v; i = int(R * (at * beat + rng.normal(0, 0.006))) if at else 0; x[i:i + len(y)] += y[:len(x) - i]
    return x

def samples():
    top = os.path.join(OUT, 'My samples'); kinds = {'Kicks': {'kick deep': 'bd_boom', 'kick punch 01': 'bd_haus', 'kick punch 02': 'bd_tek', 'kick fat': 'bd_fat', '808 long C': 'bass_hit_c'}, 'Snares': {'snare tight': 'drum_snare_hard', 'snare lofi': 'drum_snare_soft', 'clap room': 'elec_filt_snare', 'rim wood': 'elec_wood'}, 'Hats': {'hat closed a': 'drum_cymbal_closed', 'hat open a': 'drum_cymbal_open', 'hat tick': 'elec_tick'}, 'Perc and fx': {'tom low': 'drum_tom_lo_hard', 'bell tiny': 'elec_bell', 'swoosh up': 'ambi_swoosh', 'cowbell': 'drum_cowbell', 'break 1': 'loop_breakbeat'}}
    for folder, files in kinds.items():
        os.makedirs(os.path.join(top, folder), exist_ok=True)
        for name, src in files.items(): subprocess.run(['sox', f'{SONIC}/{src}.flac', '-b', '16', os.path.join(top, folder, f'{name}.wav')], check=True, stderr=subprocess.DEVNULL)
    keys, hits = [(1, 1.0), (2, 0.35), (3, 0.12), (7, 0.05)], []
    for bar, chord in enumerate([(55, 58, 62, 65), (51, 55, 58, 62), (48, 51, 55, 58), (50, 54, 57, 60)]):
        for at, l, v in ((0, 1.5, 1), (1.75, 0.5, 0.6), (2.5, 1.4, 0.8)): hits += [(bar * 4 + at, l, n, v * 0.3) for n in chord]
        hits += [(bar * 4 + 3.25, 0.5, chord[2] + 12, 0.35)]
    save(os.path.join(top, 'Own loops', 'rhodes sunday 88bpm Gm.wav'), loop(88, 4, hits, keys, 1.6))
    line = [(0, 1, 64), (1, .5, 67), (1.5, .5, 71), (2, 1, 69), (3, 1, 67), (4, 1, 60), (5, .5, 64), (5.5, .5, 67), (6, 1, 71), (7, 1, 67), (8, 1, 55), (9, .5, 62), (9.5, .5, 67), (10, 1, 71), (11, 1, 74), (12, 1, 62), (13, .5, 66), (13.5, .5, 69), (14, 2, 66)]
    save(os.path.join(top, 'Own loops', 'idea kitchen 3.wav'), loop(101, 4, [(a, l, n, 0.6) for a, l, n in line] + [(b * 4, 3.8, n, 0.35) for b, n in enumerate((40, 48, 43, 50))], [(1, 1), (2, .6), (3, .45), (4, .25), (5, .15)], 3))

def face(secs=45):
    pipe = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '540x960', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', os.path.join(OUT, 'face.mp4')], stdin=subprocess.PIPE)
    for i in range(secs * 30):
        t = i / 30; im = Image.new('RGB', (540, 960), (196, 176, 150)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 540, 300), fill=(170, 190, 200)); d.rectangle((330, 60, 500, 260), fill=(226, 236, 240)); x, y = 270 + 14 * np.sin(t * 1.7), 470 + 8 * np.sin(t * 3.4)
        d.ellipse((x - 250, y + 230, x + 250, y + 800), fill=(52, 84, 120)); d.rectangle((x - 45, y + 130, x + 45, y + 290), fill=(214, 164, 130)); d.ellipse((x - 165, y - 235, x + 165, y + 60), fill=(66, 44, 34)); d.ellipse((x - 140, y - 180, x + 140, y + 190), fill=(226, 178, 144))
        shut = (t % 3.7) < 0.12
        for s in (-1, 1): d.ellipse((x + s * 58 - 20, y - 40 - (2 if shut else 13), x + s * 58 + 20, y - 40 + (2 if shut else 13)), fill=(250, 250, 250) if not shut else (120, 80, 60)); d.ellipse((x + s * 58 - 9, y - 49, x + s * 58 + 9, y - 31), fill=(50, 40, 40)) if not shut else None
        m = 5 + 24 * abs(np.sin(t * 6.1) * np.sin(t * 1.3)); d.ellipse((x - 42, y + 90 - m, x + 42, y + 90 + m), fill=(130, 40, 48)); pipe.stdin.write(im.tobytes())
    pipe.stdin.close(); pipe.wait()

samples(); face()
