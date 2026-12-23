"""Phaser: notches that sweep through the sound. rate in Hz, depth and feedback 0 to 1."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.6, rate=0.3, depth=0.7, feedback=0.4) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        f = U.LocalIn.ar(channel_count=2); d = []
        for i in (0, 1):
            s = x[i] + f[i] * k("feedback").clip(0, 0.8); hz = 700 * 4 ** (k("depth").clip(0, 1) * U.SinOsc.kr(frequency=k("rate"), phase=i * 0.6))
            for n in range(6): s = U.BAllPass.ar(source=s, frequency=(hz * (0.6 + 0.35 * n)).clip(60, 12000), reciprocal_of_q=1.6)
            d.append(s)
        U.LocalOut.ar(source=d); y = [x[i] * (1 - 0.5 * mix) + d[i] * 0.5 * mix for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_phaser")
