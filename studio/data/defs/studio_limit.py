"""Limiter: louder by `push` dB, but never above `top` dB."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=1, push=6, top=-1) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        u = k("push").db_to_amplitude(); top = k("top").db_to_amplitude(); s = [x[i] * u for i in (0, 1)]; loud = U.Amplitude.ar(source=abs(s[0]).max(abs(s[1])), attack_time=0.0005, release_time=0.12)
        g = (top / loud.max(0.0001)).min(1); y = [(U.DelayN.ar(source=s[i], maximum_delay_time=0.01, delay_time=0.0015) * g).clip2(top) * mix + x[i] * (1 - mix) for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_limit")
