"""A filter that opens and closes in time with the song. low and high: frequencies it moves between; time as in studio_pulse."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, mix=1, time=2, low=300, high=5000, res=0.3, at=0) as b:
        b.add_parameter(name="t_sync", value=0, rate=ParameterRate.TRIGGER); P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n, lag=0.05: U.Lag.kr(source=P[n], lag_time=lag); x = U.In.ar(bus=P["in_bus"], channel_count=2); mix = k("mix")
        ph = U.Phasor.ar(trigger=U.K2A.ar(source=P["t_sync"]), rate=U.SampleDur.ir() / P["time"].max(0.02), start=0, stop=1, reset_pos=P["at"])
        
        u = U.A2K.kr(source=0.5 + 0.5 * (ph * 6.283185307).cos()); hz = U.Lag.kr(source=(k("low").clip(40, 15000) * (k("high").clip(40, 15000) / k("low").clip(40, 15000)) ** u), lag_time=0.01); y = [x[i] * (1 - mix) + U.RLPF.ar(source=x[i], frequency=hz, reciprocal_of_q=1 - 0.88 * k("res").clip(0, 1)) * mix for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y)
    return b.build(name="studio_sweep")
