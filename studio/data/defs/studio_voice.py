"""Singing without words: saws with vibrato and breath through the resonances of a mouth. f1, f2, f3: the vowel in Hz (ah 730 1090 2440, oo 300 870 2240, oh 570 840 2410, ee 270 2290 3010, eh 530 1840 2480); choir 0..1: many voices or one; breath; vib."""
from voice import Voice
from supriya import Envelope

def build(U, Builder, Rate):
    with Voice("studio_voice", U, Builder, attack=0.1, release=0.2, curve=-2, f1=730, f2=1090, f3=2440, g2=0.6, g3=0.3, tight=0.12, choir=0.7, breath=0.05, vib=0.25, vib_rate=5.3, vib_delay=0.3, bright=0.2) as v:
        e = v.level(); n = v.glide("note"); w = v.p("choir"); come = U.EnvGen.kr(envelope=Envelope(amplitudes=[0.15, 0.15, 1], durations=[v.p("vib_delay"), 0.5], curves=[0, 0])); out = []
        for s in (-1, 1):
            x = 0
            for k, c in ((0, 0.0), (1, 9.0), (2, -13.0)): hz = (n + (U.SinOsc.kr(frequency=v.p("vib_rate") * (1 + 0.07 * k + 0.03 * s), phase=k * 2.1 + s) * v.p("vib") * come) + (U.LFNoise2.kr(frequency=2.5) * 0.09 + c * s / 100) * w).midi_to_hz(); x = x + U.Saw.ar(frequency=hz) * (1 if k == 0 else w * 0.8)
            x = x * 0.5 + U.PinkNoise.ar() * v.p("breath"); y = U.BBandPass.ar(source=x, frequency=v.p("f1"), bandwidth=v.p("tight") * 8) + U.BBandPass.ar(source=x, frequency=v.p("f2"), bandwidth=v.p("tight") * 5) * v.p("g2") + U.BBandPass.ar(source=x, frequency=v.p("f3"), bandwidth=v.p("tight") * 4) * v.p("g3")
            out.append(v.lid((y + x * v.p("bright") * 0.25 + U.SinOsc.ar(frequency=n.midi_to_hz()) * 0.25) * e, v.dark()))
        v.out(*out)
    return v.build()
