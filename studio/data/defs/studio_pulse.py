"""Level that moves in time with the song: tremolo (shape 0), gate (shape 1), from side to side (pan 1). time: seconds of one round (in a project: beats); the song tells where in the round it is (t_sync, at)."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=0.6, time=0.5, shape=0, pan=0, at=0) as b:
        b.add_parameter(name="t_sync", value=0, rate=ParameterRate.TRIGGER); P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        ph = U.Phasor.ar(trigger=U.K2A.ar(source=P["t_sync"]), rate=U.SampleDur.ir() / P["time"].max(0.02), start=0, stop=1, reset_pos=P["at"])
        
        wave = (ph * 6.283185307).cos() * 0.5 + 0.5; gate = ph < 0.5; u = U.Lag.ar(source=wave * (1 - P["shape"]) + gate * P["shape"], lag_time=0.004); d = mix.clip(0, 1); p = k("pan")
        y = [x[0] * (1 - d * (1 - u)) , x[1] * (1 - d * ((1 - u) * (1 - p) + u * p))]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_pulse")
