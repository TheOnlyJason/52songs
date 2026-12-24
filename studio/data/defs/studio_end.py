"""The end of a finished song: Sonic Pi's output filters first, because they raise peaks, and the limiter behind them. It is as late as Sonic Pi's own output (882 samples), so that a song with a finish and the same one without lie on top of each other. amp: listening volume, which must not change what the limiter does."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, push=0, top=-1.5, amp=1, amp_slide=0.03, tell=0) as b:
        P = {n: v[0] for n, v in b._parameters.items()}; k = lambda n: U.Lag.kr(source=P[n], lag_time=0.05); x = U.In.ar(bus=P["in_bus"], channel_count=2)
        x = [U.LPF.ar(source=U.HPF.ar(source=U.LeakDC.ar(source=U.LPF.ar(source=U.HPF.ar(source=c, frequency=29.1352), frequency=20500), coefficient=0.995), frequency=10), frequency=20500) * k("push").db_to_amplitude() for c in x]; top = k("top").db_to_amplitude(); late = [U.Delay1.ar(source=c) for c in x]
        between = [abs((late[i] + U.Delay2.ar(source=x[i])) * 0.5625 - (x[i] + U.Delay1.ar(source=U.Delay2.ar(source=x[i]))) * 0.0625) for i in (0, 1)]
        # A limiter that looks ahead and cuts nothing was tried: at the same damage it is 0.6 to 1 dB softer. The shortest peaks may be cut.
        loud = U.Amplitude.ar(source=abs(late[0]).max(abs(late[1])).max(between[0]).max(between[1]), attack_time=0.0005, release_time=0.12); g = (top / loud.max(0.0001)).min(1)
        y = [U.DelayN.ar(source=(U.DelayN.ar(source=late[i], maximum_delay_time=0.01, delay_time=66 / 44100) * g).clip2(top), maximum_delay_time=0.03, delay_time=815 / 44100) * U.Lag.kr(source=P["amp"], lag_time=P["amp_slide"]) for i in (0, 1)]
        U.Out.ar(bus=P["out_bus"], source=y); t = U.Impulse.kr(frequency=24)
        U.SendReply.kr(command_name="/studio/limit", reply_id=0, source=[U.A2K.kr(source=U.Peak.ar(source=1 - g, trigger=U.Delay1.kr(source=t)))], trigger=t * P["tell"])
    return b.build(name="studio_end")
