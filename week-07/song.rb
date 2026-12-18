# Title: Signed For
# Week: 7
# Genre: liquid drum & bass
# BPM: 172
# Key: F minor
# Meter: 4/4 two-step breakbeat under a half-time vocal (bar = 4 beats)
# Tuning: elec_beep rpitch 5 = E-G-Bb, top of C7 (the last one rpitch 8, top of Eb7); elec_tick rate 1.5/2 = G6/C7
use_bpm 172
use_random_seed 7
use_debug false

# note letters: c d e f g a b = C Db Eb F G Ab Bb in octave oc, capitals an octave up, . = rest
define :nt do |c, oc|
  { "c" => 0, "d" => 1, "e" => 3, "f" => 5, "g" => 7, "a" => 8, "b" => 10 }[c.downcase] + 12 * (c < "a" ? oc + 2 : oc + 1)
end
# a line: ns = note letters, ds = lengths (hex digits, in units of u beats)
define :run do |ns, ds, u, oc, fn|
  ns.size.times do |i|
    b = ds[i].to_i(16) * u
    fn.call(nt(ns[i], oc), b) unless ns[i] == "."
    sleep b
  end
end
# drums: one 16-step row per bar
define :rows do |rs, fn|
  rs.each do |r|
    16.times do |i|
      fn.call(r[i]) unless r[i] == "."
      sleep 0.25
    end
  end
end

# ---- drums: X/x kick, S backbeat (two snares), g ghost, 1-9 build roll, H/h/t hats, r ride
kick = ->(c) { sample :bd_tek, amp: (c == "X" ? 0.85 : 0.7) }
snare = ->(c) {
  if c == "S"
    sample :sn_dolf, amp: 0.5
    sample :drum_snare_hard, amp: 0.45
  elsif c == "g"
    sample :drum_snare_soft, amp: rrand(0.35, 0.5), pan: 0.2
  else
    sample :sn_dolf, amp: c.to_i * 0.055, rate: 1.12, pan: -0.15
  end
}
hat = ->(c) {
  if c == "r"
    sample :drum_cymbal_soft, amp: 0.4, finish: 0.3, release: 0.1, hpf: 100, pan: 0.3
  else
    sample :drum_cymbal_closed, amp: { "H" => 0.5, "h" => 0.32, "t" => 0.18 }[c] * rrand(0.85, 1.1), pan: -0.25
  end
}
define :kit do |kr, sr, hr, rr = nil|
  in_thread { rows kr, kick }
  in_thread { with_fx(:reverb, room: 0.35, mix: 0.12) { rows sr, snare } }
  in_thread { rows hr, hat }
  in_thread { rows rr, hat } if rr
end
# the amen, high-passed under the kit: "a" = whole bar, nil = silent, 16 hex digits = 16th slices (fills)
define :amen do |bars, lv|
  in_thread do
    bars.each do |bar|
      if bar == "a"
        sample :loop_amen, beat_stretch: 4, hpf: 95, amp: lv, pan: 0.15
      elsif bar
        in_thread do
          16.times do |i|
            sample :loop_amen, beat_stretch: 4, slice: bar[i].to_i(16), hpf: 82, amp: lv * 1.4, pan: 0.15 unless bar[i] == "."
            sleep 0.25
          end
        end
      end
      sleep 4
    end
  end
end

# ---- bass: rolling sine sub, doubled an octave up by a low-passed subpulse (lengths in 16ths)
define :low do |lines, lv = 1|
  in_thread do
    lines.each do |l|
      l = [l, "64426442"] if l.is_a?(String)
      run l[0], l[1], 0.25, 1, ->(n, b) {
        synth :beep, note: n, amp: 0.75 * lv, attack: 0.04, sustain: b - 0.16, release: 0.12
        synth :subpulse, note: n + 12, amp: 0.28 * lv, attack: 0.03, sustain: b - 0.15, release: 0.12, cutoff: 72, pulse_width: 0.4, sub_amp: 0.5
      }
    end
  end
end

# ---- chords: slow-attack prophet pads in a long reverb
vo = {
  bm: %i[ab3 db4 f4 c5], fm: %i[ab3 c4 eb4 c5], # verse: Bbm9, Fm7 (the piano adds the 9th)
  aa: %i[bb3 c4 eb4 ab4], b7: %i[bb3 db4 f4 ab4], cm: %i[c4 eb4 g4 bb4], cs: %i[c4 f4 g4 bb4], c7: %i[c4 e4 g4 bb4], # pre
  db: %i[ab3 c4 eb4 f4], f9: %i[ab3 c4 eb4 g4], am: %i[bb3 c4 eb4 g4], eb: %i[bb3 c4 f4 g4] # Dbmaj9 Fm9 Abmaj9 Eb6/9
}
define :pad do |seq, lv, cut, rg = 2|
  in_thread do
    with_fx :reverb, room: 0.9, mix: 0.5 do
      seq.each_with_index do |(c, b), j|
        vo[c].each_with_index do |n, i|
          synth :prophet, note: n, amp: lv, attack: 1.5, sustain: b - 1.5, release: (j == seq.size - 1 ? rg : 2), cutoff: cut, pan: i * 0.3 - 0.45
        end
        sleep b
      end
    end
  end
end
# sparse piano top notes (lengths in 8ths)
define :keys do |ns, ds, wt = 0|
  in_thread do
    with_fx :reverb, room: 0.8, mix: 0.4 do
      sleep wt
      run ns, ds, 0.5, 5, ->(n, b) { synth :piano, note: n, amp: 0.9, vel: 0.45, hard: 0.5, sustain: 0.3, release: 2.5, pan: 0.25 }
    end
  end
end

# ---- vocal guide: one saw per phrase. The pitch glides to each new syllable (portamento) and the level dips
# before it like a consonant; "~" = melisma (glide, no dip). Lengths in 8ths
define :sing do |txt, ns, ds, o|
  puts "VOX: #{txt}"
  syl = txt.split(/[\s-]+/).select { |w| w =~ /[a-z0-9]/i }.flat_map { |w| [1] + [0] * w.count("~") }
  k = -1
  s = nil
  ns.size.times do |i|
    b = ds[i].to_i(16) * 0.5
    if ns[i] == "."
      s = nil
    else
      k += 1
      if s
        control s, note: nt(ns[i], 4), amp: o[:amp]
      else
        len = ((ns[i..-1] =~ /\./) || ns.size - i).times.sum { |j| ds[i + j].to_i(16) * 0.5 }
        s = synth :saw, note: nt(ns[i], 4), amp: o[:amp], attack: 0.07, sustain: len - 0.15, release: o[:rel] || 0.35,
                  cutoff: o[:cut], note_slide: 0.1, amp_slide: 0.07
      end
      if ns[i + 1] && ns[i + 1] != "." && syl[k + 1] == 1
        sleep b - 0.1
        control s, amp: o[:amp] * 0.3
        sleep 0.1
        next
      end
    end
    sleep b
  end
end
define :vox do |lines, o|
  in_thread do
    with_fx :reverb, room: 0.7, mix: 0.22 do
      sleep o[:wait] || 0
      lines.each { |l| sing l[0], l[1], l[2], o.merge(l[3] || {}) }
    end
  end
end

# ---- freewheel ratchet: clicks for b beats, the gap between them moving from g0 to g1 beats
define :ratchet do |b, g0, g1, a0, a1|
  n = (2.0 * b / (g0 + g1)).round
  gs = (0...n).map { |x| g0 * (g1 / g0)**(x / (n - 1.0)) }
  gs.each_with_index do |g, x|
    f = x / (n - 1.0)
    sample :elec_tick, rate: (x.even? ? 2 : 1.5), amp: a0 + (a1 - a0) * f, pan: 0.4 - 0.8 * f
    sleep g * b / gs.sum
  end
end
scan = ->(p = 5, lv = 0.6) { 2.times { sample :elec_beep, rpitch: p, amp: lv, pan: -0.15; sleep 0.5 } } # courier scanner
pass = ->(lv = 0.5) { control sample(:ambi_swoosh, amp: lv, hpf: 62, pan: -0.8, pan_slide: 4), pan: 0.8 } # traffic, L to R
rev = -> { sample :drum_cymbal_soft, rate: -1, amp: 0.5, hpf: 90, pan: 0.2 } # reverse swell
define :rain do |b, a0, a1 = a0|
  in_thread do
    with_fx :hpf, cutoff: 108 do
      w = synth :pnoise, amp: a0, amp_slide: b, attack: 1, sustain: b - 1, release: 2, cutoff: 128
      control w, amp: a1
      sleep b
    end
  end
end
# riser into the drop at beat t: the freewheel spins up, then the scanner's double beep
define :drop do |t|
  in_thread { sleep t - 8; ratchet 7, 0.5, 0.07, 0.1, 0.5 }
  in_thread { sleep t - 8; synth :pnoise, amp: 0.25, attack: 6.5, sustain: 0, release: 0.4, cutoff: 118 }
  in_thread { sleep t - 1; scan.call }
end

z  = "." * 16
ka = "X.........x....."; kb = "X.........x...x."; kx = "X..............."
sa = "....S.......S..."; sb = "....S..g.g..S..g"; sc = "....S..g....S.g."; sf = "....S..g.g..S.gg"
hv = "H.h.H.h.H.h.H.ht"; hc = "HthtHthtHthtHtht"; rc = "r.r.r.r.r.r.r.r."
# bass, one string per two-bar chord (octave 1, capitals octave 2)
vb = [["b.b.b.bC", "73427342"], ["F.F.F.Fa", "73427342"]] # verse, sparse
vr = %w[bbb.bbbC FFF.FFFa] # verse, rolling
cb = %w[DDDaDDEE FFFCFFEE AAAEAAFF EEEbEECC]

# ---- the song: [lyric, notes (octave 4, capitals octave 5), lengths in 8ths]; one note per syllable
v1 = [
  ["Ten to five on Val-en-tine's Day,", "ffa.fbafa.", "2131111231"],
  ["last drop: twelve ros-es, the Half-moon Ca-fé.", "aagagfagef.", "22111121131"],
  ['Small sealed card, and the la-bel says "Rae" -', "ffaffbafC.", "2221121131"],
  ["of all the doors in town, yours, to-day.", ".effagfCaf", "1111213312"],
  ["A year of flat whites I don't e-ven like,", ".fbaaffbafa.", "111112121131"],
  ["just to watch you write my name on a cup.", "efagagCagf.", "11212121131"],
  ['A year of "have a good one", "you too, bye" -', ".fbaafafbaf.", "111111112231"],
  ["and some-bod-y else has spo-ken up.", ".faagaefga.", "11111212231"]
]
v2 = [
  ["Down the bus lane, rain com-ing hard,", "ffaf.bafa.", "2122121131"],
  ["ros-es on my back, I guess at the card:", "aagfa.fagef.", "111121121131"],
  ["some-bod-y dry and fun-ny and smart,", "fffafbafC.", "2113121131"],
  ["some-bod-y who just knew where to start.", "ffefgCagf.", "2112221131"],
  ["At ev-ery red light I'm writ-ing my own:", ".fbaaffbafa.", "111112121131"],
  ['"It\'s on-ly me - flat white, bad hel-met hair.', ".effa.ag.fagf", "1111311111112"],
  ["No-bod-y tells you how love-ly you are,", "bafafaCbab.", "21121121131"],
  ['and some-bod-y should. Some-bod-y should."', ".faagfbbaC.", "11111321131"]
]
prl = ->(l2) {
  [["I could tell you, I could tell you,", ".fgaa.fgab", "2112221122"],
   [l2, ".faabaaCbab.", "111121121131"],
   ["but I hold out the screen and I hold my breath,", "ggCbgbggCbC.", "112112111131"],
   ["and all I get to say is -", "fggbbCC.", "12121324"]]
}
# the hook: a falling third on "Sign here", twice; the title takes it one step higher
ch = [
  ["Sign here, sign here - ros-es from some-bod-y else", "EC.EC.CCbabaf.", "33233221121153"],
  ["I just de-liv-er, wish I'd sent them my-self", "Ca.aCa.ECbagb.", "33113323121152"],
  ["Your name on the la-bel, rain on my sleeves", "CE.CDEC.Cbag.", "1511133242253"],
  ["Signed for, signed for - and then I leave", "EC.FE.bCbg.", "33234323162"]
]
chl = ch[0, 2] + [
  ["Your name, then your num-ber, right un-der-neath", ch[2][1], ch[2][2]],
  ["Signed for, signed for - I did-n't leave~~", "EC.FE.bCbaCE", "332343231224", { rel: 5 }]
]
br = [
  ['"Sign here." You o-pen the card, and you laugh:', "af.faafa.faC.", "2451211421144"],
  ['"They\'re from my mum - it\'s my birth-day to-day.', ".faab.gbCbgb.", "1111461121148"],
  ['No-bod-y else ev-er sends me flow-ers."', "CCba.gaCbaf.", "211442222336"],
  ['I\'m drip-ping on your mat. "Some-bod-y should."', ".faaffeaagf..", "1111112211488"]
]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  rain 32, 0.15, 0.4
  pad [[:bm, 8], [:fm, 8], [:bm, 8], [:fm, 8]], 0.07, 82
  keys ch[0][1] + "EC.EC.", ch[0][2] + "332332" # the hook, hinted an octave up
  in_thread { scan.call(5, 0.5) } # the job lands on the scanner
  in_thread { sleep 9; ratchet 7, 0.12, 0.45, 0.3, 0.1 } # freewheel coasting
  drop 32
  amen [nil, nil, nil, nil, "a", "a", "a", "0123456789ab...."], 0.5
  kit [z, z, z, z, kx, z, kx, z], [z], [z, z, z, z, hv, hv, hv, "H.h.H.h.H.h....."]
  low [[".....b.b.F.F.", "ffff4e2e2e288"]]
  sleep 32
end

# verse 1 holds amen, ghosts and rolling bass back until bar 9; verse 2 (the ride) rolls from the top, with traffic
# passing and the freewheel ticking between pedal strokes
define :verse do |num, lines|
  puts "SECTION: Verse #{num}"
  two = num == 2
  rain 64, (two ? 0.5 : 0.3)
  pad [[:bm, 8], [:fm, 8]] * 4, 0.075, 84
  vox lines, amp: 0.85, cut: 87
  low (two ? vr * 4 : vb * 2 + vr * 2)
  kit [ka, ka, ka, kb] * 4, (two ? [sb, sc, sb, sf] * 4 : [sa, sa, sa, sc] * 2 + [sb, sc, sb, sf] * 2), [hv] * 16
  amen (two ? ["a"] * 15 : [nil] * 8 + ["a"] * 7) + ["0123456789abcdcc"], 0.6
  if two
    keys ".Ca.g.CF.gE.Ca.gC.CF.gaC", "e11e2e11e11e11e11e11c112"
    in_thread { pass.call(0.6); sleep 24; pass.call(0.45); sleep 20; pass.call }
    in_thread { 4.times { sleep 6; ratchet 2, 0.1, 0.3, 0.22, 0.08; sleep 8 } }
  else
    keys ".Ca.g.CF.gaC", "e11e2e11c112", 32
    in_thread { sleep 32; pass.call }
  end
  in_thread { sleep 61.28; rev.call }
  sleep 64
end

# pre-chorus: the kick thins out, chords and bass climb Ab - Bb - C, everything stops for the double beep
define :pre do |num, l2|
  puts "SECTION: Pre-chorus #{num}"
  rain 32, 0.3, 0.5
  pad [[:aa, 8], [:b7, 8], [:cm, 8], [:cs, 4], [:c7, 4]], 0.08, 88
  vox prl[l2], amp: 0.9, cut: 91
  low [["aaaabbbbCCCCCCC.", "a6a6a6a6a6a6a688"]]
  kit [ka, ka, ka, ka, kx, kx, kx, kx], [sa, sc, sa, sc, sa, sc, "1.1.S.2.2.3.S.3.", "4.4.5.5.6677...."],
      [hv] * 6 + [hc, "HthtHthtHtht...."]
  amen [nil, nil, nil, nil, "a", "a"], 0.5
  keys ".E.E.F.F.G.G", "626262626262"
  drop 32
  sleep 32
end

# the hook (16 bars, 22 s): full kit with ride and amen, rolling bass, piano answers in the gaps; one beat of
# silence after "signed for, signed for"; the last chorus resolves to Ab on "leave"
define :chorus do |num, last|
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{last ? ', last' : ''})"
  rain 64, 0.4
  pad [[:db, 8], [:f9, 8], [:aa, 8], [:eb, 8], [:db, 8], [:f9, 8], [:am, 8]] + (last ? [[:eb, 4], [:aa, 4]] : [[:eb, 8]]), 0.095, 92, (last ? 6 : 2)
  vox (last ? chl : ch), amp: 1.0, cut: 98
  low cb + cb[0, 3] + [last ? [".EEba.", "6442f1"] : ".EEbEECC"]
  kit [ka, ka, ka, kb] * 3 + [ka, ka, "..........x.....", kb], [sb, sc, sb, sc, sb, sc, sb, sf] + [sb, sc] * 3 + [sb, "....S..g.g3.S.57"],
      [hc] * 14 + ["....HthtHthtHtht", hc], [rc] * 14 + ["....r.r.r.r.r.r.", rc]
  amen ["a"] * 7 + ["0123456789abcccc"] + ["a"] * 6 + ["....456789abcdef", "01234567cc4c4ccc"], (last ? 0.85 : 0.7)
  keys ".EC.Ea.aCE.Ca.CE.gb..EC.Cbg.EC." + (last ? ".a.C.EA" : "."), "611611c112611611d111e11d111611f" + (last ? "2111112" : "9")
  in_thread { sample :drum_splash_hard, amp: 0.3, hpf: 95, pan: 0.2; pass.call(0.4); sleep 32; sample :drum_splash_hard, amp: 0.22, hpf: 95, pan: -0.2 }
  if last # harmony under the two title motifs and the last word
    in_thread do
      run "Ca.Ca.......Ca.DC.gggeaC", "332332fffff5332334231224", 0.5, 4,
          ->(n, b) { synth :saw, note: n, amp: 0.4, attack: 0.08, sustain: b - 0.2, release: (b == 2 ? 5 : 0.3), cutoff: 92, pan: -0.35 }
    end
  else
    in_thread { sleep 61.28; rev.call }
  end
  sleep 64
end

# bridge: the drums stop, a low-passed reese under the pads; then the freewheel spins up again
define :bridge do
  puts "SECTION: Bridge"
  rain 64, 0.6, 0.8
  pad [[:db, 8], [:db, 8], [:bm, 8], [:eb, 8], [:aa, 8], [:fm, 8], [:db, 8], [:cs, 4], [:c7, 4]], 0.085, 82
  vox br, amp: 0.85, cut: 88
  in_thread do
    [[:db2, 8], [:db2, 8], [:bb1, 8], [:eb2, 8], [:ab1, 8], [:f2, 8], [:db2, 4], [nil, 4], [:c2, 7]].each do |n, b|
      if n
        w = synth :dsaw, note: n, detune: 0.22, amp: 0.5, attack: 0.4, sustain: b - 0.7, release: 0.3, cutoff: 60, cutoff_slide: b
        control w, cutoff: (n == :c2 ? 100 : 68)
      end
      sleep b
    end
  end
  keys "..aCE.fa.bg...Caf", "fd112922d222fc113"
  kit [z] * 4 + [kx, z] * 4 + [z, z, "x...x...x...x...", "x.x.x.x.x.x....."], [z] * 14 + ["1...1...2...2.2.", "3.3.4.4.5566...."],
      [z] * 8 + ["t...t...t...t..."] * 4 + [z, z, "h.h.h.h.h.h.h.h.", "HthtHthtHtht...."]
  amen [nil] * 14 + ["0...4...8...c...", "0.2.4.6.89ab...."], 0.6
  drop 64
  sleep 64
end

# outro: the freewheel coasts to a stop, the scanner confirms, Ab rings out
define :outro do
  puts "SECTION: Outro"
  rain 32, 0.4, 0
  pad [[:db, 8], [:aa, 8], [:db, 8], [:aa, 8]], 0.085, 86, 8
  vox [["Next year I'll send them my-self.", ".CECbaba", "22314228", { rel: 4 }]], amp: 0.9, cut: 92, wait: 16
  low ["DDDaDDEE", "AAAEAAA.", ["D.D.D.", "7342e2"], ["a.", "ff"]], 0.9
  kit [ka, ka, ka, kb, kx, kx], [sb, sc, sb, sf, sa, "....S......g...."], [hv] * 4 + ["H...h...H...h..."] * 2
  amen ["a"] * 4, 0.6
  keys ".EC.EC.Cba..aCEA", "6116118224f31122"
  in_thread { sleep 16; ratchet 13, 0.1, 0.9, 0.35, 0.12 }
  in_thread { sleep 23; scan.call(8, 0.45) }
  sleep 32
end

# ---- arrangement (172 BPM: one bar = 1.395 s)
intro # 0:00 scanner beep, rain, hook hinted on piano, freewheel
verse 1, v1 # 0:11 the last drop of Valentine's Day
pre 1, "it's been a year on the tip of my tongue," # 0:33 climb, ratchet riser, double beep
chorus 1, false # 0:45 TIKTOK HOOK
verse 2, v2 # 1:07 the ride in the rain, the card she would have sent
pre 2, "I've got it all, word for word, in my head," # 1:29
chorus 2, false # 1:40 TIKTOK HOOK
bridge # 2:03 "They're from my mum" ... "Somebody should."
chorus 3, true # 2:25 TIKTOK HOOK, last: her number under her name
outro # 2:47 "Next year I'll send them myself."
