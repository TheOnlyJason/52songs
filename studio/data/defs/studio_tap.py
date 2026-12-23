"""Behind the channel of an instrument while the mixer is open: passes the sound on unchanged and tells the page its highest levels, left and right, 24 times a second."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, out_bus=0, thru=1, who=0) as b:
        P = {**b._parameters}; x = U.In.ar(bus=P["in_bus"][0], channel_count=2); t = U.Impulse.kr(frequency=24)
        top = [U.Peak.ar(source=c, trigger=U.Delay1.kr(source=t)) for c in (x[0], x[1])]; U.SendReply.kr(command_name="/studio/level", reply_id=P["who"][0], source=[U.A2K.kr(source=c) for c in top], trigger=t)
        U.Out.ar(bus=P["out_bus"][0], source=[x[0] * P["thru"][0], x[1] * P["thru"][0]])
    return b.build(name="studio_tap")
