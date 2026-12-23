export const KITS = {
 "clap-808": { "voice": { "len": 0.25, "layers": [ { "y": "sc808_clap", "m": "x", "amp": 4.346, "a": {} } ] }, "scale": { "sc808_clap": [ "amp_slide", "pan_slide", "hpf_slide", "lpf_slide" ] }, "samples": {}
 },
 "clap-big": { "voice": { "len": 0.25, "layers": [ { "y": "studio_snap", "m": "x", "amp": 0.482, "a": { "release": 1.7, "curve": 0, "body_time": 0.24, "noise_time": 0.8, "body": 0.1, "noise": 1, "low": 800, "high": 9000, "claps": 1, "gap": 0.015, "width": 1, "drive": 0.2 }, "dn": -5 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "clap-snap": { "voice": { "len": 0.25, "layers": [ { "y": "*perc_snap", "m": "x", "amp": 3.395, "a": {}, "p": "basic_stereo_player" } ] }, "scale": { "basic_stereo_player": [ "amp_slide", "pan_slide" ] }, "samples": { "perc_snap": { "dur": 0.31, "players": [ "basic_stereo_player" ] } }
 },
 "clap-tight": { "voice": { "len": 0.25, "layers": [ { "y": "studio_snap", "m": "x", "amp": 1.524, "a": { "release": 0.48, "curve": 0, "body_time": 0.24, "noise_time": 0.16, "body": 0, "noise": 0.9, "low": 1300, "high": 9500, "claps": 1, "gap": 0.008, "crack": 0.3, "width": 0.4 }, "dn": -5 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "hat-808": { "voice": { "len": 0.125, "layers": [ { "y": "studio_metal", "m": "x", "amp": 3.881, "a": { "release": 0.276, "metal": 0.9, "noise": 0.1, "low": 7500, "tick": 0.1 } } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "hat-909": { "voice": { "len": 0.125, "layers": [ { "y": "studio_metal", "m": "x", "amp": 1.51, "a": { "release": 0.368, "metal": 0.6, "noise": 0.5, "low": 7000, "high": 17000, "ring": 0.4, "ring_hz": 10000 } } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "hat-closed": { "voice": { "len": 0.125, "layers": [ { "y": "*drum_cymbal_closed", "m": "x", "amp": 1.95, "a": {}, "p": "basic_mono_player" } ] }, "scale": { "basic_mono_player": [ "amp_slide", "pan_slide" ] }, "samples": { "drum_cymbal_closed": { "dur": 0.21, "players": [ "basic_mono_player" ] } }
 },
 "hat-crisp": { "voice": { "len": 0.125, "layers": [ { "y": "studio_metal", "m": "x", "amp": 1.459, "a": { "release": 0.23, "metal": 0.5, "noise": 0.6, "low": 9500, "high": 19500, "tick": 0.3 } } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "hat-lofi": { "voice": { "len": 0.125, "layers": [ { "y": "studio_metal", "m": "x", "amp": 1.795, "a": { "release": 0.276, "metal": 0.3, "noise": 0.7, "low": 3500, "high": 7500, "tick": 0.05 } } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "hat-trap": { "voice": { "len": 0.125, "layers": [ { "y": "studio_metal", "m": "x", "amp": 3.155, "a": { "release": 0.207, "metal": 1, "noise": 0.2, "low": 8500, "high": 19000, "tick": 0.5 }, "dn": 2 } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "kick-909": { "voice": { "len": 0.25, "layers": [ { "y": "studio_boom", "m": "x", "amp": 1, "a": { "release": 0.7, "drop": 36, "drop_time": 0.05, "click": 0.35, "click_hz": 3500, "drive": 0.2 }, "dn": -27 } ] }, "scale": { "studio_boom": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "kick-afro": { "voice": { "len": 0.25, "layers": [ { "y": "studio_boom", "m": "x", "amp": 1.928, "a": { "release": 0.5, "drop": 26, "drop_time": 0.06, "click": 0.12, "click_hz": 1500, "second": 0.06 }, "dn": -26 } ] }, "scale": { "studio_boom": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "kick-deep": { "voice": { "len": 0.25, "layers": [ { "y": "studio_boom", "m": "x", "amp": 1.66, "a": { "release": 0.7, "drop": 20, "drop_time": 0.045, "click": 0.05, "cutoff": 90 }, "dn": -29 } ] }, "scale": { "studio_boom": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "kick-fat": { "voice": { "len": 0.25, "layers": [ { "y": "*bd_fat", "m": "x", "amp": 2.6, "a": {}, "p": "basic_mono_player" } ] }, "scale": { "basic_mono_player": [ "amp_slide", "pan_slide" ] }, "samples": { "bd_fat": { "dur": 0.23, "players": [ "basic_mono_player" ] } }
 },
 "kick-lofi": { "voice": { "len": 0.25, "layers": [ { "y": "studio_boom", "m": "x", "amp": 1.175, "a": { "release": 0.4, "drop": 18, "drop_time": 0.035, "click": 0.25, "click_hz": 900, "drive": 0.4, "second": 0.15, "cutoff": 82 }, "dn": -24 } ] }, "scale": { "studio_boom": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "kick-punch": { "voice": { "len": 0.25, "layers": [ { "y": "studio_boom", "m": "x", "amp": 1.318, "a": { "release": 0.42, "drop": 38, "drop_time": 0.045, "click": 0.4, "click_hz": 2800, "drive": 0.25 }, "dn": -25 } ] }, "scale": { "studio_boom": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "kick-trap": { "voice": { "len": 0.25, "layers": [ { "y": "studio_boom", "m": "x", "amp": 1.413, "a": { "release": 0.34, "drop": 42, "drop_time": 0.04, "click": 0.6, "click_hz": 4000, "drive": 0.3 }, "dn": -26 } ] }, "scale": { "studio_boom": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "open-808": { "voice": { "len": 0.5, "layers": [ { "y": "studio_metal", "m": "x", "amp": 1.361, "a": { "release": 2.07, "metal": 0.9, "noise": 0.1, "low": 7000, "curve": -4 } } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "open-909": { "voice": { "len": 0.5, "layers": [ { "y": "studio_metal", "m": "x", "amp": 0.4256, "a": { "release": 1.84, "metal": 0.6, "noise": 0.6, "low": 6500, "high": 17000, "ring": 0.4, "ring_hz": 9500, "curve": -4 } } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "open-short": { "voice": { "len": 0.5, "layers": [ { "y": "studio_metal", "m": "x", "amp": 0.6011, "a": { "release": 1.035, "metal": 0.5, "noise": 0.6, "low": 7000, "curve": -3 } } ] }, "scale": { "studio_metal": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "rim-808": { "voice": { "len": 0.125, "layers": [ { "y": "sc808_rimshot", "m": "x", "amp": 0.9956, "a": {} } ] }, "scale": { "sc808_rimshot": [ "amp_slide", "pan_slide", "hpf_slide", "lpf_slide" ] }, "samples": {}
 },
 "rim-click": { "voice": { "len": 0.125, "layers": [ { "y": "*elec_tick", "m": "x", "amp": 4.571, "a": {}, "p": "basic_stereo_player" } ] }, "scale": { "basic_stereo_player": [ "amp_slide", "pan_slide" ] }, "samples": { "elec_tick": { "dur": 0.02, "players": [ "basic_stereo_player" ] } }
 },
 "rim-soft": { "voice": { "len": 0.125, "layers": [ { "y": "studio_snap", "m": "x", "amp": 1.117, "a": { "release": 0.18, "curve": 0, "body_time": 0.09, "noise_time": 0.04, "body": 1, "ratio": 1.7, "noise": 0.08, "low": 1000, "high": 5000, "crack": 0.05, "drop": 2 }, "dn": 9 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "rim-stick": { "voice": { "len": 0.125, "layers": [ { "y": "studio_snap", "m": "x", "amp": 1.104, "a": { "release": 0.14, "curve": 0, "body_time": 0.07, "noise_time": 0.04, "body": 1, "ratio": 2.3, "noise": 0.3, "low": 1500, "high": 9000, "crack": 0.3, "drop": 3 }, "dn": 14 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "snare-drill": { "voice": { "len": 0.25, "layers": [ { "y": "studio_snap", "m": "x", "amp": 2.056, "a": { "release": 0.36, "curve": 0, "body_time": 0.14, "noise_time": 0.18, "body": 0.9, "noise": 0.6, "low": 2200, "high": 14000, "crack": 0.5 }, "dn": 2 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "snare-fat": { "voice": { "len": 0.25, "layers": [ { "y": "*sn_dub", "m": "x", "amp": 1.216, "a": {}, "p": "basic_stereo_player" } ] }, "scale": { "basic_stereo_player": [ "amp_slide", "pan_slide" ] }, "samples": { "sn_dub": { "dur": 0.28, "players": [ "basic_stereo_player" ] } }
 },
 "snare-gated": { "voice": { "len": 0.25, "layers": [ { "y": "studio_snap", "m": "x", "amp": 0.7552, "a": { "release": 1.68, "curve": 0, "body_time": 0.28, "noise_time": 0.84, "body": 0.7, "noise": 0.9, "low": 600, "high": 8000, "crack": 0.3, "width": 0.9, "drive": 0.3 }, "dn": -8 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "snare-reggaeton": { "voice": { "len": 0.25, "layers": [ { "y": "studio_snap", "m": "x", "amp": 2.334, "a": { "release": 0.44, "curve": 0, "body_time": 0.22, "noise_time": 0.16, "body": 0.9, "ratio": 1.47, "noise": 0.35, "low": 2000, "high": 9000, "crack": 0.4 }, "dn": 0 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "snare-rnb": { "voice": { "len": 0.25, "layers": [ { "y": "studio_snap", "m": "x", "amp": 2.649, "a": { "release": 0.44, "curve": 0, "body_time": 0.18, "noise_time": 0.22, "body": 0.8, "noise": 0.45, "low": 800, "high": 7000, "crack": 0.15 }, "dn": -6 } ] }, "scale": { "studio_snap": [ "amp_slide", "attack", "cutoff_slide", "decay", "note_slide", "pan_slide", "release", "sustain" ] }, "samples": {}
 },
 "snare-tight": { "voice": { "len": 0.25, "layers": [ { "y": "*drum_snare_hard", "m": "x", "amp": 1.622, "a": {}, "p": "basic_mono_player" } ] }, "scale": { "basic_mono_player": [ "amp_slide", "pan_slide" ] }, "samples": { "drum_snare_hard": { "dur": 0.44, "players": [ "basic_mono_player" ] } }
 }
};
