"""The four knobs of the Sound Finder in one effect: bright (-1 to 1), dirt (0 to 1), wide (-1 to 1). At 0 each changes nothing. As loud as before; what makes it wide cancels in mono, and the lows stay in the middle."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=1, bright=0, dirt=0, wide=0, hz=1200) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix"); hz = k("hz").clip(150, 6000)
        t = k("bright").clip(-1, 1); y = [U.BLowShelf.ar(source=U.BHiShelf.ar(source=x[i], frequency=hz, reciprocal_of_s=1.4, gain=t * 13), frequency=hz * 0.4, reciprocal_of_s=1.4, gain=t * -3) for i in (0, 1)]
        d = k("dirt").clip(0, 1); near = (d * 12).min(1)
        level = U.Amplitude.kr(source=(abs(y[0]) + abs(y[1])) * 0.5, attack_time=0.01, release_time=0.3); g = (0.35 + 9 * d ** 1.6) / (level + 0.004)   # measured against its own level: a quiet sound gets as dirty as a loud one
        w = [U.LeakDC.ar(source=U.LPF.ar(source=(y[i] * g + 0.25 * d).tanh(), frequency=11000), coefficient=0.995) for i in (0, 1)]; y = [y[i] + (w[i] - y[i]) * near for i in (0, 1)]
        loud = lambda s: U.Amplitude.kr(source=abs(s[0]) + abs(s[1]), attack_time=0.02, release_time=0.25); even = U.Lag.kr(source=((loud(x) + 0.0005) / (loud(y) + 0.0005)).clip(0, 2), lag_time=0.03); y = [s * even for s in y]
        q = k("wide").clip(-1, 1); m = (y[0] + y[1]) * 0.5; s = (y[0] - y[1]) * 0.5; a = U.BHiPass.ar(source=m, frequency=350, reciprocal_of_q=1.2)
        for d_ in (0.0061, 0.0093, 0.0137): a = U.AllpassN.ar(source=a, maximum_delay_time=0.03, delay_time=d_, decay_time=0.04)
        up = q.max(0); s = s * (1 + q.min(0)) * (1 + 0.6 * up) + a * 0.7 * up; y = [m + s, m - s]
        U.Out.ar(bus=P["out_bus"], source=[x[i] + (y[i] - x[i]) * mix for i in (0, 1)])
    return b.build(name="studio_shape")
