"""Real instruments recorded note by note, in mono: parts/sampler.py."""
from sampler import sampler

def build(U, Builder, Rate): return sampler("studio_sampler", 1, U, Builder)
