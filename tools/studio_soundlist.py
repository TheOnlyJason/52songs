S = []; KIND = None
def L(y, m, amp, a, **k): return dict(y=y, m=m, amp=amp, a=a, **k)
def add(id, name, tags, length, *layers, **more): S.append(dict(id=id, name=name, kind=KIND, tags=tags.split(), len=length, layers=list(layers), **more))
def kind(k): global KIND; KIND = k
def boom(m="r", amp=1.0, dn=0, release=2, **a): return L("studio_boom", m, amp, dict(release=release, **a), **(dict(dn=dn) if dn else {}))
def va(m="s", amp=0.6, dn=0, length=1, attack=.008, release=.12, **a): return L("studio_synth", m, amp, dict(attack=attack, **(dict(sustain=round(max(length - attack - release, 0), 4)) if m == "s" else {}), release=release, **a), **(dict(dn=dn) if dn else {}))
def fm(m="r", amp=0.5, dn=0, release=2.4, **a): return L("studio_fm", m, amp, dict(release=release, **a), **(dict(dn=dn) if dn else {}))
def bar(m="x", amp=0.5, dn=0, release=2, **a): return L("studio_bar", m, amp, dict(release=release, **a), **(dict(dn=dn) if dn else {}))
def organ(length=1, amp=0.5, dn=0, release=.1, **a): return L("studio_organ", "s", amp, dict(attack=.012, sustain=length - .012 - release, release=release, **a), **(dict(dn=dn) if dn else {}))
def string(amp=0.8, dn=0, release=2.4, **a): return L("studio_string", "r", amp, dict(release=release, **a), **(dict(dn=dn) if dn else {}))
def snap(amp=0.8, dn=0, body_time=.12, noise_time=.18, **a):   # times: until it is 20 dB down
    b, n = body_time * 2, noise_time * 2; return L("studio_snap", "x", amp, dict(release=round(2 * max(n + (.05 if a.get("claps") else 0), b), 3), curve=0, body_time=round(b, 3), noise_time=round(n, 3), **a), dn=dn - 5)      # a drum at pitch 60 stands for its own pitch; this one's is 55
def metal(amp=0.5, release=.16, dn=0, **a): return L("studio_metal", "x", amp, dict(release=round(release * 2.3, 3), **a), **(dict(dn=dn) if dn else {}))
def air(m="x", amp=0.5, dn=0, **a): return L("studio_air", m, amp, a, **(dict(dn=dn) if dn else {}))
def sing(length=2, amp=0.6, dn=0, attack=.2, release=.4, **a): return L("studio_voice", "s", amp, dict(attack=attack, sustain=round(length - attack - release, 4), release=release, **a), **(dict(dn=dn) if dn else {}))
def drum(note, amp=1.0, release=.6, **a): return L("studio_boom", "x", amp, dict(release=release, **a), dn=note - 60)       # a tuned drum: `note` is its pitch
def tr(name, note=None, amp=0.8, **a): return L("sc808_" + name, "x", amp, a, **(dict(dn=note - 60) if note else {}))
def smp(name, amp=1.0, **a): return L("*" + name, "x", amp, a)       # the tool fills in the player for one channel or two
def at(la, dt): return {**la, "dt": dt}

kind("808")
add("808-deep", "Deep 808", "sub long round trap dark clean", 2, boom(drop=22, drop_time=.09, click=.08, curve=-3))
add("808-dirty", "Dirty 808", "sub long distorted trap loud", 2, boom(drop=24, drop_time=.08, click=.2, drive=.55, second=.12, cutoff=96, curve=-3))
add("808-warm", "Warm 808", "round tape rnb soft", 2, boom(drop=14, drop_time=.07, click=.04, second=.16, drive=.16, cutoff=84, curve=-3))
add("808-knock", "Knocking 808", "punchy hard trap drill click", 2, boom(drop=34, drop_time=.05, click=.5, click_hz=1800, drive=.28, cutoff=100, curve=-3.5))
add("808-long", "Endless 808", "sub long held slow trap", 2, boom(release=3.2, drop=20, drop_time=.1, click=.05, second=.06, curve=-2.2))
add("808-short", "Short 808", "tight dry bounce punchy", 1, boom(release=.8, drop=26, drop_time=.05, click=.2, second=.08, drive=.12, curve=-4))
add("808-fuzz", "Fuzzy 808", "distorted rage loud bright", 2, boom(drop=24, drop_time=.06, click=.25, drive=1, second=.3, tri=.4, cutoff=108, curve=-2.5))
add("808-buzz", "Buzzing 808", "distorted drill bright edgy", 2, boom(amp=.9, drop=18, drop_time=.06, click=.12, drive=.4, cutoff=92, curve=-3), va("r", .16, release=2, saw=.6, pulse=.5, cutoff=78, env=14, fd=.35, track=.6, detune=4, width=0, hp=90))
add("808-soft", "Soft 808", "gentle lofi round quiet dark", 2, boom(attack=.03, drop=6, drop_time=.05, click=0, curve=-3))
add("808-glide", "Slow-falling 808", "sub trap memphis pitch drop", 2, boom(drop=12, drop_time=.24, click=.12, second=.1, drive=.2, cutoff=92, curve=-3))
add("808-tape", "Tape 808", "warm saturated lofi boombap", 2, boom(drop=18, drop_time=.07, click=.1, drive=.35, second=.2, tri=.25, cutoff=78, curve=-3.2))
add("808-hollow", "Hollow 808", "odd harmonics dark plugg", 2, boom(drop=20, drop_time=.07, click=.08, tri=1.2, cutoff=94, curve=-3))
add("808-growl", "Growling 808", "distorted moving phonk aggressive", 2, boom(amp=.8, drop=20, drop_time=.05, click=.15, drive=.8, second=.35, cutoff=88, curve=-2.4), va("r", .18, release=2, saw=.8, sub=0, cutoff=70, env=26, fa=.08, fd=.6, res=.35, track=.5, detune=14, width=0, drive=.4, hp=100))
add("808-pluck", "Plucked 808", "melodic bounce afro short", 1, boom(release=1, drop=10, drop_time=.03, click=.1, second=.4, tri=.4, cutoff=100, curve=-5))
add("808-classic", "Classic 808", "vintage drum machine clean boom", 2, L("sc808_bassdrum", "x", .8, dict(decay=2, click=.12)))
add("808-reese", "Wide-body 808", "moving trap dark bass", 2, boom(amp=.9, drop=16, drop_time=.06, click=.08, curve=-2.6), va("r", .5, release=2.1, saw=1, detune=22, width=.5, cutoff=82, res=.15, track=.4, hp=110))
kind("sub")
add("sub-round", "Round sub", "sine soft low held clean dark", 1, L("beep", "s", .9, dict(attack=.02, sustain=.85, release=.13)))
add("sub-pure", "Pure sub", "sine clean low held deep", 1, L("studio_boom", "s", 1, dict(attack=.016, sustain=.884, release=.1, drop=0, click=0, curve=-1)))
add("sub-warm", "Warm sub", "saturated held low house", 1, L("studio_boom", "s", 1, dict(attack=.012, sustain=.888, release=.1, drop=0, click=0, second=.14, drive=.25, cutoff=80, curve=-1)))
add("sub-tri", "Triangle sub", "held soft low garage", 1, L("tri", "s", .9, dict(attack=.012, sustain=.888, release=.1, cutoff=84)))
add("sub-square", "Square sub", "held hollow low grime", 1, va(amp=.7, saw=0, pulse=1, pw=.5, cutoff=62, track=.8, detune=0, width=0, sub=0, res=0, release=.08))
add("sub-pluck", "Short sub", "sine short bounce dry", .5, L("studio_boom", "r", 1, dict(release=.6, drop=5, drop_time=.02, click=.04, curve=-4)))
add("sub-foundation", "Foundation sub", "held synth low full", 1, L("bass_foundation", "s", .8, dict(attack=.01, sustain=.87, release=.12, cutoff=74)))
kind("bass")
add("bass-saw", "Saw bass", "bright rock synth", 1, L("saw", "s", .5, dict(attack=.005, sustain=.8, release=.15, cutoff=92)), L("tri", "s", .8, dict(attack=.005, sustain=.8, release=.15)))
add("bass-rubber", "Rubber bass", "funk short warm fm", .5, fm("r", .8, release=.8, r1=1, i1=1.8, i1s=.1, d1=.16, l2=0, det=0, key=0), L("studio_boom", "r", .5, dict(release=.7, drop=0, click=0)))
add("bass-analog", "Analog bass", "warm round synth pop classic", 1, va(amp=.7, saw=.7, pulse=.4, sub=.5, cutoff=74, env=22, fd=.22, res=.18, track=.5, detune=5, width=.15))
add("bass-squelch", "Squelchy bass", "acid resonant funk moving", .5, va(amp=.7, length=.5, saw=.8, sub=.4, cutoff=58, env=44, fd=.2, res=.72, track=.5, detune=0, width=0, drive=.15))
add("bass-reese", "Reese bass", "dark wide moving dnb garage detuned", 1, va(amp=.6, saw=1, sub=.6, cutoff=80, detune=26, width=.5, res=.05, track=.4, release=.16))
add("bass-growl", "Growl bass", "aggressive dubstep distorted moving", 1, va(amp=.6, saw=.6, pulse=.6, pw=.3, pwm=.2, pwm_rate=3, sub=.5, cutoff=66, env=36, fa=.09, fd=.3, res=.45, drive=.6, detune=12, width=.2))
add("bass-pluck", "Plucky bass", "short house bounce clean", .5, va("r", .7, release=.5, saw=.6, pulse=.5, sub=.5, cutoff=62, env=34, fd=.12, res=.2, detune=4, width=.1, curve=-4))
add("bass-house", "Organ house bass", "house garage round 90s", .5, L("studio_organ", "r", .8, dict(release=.8, curve=-4, b1=0, b2=0, b3=1, b4=.4, b5=.15, b6=.05, turn=0, click=.1, perc=.15, drive=.2, cutoff=90)))
add("bass-fm", "Glass bass", "digital 80s bright slap fm", .5, fm("r", .7, release=.9, r1=2, i1=1.6, i1s=.15, d1=.25, c2=1, r2=5, i2=1.4, l2=.3, d2=.08, det=0, key=0), L("studio_boom", "r", .45, dict(release=.8, drop=0, click=0)))
add("bass-slap", "Slapped bass", "funk bright percussive", .5, fm("r", .6, release=.8, r1=1, i1=3.4, i1s=.12, d1=.09, c2=2, r2=3, i2=2.5, l2=.35, d2=.05, det=0, key=0, thump=.5, drive=.1), L("studio_boom", "r", .4, dict(release=.7, drop=0, click=0)))
add("bass-pick", "Picked bass", "rock pop punk electric guitar", 1, string(release=1.8, damp=.45, soft=3000, pick=.12, ring=1.6, body=.2, body_hz=90, two=0, width=0, click=.25), L("studio_boom", "r", .35, dict(release=1.6, drop=0, click=0)))
add("bass-muted", "Muted bass", "short soft dub motown soul", .5, va("r", .7, release=.45, saw=0, tri=1, pulse=.3, sub=.35, cutoff=64, env=16, fd=.06, track=.4, detune=0, width=0, curve=-5))
add("bass-acid", "Acid bass", "303 techno resonant squeaky", .5, L("tb303", "s", .5, dict(attack=.004, sustain=.38, release=.1, cutoff=88, cutoff_min=45, cutoff_attack=0, cutoff_decay=.35, res=.88, wave=0)))
add("bass-lead", "Driven bass", "synthwave loud edgy bright", 1, va(amp=.6, saw=1, pulse=.4, sub=.6, cutoff=92, env=10, fd=.3, drive=.35, detune=9, width=.25, res=.12))
add("bass-wave", "Night-drive bass", "synthwave 80s pulse tight", .5, va(amp=.65, length=.5, saw=.9, pulse=.5, sub=.5, cutoff=76, env=20, fd=.14, res=.22, detune=3, width=.2, release=.05))
add("bass-dub", "Dub bass", "reggae deep round soft", 1, va(amp=.8, saw=0, tri=.7, sub=.7, cutoff=62, track=.5, detune=0, width=0, attack=.012, release=.14))
add("bass-chip", "Pixel bass", "game 8bit chiptune retro", .5, L("chipbass", "s", .7, dict(attack=.002, sustain=.4, release=.08)))
add("bass-wobble", "Wobbling bass", "dubstep moving bright", 1, va(amp=.6, saw=.7, pulse=.6, sub=.6, cutoff=72, pwm=.35, pwm_rate=4, env=18, fa=.12, fd=.18, res=.5, detune=10, width=.2, drive=.3))
add("bass-hollow", "Hollow bass", "deep house round dark woody", .5, va("r", .8, release=.8, saw=0, pulse=.9, pw=.5, sub=.4, cutoff=66, env=18, fd=.1, track=.6, detune=0, width=0))
add("bass-gritty", "Gritty bass", "industrial rock distorted dirty", 1, L("bass_highend", "s", 1.4, dict(attack=.004, sustain=.86, release=.12, cutoff=92, res=.4, drive=2)), L("studio_boom", "s", .8, dict(attack=.004, sustain=.88, release=.1, drop=0, click=0, second=.2)))

kind("kick")
for id, name, tags, a in [
    ("kick-tight", "Tight kick", "pop rock short acoustic punchy", smp("drum_heavy_kick")), ("kick-house", "House kick", "dance punchy club", smp("bd_haus")), ("kick-boom", "Boom kick", "deep long trap 808", smp("bd_boom")), ("kick-soft", "Soft kick", "round gentle acoustic lofi", smp("drum_bass_soft")),
    ("kick-hard", "Hard acoustic kick", "rock loud live", smp("drum_bass_hard")), ("kick-klub", "Club kick", "techno heavy long", smp("bd_klub")), ("kick-tek", "Techno kick", "dance hard short", smp("bd_tek")), ("kick-fat", "Fat kick", "boombap hiphop thick", smp("bd_fat")), ("kick-pure", "Pure kick", "clean sine deep", smp("bd_pure")), ("kick-zome", "Knock kick", "hiphop click punchy", smp("bd_zome")), ("kick-tiny", "Tiny kick", "small short lofi dry", smp("bd_ada")), ("kick-gas", "Gas kick", "deep trap soft", smp("bd_gas")),
    ("kick-808", "808 kick", "drum machine deep clean trap rnb", drum(32, release=.9, drop=22, drop_time=.05, click=.15)), ("kick-909", "909 kick", "drum machine house techno punchy", drum(33, release=.7, drop=36, drop_time=.05, click=.35, click_hz=3500, drive=.2)), ("kick-deep", "Deep house kick", "round dark warm club", drum(31, release=.7, drop=20, drop_time=.045, click=.05, cutoff=90)), ("kick-punch", "Punchy kick", "pop modern tight loud", drum(35, release=.42, drop=38, drop_time=.045, click=.4, click_hz=2800, drive=.25)),
    ("kick-trap", "Trap kick", "short hard click tight drill", drum(34, release=.34, drop=42, drop_time=.04, click=.6, click_hz=4000, drive=.3)), ("kick-lofi", "Dusty kick", "lofi boombap dark warm tape", drum(36, release=.4, drop=18, drop_time=.035, click=.25, click_hz=900, drive=.4, second=.15, cutoff=82)), ("kick-dist", "Distorted kick", "hard industrial rage loud", drum(33, release=.7, drop=34, drop_time=.06, click=.5, drive=1, second=.25)), ("kick-gabber", "Gabber kick", "hardcore distorted fast loud", L("gabberkick", "x", .6, dict(attack=.002, decay=.02, sustain=.5, release=.06), dn=-26)),
    ("kick-thud", "Muffled kick", "soft dark heartbeat quiet", drum(33, release=.36, drop=10, drop_time=.03, click=0, attack=.008, cutoff=78)), ("kick-jazz", "Jazz kick", "acoustic open light brush", drum(43, release=.5, drop=5, drop_time=.03, click=.18, click_hz=1400, second=.1, cutoff=95)), ("kick-afro", "Afro kick", "round warm amapiano dance", drum(34, release=.5, drop=26, drop_time=.06, click=.12, click_hz=1500, second=.06)), ("kick-long", "Long techno kick", "rumble deep warehouse", drum(31, release=1.4, drop=28, drop_time=.05, click=.3, drive=.35, curve=-3))]:
    add(id, name, tags, .25, a)
kind("snare")
for id, name, tags, a in [
    ("snare-tight", "Tight snare", "acoustic pop rock dry", smp("drum_snare_hard")), ("snare-fat", "Fat snare", "noisy trap loud", smp("sn_dub")), ("snare-soft", "Soft snare", "acoustic gentle ghost jazz", smp("drum_snare_soft")), ("snare-dolf", "Ringing snare", "bright loud pitched", smp("sn_dolf")), ("snare-zome", "Bright snare", "pop crisp club", smp("sn_zome")), ("snare-generic", "Dark snare", "lofi round dull", smp("sn_generic")), ("snare-elec", "Low electric snare", "synth fat 80s", smp("elec_lo_snare")), ("snare-hi", "High electric snare", "tight small bright", smp("elec_hi_snare")), ("snare-filt", "Filtered snare", "air noise long wide", smp("elec_filt_snare")),
    ("snare-808", "808 snare", "drum machine trap thin classic", tr("snare")), ("snare-909", "909 snare", "drum machine house techno crisp", snap(body=.6, body_time=.09, noise=.7, noise_time=.16, low=1400, high=12000, crack=.3)), ("snare-trap", "Trap snare", "sharp bright short hard", snap(body=.45, dn=4, body_time=.06, noise=.9, noise_time=.12, low=1800, high=15000, crack=.7, drive=.2)), ("snare-rnb", "R&B snare", "warm round soft tight", snap(body=.8, dn=-1, body_time=.09, noise=.45, noise_time=.11, low=800, high=7000, crack=.15)), ("snare-lofi", "Dusty snare", "lofi boombap dark tape", snap(body=.7, dn=-2, body_time=.1, noise=.6, noise_time=.13, low=500, high=4200, crack=.05, drive=.4)),
    ("snare-gated", "Gated snare", "80s big loud wide synthwave", snap(body=.7, dn=-3, body_time=.14, noise=.9, noise_time=.42, low=600, high=8000, crack=.3, width=.9, drive=.3)), ("snare-brush", "Brushed snare", "jazz soft air gentle", snap(body=.12, noise=.6, noise_time=.22, low=1500, high=8000, crack=0, attack=.03, width=.6)), ("snare-drill", "Drill snare", "hard dry tuned high", snap(body=.9, dn=7, body_time=.07, noise=.6, noise_time=.09, low=2200, high=14000, crack=.5)), ("snare-dist", "Crushed snare", "distorted industrial rage loud", snap(body=.7, body_time=.12, noise=1, noise_time=.2, low=500, high=11000, crack=.4, drive=1)), ("snare-reggaeton", "Dembow snare", "reggaeton latin tight timbale", snap(body=.9, dn=5, ratio=1.47, body_time=.11, noise=.35, noise_time=.08, low=2000, high=9000, crack=.4))]:
    add(id, name, tags, .25, a)
kind("clap")
for id, name, tags, a in [
    ("clap-snap", "Finger snap", "rnb short dry", smp("perc_snap")), ("clap-snap2", "Low finger snap", "rnb dry small", smp("perc_snap2", hpf=70)), ("clap-808", "808 clap", "drum machine classic trap rnb", tr("clap")),
    ("clap-noise", "Clap", "house trap wide", snap(body=0, noise=.9, noise_time=.18, low=1000, high=8000, claps=1, crack=.1, width=.7)), ("clap-tight", "Tight clap", "short dry trap pop", snap(body=0, noise=.9, noise_time=.08, low=1300, high=9500, claps=1, gap=.008, crack=.3, width=.4)), ("clap-big", "Big clap", "wide stadium loud long", snap(body=.1, noise=1, noise_time=.4, low=800, high=9000, claps=1, gap=.015, width=1, drive=.2)), ("clap-dark", "Dark clap", "lofi warm soft", snap(body=.1, noise=.9, noise_time=.14, low=650, high=3600, claps=1, gap=.012, crack=0, width=.5)), ("clap-crowd", "Group clap", "people loose wide live", snap(body=0, noise=.8, noise_time=.12, low=900, high=7000, claps=1, gap=.021, width=1, crack=.1)), ("clap-bright", "Bright clap", "crisp pop edm air", snap(body=0, noise=.9, noise_time=.16, low=2400, high=16000, claps=1, crack=.4, width=.8)), ("clap-snare", "Clap and snare", "layered pop loud full", snap(body=.7, body_time=.09, noise=.9, noise_time=.17, low=900, high=11000, claps=1, crack=.3, width=.7))]:
    add(id, name, tags, .25, a)
kind("hat")
for id, name, tags, a in [
    ("hat-closed", "Closed hat", "acoustic short bright", smp("drum_cymbal_closed")), ("hat-pedal", "Pedal hat", "acoustic foot soft jazz", smp("drum_cymbal_pedal")), ("hat-tick", "Tick hat", "tiny trap dry short", metal(release=.06, metal=.1, noise=.8, low=9000, high=18000, tick=.4)), ("hat-808", "808 hat", "drum machine trap classic", metal(release=.12, metal=.9, noise=.1, low=7500, tick=.1)), ("hat-909", "909 hat", "drum machine house techno crisp", metal(release=.16, metal=.6, noise=.5, low=7000, high=17000, ring=.4, ring_hz=10000)), ("hat-trap", "Trap hat", "sharp short bright metallic", metal(release=.09, metal=1, noise=.2, low=8500, high=19000, tick=.5, dn=2)), ("hat-lofi", "Dusty hat", "lofi dark soft boombap", metal(release=.12, metal=.3, noise=.7, low=3500, high=7500, tick=.05)), ("hat-soft", "Soft hat", "gentle quiet rnb air", metal(release=.14, metal=.1, noise=.7, low=6000, high=11000, tick=0, attack=.006)), ("hat-metal", "Metal hat", "industrial ringing clang", metal(release=.2, metal=1.2, noise=.1, low=4000, ring=1, ring_hz=6300)), ("hat-wide", "Wide hat", "stereo air pop", metal(release=.15, metal=.4, noise=.7, low=7500, high=17000, width=1)), ("hat-crisp", "Crisp hat", "bright pop clean", metal(release=.1, metal=.5, noise=.6, low=9500, high=19500, tick=.3)), ("hat-low", "Low hat", "thick dark house", metal(release=.18, metal=.8, noise=.4, low=4200, high=12000, dn=-5))]:
    add(id, name, tags, .125, a)
kind("open hat")
for id, name, tags, a in [
    ("hat-open", "Open hat", "acoustic long bright", smp("drum_cymbal_open")), ("open-808", "808 open hat", "drum machine trap classic", metal(release=.9, metal=.9, noise=.1, low=7000, curve=-4)), ("open-909", "909 open hat", "drum machine house techno offbeat", metal(release=.8, metal=.6, noise=.6, low=6500, high=17000, ring=.4, ring_hz=9500, curve=-4)), ("open-short", "Short open hat", "tight disco dry", metal(release=.45, metal=.5, noise=.6, low=7000, curve=-3)), ("open-soft", "Soft open hat", "air gentle rnb", metal(release=.7, metal=.1, noise=.7, low=6000, high=11500, attack=.01, tick=0)), ("open-lofi", "Dusty open hat", "lofi dark tape", metal(release=.7, metal=.4, noise=.7, low=3500, high=7800, tick=.05)), ("open-wide", "Wide open hat", "stereo pop long", metal(release=1, metal=.5, noise=.6, low=7500, high=18000, width=1, curve=-4))]:
    add(id, name, tags, .5, a)
kind("rim")
for id, name, tags, a in [
    ("rim-click", "Rim click", "wood dry small", smp("elec_tick")), ("rim-808", "808 rim", "drum machine sharp classic", tr("rimshot")), ("rim-stick", "Side stick", "acoustic ballad latin wood", snap(body=1, dn=19, ratio=2.3, body_time=.035, noise=.3, noise_time=.02, low=1500, high=9000, crack=.3, drop=3)), ("rim-soft", "Soft rim", "warm rnb gentle", snap(body=1, dn=14, ratio=1.7, body_time=.045, noise=.08, noise_time=.02, low=1000, high=5000, crack=.05, drop=2)), ("rim-block", "Wood tick", "clock dry high", bar(release=.3, r2=2.7, l2=.5, d2=.5, l3=0, knock=.3, dn=24)), ("rim-pop", "Pop rim", "plastic bouncy afro", drum(76, release=.25, drop=14, drop_time=.02, click=.2))]:
    add(id, name, tags, .125, a)
kind("tom")
for id, name, tags, a in [
    ("tom-low", "Low tom", "acoustic fill", smp("drum_tom_lo_hard")), ("tom-mid", "Mid tom", "acoustic fill", smp("drum_tom_mid_hard")), ("tom-high", "High tom", "acoustic fill", smp("drum_tom_hi_hard")), ("tom-low-soft", "Soft low tom", "acoustic gentle", smp("drum_tom_lo_soft")), ("tom-high-soft", "Soft high tom", "acoustic gentle", smp("drum_tom_hi_soft")), ("tom-808-low", "808 low tom", "drum machine deep", tr("tomlo", 40)), ("tom-808-mid", "808 mid tom", "drum machine round", tr("tommid", 45)), ("tom-808-high", "808 high tom", "drum machine bright", tr("tomhi", 52)), ("tom-synth", "Falling tom", "80s disco synth pew", drum(48, release=.9, drop=14, drop_time=.35, click=.15)), ("tom-floor", "Floor tom", "deep big cinematic", drum(38, release=1.1, drop=7, drop_time=.08, click=.3, click_hz=1200, second=.12)), ("tom-taiko", "Taiko", "cinematic huge drum war", drum(33, release=1.8, drop=9, drop_time=.05, click=.8, click_hz=700, click_time=.03, second=.25, drive=.3))]:
    add(id, name, tags, .5, a)
kind("perc")
for id, name, tags, a in [
    ("perc-conga-high", "High conga", "latin afro hand drum", tr("congahi", 65)), ("perc-conga-mid", "Mid conga", "latin afro hand drum", tr("congamid", 57)), ("perc-conga-low", "Low conga", "latin afro hand drum deep", tr("congalo", 52)), ("perc-claves", "Claves", "latin wood bright", tr("claves", 99)), ("perc-bongo", "Bongo", "latin hand drum tight", drum(70, release=.3, drop=5, drop_time=.02, click=.3, click_hz=2200, second=.2)), ("perc-log", "Log drum", "amapiano wood bass round", drum(45, release=.7, drop=12, drop_time=.04, click=.25, click_hz=900, second=.35, tri=.4)), ("perc-block-high", "High wood block", "wood dry", bar(release=.2, r2=2.4, l2=.6, d2=.6, l3=.2, r3=4.1, knock=.4, dn=24)), ("perc-block-low", "Low wood block", "wood dry", bar(release=.24, r2=2.4, l2=.6, d2=.6, l3=.2, r3=4.1, knock=.4, dn=17)), ("perc-triangle", "Triangle", "metal high ringing", bar(release=2.4, r2=2.76, l2=.8, d2=.9, r3=4.2, l3=.6, d3=.6, knock=.1, knock_hz=9000, dn=52)), ("perc-triangle-short", "Muted triangle", "metal high short", bar(release=.2, r2=2.76, l2=.8, d2=.9, r3=4.2, l3=.6, d3=.6, knock=.1, knock_hz=9000, dn=52)),
    ("perc-tabla-na", "Tabla na", "indian ringing high", smp("tabla_na")), ("perc-tabla-tun", "Tabla tun", "indian round ringing", smp("tabla_tun1")), ("perc-tabla-ghe", "Tabla ghe", "indian deep bending", smp("tabla_ghe6")), ("perc-tabla-ke", "Tabla ke", "indian dry slap", smp("tabla_ke1")), ("perc-tabla-te", "Tabla te", "indian dry finger", smp("tabla_te2")), ("perc-impact", "Metal hit", "found sound clang", smp("perc_impact2")), ("perc-door", "Door slam", "found sound room", smp("perc_door")), ("perc-pop", "Bubble pop", "water cute round", smp("elec_pop")), ("perc-blip", "Blip", "digital small", smp("elec_blip2")), ("perc-wood", "Hollow wood", "dry knock", smp("elec_wood")), ("perc-twip", "Twip", "digital tiny glitch", smp("elec_twip")), ("perc-plip", "Drip", "water tiny", drum(84, release=.18, drop=-18, drop_time=.05, click=.02)), ("perc-zap", "Zap", "laser synth fast", drum(50, release=.3, drop=48, drop_time=.1, click=0)), ("perc-glitch", "Glitch hit", "digital broken", smp("glitch_perc3")), ("perc-clank", "Pipe clank", "metal industrial", bar(release=.5, r2=1.47, l2=.9, d2=.8, r3=2.56, l3=.7, d3=.5, r4=4.2, l4=.5, d4=.3, knock=.5, dn=14))]:
    add(id, name, tags, .25, a)
kind("cowbell")
for id, name, tags, a in [
    ("cowbell-808", "808 cowbell", "drum machine phonk classic", tr("cowbell", 80)), ("cowbell-real", "Cowbell", "acoustic latin rock", smp("drum_cowbell")), ("cowbell-agogo", "Agogo", "brazil samba afro metal", bar(release=.5, r2=1.52, l2=.7, d2=.8, r3=2.9, l3=.4, d3=.4, r4=5.3, l4=.2, knock=.3, knock_hz=5000, dn=20)), ("cowbell-dark", "Dark cowbell", "phonk memphis low", tr("cowbell", 75, lpf=95))]:
    add(id, name, tags, .25, a)
kind("cymbal")
for id, name, tags, a in [
    ("cymbal-crash", "Crash", "acoustic accent long", smp("drum_cymbal_hard")), ("cymbal-soft", "Soft crash", "acoustic gentle", smp("drum_cymbal_soft")), ("cymbal-splash", "Splash", "acoustic bright", smp("drum_splash_hard")), ("cymbal-splash-soft", "Soft splash", "acoustic light", smp("drum_splash_soft")), ("cymbal-808", "808 cymbal", "drum machine metallic", tr("cymbal", decay=2)), ("cymbal-wash", "Long wash", "wide air big edm", metal(release=5, metal=.35, noise=.8, low=3500, high=15000, width=1, curve=-4)), ("cymbal-ride", "Ride", "jazz ping steady", metal(release=2, metal=1.1, noise=.12, low=4500, high=14000, ring=.8, ring_hz=5200, tick=.7, curve=-5)), ("cymbal-china", "Trashy cymbal", "metal aggressive", metal(release=2, metal=.9, noise=.7, low=1800, high=10000, ring=.5, ring_hz=2600, dn=-7, curve=-5))]:
    add(id, name, tags, 1, a)
kind("shaker")
for id, name, tags, a in [
    ("shaker-soft", "Shaker", "soft air groove", metal(release=.14, attack=.04, metal=0, noise=.8, low=5000, high=13000, grain=4000, tick=0, width=.4)), ("shaker-808", "Maracas", "drum machine short latin", tr("maracas")), ("shaker-egg", "Egg shaker", "small bright short", metal(release=.08, attack=.02, metal=0, noise=.9, low=7500, high=17000, grain=6000, tick=0)), ("shaker-cabasa", "Cabasa", "beads latin crisp", metal(release=.1, attack=.012, metal=.1, noise=1, low=6000, high=16000, grain=2500, tick=.1)), ("shaker-tamb", "Tambourine", "jingle bright pop soul", metal(release=.35, metal=.9, noise=.4, low=6500, high=18000, ring=.6, ring_hz=8800, grain=300, dn=7)), ("shaker-sand", "Sand shaker", "dark lofi soft slow", metal(release=.24, attack=.07, metal=0, noise=.8, low=2500, high=7000, grain=3000, tick=0)), ("shaker-guiro", "Guiro", "latin scrape rattle", metal(release=.3, attack=.03, metal=0, noise=1.4, low=2200, high=8000, grain=75, tick=0, curve=-2))]:
    add(id, name, tags, .125, a)

kind("piano")
add("piano-soft", "Soft piano", "acoustic warm ballad", 1, L("piano", "r", 1.1, dict(vel=.35, hard=.25, release=1.4)))
add("piano-bright", "Bright piano", "acoustic pop clear", 1, L("piano", "r", 1.0, dict(vel=.8, hard=.6, release=1.2)))
add("piano-felt", "Felt piano", "intimate dark quiet cinematic", 1, L("piano", "r", 1.2, dict(vel=.2, hard=.05, release=1.8)))
add("piano-house", "House piano", "dance 90s hard bright short", .5, L("piano", "r", 1, dict(vel=1, hard=.9, release=.8)), fm("r", .1, release=.7, r1=3, i1=1.2, d1=.2, l2=0, dn=12), range=(28, 88))
add("piano-toy", "Toy piano", "small childlike tinny", 1, bar(release=1.6, r2=3.02, l2=.55, d2=.5, r3=6.1, l3=.3, d3=.25, knock=.25, knock_hz=3500, det=6), dict(L("piano", "r", .4, dict(vel=.7, hard=.8, release=.8)), dn=12))
kind("keys")
add("keys-electric", "Electric keys", "warm soft rnb fm lofi rhodes", 1, fm(release=2, r1=1, i1=.9, i1s=.25, d1=.8, r2=14, i2=.5, l2=.12, d2=.18, trem=.25, thump=.1))
add("keys-suitcase", "Suitcase keys", "warm 70s soul wide tremolo rhodes", 1, fm(release=2.4, r1=1, i1=1.3, i1s=.2, d1=.9, c2=1, r2=7, i2=.7, l2=.18, d2=.25, trem=.6, trem_rate=5, drive=.15, thump=.15))
add("keys-dx", "Crystal keys", "80s ballad bright fm digital dx", 1, fm(release=2.6, r1=1, i1=1.1, i1s=.15, d1=.9, c2=1, r2=14, i2=1.5, l2=.5, d2=.5, det=8))
add("keys-reed", "Reed piano", "wurli gritty soul funk bite", .5, fm(release=1.4, r1=2, i1=1.1, i1s=.35, d1=.35, c2=1, r2=1, i2=1.4, l2=.5, d2=.4, drive=.4, trem=.2, trem_rate=5.6))
add("keys-lofi", "Dusty keys", "lofi dark wobbly tape warm", 1, fm(release=1.8, r1=1, i1=.7, i1s=.2, d1=.5, l2=.06, r2=9, d2=.15, vib=.08, vib_rate=1.1, det=9, cutoff=92, drive=.25, thump=.2))
add("keys-rhodey", "Stage piano", "electric jazz clean rhodes", 1, L("rhodey", "x", .6, dict(attack=.002, decay=2, release=1, mod_index=.25, mix=.25)))
add("keys-clav", "Funky clav", "funk bright percussive wah", .5, va("r", .6, release=.7, saw=.2, pulse=1, pw=.16, cutoff=84, env=26, fd=.12, res=.35, detune=0, width=.1, track=.8, hp=140))
add("keys-harpsi", "Harpsichord", "baroque plucked bright old", .5, va("r", .5, release=1.6, saw=.6, pulse=.7, pw=.12, cutoff=112, env=10, fd=.2, detune=4, dn2=12, width=.5, hp=180, track=.4))
add("keys-poly", "Analog keys", "synth warm 80s pop", 1, va("r", .6, release=1.8, saw=.6, pulse=.5, pw=.4, pwm=.1, cutoff=80, env=24, fd=.5, detune=9, width=.7, track=.5))
add("keys-trance", "Stab keys", "house stab rave chord short", .5, va("r", .6, release=.6, saw=1, pulse=.3, cutoff=84, env=30, fd=.16, detune=16, width=.9, res=.2))
add("keys-glass", "Glass keys", "digital clear airy cold", 1, fm(release=2.6, r1=2, i1=.6, i1s=.2, d1=.5, c2=3, r2=7, i2=.8, l2=.25, d2=.3, det=10))
add("keys-hollow", "Hollow keys", "soft round flute-like plugg", 1, va("r", .8, release=1.8, saw=0, tri=.9, pulse=.25, pw=.5, cutoff=92, env=12, fd=.2, detune=5, width=.5, track=.6))
add("keys-chip", "Pixel keys", "game 8bit retro short", .5, L("chiplead", "r", .5, dict(release=.7, width=1)))
kind("organ")
add("organ-soft", "Soft organ", "held warm church", 1, organ(b1=.5, b3=1, b4=.35, turn=.25, turn_rate=.8, drive=0, click=0))
add("organ-gospel", "Gospel organ", "full drive rotating church soul", 1, organ(b1=.9, b2=.8, b3=1, b4=.8, b5=.5, b6=.5, b7=.3, b8=.3, b9=.6, turn=.7, drive=.45, click=.1))
add("organ-jazz", "Jazz organ", "percussive warm swing", 1, organ(b1=.9, b2=.8, b3=1, perc=.35, turn=.35, click=.15, drive=.15))
add("organ-reggae", "Bubble organ", "reggae short offbeat", .5, organ(length=.5, b1=0, b3=1, b4=.6, b5=.2, turn=.3, click=.1, release=.06))
add("organ-church", "Pipe organ", "cathedral huge classical", 2, organ(length=2, b1=.8, b3=1, b4=.9, b6=.8, b8=.4, b9=.5, turn=0, click=0, drive=0, release=.3), organ(length=2, amp=.3, b1=.4, b3=.8, b4=.8, b6=.6, b9=.3, turn=.06, turn_rate=1.1, click=0, drive=0, release=.3))
add("organ-combo", "Combo organ", "60s garage surf thin bright", 1, va(amp=.4, saw=.4, pulse=1, pw=.5, dn2=12, cutoff=112, detune=0, width=.2, vib=.15, vib_rate=6.2, vib_delay=0, hp=160, release=.05))
add("organ-house", "House organ", "90s garage short round", .5, L("studio_organ", "r", .6, dict(attack=.004, release=.7, curve=-3, b1=.6, b3=1, b4=.7, b5=.3, b6=.1, perc=.3, turn=0, click=.1, drive=.15)))
kind("pad")
add("pad-warm", "Warm pad", "soft wide slow analog", 4, va(length=4, amp=.5, attack=.6, release=1.2, cutoff=78, detune=12, width=.9, track=.5, sub=.15))
add("pad-glass", "Glass pad", "airy high thin", 4, L("hollow", "s", 1.4, dict(attack=.5, sustain=2.5, release=1, cutoff=104)))
add("pad-dark", "Dark pad", "deep moody slow night", 4, va(length=4, amp=.5, attack=.9, release=1.6, saw=.8, sub=.4, cutoff=64, detune=16, width=.8, track=.4))
add("pad-string", "String machine", "70s wide chorus ensemble", 4, va(length=4, amp=.45, attack=.35, release=1, saw=.7, pulse=.5, pwm=.3, pwm_rate=.6, dn2=12, cutoff=98, detune=8, width=1, hp=140))
add("pad-air", "Breathing pad", "airy noise soft ambient", 4, va(length=4, amp=.45, attack=1, release=1.6, saw=.35, tri=.4, noise=.35, cutoff=90, detune=10, width=1, hp=120))
add("pad-sweep", "Opening pad", "moving filter slow edm rise", 4, va(length=4, amp=.45, attack=.3, release=1.2, cutoff=64, env=40, fa=1.4, fd=1.5, fs=.4, detune=14, width=.9, res=.25))
add("pad-choir", "Voice pad", "choir soft human wide", 4, sing(length=4, attack=.7, release=1.2, choir=1, f1=500, f2=950, f3=2400, bright=.1))
add("pad-square", "Hollow pad", "dreamy retro soft pulse", 4, va(length=4, amp=.5, attack=.5, release=1.2, saw=0, pulse=1, pwm=.32, pwm_rate=.4, cutoff=82, detune=8, width=.9))
add("pad-fm", "Frozen pad", "cold digital shimmer glassy", 4, L("studio_fm", "s", .4, dict(attack=.8, sustain=2, release=1.2, curve=-2, r1=2, i1=.8, i1s=.5, d1=2, c2=3, r2=1, i2=.6, l2=.25, d2=2.4, det=14, trem=.3, trem_rate=.5)))
add("pad-bright", "Super pad", "big trance pop bright wide", 4, va(length=4, amp=.4, attack=.25, release=1, cutoff=108, detune=20, width=1, hp=150))
add("pad-lofi", "Worn pad", "lofi tape wobbly warm nostalgic", 4, va(length=4, amp=.5, attack=.4, release=1.2, saw=.5, pulse=.4, cutoff=80, vib=.22, vib_rate=.9, vib_delay=0, detune=16, width=.6, drive=.2, noise=.03))
add("pad-prophet", "Prophet pad", "analog rich classic", 4, L("prophet", "s", .5, dict(attack=.4, sustain=2.6, release=1, cutoff=92)))
add("pad-sine", "Pure pad", "simple soft round quiet", 4, organ(length=4, amp=.5, b1=.3, b2=0, b3=1, b4=.15, turn=.2, turn_rate=.6, drive=0, click=0, release=1), )
kind("strings")
add("strings-synth", "Synth strings", "wide bright chorus", 2, va(length=2, amp=.45, attack=.18, release=.5, cutoff=100, detune=14, width=1, hp=120, vib=.08))
add("strings-slow", "Slow strings", "cinematic soft swelling", 4, va(length=4, amp=.45, attack=1, release=1.4, cutoff=90, detune=12, width=.9, hp=90, vib=.1, noise=.02))
add("strings-short", "Short strings", "staccato spiccato pop disco", .5, va("r", .5, release=.5, attack=.02, cutoff=88, env=16, fd=.15, detune=12, width=.9, hp=120, noise=.04))
add("strings-dark", "Dark strings", "low tension film", 2, va(length=2, amp=.5, attack=.3, release=.7, cutoff=76, detune=13, width=.8, vib=.1, noise=.02))
add("strings-solo", "Solo string", "violin-like expressive vibrato", 1, va(amp=.5, attack=.07, release=.2, saw=1, cutoff=98, detune=0, width=.1, vib=.2, vib_delay=.3, hp=150, noise=.03, res=.2))
add("strings-high", "Disco strings", "octave bright 70s", 1, va(amp=.4, attack=.06, release=.3, saw=1, dn2=12, cutoff=108, detune=12, width=1, hp=200, vib=.12))
kind("pluck")
add("pluck-string", "Plucked string", "harp short bright", .5, string(release=1.6, damp=.2, soft=7000, ring=2.2))
add("pluck-soft", "Soft pluck", "round warm harp gentle nylon", .5, string(release=1.8, damp=.5, soft=1600, ring=2, click=0, body=.5))
add("pluck-pop", "Pop pluck", "bright short edm tropical", .5, va("r", .6, release=.5, saw=.8, pulse=.3, cutoff=80, env=36, fd=.1, detune=10, width=.7, track=.5))
add("pluck-trance", "Trance pluck", "supersaw arp bright wide", .5, va("r", .5, release=.8, cutoff=88, env=30, fd=.18, detune=20, width=1, track=.4, hp=150))
add("pluck-muted", "Muted pluck", "short dry dark tight", .25, va("r", .7, release=.3, saw=.3, tri=.6, cutoff=74, env=24, fd=.05, detune=3, width=.3, track=.6))
add("pluck-glass", "Glass pluck", "digital clear bell high", .5, fm(release=1.2, r1=3, i1=1, i1s=.1, d1=.15, c2=1, r2=9, i2=.8, l2=.3, d2=.1, det=6))
add("pluck-koto", "Koto pluck", "japanese string sharp", .5, string(release=2, damp=.12, soft=9000, pick=.07, ring=2, click=.2, body=.2, two=1))
add("pluck-harp", "Harp", "soft long classical dreamy", 1, string(release=3.6, damp=.35, soft=3000, ring=4, pick=.4, click=0, body=.5, width=.6))
add("pluck-sitar", "Sitar pluck", "indian buzzing drone string", 1, string(release=3, damp=.05, soft=12000, pick=.04, ring=3, drive=.5, two=7, width=.8, body=.1))
add("pluck-water", "Droplet", "round cute short bubble", .25, L("studio_boom", "x", .6, dict(release=.5, drop=-7, drop_time=.04, click=.05, second=.1)))
add("pluck-tropical", "Island pluck", "tropical house wood round", .5, bar(release=.7, r2=3, l2=.4, d2=.4, r3=5, l3=.12, d3=.2, knock=.15), va("r", .3, release=.4, saw=.4, tri=.5, cutoff=86, env=20, fd=.08, width=.6))
add("pluck-reso", "Zappy pluck", "resonant acid quick", .25, va("r", .6, release=.35, saw=.9, cutoff=66, env=48, fd=.08, track=.8, res=.6, detune=5, width=.4))
kind("bell")
add("bell-pretty", "Music box", "sweet high lullaby", 1, L("pretty_bell", "r", .45, dict(release=1.6)), L("pretty_bell", "r", .2, dict(release=.6), dn=12))
add("bell-glock", "Glockenspiel", "bright metal orchestral", 1, bar(release=2.4, r2=2.76, l2=.35, d2=.5, r3=5.4, l3=.2, d3=.25, r4=8.9, l4=.1, knock=.15, knock_hz=6000))
add("bell-vibes", "Vibraphone", "jazz soft metal warm motor", 1, bar(release=4, r2=4, l2=.25, d2=.5, r3=10, l3=.06, d3=.15, knock=.05, trem=.35, trem_rate=5.5))
add("bell-marimba", "Marimba", "wood warm round tropical", .5, bar(release=1.1, r2=3.93, l2=.3, d2=.3, r3=9.24, l3=.1, d3=.12, knock=.15, knock_hz=1200))
add("bell-xylo", "Xylophone", "wood bright dry comic", .5, bar(release=.6, r2=3, l2=.5, d2=.5, r3=6.1, l3=.25, d3=.3, knock=.3, knock_hz=3500))
add("bell-kalimba", "Kalimba", "thumb piano african soft lofi", .5, bar(release=1.6, r2=5.4, l2=.18, d2=.12, r3=8.6, l3=.1, d3=.06, knock=.25, knock_hz=900, det=4))
add("bell-tubular", "Tubular bell", "church big long", 2, bar(release=6, r2=1.5, l2=.5, d2=.7, r3=2, l3=.6, d3=.8, r4=2.51, l4=.35, d4=.4, r5=3.02, l5=.3, d5=.3, knock=.2, det=3))
add("bell-fm", "Digital bell", "cold fm trap bright", 1, fm(release=3, r1=3.5, i1=1.4, i1s=.1, d1=.8, c2=1, r2=1, i2=.2, l2=.5, d2=1.2, det=5))
add("bell-dark", "Dark bell", "eerie trap horror low", 1, fm(release=3, r1=1.414, i1=1.6, i1s=.1, d1=.6, l2=.1, det=9, cutoff=96))
add("bell-celesta", "Celesta", "magic soft high film", 1, bar(release=1.8, r2=4, l2=.35, d2=.35, r3=8.1, l3=.08, d3=.1, knock=.08, det=2))
add("bell-bowl", "Singing bowl", "meditation long shimmer", 4, bar(release=9, attack=.02, r2=2.71, l2=.5, d2=.8, r3=5.15, l3=.25, d3=.5, r4=1.003, l4=.7, d4=1, knock=.02, trem=.1, trem_rate=.8))
add("bell-steel", "Steel pan", "caribbean tropical metal", .5, fm("x", .5, release=1.4, r1=2, i1=1.3, i1s=.2, d1=.25, c2=2, r2=1, i2=.8, l2=.4, d2=.5, det=4))

kind("lead")
add("lead-saw", "Saw lead", "bright wide pop", .5, L("dsaw", "s", .42, dict(attack=.01, sustain=.4, release=.1, cutoff=112, detune=.12)))
add("lead-square", "Square lead", "retro game hollow", .5, L("pulse", "s", .4, dict(attack=.005, sustain=.42, release=.08, cutoff=108, pulse_width=.35)))
add("lead-voice", "Singing lead", "vocal soft vibrato", 1, L("blade", "s", .7, dict(attack=.04, sustain=.8, release=.18, cutoff=104, vibrato_delay=.3)))
add("lead-super", "Super lead", "edm festival huge wide", .5, L("supersaw", "s", .4, dict(attack=.01, sustain=.38, release=.12, cutoff=115)))
add("lead-soft", "Soft lead", "round warm sine rnb whistle", 1, va(amp=.6, saw=0, tri=1, cutoff=100, attack=.03, release=.14, vib=.2, detune=0, width=.1))
add("lead-whistle", "Whistle lead", "g-funk high sine portamento west coast", 1, va(amp=.6, saw=.12, tri=.7, cutoff=108, attack=.02, release=.1, vib=.3, vib_delay=.2, bend=-2, bend_time=.06, detune=2, width=.1))
add("lead-sync", "Biting lead", "aggressive rock synth sharp", .5, va(amp=.5, length=.5, saw=.8, pulse=.6, pw=.15, cutoff=100, env=20, fd=.2, res=.4, drive=.45, detune=6, width=.3, release=.08))
add("lead-chip", "Pixel lead", "8bit game retro chiptune", .5, L("chiplead", "s", .4, dict(attack=.002, sustain=.42, release=.06, width=1)))
add("lead-hoover", "Hoover", "rave 90s hardcore wide siren", 1, va(amp=.5, attack=.05, release=.15, saw=.9, pulse=.6, pw=.35, pwm=.3, pwm_rate=2.5, sub=.3, cutoff=106, detune=18, width=.9, res=.15, drive=.25, hp=140))
add("lead-fifth", "Power lead", "fifth big anthem stack", .5, va(amp=.45, length=.5, saw=1, dn2=7, cutoff=108, detune=12, width=.8, drive=.2, release=.08))
add("lead-brassy", "Synthwave lead", "80s retro brassy vibrato", 1, va(amp=.5, saw=.9, pulse=.4, cutoff=88, env=20, fa=.05, fd=.5, fs=.5, detune=9, width=.5, vib=.18, release=.15))
add("lead-fm", "Digital lead", "fm glassy cold sharp", .5, L("studio_fm", "s", .45, dict(attack=.006, sustain=.38, release=.1, curve=-1, r1=2, i1=1.3, i1s=.6, d1=.4, l2=0, det=7)))
add("lead-dark", "Dark lead", "muffled moody trap", 1, va(amp=.6, saw=.8, sub=.3, cutoff=80, detune=10, width=.5, release=.16, res=.15))
add("lead-dirty", "Dirty lead", "distorted guitar-like rock", 1, va(amp=.4, saw=1, cutoff=100, drive=1, detune=7, width=.3, vib=.15, release=.12, hp=120))
add("lead-theremin", "Theremin", "eerie gliding vintage space", 1, va(amp=.6, saw=.08, tri=.8, cutoff=96, attack=.08, release=.2, vib=.4, vib_rate=6, vib_delay=0, detune=0, width=0))
add("lead-pluckheld", "Laser lead", "bright quick edm modern", .5, va(amp=.5, length=.5, saw=1, cutoff=94, env=28, fd=.1, fs=.35, detune=15, width=.8, bend=12, bend_time=.02, release=.08))
kind("brass")
add("brass-synth", "Synth brass", "80s pop bold", 1, va(amp=.5, attack=.03, release=.16, saw=1, cutoff=74, env=32, fa=.05, fd=.4, fs=.55, detune=10, width=.7, res=.12))
add("brass-soft", "Soft brass", "warm swell horn", 2, va(length=2, amp=.5, attack=.16, release=.3, saw=1, cutoff=70, env=22, fa=.2, fd=.6, fs=.6, detune=7, width=.5, vib=.06))
add("brass-stab", "Brass stab", "short funk disco hit", .5, va("r", .5, attack=.015, release=.5, saw=1, cutoff=72, env=40, fa=.025, fd=.16, detune=11, width=.8, curve=-3))
add("brass-epic", "Epic brass", "cinematic huge low braaam", 4, va(length=4, amp=.5, attack=.12, release=1, saw=1, sub=.4, cutoff=66, env=34, fa=.25, fd=1.6, fs=.4, detune=14, width=.8, drive=.4))
add("brass-muted", "Muted trumpet", "jazz nasal thin", 1, va(amp=.5, attack=.03, release=.1, saw=.3, pulse=.9, pw=.14, cutoff=94, res=.5, track=.2, detune=0, width=0, vib=.2, hp=300))
kind("choir")
add("choir-ah", "Ah choir", "voices open wide classical", 2, sing(choir=1, f1=730, f2=1090, f3=2440))
add("choir-oo", "Oo choir", "voices soft round dark", 2, sing(choir=1, f1=320, f2=870, f3=2240, g2=.35, bright=.05))
add("choir-oh", "Oh voices", "voices warm gospel", 2, sing(choir=.9, attack=.1, f1=570, f2=840, f3=2410))
add("choir-solo", "Solo voice", "one singer vocal lead", 1, sing(length=1, choir=0, attack=.06, release=.16, f1=660, f2=1100, f3=2600, vib=.3, breath=.08))
add("choir-ee", "Ee voices", "bright thin eerie", 2, sing(choir=.8, f1=290, f2=2200, f3=3000, g2=.7, g3=.5, bright=.1))
add("choir-robot", "Robot voice", "vocoder electronic flat", 1, sing(length=1, choir=0, attack=.02, release=.08, vib=0, breath=.02, tight=.06, f1=500, f2=1700, f3=2500, g2=.9))
add("choir-stab", "Voice stab", "chop short house rnb", .5, sing(length=.5, choir=.6, attack=.01, release=.15, f1=800, f2=1200, f3=2700, breath=.1))
kind("guitar")
add("guitar-clean", "Clean guitar", "electric soft arpeggio", 1, string(release=3, damp=.3, soft=4200, pick=.2, ring=3, body=.15, body_hz=180, width=.5, two=2))
add("guitar-power", "Distorted guitar", "rock pop punk power chord", 1, va(amp=.4, saw=.9, pulse=.4, pw=.2, cutoff=92, env=10, fd=.2, drive=1, detune=9, width=.8, hp=90, release=.12))
add("guitar-muted", "Palm-muted guitar", "rock tight chug", .25, va("r", .5, release=.35, saw=.9, pulse=.4, pw=.2, cutoff=70, env=26, fd=.05, drive=.9, detune=6, width=.6, hp=80))
add("guitar-funk", "Funk guitar", "short scratch clean disco", .25, string(release=.6, damp=.12, soft=9000, pick=.09, ring=1, body=0, click=.3, width=.3))
add("guitar-nylon", "Nylon guitar", "acoustic latin bossa warm soft", 1, string(release=3, damp=.42, soft=2400, pick=.3, ring=2.6, body=.9, body_hz=105, width=.2, click=.02))
add("guitar-steel", "Steel guitar strum", "acoustic folk pop bright", 1, string(release=3.2, damp=.16, soft=8000, pick=.13, ring=3.2, body=.6, body_hz=120, width=.5, two=4, click=.15))
kind("wind")
add("wind-flute", "Flute", "soft breath air folk", 1, va(amp=.6, attack=.06, release=.14, saw=.06, tri=.9, noise=.1, cutoff=98, vib=.12, vib_delay=.3, detune=0, width=.1, hp=200))
add("wind-pan", "Pan flute", "breath andes ambient", 1, va(amp=.6, attack=.03, release=.2, saw=.03, tri=.8, noise=.22, cutoff=94, vib=.08, detune=0, width=.2, hp=220))
add("wind-reed", "Synth clarinet", "hollow woody round", 1, va(amp=.6, attack=.04, release=.1, saw=0, pulse=1, pw=.5, cutoff=86, track=.6, vib=.05, detune=0, width=0))
add("wind-sax", "Synth sax", "smoky nasal 80s", 1, va(amp=.5, attack=.04, release=.12, saw=.9, pulse=.4, pw=.3, cutoff=90, res=.35, env=8, fa=.05, fd=.3, noise=.05, vib=.2, drive=.2, detune=2, width=.1, bend=-1, bend_time=.05))
add("wind-ocarina", "Ocarina", "pure game folk round", 1, va(amp=.7, attack=.025, release=.08, saw=0, tri=.9, noise=.03, cutoff=90, vib=.1, detune=0, width=0))

kind("fx")
add("fx-riser", "Noise riser", "build up tension sweep long", 8, air(amp=.5, attack=7.6, release=.4, curve=-6, cut0=60, cut1=124, q=.5, bend=2))
add("fx-riser-short", "Short riser", "build up sweep quick", 4, air(amp=.5, attack=3.8, release=.2, curve=-6, cut0=66, cut1=126, q=.4, bend=2))
add("fx-riser-tone", "Pitch riser", "build up synth siren edm", 8, air(amp=.4, attack=7.6, release=.4, noise=.15, saw=1, sweep=24, cut0=70, cut1=122, bend=1.5, gate=4, gate1=16))
add("fx-downer", "Downlifter", "fall after drop sweep", 6, air(amp=.5, attack=.04, release=6, curve=-3, cut0=122, cut1=50, q=.6, bend=-2))
add("fx-whoosh", "Whoosh", "transition air quick", 2, air(amp=.6, attack=1, release=1, curve=-3, cut0=76, cut1=112, q=.5, bend=0, width=1))
add("fx-impact", "Impact", "boom drop hit cinematic", 4, drum(29, 1, release=4, drop=20, drop_time=.12, click=.8, click_hz=600, click_time=.05, drive=.4), air(amp=.35, attack=.004, release=3, curve=-6, cut0=110, cut1=60, q=1, bend=-3))
add("fx-subdrop", "Sub drop", "bass fall drop trap long", 4, drum(26, 1, release=4, drop=30, drop_time=1.4, click=0, attack=.02, second=.08, curve=-2))
add("fx-reverse", "Reverse cymbal", "swell transition", 2, L("*drum_cymbal_open", "x", .7, dict(rate=-1)))
add("fx-reverse-long", "Long reverse swell", "swell transition slow", 4, air(amp=.5, attack=3.9, release=.1, curve=-6, cut0=108, cut1=118, q=1, hp=1500, width=1))
add("fx-laser", "Laser", "zap space toy", .5, drum(60, .6, release=.6, drop=36, drop_time=.22, click=0, second=.3, tri=.5))
add("fx-tape-stop", "Tape rewind", "vinyl rewind dj", 2, smp("vinyl_rewind"))
add("fx-backspin", "Backspin", "vinyl dj spin", 1, smp("vinyl_backspin"))
add("fx-scratch", "Scratch", "vinyl dj hiphop", .5, smp("vinyl_scratch"))
add("fx-cineboom", "Cinema boom", "trailer huge low", 4, smp("misc_cineboom"))
add("fx-dark-woosh", "Dark whoosh", "deep pass by", 4, smp("ambi_dark_woosh"))
add("fx-swoosh", "Soft swoosh", "air pass light", 2, smp("ambi_swoosh"))
add("fx-glass", "Chimes", "glass sparkle falling", 2, smp("elec_chime"))
add("fx-till", "Cash register", "money coins ding", 2, smp("perc_till"))
add("fx-alarm", "Siren", "alarm warning rave", 4, air(amp=.4, attack=.02, sustain=3.6, release=.3, noise=0, saw=.7, sine=.5, cut0=104, cut1=104, sweep=0, gate=2, gate1=2))
add("fx-robot", "Robot talk", "machine digital voice", 1, smp("mehackit_robot3"))
kind("texture")
add("texture-crackle", "Vinyl crackle", "lofi record dust loop", 8, air(m="s", amp=.6, attack=.2, sustain=7.4, release=.4, noise=.02, cut0=100, cut1=100, dust=14, dust_hz=2600, hp=300))
add("texture-hiss", "Tape hiss", "lofi noise soft air", 8, air(m="s", amp=.4, attack=.3, sustain=7.2, release=.5, noise=.5, cut0=112, cut1=112, q=1.2, hp=1500, width=1))
add("texture-rain", "Rain", "nature weather calm", 8, air(m="s", amp=.5, attack=1, sustain=6, release=1, noise=.25, cut0=108, cut1=108, q=1.2, dust=160, dust_hz=4500, hp=500, width=1))
add("texture-wind", "Wind", "nature weather cold moving", 8, air(m="s", amp=.6, attack=1.5, sustain=5, release=1.5, noise=1, cut0=74, cut1=80, q=.25, wander=14, width=.6))
add("texture-sea", "Sea", "nature waves slow calm", 8, air(m="s", amp=.6, attack=3, sustain=2, release=3, curve=-1, noise=1, cut0=80, cut1=94, q=1.2, wander=5, width=1))
add("texture-drone", "Low drone", "dark deep film held", 8, air(m="s", amp=.5, attack=1.5, sustain=5, release=1.5, noise=.1, saw=.8, sine=.6, cut0=60, cut1=70, wander=6, hp=30, dn=-24))
add("texture-space", "Space drone", "sci-fi evolving wide", 8, air(m="s", amp=.4, attack=2, sustain=4, release=2, noise=.3, saw=.4, sine=.4, cut0=80, cut1=100, q=.2, wander=12, width=1, dn=-12))
add("texture-lunar", "Lunar air", "space radio strange", 8, smp("ambi_lunar_land"))
add("texture-ambience", "Dark ambience", "drone evolving cinematic", 4, L("dark_ambience", "s", 1, dict(attack=.8, sustain=2, release=1.2, cutoff=100)))
add("texture-hum", "Haunted hum", "eerie dark ghost", 8, smp("ambi_haunted_hum"))
add("texture-sauna", "Steam", "hiss water hot", 8, smp("ambi_sauna"))
kind("loop")
add("loop-tabla", "Tabla loop", "indian percussion groove", 16, smp("loop_tabla"), beats=16)
add("loop-perc", "Hand percussion loop", "groove drums", 4, smp("loop_perc1"), beats=4)
add("loop-industrial", "Industrial loop", "machine drums hard", 2, smp("loop_industrial"), beats=2)
add("loop-mika", "Deep house loop", "chords beat warm", 16, smp("loop_mika"), beats=16)
add("loop-breakbeat", "Heavy break", "drum break hiphop", 4, smp("loop_breakbeat"), beats=4)

def inst(name): return "*real_" + name.replace("-", "_")
def real(name, length=1, attack=.002, release=.12, amp=1.0, **a): return L(inst(name), "s", amp, dict(attack=attack * 2, sustain=round(max(length - attack * 2, 0), 4), release=release * 2, **a))   # attack and release in seconds; it rings on after the end of the note
def drum(name, key, seconds=2.0, **a): return L(inst(name), "x", 1.0, dict(key=key, attack=.0005, sustain=seconds * 2, release=.08, **a))
KIND = ""
for K, rows in {
    "piano": [("grand", "Grand piano", "real acoustic concert classical ballad pop", dict(release=.35)), ("grand-dark", "Dark grand", "real acoustic soft mellow warm cinematic", dict(of="grand", release=.45, cutoff=100)), ("harpsichord", "Real harpsichord", "real baroque plucked old", dict(release=.12))],
    "keys": [("tine", "Real electric piano", "real rhodes tine soul jazz warm rnb", dict(release=.2)), ("clavinet", "Clavinet", "real funk sharp short", dict(release=.05))],
    "organ": [("jazz-organ", "Real jazz organ", "real drawbar gospel soul", dict(release=.06)), ("rock-organ", "Rock organ", "real drawbar rotary 70s", dict(release=.06)), ("church-organ", "Real church organ", "real pipes big sacred", dict(release=.4)), ("accordion", "Accordion", "real folk french reed", dict(attack=.02, release=.12)), ("reed-organ", "Reed organ", "real harmonium folk indie", dict(attack=.03, release=.12))],
    "guitar": [("nylon", "Real nylon guitar", "real acoustic classical spanish warm bossa", dict(release=.25)), ("steel", "Steel-string guitar", "real acoustic folk country pop", dict(release=.25)), ("jazz-guitar", "Jazz guitar", "real electric warm round clean", dict(release=.15)), ("clean-guitar", "Clean electric guitar", "real electric funk indie pop", dict(release=.2)), ("muted-guitar", "Muted guitar", "real electric palm funk short", dict(release=.08)), ("overdrive", "Overdriven guitar", "real electric rock blues dirty", dict(release=.12)), ("distortion", "Real distorted guitar", "real electric rock metal heavy", dict(release=.12)), ("banjo", "Banjo", "real folk bluegrass country", dict(release=.4))],
    "bass": [("upright", "Upright bass", "real acoustic double jazz wood lofi", dict(release=.12, ref=1)), ("finger-bass", "Fingered bass", "real electric pop soul warm round", dict(release=.08)), ("pick-bass", "Real picked bass", "real electric rock punk", dict(release=.08)), ("fretless", "Fretless bass", "real electric smooth jazz", dict(release=.1)), ("slap-bass", "Slap bass", "real electric funk punchy", dict(release=.07)), ("pop-bass", "Popped bass", "real electric funk bright", dict(release=.07))],
    "strings": [("violin", "Violin", "real solo bowed folk", dict(attack=.04, release=.2, vib=14)), ("viola", "Viola", "real solo bowed dark", dict(attack=.05, release=.2, vib=12)), ("cello", "Cello", "real solo bowed warm sad", dict(attack=.05, release=.25, vib=12)), ("contrabass", "Bowed double bass", "real solo low dark", dict(attack=.06, release=.25)), ("strings-fast", "String orchestra", "real ensemble quick lively", dict(attack=.03, release=.4)), ("strings-slow", "Slow string orchestra", "real ensemble soft cinematic warm", dict(attack=.18, release=.8)), ("tremolo", "Tremolo strings", "real ensemble tense cinematic", dict(attack=.05, release=.4)), ("pizzicato", "Pizzicato strings", "real ensemble plucked short playful", dict(release=.5))],
    "pluck": [("harp", "Concert harp", "real orchestra gentle", dict(release=.9)), ("dulcimer", "Dulcimer", "real hammered folk wire", dict(release=.4)), ("sitar", "Real sitar", "real india drone", dict(release=.6)), ("shamisen", "Shamisen", "real japan short dry", dict(release=.25)), ("koto", "Real koto", "real japan zither", dict(release=.4))],
    "bell": [("celesta", "Real celesta", "real music box magic soft", dict(release=.5)), ("glockenspiel", "Real glockenspiel", "real bright orchestra", dict(release=.8)), ("vibraphone", "Real vibraphone", "real jazz mallets soft", dict(release=.6)), ("marimba", "Real marimba", "real wood mallets warm", dict(release=.4)), ("xylophone", "Real xylophone", "real wood mallets bright", dict(release=.4)), ("kalimba", "Real kalimba", "real thumb piano africa", dict(release=.5)), ("steel-drums", "Real steel drums", "real caribbean pan", dict(release=.5))],
    "choir": [("choir", "Real choir, aah", "real voices church big", dict(attack=.06, release=.45)), ("oohs", "Real voices, ooh", "real soft round backing", dict(attack=.05, release=.4))],
    "brass": [("trumpet", "Trumpet", "real solo bright jazz mariachi", dict(attack=.012, release=.12, vib=8)), ("muted-trumpet", "Real muted trumpet", "real solo jazz noir thin", dict(attack=.012, release=.12, vib=8)), ("trombone", "Trombone", "real solo warm big", dict(attack=.015, release=.12)), ("tuba", "Tuba", "real low round march", dict(attack=.015, release=.12)), ("horns", "French horns", "real orchestra warm noble cinematic", dict(attack=.03, release=.25)), ("brass-section", "Brass section", "real funk soul stab big", dict(attack=.008, release=.15))],
    "wind": [("soprano-sax", "Soprano saxophone", "real solo smooth sax", dict(attack=.02, release=.12, vib=8)), ("alto-sax", "Alto saxophone", "real solo soul jazz sax", dict(attack=.02, release=.12, vib=8)), ("tenor-sax", "Tenor saxophone", "real solo warm jazz 80s sax", dict(attack=.02, release=.12, vib=8)), ("baritone-sax", "Baritone saxophone", "real low fat funk sax", dict(attack=.02, release=.12)), ("oboe", "Oboe", "real solo orchestra sad", dict(attack=.02, release=.12, vib=7)), ("english-horn", "English horn", "real solo dark pastoral", dict(attack=.02, release=.12, vib=7)), ("bassoon", "Bassoon", "real low wood comic", dict(attack=.02, release=.12)), ("clarinet", "Clarinet", "real solo wood warm round", dict(attack=.02, release=.1)), ("flute", "Real flute", "real solo airy light", dict(attack=.03, release=.12, vib=8)), ("recorder", "Recorder", "real medieval simple folk", dict(attack=.02, release=.1)), ("pan-flute", "Real pan flute", "real andes breath", dict(attack=.02, release=.15)), ("shakuhachi", "Shakuhachi", "real japan breath bamboo", dict(attack=.02, release=.2)), ("harmonica", "Harmonica", "real blues folk country", dict(attack=.02, release=.12, vib=6))],
}.items():
    kind(K)
    for name, title, tags, o in rows:
        o = dict(o); of = o.pop("of", name); o.pop("ref", 0); add("real-" + name, title, tags, 1, real(of, **o), range=inst(of)[1:])
for K, rows in {
    "kick": [("kit", 36, "Studio kick", "real acoustic pop rock"), ("jazz-kit", 36, "Real jazz kick", "real acoustic soft open"), ("power-kit", 36, "Power kick", "real acoustic rock big"), ("orchestra-kit", 36, "Concert bass drum", "real orchestra deep big cinematic")],
    "snare": [("kit", 38, "Studio snare", "real acoustic pop rock"), ("kit", 40, "Studio snare, tight", "real acoustic dry"), ("jazz-kit", 38, "Jazz snare", "real acoustic soft ghost"), ("power-kit", 38, "Power snare", "real acoustic rock big"), ("brushes", 38, "Brush snare", "real jazz soft lofi"), ("orchestra-kit", 38, "Concert snare", "real orchestra march")],
    "clap": [("hand-percussion", 39, "Real claps", "real hands crowd")], "rim": [("kit", 37, "Studio side stick", "real acoustic ballad")],
    "hat": [("kit", 42, "Studio hi-hat", "real acoustic closed"), ("kit", 44, "Pedal hi-hat", "real acoustic foot soft")], "open hat": [("kit", 46, "Studio open hat", "real acoustic")],
    "tom": [("kit", 41, "Studio floor tom", "real acoustic low"), ("kit", 45, "Studio low tom", "real acoustic"), ("kit", 48, "Studio high tom", "real acoustic")],
    "cymbal": [("kit", 49, "Studio crash", "real acoustic"), ("kit", 57, "Studio crash, second", "real acoustic"), ("kit", 51, "Studio ride", "real acoustic jazz"), ("kit", 53, "Ride bell", "real acoustic ping"), ("kit", 55, "Studio splash", "real acoustic short"), ("orchestra-kit", 59, "Orchestra cymbals", "real big cinematic")],
    "shaker": [("hand-percussion", 54, "Real tambourine", "real pop motown"), ("hand-percussion", 70, "Real maracas", "real latin"), ("hand-percussion", 69, "Real cabasa", "real latin beads")],
    "cowbell": [("hand-percussion", 56, "Real cowbell", "real latin rock"), ("hand-percussion", 67, "High agogo", "real brazil samba"), ("hand-percussion", 68, "Low agogo", "real brazil samba")],
    "perc": [("hand-percussion", 60, "High bongo", "real latin hand"), ("hand-percussion", 61, "Low bongo", "real latin hand"), ("hand-percussion", 62, "Muted conga", "real latin hand"), ("hand-percussion", 63, "Open conga", "real latin hand"), ("hand-percussion", 64, "Real low conga", "real latin hand"), ("hand-percussion", 65, "High timbale", "real latin salsa"), ("hand-percussion", 66, "Low timbale", "real latin salsa"), ("hand-percussion", 73, "Short guiro", "real latin scrape"), ("hand-percussion", 75, "Real claves", "real latin wood"), ("hand-percussion", 76, "Real high wood block", "real wood"), ("hand-percussion", 77, "Real low wood block", "real wood"), ("hand-percussion", 80, "Real muted triangle", "real metal"), ("hand-percussion", 81, "Open triangle", "real metal ring")],
}.items():
    kind(K)
    for name, key, title, tags in rows: add(f"real-{name}-{key}", title, tags, 1, drum(name, key))
# under each recorded kick lies a short sine: microphones in front of a drum take less of the lowest octave than a loudspeaker wants
def under(note, amp, release=.3, **a): return L("studio_boom", "x", amp, dict(release=release, click=0, **a), dn=note - 60)
WEIGHT = {"pop-kick": under(33, 1.1, .32, drop=18, drop_time=.03), "rock-kick": under(31, .4, .3, drop=14, drop_time=.03), "dusty-kick": under(33, .4, .24, drop=12, drop_time=.03)}
# several strengths and takes of each (tools/studio_drums.py): no two hits in a row are the same recording
for K, rows in {
    "kick": [("pop-kick", 36, "Pop kick, live", "pop disco clean tight"), ("rock-kick", 36, "Rock kick, live", "rock punk big boomy"), ("dusty-kick", 36, "Dusty kick, live", "lofi boom bap soul vintage dirty")],
    "snare": [("pop-snare", 38, "Pop snare, live", "pop disco crisp"), ("rock-snare", 38, "Rock snare, live", "rock punk big fat"), ("dusty-snare", 38, "Dusty snare, live", "lofi boom bap soul vintage dirty")],
    "clap": [("hand-claps", 39, "Hand claps, live", "hands crowd folk pop")], "rim": [("pop-stick", 37, "Side stick, live", "ballad pop latin"), ("dusty-stick", 37, "Dusty side stick, live", "lofi soul vintage")],
    "hat": [("pop-hat", 42, "Pop hi-hat, live", "pop disco crisp closed"), ("rock-hat", 42, "Rock hi-hat, live", "rock punk closed loud"), ("dusty-hat", 42, "Dusty hi-hat, live", "lofi boom bap soul closed"), ("pop-foot", 44, "Foot hi-hat, live", "ballad soft pedal")],
    "open hat": [("pop-open", 46, "Pop open hat, live", "pop disco"), ("rock-open", 46, "Rock open hat, live", "rock punk loud"), ("dusty-open", 46, "Dusty open hat, live", "lofi boom bap soul half")],
    "tom": [("rock-tom-high", 48, "Rock high tom, live", "rock punk"), ("rock-tom-low", 45, "Rock low tom, live", "rock punk floor deep")],
    "cymbal": [("rock-crash", 49, "Rock crash, live", "rock punk"), ("pop-ride", 51, "Ride, live", "jazz pop swing")],
    "shaker": [("hand-shaker", 70, "Shaker, live", "egg pop afro soul"), ("hand-tambourine", 54, "Tambourine, live", "pop motown soul")],
    "perc": [("hand-conga", 63, "Conga, live", "latin afro disco"), ("hand-conga-high", 62, "High conga, live", "latin afro disco quinto")],
}.items():
    kind(K)
    for name, key, title, tags in rows: add(f"live-{name}", title, f"real acoustic human takes {tags}", 1, *([] if K != "kick" else [WEIGHT[name]]), drum(name, key))
# the same with something of its own in front
kind("kick"); add("live-deep-kick", "Deep kick, live", "real human takes rnb soul afro warm round sub", 1, under(31, .9, .45, drop=20, drop_time=.045), drum("dusty-kick", 36, cutoff=88))
add("live-lofi-kick", "Tape kick, live", "real human takes lofi dark tape", 1, WEIGHT["dusty-kick"], drum("dusty-kick", 36, cutoff=80)); add("live-stomp", "Stomp, live", "real human takes folk foot floor", 1, under(34, .5, .3, drop=8, drop_time=.03), drum("rock-kick", 36, cutoff=76))
kind("snare"); add("live-lofi-snare", "Tape snare, live", "real human takes lofi dark tape", 1, drum("dusty-snare", 38, cutoff=98))
kind("hat"); add("live-lofi-hat", "Tape hat, live", "real human takes lofi dark tape closed", 1, drum("dusty-hat", 42, cutoff=106))
kind("snare"); add("live-dusty-ghost", "Ghost snare, live", "real human takes soft ghost lofi boom bap soul", 1, drum("dusty-snare", 38, hit=.36))
