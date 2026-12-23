"""Real instruments recorded note by note, in stereo: parts/sampler.py."""
from sampler import sampler

def build(U, Builder, Rate): return sampler("studio_sampler2", 2, U, Builder)
