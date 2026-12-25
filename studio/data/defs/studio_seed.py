"""The engine draws its random numbers (noise, the first phase of an oscillator) from one line for all notes, so that everything sounds a little different after another past. This synth sets that line anew every 21 blocks (61 ms) by the place in the song, `first` where it begins: then it is the same wherever computing began, and a song can be computed in pieces (src/render.js).
Once with every note was not enough: a clap switches itself off when its noise has died away, sooner or later as it fell, and that changed the noise of every note it sounded with."""

def build(U, SynthDefBuilder, ParameterRate):
    with SynthDefBuilder(first=1) as b:
        n = U.Phasor.kr(trigger=0, rate=1, start=0, stop=8e6)   # counts blocks, in whole numbers: an Impulse would drift
        U.RandSeed.kr(trigger=n % 21 < 10, seed=(n - n % 21) / 21 + b._parameters["first"][0])
    return b.build(name="studio_seed")
