# Title: Seven Hours Ahead
# Week: 11
# Genre: lovers rock
# BPM: 78
# Key: G major
# Meter: 4/4 one-drop, lightly swung 16ths (bar = 4 beats)
# Tuning: toms rpitch'd to G3 / D3 / B2 (a tumbling G triad), kick to G1
use_bpm 78
use_random_seed 1107

# ---- grid: one slot = a 16th; odd slots land 0.03 beat late (the light swing)
define :gp do |p|
  p * 0.25 + (p.odd? ? 0.03 : 0)
end
# one bar or line: ns = notes or chord names (:r = rest), ds = their lengths in slots as base-36
# digits (a = 10, c = 12, g = 16); calls fn.call(note, beats, index)
define :phrase do |ns, ds, fn|
  p = 0
  ns.each_with_index do |n, i|
    d = ds[i].to_i(36)
    b = gp(p + d) - gp(p)
    fn.call(n, b, i) unless n == :r
    sleep b
    p += d
  end
end
# 16-step rows, one string per bar
define :rows do |rs, fn|
  rs.each do |r|
    16.times do |i|
      fn.call(r[i]) unless r[i] == "."
      sleep gp(i + 1) - gp(i)
    end
  end
end
# one bar of chord stabs on the given slots
define :stabs do |c, slots, fn|
  16.times do |i|
    fn.call(c) if slots.include?(i)
    sleep gp(i + 1) - gp(i)
  end
end

# ---- voices
# vocal guide: a triangle with a thin pulse edge; a = level
vox = ->(n, b, a = 1) {
  s = [b - 0.12, 0.1].max
  rel = b > 2.5 ? 1.2 : 0.2
  synth :tri, note: n, amp: 0.5 * a, attack: 0.03, sustain: s, release: rel, cutoff: 120
  synth :pulse, note: n, amp: 0.3 * a, pulse_width: 0.35, attack: 0.04, sustain: s, release: rel, cutoff: 100
}
hum = ->(n, b) {       # last-chorus harmony, a third or sixth under the lead
  synth :tri, note: n, amp: 0.22, attack: 0.04, sustain: [b - 0.12, 0.1].max, release: 0.2, cutoff: 110, pan: 0.3
}
# melodica: a narrow pulse, short like a clock tick
mel = ->(n, b, pan, a) {
  synth :pulse, note: n, amp: 0.6 * a, pulse_width: 0.2, attack: 0.02, sustain: [b - 0.28, 0.1].max, release: 0.12, cutoff: 110, pan: pan
}
# bass: round subpulse (its sub oscillator sits an octave under the written note)
bass = ->(n, b, a) {
  synth :subpulse, note: n, amp: 1.5 * a, attack: 0.01, sustain: [b - 0.14, 0.06].max, release: 0.1, cutoff: 82, sub_amp: 1.5
}
# chords: skank voicings (pluck, top notes B4-C5) and the organ's left-hand dyads
chd = { g: %i[d4 fs4 b4], c: %i[e4 g4 b4], em: %i[d4 g4 b4], am: %i[e4 g4 c5], ds: %i[g4 a4 c5],
        a2: %i[c4 e4 g4], bm: %i[d4 fs4 a4] }
bub = { g: %i[b3 d4], c: %i[c4 e4], em: %i[e4 g4], am: %i[c4 e4], ds: %i[a3 d4], a2: %i[a3 c4], bm: %i[b3 d4] }
skank = ->(c) { chd[c].each { |n| synth :pluck, note: n, amp: 1.2 * rrand(0.88, 1.05), coef: 0.1, sustain: 0.08, release: 0.12, pan: 0.25 } }
bubble = ->(c) { bub[c].each { |n| synth :tri, note: n, amp: 0.11, attack: 0.005, sustain: 0.07, release: 0.06, cutoff: 100, pan: -0.3 } }
# drums
drop = -> { sample :bd_fat, amp: 2.8, rpitch: -1.41 }
rim  = ->(a) { sample :sn_dub, amp: a, rate: 1.2, finish: 0.6, hpf: 72 }
drum = ->(c) {
  case c
  when "X" then drop.call; rim.call(0.8)             # the one-drop: kick and rimshot together on three
  when "T" then drop.call                            # ... with the rim thrown into a dub echo
    with_fx(:echo, phase: 0.75, decay: 3, mix: 0.5) { rim.call(0.8) }
  when "r" then rim.call(0.35)
  when "1" then sample :drum_tom_hi_soft, rpitch: 4.24, amp: 1.5, pan: -0.3
  when "2" then sample :drum_tom_mid_soft, rpitch: 3.24, amp: 1.4
  when "3" then sample :drum_tom_lo_soft, rpitch: 5.18, amp: 1.4, pan: 0.3
  end
}
hat = ->(c) {
  case c
  when "h" then sample :drum_cymbal_closed, amp: 0.9 * rrand(0.85, 1.1), pan: -0.2
  when "H" then sample :drum_cymbal_closed, amp: 1.4 * rrand(0.9, 1.1), pan: -0.2
  when "g" then sample :drum_cymbal_closed, amp: 0.5 * rrand(0.8, 1.1), rate: 1.1, pan: -0.2
  when "o" then sample :drum_cymbal_open, amp: 0.9, finish: 0.22, release: 0.05, pan: -0.2
  when "c" then sample :drum_cymbal_open, amp: 0.8, pan: -0.2
  when "w" then sample :elec_wood, rate: 4, amp: 1.5, pan: 0.3      # the pendulum: tick on two ...
  when "W" then sample :elec_wood, rate: 3, amp: 1.5, pan: 0.3      # ... tock on four
  end
}

# ---- layers (each starts its own threads)
define :kit do |dr, hats|
  in_thread { rows dr, drum }
  in_thread { rows hats, hat }
  in_thread { with_fx(:hpf, cutoff: 67) { rows ["....w.......W..."] * dr.size, hat } }
end
define :low do |bars, a|
  in_thread { bars.each { |ns, ds| phrase ns, ds, ->(n, b, _) { bass.call(n, b, a) } } }
end
# off-beat skank; an entry is a chord name or [name, slots]
define :chop do |chords, a|
  in_thread do
    with_fx :reverb, room: 0.4, mix: 0.15, amp: a do
      chords.each { |c, sl| stabs c, sl || [2, 6, 10, 14], skank }
    end
  end
end
# organ bubble on the swung 16ths either side of the skank (nil = a bar out)
define :bubbles do |chords, a|
  in_thread do
    with_fx :tremolo, phase: 0.2, depth: 0.5, amp: a do
      chords.each { |c, sl| c ? stabs(c, sl || [1, 3, 5, 7, 9, 11, 13, 15], bubble) : sleep(4) }
    end
  end
end
# the organ holding soft chords, one per bar
define :pad do |chords|
  in_thread do
    with_fx :tremolo, phase: 0.2, depth: 0.5 do
      chords.each do |c|
        chd[c].each { |n| synth :tri, note: n, amp: 0.07, attack: 1, sustain: 2, release: 1, cutoff: 95, pan: -0.3 }
        sleep 4
      end
    end
  end
end
# the two clocks: melodica ticks on the left, answered seven 16ths later on the right by their own
# ping-pong echo. both = true switches the echo off and plays both sides together.
define :clocks do |bars, both = false|
  in_thread do
    with_fx :reverb, room: 0.5, mix: 0.2 do
      if both
        bars.each { |ns, ds| phrase ns, ds, ->(n, b, _) { mel.call(n, b, -0.6, 0.8); mel.call(n, b, 0.6, 0.8) } }
      else
        with_fx :ping_pong, phase: 1.75, max_phase: 2, feedback: 0.25, mix: 0.5, pan_start: 0.8 do
          bars.each { |ns, ds| phrase ns, ds, ->(n, b, _) { mel.call(n, b, -0.5, 1) } }
        end
      end
    end
  end
end
# one sung line. o[:throw]: its last note goes into the clocks' echo; o[:harm]: a harmony line
define :sing do |txt, ns, ds, o|
  puts "VOX: #{txt}"
  last = ns.rindex { |n| n != :r }
  phrase ns, ds, ->(n, b, i) {
    if o[:throw] && i == last
      with_fx(:ping_pong, phase: 1.75, max_phase: 2, feedback: 0.25, mix: 0.35, pan_start: 0.8) { vox.call(n, b, o[:amp]) }
    else
      vox.call(n, b, o[:amp])
    end
    h = o[:harm] && o[:harm][i]
    hum.call(h, b) if h && h != :r
  }
end
define :voice do |lines, o|
  in_thread do
    with_fx :reverb, room: 0.6, mix: 0.2 do
      with_fx :echo, phase: 0.75, decay: 1.5, mix: (o[:echo] || 0.12) do
        lines.each_with_index { |l, i| sing l[0], l[1], l[2], o.merge(harm: o[:harms] && o[:harms][i]) }
      end
    end
  end
end
swell = ->(beats) { in_thread { sleep beats - 2.34; sample :drum_cymbal_open, rate: -1, amp: 0.6, pan: 0.2 } }   # reverse cymbal

# ---- patterns
z   = "." * 16
one = "........X......."      # nothing on the one, the drop on three
gho = "........X......r"
thr = "........T......."
hv  = "h.H.h.Hgh.H.h.H."      # hats: off-beats lean with the skank, a swung ghost before the drop
hvo = "h.H.h.Hgh.H.h.o."
hc  = "hgHgh.HghgHgh.Hg"      # chorus shuffle
hco = "hgHgh.HghgHgh.o."
none = [[:r], "g"]
tk = ->(a, b, at) {           # a two-note tick figure starting on slot `at`
  ns = [a, b]
  ds = "22"
  (ns = [:r] + ns; ds = at.to_s(36) + ds) if at > 0
  (ns += [:r]; ds += (12 - at).to_s(36)) if at < 12
  [ns, ds]
}
tk4 = ->(a, b) { [[a, b, a, b, :r], "22228"] }
# bass riffs, one bar each: root on one, pickup on the "and" of two, then up the chord through the drop
bG  = [%i[g2 r g2 b2 d3 r b2], "4222312"]
bG2 = [%i[g2 r g2 a2 b2 d3 r b2], "42211312"]
bC  = [%i[c3 r c3 e3 d3 r a2], "4222312"]
bCt = [%i[c3 r c3 e3 d3 c3 b2], "4222222"]
pA  = [%i[a2 r a2 c3 e3 c3], "622222"]
pB  = [%i[b2 r b2 d3 fs3 d3], "622222"]
pC  = [%i[c3 r c3 e3 g3 e3], "622222"]
pD  = [%i[d3 r d3 d3 r], "62224"]
cE  = [%i[e2 r e2 g2 b2 r g2], "4222312"]
cA  = [%i[a2 r a2 c3 e3 r d3], "4222312"]
cC  = [%i[c3 r c3 e3 g3 r e3], "4222312"]
cD  = [%i[d3 r d3 a2 c3 r d2], "4222312"]
cDt = [%i[d3 r d3 a2 c3 r a2], "4222312"]

# ---- the vocal guide: [lyric line, its notes, their lengths]; one note per syllable
va  = %i[d4 fs4 a4 r a4 b4 a4 g4 e4 g4 r]
vb  = %i[d4 fs4 a4 r a4 b4 a4 g4 e4 d4 r]
vc  = %i[b4 b4 d5 b4 r a4 b4 g4 a4 b4 r]
ra  = "22422222248"            # three syllables, the drop, six more
rb  = "22224222248"            # four syllables, the drop, five more
v1 = [
  ["Six a-m, my cof-fee's on the stove", va, ra],
  ["Mon-day night back home, your tea's gone cold", vb, ra],
  ["Text you morn-ing, you text back good-night", vc, rb],
  ["Fun-ny thing is, both of us are right", %i[b4 a4 g4 e4 r d4 e4 g4 a4 g4 r], rb]
]
v2 = [
  ["Three months in, you still ask what it's like", va, ra],
  ["Live at six, your wea-ther girl's on-line", vb, ra],
  ["Tues-day's sun-ny, trains are all on time", vc, rb],
  ["Safe to wake up to, so close your eyes", %i[b4 a4 g4 e4 d4 r e4 g4 a4 g4 r], rb]
]
pre_a = [%i[e4 r a4 g4 a4 g4 a4 b4 a4 b4 r], "22222221164"]
pre_b = ["I woke up in Tues-day, let me tell you what I see",
         %i[a4 b4 b4 a4 b4 g4 r g4 a4 b4 a4 b4 c5 d5 r], "221122211222288"]
p1 = [["You're still in Mon-day, brush-ing your teeth"] + pre_a, pre_b]
p2 = [["You're still in Mon-day, fall-ing a-sleep"] + pre_a, pre_b]
# the hook: the clock motif (D-B, D-B) sung in 8ths, then a leap to E5 on "ahead", held over the drop
hk1 = %i[d5 b4 d5 b4 e5 d5 c5 r]
hk4 = %i[d5 b4 d5 b4 e5 d5 b4 a4 r g4 r]
ch = [
  ["Sev-en hours a-head of you", hk1, "22226268"],
  ["I've seen to-mor-row, it's good news", %i[c5 e5 b4 e5 b4 r a4 b4 d5 r], "222222246a"],
  ["Sun came up and I still do", hk1, "2222626a"],
  ["Sev-en hours a-head, and it's still you", hk4, "22224226262"]
]
ch3 = [
  ["Ze-ro hours a-head of you", hk1, "22226268"],
  ["To-mor-row's here, it's still good news", %i[c5 e5 b4 e5 r g4 a4 b4 d5 r], "222422226a"],
  ["Sun came up and I still do", hk1, "2222626a"],
  ["Ze-ro hours a-head, and it's still you", hk4, "22224226262"]
]
ch3h = [%i[b4 g4 b4 g4 g4 b4 a4 r], %i[a4 g4 g4 g4 r e4 e4 g4 a4 r], %i[b4 g4 b4 g4 g4 b4 a4 r],
        %i[b4 g4 b4 g4 g4 b4 g4 e4 r d4 r]]
br = [
  ["You board at noon, you fly in-to the night", %i[r d4 g4 a4 b4 r a4 a4 a4 b4 a4 fs4 r], "2222422421162"],
  ["You land at six and wind your watch to mine", %i[r g4 b4 b4 d5 r b4 d5 b4 d5 a4 b4 r], "2222422421162"],
  ["You gave up sev-en hours of your life", %i[r b4 e5 d5 e5 d5 e5 r d5 b4 d5 r], "222222442262"],
  ["To wake up in my day", %i[r a4 c5 b4 c5 d5 e5 r], "62222288"]
]
out = [["Two phones on one ta-ble, same time", %i[r d4 a4 fs4 b4 a4 g4 r d5 b4 r], "2222422c4c4"]]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  clocks [tk[:d5, :b4, 0], tk[:b4, :g4, 0]]
  in_thread { with_fx(:hpf, cutoff: 67) { rows ["....w.......W..."] * 2, hat } }
  in_thread { rows [z, "........1.112.23"], drum }
  in_thread { rows [z, "........h.H.h.o."], hat }
  pad [:g, :c]
  low [[%i[g2 r], "c4"], [%i[c3 r a2], "862"]], 0.8
  sleep 8
end

# verse: G - C vamp, a line every two bars, the clocks answer on the drop of every second bar
define :verse do |num, lines, dr, bars, bubs|
  puts "SECTION: Verse #{num}"
  kit dr, [hv, hv, hv, hvo, hv, hv, hv, "h.H.h.Hgh.H....."]
  low bars, 0.8
  chop [:g, :c] * 4, 0.85
  bubbles bubs, 0.8
  clocks [none, tk[:d5, :b4, 8], none, tk[:b4, :g4, 8], none, tk[:d5, :b4, 8], none, tk[:e5, :d5, 8]]
  voice lines, amp: 0.9
  sleep 32
end

# pre-chorus: the bass climbs A - B - C - D, the band cuts out under the tom fill
define :pre do |num, lines|
  puts "SECTION: Pre-Chorus #{num}"
  kit [one, one, one, "........X.1.1223"], ["hgH.hgH.hgH.hgH."] * 3 + ["hgH.hgH.h......."]
  low [pA, pB, pC, pD], 0.9
  chop [:a2, :bm, :c, [:ds, [2, 6]]], 0.95
  bubbles [:a2, :bm, :c, [:ds, [1, 3, 5, 7]]], 1
  swell.call(16)
  voice lines, amp: 1
  sleep 16
end

# the hook (8 bars, 24.6 s). big = the last one: no echo, the clocks tick with the voice
define :chorus do |num, lines, dr, big = false|
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{big ? ', zero hours' : ''})"
  kit dr, ["c" + hc[1..-1], hc, hc, hco, hc, hc, hc, "hgHgh.Hgh.H....."]
  low [cE, cA, cC, cD, cE, cA, cC, cDt], (big ? 1.05 : 1)
  chop %i[em am c ds] * 2, (big ? 1.2 : 1.1)
  bubbles %i[em am c ds] * 2, 1.1
  if big
    a = tk4[:d5, :b4]
    clocks [a, none, tk4[:e5, :b4], tk[:d5, :a4, 12], a, tk[:e5, :c5, 12], a, none], true
    voice lines, amp: 1.15, harms: ch3h
  else
    clocks [none, none, none, tk[:d5, :a4, 12], none, tk[:e5, :c5, 12], none, none]
    voice lines, amp: 1.1, throw: true
  end
  sleep 32
end

# bridge: a dub drop over a bass that falls seven steps, G down to A, while the second clock
# closes in on the first: seven 16ths late, six, five ... one, then together
define :bridge do |lines|
  puts "SECTION: Bridge"
  kit [one, thr, one, thr, one, gho, one, "........X.112233"],
      ["......H.......H."] * 4 + [hv, hv, hvo, "h.H.h.H........."]
  low [[%i[g3 r], "c4"], [%i[fs3 r], "c4"], [%i[e3 r], "c4"], [%i[d3 r], "c4"],
       [%i[c3 r c3 r], "6226"], [%i[b2 r b2 r], "6226"], [%i[a2 r a2 r], "6226"], [%i[d3 r d3 r], "6226"]], 0.9
  chop [[:em, [6, 14]], [:bm, [6, 14]], [:em, [6, 14]], [:em, [6, 14]], :c, :em, :am, [:ds, [2, 6]]], 0.9
  bubbles [nil, nil, nil, nil, :c, :em, :am, [:ds, [1, 3, 5, 7]]], 0.9
  pad [:em, :bm, :em, :em]
  ticks = [%i[d5 b4], %i[d5 a4], %i[d5 b4], %i[d5 b4], %i[e5 b4], %i[d5 b4], %i[e5 c5], %i[d5 a4]]
  in_thread do
    with_fx :reverb, room: 0.5, mix: 0.2 do
      7.times do |i|
        with_fx :ping_pong, phase: (7 - i) * 0.25, max_phase: 2, feedback: 0.2, mix: 0.6, pan_start: 0.8 do
          phrase ticks[i] + [:r], "22c", ->(n, b, _) { mel.call(n, b, -0.5, 1) }
        end
      end
      phrase ticks[7] + [:r], "22c", ->(n, b, _) { mel.call(n, b, -0.6, 0.8); mel.call(n, b, 0.6, 0.8) }
    end
  end
  swell.call(32)
  voice lines, amp: 1, echo: 0.3
  sleep 32
end

define :outro do |lines|
  puts "SECTION: Outro"
  kit [one, "........X....1.3"], [hv, "h.H.h.Hgh.H.h..."]
  low [bG, [%i[c3 r c3 e3 d3 r], "422224"]], 0.9
  chop [:g, :c], 0.9
  bubbles [:g, :c], 0.9
  clocks [tk[:d5, :b4, 0], [%i[r d5], "c4"], [%i[b4 r], "c4"]], true     # "same time": voice and both clocks together
  voice lines, amp: 1
  sleep 8
  # the last chord: everything lands on the one and rings
  drop.call
  hat.call("c")
  synth :subpulse, note: :g2, amp: 1.3, attack: 0.01, sustain: 2.5, release: 1.5, cutoff: 82, sub_amp: 1.5
  with_fx :reverb, room: 0.7, mix: 0.3 do
    %i[d4 fs4 a4 b4].each { |n| synth :pluck, note: n, amp: 1.1, coef: 0.1, sustain: 2, release: 2, pan: 0.25 }
    with_fx :tremolo, phase: 0.2, depth: 0.5 do
      %i[b3 d4 fs4].each { |n| synth :tri, note: n, amp: 0.1, attack: 0.02, sustain: 2.5, release: 1.5, cutoff: 95, pan: -0.3 }
      sleep 4
    end
  end
end

# ---- arrangement (78 BPM: one bar = 3.08 s)
intro                                                                        # 0:00  two clocks: melodica ticks, the echo answers late; toms tumble in
verse 1, v1, [one, one, one, thr, one, one, one, "........X...1.23"],
      [bG, bC] * 3 + [bG, bCt], [nil] * 4 + [:g, :c] * 2                     # 0:06  her six a.m., his Monday night
pre 1, p1                                                                    # 0:31  the climb into tomorrow
chorus 1, ch, [one, one, one, gho, one, one, one, "........X...1223"]        # 0:43  TIKTOK HOOK
verse 2, v2, [one, gho, one, thr, one, gho, one, "........X...1.23"],
      [bG2, bC, bG, bC, bG2, bC, bG, bCt], [:g, :c] * 4                      # 1:08  the weather girl goes live
pre 2, p2                                                                    # 1:32
chorus 2, ch, [one, one, one, gho, one, one, one, thr]                       # 1:45  TIKTOK HOOK
bridge br                                                                    # 2:09  the flight: the echo closes in, a 16th per bar
chorus 3, ch3, [one, gho, one, gho, one, gho, one, "........X...12.3"], true # 2:34  TIKTOK HOOK: zero hours, the clocks tick together
outro out                                                                    # 2:58  two phones, one table; the last chord rings
