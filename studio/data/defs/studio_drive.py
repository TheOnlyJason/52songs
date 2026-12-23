"""Distortion that stays as loud as the sound was. amount 0 to 1, tone: highest frequency, hard 0 to 1: from warm to rough."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=1, amount=0.4, tone=7000, hard=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        g = 1 + 70 * k("amount").clip(0, 1) ** 2; w = [(x[i] * g).tanh() * (1 - k("hard")) + (x[i] * g * 1.5).fold2(1).clip(-0.8, 0.8) * k("hard") for i in (0, 1)]; w = [U.LeakDC.ar(source=U.LPF.ar(source=s, frequency=k("tone").clip(300, 18000)), coefficient=0.995) for s in w]
        loud = lambda s: U.Amplitude.kr(source=abs(s[0]) + abs(s[1]), attack_time=0.01, release_time=0.25); even = U.Lag.kr(source=((loud(x) + 0.001) / (loud(w) + 0.001 * g)).clip(0, 1.5), lag_time=0.005); y = [x[i] * (1 - mix) + w[i] * even * mix for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_drive")
