"""studio_glide_mono for samples with two channels"""
import importlib.util, os
_s = importlib.util.spec_from_file_location("studio_glide_mono", os.path.join(os.path.dirname(os.path.abspath(__file__)), "studio_glide_mono.py")); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
build = _m.player(2)
