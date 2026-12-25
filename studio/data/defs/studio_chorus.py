"""Chorus: several slightly detuned copies. rate in Hz, depth 0 to 1. past: seconds of the song before this synth began, so that a part of a song computed by itself swings on where it would have been."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.5, rate=0.6, depth=0.5, past=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        def gone(hz): inc = hz * (2 ** 29 / 44100); return (inc - inc.fractional_part()) * P["past"] * (44100 / 2 ** 29) % 1 * 6.2831853   # SinOsc goes on by whole steps: a slow swing is a little slower than asked for
        y = []
        for side in (0, 1):
            v = 0
            for n in (0, 1, 2): v = v + U.DelayC.ar(source=x[side], maximum_delay_time=0.06, delay_time=0.011 + 0.004 * n + 0.0045 * k("depth").clip(0, 1) * (1 + U.SinOsc.ar(frequency=k("rate") * (1 + 0.13 * n), phase=n * 2.1 + side * 1.57 + gone(P["rate"] * (1 + 0.13 * n)))) / k("rate").max(0.35))
            y.append(x[side] * (1 - 0.35 * mix) + v * 0.4 * mix)
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_chorus")
