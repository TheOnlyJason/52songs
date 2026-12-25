"""Flanger: a copy that wanders very close to the sound. rate in Hz, depth and feedback 0 to 1. past: as in studio_chorus."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.6, rate=0.2, depth=0.6, feedback=0.4, past=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        fb = k("feedback").clip(0.001, 0.85); y = []
        inc = P["rate"] * (2 ** 29 / 44100); gone = (inc - inc.fractional_part()) * P["past"] * (44100 / 2 ** 29) % 1 * 6.2831853   # as in studio_chorus
        for i in (0, 1): t = 0.0016 + 0.0035 * k("depth").clip(0, 1) * (1 + U.SinOsc.ar(frequency=k("rate"), phase=i * 0.8 + gone)); y.append((x[i] + U.CombC.ar(source=x[i], maximum_delay_time=0.03, delay_time=t, decay_time=6.9078 * 0.005 / (0 - fb.log())) * (1 - 0.35 * fb) * mix) / (1 + 0.4 * mix))
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_flanger")
