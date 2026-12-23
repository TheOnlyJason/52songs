"""Flanger: a copy that wanders very close to the sound. rate in Hz, depth and feedback 0 to 1."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.6, rate=0.2, depth=0.6, feedback=0.4) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        f = U.LocalIn.ar(channel_count=2); d = [U.DelayC.ar(source=x[i] + f[i] * k("feedback").clip(0, 0.85), maximum_delay_time=0.03, delay_time=0.0016 + 0.0035 * k("depth").clip(0, 1) * (1 + U.SinOsc.ar(frequency=k("rate"), phase=i * 0.8))) for i in (0, 1)]
        U.LocalOut.ar(source=d); y = [(x[i] + d[i] * mix) / (1 + 0.4 * mix) for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_flanger")
