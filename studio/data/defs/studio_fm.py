"""Two pairs of FM operators: electric pianos, digital bells, FM basses, glassy pads.
Pair 1 plays the body (ratio r1, brightness i1 falling to i1s of it within d1 seconds), pair 2 the strike or the shimmer (carrier c2, modulator r2, i2, level l2, gone after d2 seconds). det: cents between left and right;
trem / trem_rate: the slow swing from side to side of an electric piano; key: more brightness for low notes than for high ones."""
from voice import Voice

def build(U, Builder, Rate):
    with Voice("studio_fm", U, Builder, r1=1, i1=1, i1s=0.2, d1=1.2, c2=1, r2=14, i2=0.6, l2=0.3, d2=0.4, det=3, trem=0, trem_rate=4.5, key=0.5, vib=0, vib_rate=5, thump=0, drive=0) as v:
        e = v.level(); n = v.glide("note") + U.SinOsc.kr(frequency=v.p("vib_rate")) * v.p("vib"); hz = n.midi_to_hz(); soft = ((60 - n) * v.p("key") / 24).clip(-1.6, 1.2); bright = 2 ** soft
        f1 = v.p("i1s") + (1 - v.p("i1s")) * v.fall(v.p("d1"), curve=-4); f2 = v.fall(v.p("d2"), curve=-4); out = []
        swing = U.SinOsc.kr(frequency=v.p("trem_rate")) * v.p("trem")
        for s in (-1, 1):
            h = hz * (v.p("det") * s / 200).semitones_to_ratio(); m1 = U.SinOsc.ar(frequency=h * v.p("r1")) * v.p("i1") * bright * f1; a = U.SinOsc.ar(frequency=h, phase=m1)
            m2 = U.SinOsc.ar(frequency=h * v.p("r2")) * v.p("i2") * bright * f2; b = U.SinOsc.ar(frequency=h * v.p("c2"), phase=m2) * v.p("l2") * f2
            x = (a + b + U.LPF.ar(source=U.WhiteNoise.ar(), frequency=700) * v.fall(0.03) * v.p("thump")) * e; g = 1 + v.p("drive") * 7; x = U.Select.ar(selector=v.p("drive") > 0.001, sources=[x, (x * g).tanh() / g ** 0.6]); out.append(v.lid(x * (1 + s * swing), v.dark()))
        v.out(*out)
    return v.build()
