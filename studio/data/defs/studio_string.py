"""Plucked strings: guitars, harps, kotos, mutes. A burst of noise runs round in a delay as long as the string (Karplus and Strong), tuned exactly: the delay of the damping filter is taken off.
damp 0..0.9: how fast it gets dull (less for high strings, or they would hardly ring), ring: seconds a middle C rings (low strings longer, high ones shorter), soft: how round the plectrum is (cut in Hz), pick 0..0.5: where on the string, body: the wooden box, two: cents to a second string beside it, drive."""
from voice import Voice

def build(U, Builder, Rate):
    with Voice("studio_string", U, Builder, curve=-3, damp=0.3, ring=2.5, soft=6000, pick=0.17, body=0.3, body_hz=110, two=3, width=0.3, drive=0, click=0.05) as v:
        e = v.level(); hz = v.pitch(); d = v.p("damp").clip(0, 0.9) * 2 ** ((60 - v.p("note")) / 14).clip(-4, 0); lag = d / (1 - d) / U.SampleRate.ir(); t = v.p("ring") * (261.6 / v.p("note").midi_to_hz()) ** 0.6; out = []
        burst = U.LPF.ar(source=U.WhiteNoise.ar(), frequency=v.p("soft").max(v.p("note").midi_to_hz() * 1.7)) * (1 + 3000 / v.p("soft").max(300)) * U.EnvGen.ar(envelope=__import__("supriya").Envelope(amplitudes=[1, 1, 0], durations=[1 / v.p("note").midi_to_hz(), 0.0005], curves=[0, 0])); burst = burst - U.DelayC.ar(source=burst, maximum_delay_time=0.03, delay_time=(v.p("pick") / hz).clip(0, 0.03)) * (v.p("pick") > 0.001) * 0.9
        for s in (-1, 1):
            h = hz * (v.p("two") * s / 200).semitones_to_ratio(); x = U.Pluck.ar(source=burst, trigger=U.Impulse.kr(frequency=0), maximum_delay_time=0.06, delay_time=(1 / h - lag).clip(0.00005, 0.06), decay_time=t, coefficient=d); out.append(x)
        w = v.p("width"); mid = (out[0] + out[1]) * 0.5; done = []
        for s, x in zip((-1, 1), out):
            y = mid * (1 - w) + x * w; y = y + (U.BPF.ar(source=y, frequency=v.p("body_hz"), reciprocal_of_q=0.5) + U.BPF.ar(source=y, frequency=v.p("body_hz") * 2.1, reciprocal_of_q=0.4)) * v.p("body") + U.HPF.ar(source=U.WhiteNoise.ar(), frequency=2500) * v.fall(0.006) * v.p("click"); g = 1 + v.p("drive") * 9
            y = U.Select.ar(selector=v.p("drive") > 0.001, sources=[y, (y * g).tanh() / g ** 0.6]); done.append(v.lid(U.LeakDC.ar(source=y) * e, v.dark()))
        v.out(*done)
    return v.build()
