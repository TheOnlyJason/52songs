"""Shows the page the sound on a bus, for the spectrum behind the equalizer curve."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(in_bus=0, slot=0) as b:
        P = {**b._parameters}; x = U.In.ar(bus=P["in_bus"][0], channel_count=2); U.ScopeOut2.ar(source=[x[0], x[1]], scope_id=P["slot"][0], max_frames=4096, scope_frames=4096)
    return b.build(name="studio_scope")
