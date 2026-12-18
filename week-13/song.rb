# Title: The Sound of Your Keys
# Week: 13
# Genre: jangle pop
# BPM: 174
# Key: D major
# Meter: 4/4 straight, fast two-beat (bar = 4 beats)
use_bpm 174
use_random_seed 13

# Tunes are rows of 8th-note steps: a letter starts a note, "." holds it, "-" rests.
# d e f g a b c D E F G = D4 E4 F#4 G4 A4 B4 C#5 D5 E5 F#5 G5 (whistle: an octave up, bass: two down).
# Sung lines are [lyric, row], one letter per syllable, logged as "VOX: ..." while they play.
# Drum rows are 16th steps, one string per bar.
nm = "defgabcDEFG".chars.zip([62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79]).to_h
define :tune do |s, tr, fn|
  i = 0
  while i < s.size
    j = i + 1
    j += 1 while s[j] == "."
    fn.call(nm[s[i]] + tr, (j - i) * 0.5) if nm[s[i]]
    sleep((j - i) * 0.5)
    i = j
  end
end
define :rows do |rs, fn|
  rs.each { |r| 16.times { |i| fn.call(r[i]) unless r[i] == "."; sleep 0.25 } }
end
# ear candy: [[beat, lambda], ...] in time order
define :candy do |evs|
  in_thread do
    t = 0
    evs.each { |b, f| sleep b - t; t = b; f.call }
  end
end

# ---- voices
# vocal guide: bright pulse + tri, centred; the choruses add a soft low octave
lead = ->(n, b, big) {
  s = [b * 0.85 - 0.12, 0.15].max
  synth :pulse, note: n, amp: 0.5, pulse_width: 0.2, cutoff: 118, attack: 0.02, sustain: s, release: 0.2
  synth :tri, note: n, amp: 0.25, attack: 0.02, sustain: s, release: 0.25
  synth :tri, note: n - 12, amp: 0.22, attack: 0.03, sustain: s, release: 0.2 if big
}
harm = ->(n, b) { synth :tri, note: n, amp: 0.3, attack: 0.03, sustain: b * 0.85 - 0.1, release: 0.25, pan: 0.35 }
# whistle: a sine; long notes get vibrato
wh = ->(n, b, a) {
  if b > 1
    synth :mod_sine, note: n - 0.1, mod_range: 0.2, mod_phase: 0.5, mod_wave: 3, cutoff: 125,
          amp: 0.24 * a, attack: 0.05, sustain: b - 0.4, release: 0.3
  else
    synth :beep, note: n, amp: 0.24 * a, attack: 0.03, sustain: b * 0.6, release: 0.15
  end
}
# jangle guitar: a bright pluck; tw adds the octave string of a twelve-string
jang = ->(n, a, pan, tw) {
  synth :pluck, note: n, amp: a, coef: 0.05, release: 2.4, pan: pan
  synth :pluck, note: n + 12, amp: a * tw, coef: 0.1, release: 1.6, pan: pan if tw > 0
}
kick = ->(c) { sample :drum_bass_hard, rpitch: 1.68, amp: (c == "X" ? 1.5 : 1) }  # tuned to D2
snare = ->(c) {  # g = the gallop's da-da, S = its DUM
  if c == "g" then sample :drum_snare_soft, rate: 1.1, amp: rrand(0.9, 1.2)
  else sample :drum_snare_soft, amp: (c == "S" ? 2.6 : 1.7) end
}
hat = ->(c) { sample :drum_cymbal_pedal, amp: (c == "H" ? 1.3 : 0.9) * rrand(0.85, 1.1), pan: 0.3 }
tamb = ->(c) {  # tambourine: clipped-noise bursts; A = backbeat with triangle (tuned to A8)
  synth :cnoise, amp: (c == "t" ? 0.4 : 0.7) * rrand(0.8, 1.1), attack: 0.005, release: (c == "t" ? 0.1 : 0.2), cutoff: 130, pan: -0.3
  sample :elec_triangle, rpitch: 0.51, amp: 0.4, pan: -0.3 if c == "A"
}
paw = ->(c) { sample :elec_wood, rate: rrand(3, 4), amp: rrand(1, 1.5), pan: rrand(-0.5, 0.5) }
thump = ->(a) { sample :drum_tom_lo_soft, rpitch: 0.18, amp: a }  # tail on the floor (F#2)
crash = -> { sample :drum_splash_soft, amp: 1.5, pan: -0.2 }
door = -> { sample :perc_door, amp: 0.9 }
bell = -> {  # the postman's ding-dong: a falling major third
  synth :dull_bell, note: :fs5, amp: 0.5, release: 2.5
  time_warp(2) { synth :dull_bell, note: :d5, amp: 0.5, release: 3.5 }
}
squeak = -> {  # squeaky toy
  [93, 98, 93].each_with_index { |n, i| time_warp(i * 0.25) { synth :chiplead, note: n, width: 1, amp: 0.15, sustain: 0.1, release: 0.1, pan: 0.4 } }
}
sigh = -> { synth :noise, amp: 0.25, attack: 0.3, sustain: 0.5, release: 3, cutoff: 105, pan: -0.4 }  # bus brakes
latch = -> { [2, -3].each_with_index { |x, i| time_warp(i * 0.5) { sample :elec_tick, rpitch: x, amp: 0.6, pan: 0.4 } } }
stair = -> { sample :elec_wood, rate: 0.7, amp: 1.6, pan: 0.3 }
# the keys: a chime, triangle pings up the pentatonic and a scatter of high bells
define :jingle do |amp, n|
  in_thread do
    sample :elec_chime, rate: 1.4, amp: 0.6 * amp, pan: 0.2
    n.times do
      sample :elec_triangle, rpitch: [0.51, 2.51, 5.51, -2.49].choose, amp: rrand(0.25, 0.45) * amp, pan: rrand(-0.5, 0.5)
      synth :pretty_bell, note: (scale :d7, :major_pentatonic).choose, amp: rrand(0.2, 0.4) * amp, release: 0.6, pan: rrand(-0.5, 0.5)
      sleep [0.25, 0.25, 0.5].choose
    end
  end
end

# ---- chords: jangle voicings from D4 up (the tri bass owns everything below)
vo = { d: %i[d4 fs4 a4 d5], dM: %i[d4 fs4 a4 cs5], d6: %i[d4 fs4 a4 b4], g: %i[d4 g4 b4 d5],
       a: %i[e4 a4 cs5 e5], a7: %i[e4 g4 a4 cs5], bm: %i[d4 fs4 b4 d5], em: %i[e4 g4 b4 e5] }
vp = %i[d dM d6 dM g a d a7]  # verse: the top string ticks D - C# - B - C# like a clock
pc = %i[em em g g a a a7 a7]  # pre-chorus: the bass climbs E - G - A
cp = %i[d d g a bm g a d]  # chorus (bar 2 is D/F#: the bass moves)
bp = %i[g g d d em em a a g g a a bm bm a a]  # bridge (bars 3-4 are D/F#)

# ---- layers (each starts its own threads)
define :kit do |k, s, h, t|
  in_thread { rows k, kick }
  in_thread { with_fx(:reverb, room: 0.4, mix: 0.2) { rows s, snare } }
  in_thread { rows h, hat } if h
  in_thread { with_fx(:hpf, cutoff: 114) { rows t, tamb } } if t
end
# guitar: a chord per bar; pats = 8-step rows, cycled: 0-3 = one string, S = down-strum, u = up-chip
define :gtr do |bars, pats, pan, amp, tw|
  in_thread do
    with_fx :flanger, phase: 8, depth: 2, feedback: 0.2, mix: 0.3 do
      bars.each_with_index do |c, i|
        v = vo[c].map { |n| note(n) }
        pats[i % pats.size].each_char do |ch|
          if ch == "S" then v.each_with_index { |n, j| time_warp(j * 0.04) { jang.call(n, amp * 0.55, pan, tw) } }
          elsif ch == "u" then [3, 2].each_with_index { |x, j| time_warp(j * 0.04) { jang.call(v[x], amp * 0.5, pan, tw) } }
          elsif ch != "." then jang.call(v[ch.to_i], amp, pan, tw)
          end
          sleep 0.5
        end
      end
    end
  end
end
define :low do |bars, amp|
  in_thread { tune bars.join, -24, ->(n, b) { synth :tri, note: n, amp: amp, attack: 0.01, sustain: b * 0.7, release: b * 0.2 + 0.05 } }
end
define :whistle do |s, amp|
  in_thread do
    with_fx :reverb, room: 0.7, mix: 0.3 do
      with_fx(:echo, phase: 0.75, decay: 1.5, mix: 0.18) { tune s, 12, ->(n, b) { wh.call(n, b, amp) } }
    end
  end
end
define :sing do |lines, big|
  in_thread do
    with_fx :reverb, room: 0.5, mix: 0.16 do
      lines.each do |txt, s|
        puts "VOX: #{txt}"
        tune s, 0, ->(n, b) { lead.call(n, b, big) }
      end
    end
  end
end

# ---- drum rows
z = "." * 16
z8 = "." * 8
k1 = "x.......x......."; k2 = "x.......x.....x."; k3 = "x.....x.x......."; k4 = "x...x...x...x..."
kc = ["X.......X.....x.", "X.....x.X......."]  # chorus kick: 1 and 3 with skips
s1 = "....s.......s..."  # verse backbeat
sg = "..ggS.....ggS..."  # chorus gallop: da-da-DUM
f1 = "....s.......s.ss"; f2 = "....s...s.s.ssss"; f3 = "..ggS...s.ssssss"
hv = "h.h.H.h.h.h.H.h."  # pedal-hat ride
tb = "....t.......t..."; t8 = "t.t.T.t.t.t.T.t."; tc = "ttttAtttttttAttt"

# ---- bass, a row per bar: two-beat in the verses, walking 8ths in the choruses
vb = %w[d..da..a d..da..f d..db..a d..da.ef g..gD..b a..ae..e d..da..f a..aegac]
vw = %w[ddfaDafa ddfacafa ddfabafa ddfacaef ggbDbgfg aacEagfe ddaDfadd a.------]
pb = %w[eeeEeebe eeeEeeff gggDggbg gggDgbgg aaaEaaEa aaaEaacE aaaEaaEa a.------]
cb = %w[ddaDdade ffDafdef ggbDgdfg aaEcaeaa bbfbDbaf ggbgDbgg aacEagfe ddfaDcba]
bb = %w[g....... g...D... f....... f...a... e....... e...b... a....... --------
        gggggggg ggggggDg aaaaaaaa aaaaaaEa bbbbbbbb bbbbbbfb aaaaaaaa aaaaa---]

# ---- the whistle hook: phrase A calls ("fwee-FWEET") and skips, phrase B is the title line
wa = "aD.F.ED.b.a.....bD.G.FE.c.E....."
wb = "D..ba.bcD.....D.E..ca.bcD...aD.."
r = ->(n) { "-" * n }
wc = r[13] + "aD." + r[26] + "DG.FE." + r[10] + "aD.FD."  # its answers inside the chorus
wl = r[13] + "aD." + r[14] + "bcD..ba.bcD.....D.E..ca.bcD.....--"  # last chorus: it doubles the title
w1 = r[28] + "aD.." + r[28] + "cE.." + r[44] + "Eca." + r[16]  # verse answers
w2 = r[13] + "DF." + r[12] + "aD.." + r[28] + "E.ca" + r[44] + "Eca." + r[16]
hm = r[30] + "gab..gf.gab.....b.c..af.gaa.....--"  # last chorus: thirds under the title

# ---- the song, line by line
v1 = [
  ["You put on the leav-ing shoes", "f.fa.faba...----"],
  ["Took the keys down off the hook", "f.fa.fbaf...----"],
  ["Said the work word, scratched my ears", "g.gb.gbDc...---"],
  ["You said, back soon, be good", "af..fa..fe...----"],
  ["Now I guard the win-dow sill", "f.fa.faba...----"],
  ["Ev-ery day a man ap-pears", "f.fa.fbaf...----"],
  ["With a bag, right to our door", "g.gb.gbDc...--"],
  ["He's been try-ing to break in for years", "fga.aab.afe.....--"]
]
v2 = [
  ["I've got the-ories 'bout this work", "f.fa.faba...----"],
  ["May-be you just fetch all day", "f.fa.fbaf...----"],
  ["May-be some-one throws your ball", "g.gb.gbDc...---"],
  ["It lands so far a-way", "af..fa..fe...----"],
  ["Here's my sad-dest the-ory yet", "f.fa.faba...----"],
  ["While the sun-patch slow-ly crawls", "f.fa.fbaf...----"],
  ["Ev-ery night I sniff your sleeves", "g.gb.gbDc...--"],
  ["It's a place with no dogs, none at all", "fga.aab.afe..-"],
  ["Trag-ic", "a.e."]
]
# pre-chorus: da-da-DUM, a third higher each time
pz = [["Is it soon yet? Is it now?", "aac.a.aac.....--"],
      ["How a-bout now? How a-bout now?", "a.abc...b.bcE.--"]]
p1 = [["I've been good! I've been so good!", "eeg...eeg.b...--"],
      ["I've been good since you went out", "ggb...ggb.D...--"]] + pz
p2 = [p1[0], ["Well, I chewed, but just one shoe", "ggb...ggb.D...--"]] + pz
# chorus: the "don't know" lines climb a step and hang; the title runs up to the tonic and holds
ti = [["But I know the sound of your keys", "bcD..ba.bcD....."],
      ["I know the sound of your keys", "D.E..ca.bcD.....--"]]
c1 = [["I don't know what soon is", "a.a.a.b.D...a.--"],
      ["I don't know what work means", "b.b.b.c.E...c."]] + ti +
     [["I don't know where gone is", "a.a.a.b.D...a.--"],
      ["I don't know what late means", "b.b.b.c.E...c."]] + ti
c3 = c1[0, 4] + [
  ["It's the best day ev-er", "a.a.a.b.D...a.--"],
  ["Just like yes-ter-day was", "b.b.b.c.E...c."],
  ["'Cause I know the sound of your keys", "bcD..ba.bcD....."],
  ["I know the sound of your keys~", "D.E..ca.bcD.F...--"]
]
br = [
  ["I can tell the time my way", "ddg.gb.ag.....--"],
  ["When the sun-patch hits the door-mat", "ddf.f.aaa.f...--"],
  ["Then the bus sighs at the cor-ner", "eeg.g.bbb.g...--"],
  ["Ears up", "e...a.....------"],
  ["That's the gate latch", "----ggb.b...----"],
  ["That's the third stair", "----aac.c...----"],
  ["That's the jin-gle", "----bbD.D.------"],
  ["That's the jin-gle! That's the jin-gle!", "ccE.E.--ccE.E.--"]
]
ou = [
  ["You're home!", r[11] + "aD..-"],
  ["You're home!", r[11] + "aE..-"],
  ["I know the sound of your keys", r[14] + "D.E..ca.bcD......." + r[16]]
]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  jingle 1.2, 8  # the keys come off the hook ...
  kit [z] * 4 + kc + [kc[0], "X.......x...x.x."], [z, z, z, "........s.s.ssss", sg, sg, sg, f3], [z] * 4 + [hv] * 4, [tb] * 4 + [tc] * 4
  low [r[8]] * 4 + cb[4, 4], 0.85
  gtr cp, ["01232123"], -0.6, 1.4, 0.4
  gtr cp, ["S..u..u.", "...u..u."] * 2 + ["S.uS.uSu"] * 4, 0.6, 1.2, 0
  whistle wa + wb, 1
  candy [[14, door], [16, crash]]  # ... and the door shuts
  sleep 32
end

# verse: a line every two bars, answered by the whistle. Verse 2 adds paws, off-beat
# tambourine and a walking bass, and stops dead for its last word
define :verse do |two, lines, ws, evs|
  puts "SECTION: Verse #{two ? 2 : 1}"
  k = [k1, k2, k1, k3, k1, k2, k1, k2] * 2
  s = [s1] * 7 + [f1] + [s1] * 7 + [f2]
  h = [hv] * 16
  t = two ? ["..t...t...t...t."] * 16 : [z] * 8 + [tb] * 8
  gl = ["01232123"] * 16
  gr = ((two ? [] : [z8] * 8) + ["S..u..u.", "...u..u."] * 8)[0, 16]
  if two
    k[15] = "x..............."; s[15] = "....s..........."; h[15] = "h.h.H..........."; t[15] = z; gl[15] = "01......"; gr[15] = z8
    in_thread { with_fx(:hpf, cutoff: 67) { rows ["..pp......pp....", "..pp..pp..pp..pp"] * 4, paw } }
  end
  kit k, s, h, t
  low vb + (two ? vw : vb), 0.6
  gtr vp * 2, gl, -0.6, 1.1, (two ? 0.3 : 0)
  gtr vp * 2, gr, 0.6, 0.95, 0
  whistle ws, 0.8
  candy evs
  sing lines, false
  sleep 64
end

define :pre do |num, lines, evs|
  puts "SECTION: Pre-chorus #{num}"
  kit [k1, k1, k1, k2, k4, k4, k4, "X..............."], [s1] * 6 + ["s.s.s.s.s.s.ssss", "S.............gg"], [hv] * 7 + [z], [t8] * 7 + [z]
  low pb, 0.7
  gtr pc, ["0.1.2.3."] * 4 + ["01230123"] * 3 + ["0......."], -0.6, 1.2, 0.3
  gtr pc, ["S...S..."] * 4 + ["S.S.S.S."] * 2 + ["SuSuSuSu", "S......."], 0.6, 1.05, 0
  candy evs + [[30, -> { jingle 1.2, 7 }]]  # the band stops; the keys answer "now?"
  sing lines, false
  sleep 32
end

# the hook (16 bars, 22 s)
define :chorus do |num, lines, big|
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{big ? ', last' : ''})"
  kit kc * 8, [sg] * 7 + [f3] + [sg] * 7 + [big ? "..ggS...S...S..." : f3], [hv] * 16, [tc] * 16
  low cb + cb, 0.85
  gtr cp * 2, ["01232123"], -0.6, 1.3, 0.45
  gtr cp * 2, ["S.uS.uSu"], 0.6, 1.15, 0
  whistle (big ? wl : wc) * 2, (big ? 0.7 : 0.85)
  evs = [[0, crash], [20, -> { jingle 0.6, 3 }], [28, -> { jingle 0.7, 4 }], [32, crash], [52, -> { jingle 0.6, 3 }], [60, -> { jingle 0.8, 5 }]]
  evs = ([[0, door], [8, -> { jingle 0.5, 3 }], [40, squeak]] + evs).sort_by { |b, _| b } if big
  candy evs
  sing lines, true
  in_thread { tune hm * 2, 0, harm } if big
  sleep 64
end

define :brk do
  puts "SECTION: Whistle break"
  kit kc * 2, [sg] * 3 + [f2], [hv] * 4, [tc] * 4
  low cb[0, 4], 0.85
  gtr cp[0, 4], ["01232123"], -0.6, 1.3, 0.45
  gtr cp[0, 4], ["S.uS.uSu"], 0.6, 1.15, 0
  whistle wa, 1
  candy [[0, crash]]
  sleep 16
end

# bridge: the dog's own clock. The band hushes, the tail starts to thump, then to drum
define :bridge do
  puts "SECTION: Bridge"
  kit ["x..............."] * 8 + [k1] * 4 + [k4] * 3 + ["x...x...X......."], [z] * 15 + ["s.s.ssssS.....gg"],
      ["h...h...h...h..."] * 8 + [hv] * 7 + ["h.h.H..........."], nil
  in_thread do
    with_fx :level, amp: 0.5, amp_slide: 48 do |f|
      sleep 16
      control f, amp: 1.3
      rows ["o.......o......."] * 4 + ["o...o...o...o..."] * 4 + ["o.o.o.o.o.o.o.o."] * 2 + ["o" * 16, "oooooooo........"], ->(c) { thump.call(1.2) }
    end
  end
  low bb, 0.7
  gtr bp, ["0.2.1.3."] * 8 + ["01232123"] * 7 + ["0123...."], -0.6, 1, 0.3
  gtr bp, [z8] * 8 + ["S......."] * 4 + ["S...S..."] * 2 + ["S.S.S.S.", "S.S.S..."], 0.6, 1, 0
  whistle r[59] + "aD...", 0.45  # far off, somebody is whistling
  candy [[18, sigh], [32, latch], [40, stair], [48, -> { jingle 0.5, 3 }], [62, -> { jingle 1.4, 8 }]]
  sing br, false
  sleep 64
end

define :outro do
  puts "SECTION: Outro"
  kit kc * 2 + [k1, k2, k1, "x.......x...x.x.", "X...............", z], [sg] * 3 + [f3] + [s1] * 3 + [f2, "S...............", z],
      [hv] * 8 + [z, z], [tc] * 4 + [t8] * 4 + [z, z]
  low cb + ["d.......", r[8]], 0.85
  gtr cp + %i[d d], ["01232123"] * 8 + ["S.......", z8], -0.6, 1.3, 0.45
  gtr cp + %i[d d], ["S.uS.uSu"] * 4 + ["S..u..u."] * 4 + ["S.......", z8], 0.6, 1.15, 0
  whistle wa + wb, 1
  candy [[0, crash], [32, crash], [32, -> { jingle 1, 6 }], [34, -> { thump.call(1.8) }], [35, -> { thump.call(1.5) }]]
  sing ou, true
  sleep 40
end

# ---- arrangement (174 BPM: one bar = 1.38 s)
intro  # 0:00 keys, whistle hook, the door shuts, band in
verse false, v1, w1, [[30, -> { thump.call(1.6) }], [31, -> { thump.call(1.3) }], [44, bell]]  # 0:11 leaving shoes; the postman
pre 1, p1, []  # 0:33 "is it soon yet?"
chorus 1, c1, false  # 0:44 TIKTOK HOOK
brk  # 1:06 whistle break
verse true, v2, w2, [[22, squeak]]  # 1:12 theories about "work"; paws
pre 2, p2, [[15, squeak]]  # 1:34 "just one shoe"
chorus 2, c1, false  # 1:45 hook
bridge  # 2:07 sun-patch, bus, gate latch, third stair ... the jingle
chorus 3, c3, true  # 2:29 last hook: the door opens, harmony, whistle on the title
outro  # 2:51 "You're home!", the title once more, keys in the bowl, two tail thumps
