"""Overtones of a bass, from which the ear adds the low note itself where a loudspeaker cannot play it. The sound itself passes through untouched; dry 0: only what is added."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.3, hz=320, tone=2600, dry=1) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2)
        low = (x[0] + x[1]) * 0.5
        for _ in (0, 1): low = U.LPF.ar(source=low, frequency=190)
        loud = U.Amplitude.ar(source=low, attack_time=0.004, release_time=0.09); even = low / (loud + 0.0005)   # the same colour for soft and loud notes
        w = (even * 5).tanh() + ((even * 2.5).tanh() * even * 1.2)
        for _ in (0, 1): w = U.HPF.ar(source=w, frequency=k("hz").clip(150, 900)); w = U.LPF.ar(source=w, frequency=k("tone").clip(900, 8000))
        y = w * loud * k("mix").clip(0, 1) * 4
        U.Out.ar(bus=P["out_bus"], source=[x[i] * P["dry"] + y for i in (0, 1)])
    return b.build(name="studio_over")
