"""Things that are struck and ring in a few partials: marimba, vibraphone, music box, kalimba, glockenspiel, tubular bells, bowls, wood blocks, cowbells.
Partials 2 to 5: ratio rN, level lN, and dN, the part of the release in which it dies away. knock: the noise of the stick, knock_hz its colour; trem: the motor of a vibraphone."""
from voice import Voice

def build(U, Builder, Rate):
    with Voice("studio_bar", U, Builder, curve=-5, r2=4, l2=0.3, d2=0.4, r3=9.2, l3=0.1, d3=0.15, r4=0, l4=0, d4=0.1, r5=0, l5=0, d5=0.1, knock=0.1, knock_hz=2500, knock_time=0.015, trem=0, trem_rate=5, det=0, drive=0) as v:
        e = v.level(); hz = v.pitch(); span = v.p("sustain") + v.p("release"); out = []; k = v.fall(v.p("knock_time"), curve=-4) * v.p("knock"); swing = 1 + U.SinOsc.kr(frequency=v.p("trem_rate")) * v.p("trem") * 0.5; keep = U.SampleRate.ir() * 0.45
        for s in (-1, 1):
            h = hz * (v.p("det") * s / 200).semitones_to_ratio(); x = U.SinOsc.ar(frequency=h) * e
            for i in "2345": f = h * v.p("r" + i); x = x + U.SinOsc.ar(frequency=f.min(keep)) * v.p("l" + i) * (f < keep) * v.fall((span * v.p("d" + i)).max(0.004), curve=-5) * e.min(1)
            x = x + U.RLPF.ar(source=U.WhiteNoise.ar(), frequency=v.p("knock_hz"), reciprocal_of_q=0.6) * k; g = 1 + v.p("drive") * 7; x = U.Select.ar(selector=v.p("drive") > 0.001, sources=[x, (x * g).tanh() / g ** 0.6]); out.append(v.lid(x * swing, v.dark()))
        v.out(*out)
    return v.build()
