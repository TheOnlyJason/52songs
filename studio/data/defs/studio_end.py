"""The end of a finished song: Sonic Pi's output filters first, because they raise peaks, and the limiter behind them. It is as late as Sonic Pi's own output (882 samples), so that a song with a finish and the same one without lie on top of each other. amp: listening volume, which must not change what the limiter does."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, push=0, top=-1.5, amp=1, amp_slide=0.03, tell=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n: U.Lag.kr(source=P[n], lag_time=0.05); x = U.In.ar(bus=P["in_bus"], channel_count=2)
        x = [U.LPF.ar(source=U.HPF.ar(source=U.LeakDC.ar(source=U.LPF.ar(source=U.HPF.ar(source=c, frequency=29.1352), frequency=20500), coefficient=0.995), frequency=10), frequency=20500) * k("push").db_to_amplitude() for c in x]; top = k("top").db_to_amplitude(); late = [U.Delay1.ar(source=c) for c in x]
        between = [abs((late[i] + U.Delay2.ar(source=x[i])) * 0.5625 - (x[i] + U.Delay1.ar(source=U.Delay2.ar(source=x[i]))) * 0.0625) for i in (0, 1)]
        # A limiter that looks ahead and cuts nothing was tried: at the same damage it is 0.6 to 1 dB softer. The shortest peaks may be cut.
        loud = U.Amplitude.ar(source=abs(late[0]).max(abs(late[1])).max(between[0]).max(between[1]), attack_time=0.0005, release_time=0.12); g = (top / loud.max(0.0001)).min(1)
        y = [(U.DelayN.ar(source=late[i], maximum_delay_time=0.01, delay_time=66 / 44100) * g).clip2(top) for i in (0, 1)]
        # What was cut rises above the ceiling between two samples, by up to 4 dB in noisy hats: a second, very short gain takes that away. At the same damage it is worth 1.4 dB.
        back = lambda c, n: c if n == 0 else U.Delay1.ar(source=c) if n == 1 else U.Delay2.ar(source=c) if n == 2 else U.DelayN.ar(source=c, maximum_delay_time=0.01, delay_time=n / 44100)
        row = [[back(c, n) for n in range(8)] for c in y]; high = [abs(sum((r[3 - k] + r[4 + k]) * w for k, w in enumerate([0.613706, -0.153044, 0.046133, -0.006795]))).max(abs(r[4])) for r in row]; high = high[0].max(high[1])
        for n in (1, 2, 4): high = high.max(back(high, n))
        fit = (top / high.max(0.0001)).min(1)
        for n in (1, 2, 4): fit = (fit + back(fit, n)) * 0.5
        y = [U.DelayN.ar(source=back(y[i], 11) * fit, maximum_delay_time=0.03, delay_time=804 / 44100) * U.Lag.kr(source=P["amp"], lag_time=P["amp_slide"]) for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y); t = U.Impulse.kr(frequency=24)
        U.SendReply.kr(command_name="/studio/limit", reply_id=0, source=[U.A2K.kr(source=U.Peak.ar(source=1 - g, trigger=U.Delay1.kr(source=t))), U.Lag.kr(source=U.A2K.kr(source=g).amplitude_to_db() * -1, lag_time=0.1)], trigger=t * P["tell"])
    return b.build(name="studio_end")
