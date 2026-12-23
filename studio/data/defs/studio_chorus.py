"""Chorus: several slightly detuned copies. rate in Hz, depth 0 to 1."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.5, rate=0.6, depth=0.5) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        y = []
        for side in (0, 1):
            v = 0
            for n in (0, 1, 2): v = v + U.DelayC.ar(source=x[side], maximum_delay_time=0.06, delay_time=0.011 + 0.004 * n + 0.0045 * k("depth").clip(0, 1) * (1 + U.SinOsc.ar(frequency=k("rate") * (1 + 0.13 * n), phase=n * 2.1 + side * 1.57)) / k("rate").max(0.35))
            y.append(x[side] * (1 - 0.35 * mix) + v * 0.4 * mix)
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_chorus")
