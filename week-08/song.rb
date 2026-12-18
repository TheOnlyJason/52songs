# Title: Page Ninety-Three
# Week: 08
# Genre: lo-fi hip-hop study beat
# BPM: 74
# Key: D dorian
# Meter: 4/4 boom-bap, 16ths swung 2:1, snare dragging (bar = 4 beats)
# Tuning: bd_mehackit +5.35 = A1; drum_tom_lo_hard +3.18 = A2; guit_harmonics (B4 -6c) +0.06;
#   dull_bell's loudest partial is 0.56 x its note, so note + 22.04 rings an octave above the melody
use_bpm 74
use_random_seed 93
spb = 60.0 / 74

# swing grid: 16 slots per bar; odd slots sit on the last triplet of the 8th
define :sw do |p|
  (p / 2) * 0.5 + (p.odd? ? 1.0 / 3 : 0)
end
# a line or bar: ns = notes / chords (:r = rest), ds = lengths in slots (base-36 digits), from slot p
define :seq do |ns, ds, fn, a = 1, p = 0|
  ns.each_with_index do |n, i|
    d = ds[i].to_i(36)
    b = sw(p + d) - sw(p)
    fn.call(n, b, a) unless n == :r
    sleep b
    p += d
  end
end
# 16-step rows, one string per bar, `lag` beats behind the grid
define :rows do |rs, lag, fn|
  rs.each do |r|
    16.times do |i|
      (lag == 0 ? fn.call(r[i]) : time_warp(lag) { fn.call(r[i]) }) unless r[i] == "."
      sleep sw(i + 1) - sw(i)
    end
  end
end
# ear candy: [[bar, slot, lambda], ...] in time order
define :cues do |evs|
  in_thread do
    t = 0
    evs.each do |b, s, f|
      x = b * 4 + sw(s)
      sleep x - t
      t = x
      f.call
    end
  end
end

# the tape: everything "sampled" drifts in pitch together (slow wow, semitones at time t s).
# g > 0: the tape starts (the note swims up g semitones to pitch); g < 0: the tape runs down
wow = ->(t) { 0.11 * Math.sin(t * 1.9) + 0.04 * Math.sin(t * 4.7) }
tape = ->(s, n, b, o, g = 0) {
  x = synth s, o.merge(note: n + (g > 0 ? 0 : wow[vt]), note_slide: (g > 0 ? 0 : b))
  control x, note: n - g if g > 0
  control x, note: n + wow[vt + b * spb], note_slide: (g > 0 ? 0.8 : b)
  time_warp(b * 0.4) { control x, note: n + g, note_slide: b * 0.6 } if g < 0
}
# vocal guide: a soft triangle; its double is a dull bell an octave up (own thread)
lead = ->(n, b, a) { tape[:tri, note(n), b, { amp: 0.85 * a, attack: 0.03, sustain: [b - 0.15, 0.08].max, release: 0.22 }] }
bell = ->(n, b, a) { tape[:dull_bell, note(n) + 22.04, b, { amp: 0.7 * a, attack: 0.005, release: [b + 0.4, 1.4].min, pan: 0.1 }] }
harm = ->(n, b, a) { tape[:tri, note(n), b, { amp: 0.34 * a, attack: 0.04, sustain: [b - 0.15, 0.08].max, release: 0.22, pan: -0.3 }] }
# electric piano: rootless ninths from F3 up, rolled like a hand; ep[cutoff, fm depth, tape start/stop]
vo = { dm: %i[f3 a3 c4 e4], em: %i[g3 b3 d4 e4], fa: %i[a3 c4 e4 g4], e7: %i[gs3 b3 d4 g4], eb: %i[g3 bb3 d4 f4],
       g9: %i[b3 d4 f4 a4], bb: %i[bb3 d4 f4 a4], am: %i[g3 a3 c4 e4], gm: %i[f3 bb3 d4 a4] }
ep = ->(cut, dep, g = 0) {
  ->(c, b, a) {
    vo[c].each_with_index do |n, i|
      time_warp(i * 0.02) do
        tape[:fm, note(n), b, { divisor: 1, depth: dep, amp: 0.5 * a * (b < 0.9 ? 0.7 : 1), attack: 0.005, decay: [b, 0.5].min,
                                sustain_level: 0.5, sustain: [b - 0.5, 0].max, release: 0.35, cutoff: cut, pan: -0.15 }, g]
      end
    end
  }
}
# sub: a sine, a hair late; "d2>e2" glides to the next root over the last 16th
sub = ->(n, b, a) {
  n, nx = n.to_s.split(">")
  s = nil
  time_warp(0.04) { s = synth :beep, note: n.to_sym, amp: 1.3 * a, attack: 0.02, sustain: b - 0.14, release: 0.1, note_slide: 0.16 }
  time_warp(b - 0.14) { control s, note: nx.to_sym } if nx
}
kick = ->(c) { sample :bd_mehackit, rpitch: 5.35, finish: 0.5, release: 0.06, amp: { "X" => 2.6, "x" => 2.0, "o" => 1.1 }[c] }
snare = ->(c) {
  case c
  when "S" then sample :drum_snare_soft, amp: 2.6, lpf: 108
  when "g" then sample :drum_snare_soft, amp: rrand(0.7, 1.1), lpf: 100, pan: 0.15
  when "k" then sample :elec_wood, rate: 1.4, hpf: 72, amp: 3          # the date stamp: ka-
  when "K"                                                             # -chunk
    sample :drum_tom_lo_hard, rpitch: 3.18, finish: 0.45, release: 0.1, amp: 1.2
    sample :elec_wood, rate: 0.8, hpf: 60, amp: 3
    sample :drum_snare_soft, amp: 2.2, lpf: 112
  end
}
hat = ->(c) { sample :drum_cymbal_closed, amp: (c == "H" ? 1.2 : rrand(0.4, 0.8)), pan: 0.25 }
# pencil: s/S = shaker strokes; z/Z = a scribbled word on the left (me) / right (you)
pen = ->(c) {
  if c == "z" || c == "Z"
    6.times do |i|
      time_warp(sw(i) * 0.75) do
        synth :pnoise, amp: rrand(1.5, 3), attack: 0.02, sustain: rrand(0.02, 0.07), release: 0.05, cutoff: rrand(112, 128), pan: (c == "z" ? -0.6 : 0.6)
      end
    end
  else
    synth :pnoise, amp: (c == "S" ? 3 : rrand(1.5, 2.2)), attack: 0.03, sustain: 0.02, release: (c == "S" ? 0.14 : 0.08), cutoff: rrand(116, 128), pan: -0.3
  end
}
# chopped guitar harmonics: gt[semitones from B4, level, slice] (0 = short B, 1 = long B, 2 = B+E dyad)
gt = ->(r, a = 1, sl = 0) {
  -> { sample :guit_harmonics, rpitch: r + 0.06, start: [0.11, 0.3426, 0.2746][sl], finish: [0.167, 0.6, 0.3426][sl], release: [0.05, 0.3, 0.1][sl], amp: 2.6 * a, pan: 0.35 }
}
turn = -> {                                                            # page turn
  sample :ambi_swoosh, rate: 3, hpf: 80, amp: 1.6, pan: -0.2
  time_warp(0.3) { sample :perc_swoosh, rate: 0.85, hpf: 85, amp: 0.5 }
}

# ---- layers (each starts its own threads)
define :kit do |k, s, h = nil, p = nil|
  with_fx :lpf, cutoff: 114 do
    with_fx :krush, gain: 6, cutoff: 112, mix: 0.4 do
      in_thread { rows k, 0, kick } if k
      in_thread { rows s, 0.05, snare } if s
      in_thread { rows h, 0.01, hat } if h
    end
  end
  in_thread { with_fx(:bpf, centre: 102, res: 0.3) { rows p, 0, pen } } if p
end
define :low do |bars|
  in_thread { with_fx(:tanh, krunch: 1.5, amp: 1.7) { bars.each { |ns, ds| seq ns, ds, sub } } }
end
# keys through a light bitcrusher: parts = [[chords, lengths, cutoff, depth, start slot, tape], ...]
define :comp do |parts|
  in_thread do
    with_fx :bitcrusher, sample_rate: 12000, bits: 11, mix: 0.4 do
      parts.each { |ns, ds, cut, dep, p, g| seq ns, ds, ep[cut, dep, g || 0], 1, p || 0 }
    end
  end
end
# rain on the window (high-passed pink noise and drops) over vinyl hiss
define :weather do |bars, lv = 1|
  in_thread do
    with_fx :hpf, cutoff: 96 do
      synth :pnoise, amp: 0.5 * lv, attack: 0.3, sustain: bars * 4 - 0.3, release: 0.3, cutoff: 125
      (bars * 24).times do
        synth :cnoise, amp: rrand(0.1, 0.5) * lv, release: rrand(0.01, 0.04), cutoff: rrand(105, 130), pan: rrand(-0.9, 0.9) if one_in(4)
        sleep 1.0 / 6
      end
    end
  end
  in_thread do
    (bars / 2).times do
      st = rrand(0, 0.15)
      sample :vinyl_hiss, amp: 4 * lv, hpf: 59, start: st, finish: st + 0.81, attack: 0.05, release: 0.2
      sleep 8
    end
  end
end
# the sung lines on the lead, and the same lines on the bell
define :vox do |lines, ba = 1|
  in_thread do
    lines.each do |t, ns, ds, p|
      puts "VOX: #{t}"
      seq ns, ds, lead, 1, p || 0
    end
  end
  in_thread { lines.each { |_, ns, ds, p| seq ns, ds, bell, ba, p || 0 } }
end

z = "." * 16
k1 = "X......o..x....."; k2 = "X.........x..o.."; k3 = "X..o...o..x....."
kc = "X......x..X....."; kd = "X......x..X..o.x"; hb = "xo" + "." * 14
s1 = "....S.......S..."; s2 = "....S..g....S..."; s3 = "....S....g..S..g"
sk = "....S......kK..."; sl = "....S..g...kK..."
h1 = "h.h.h.h.h.h.h.h."; h2 = "h.hhh.h.h.hhh.h."; h3 = "h.h.h.hhh.h.h.hh"; hc = "H.hhH.h.H.hhH.hh"
p1 = "..s...s...s...s."; p2 = "..sS..sS..sS..sS"; pc = "s.sSs.sSs.sSs.sS"

# ---- the story: [lyric, notes, lengths in slots, start slot (15 = pickup before the bar)]
v1 = [
  ["Rain on the glass, a quar-ter to five,", %i[a4 a4 g4 f4 d4 f4 f4 e4 d4 r], "2113121131"],
  ["a pa-per-back that's bare-ly a-live:", %i[r e4 g4 g4 b4 a4 g4 g4 e4 e4 r], "11113121131"],
  ["tape down the spine, a cof-fee-ring crown.", %i[c5 c5 b4 a4 f4 a4 a4 g4 f4 r], "2113121131"],
  ["Three weeks, she says. The stamp comes down.", %i[r b4 b4 a4 a4 g4 g4 e4 d4 r], "1111111135"],
  ["Home on the bus, and I'm not a-lone:", %i[a4 a4 g4 f4 d4 f4 f4 g4 a4 r], "2113121131"],
  ["in pen-cil, faint, a voice of its own.", %i[r e4 g4 g4 b4 a4 g4 g4 e4 e4 r], "11113121131"],
  ["Ha! by a joke. Oh, come on by a lie.", %i[c5 c5 b4 a4 f4 g4 a4 a4 g4 f4 r], "21121121131"],
  ["And one small heart be-side one line.", %i[r e4 g4 e4 b4 a4 g4 e4 g4 r], "1111111135"]
]
v2 = ["Gone for three weeks, then back on the shelf.", "I check the page, I can't help my-self:",
      "un-der my line, a lit-tle hel-lo,", "and: Try the red one, shelf be-low.",
      "Done in two nights, I'm up un-til three,", "and down the mar-gins: you, and then me.",
      "Back it-'ll go with two weeks still to spare,", "the soon-er you can find it there."].each_with_index.map { |t, i| [t, *v1[i][1, 2]] }
pre_n = [[%i[d4 e4 g4 g4 a4 g4 g4 a4 a4 b4 r], "11112112231"], [%i[g4 a4 c5 a4 c5 a4 g4 a4 c5 r], "1111111144"]]
pre1 = ["There's an inch of white un-der-neath your heart,", "so I find a pen-cil, and I start:"]
pre2 = ["There's an inch of white on the fi-nal page,", "so I find my pen-cil, and I say:"]
define :hook_lines do |last|
  [[last ? "Met you on page nine-ty-three," : "Meet me on page nine-ty-three,", %i[a4 a4 g4 c5 r a4 c5 d5 r], "211622288"],
   ["pen-cil in the mar-gin: you, then me.", %i[r d5 d5 c5 bb4 g4 g4 f4 g4 a4 r], "41111222287"],
   [last ? "So that's who you are, and you're read-ing too," : "Who-ev-er you are, if you're read-ing too,",
    %i[g4 a4 a4 g4 c5 a4 a4 c5 d5 e5 r], "12116112288", 15],
   ["I un-der-lined the same line as you.", %i[r d5 d5 c5 bb4 g4 f4 g4 a4 d5 r], "312231211a6"]]
end
# last-chorus harmony, mostly a third under the lead
hm = [[%i[r f4 a4 b4 r], "c2288"], [%i[r bb4 bb4 g4 g4 eb4 eb4 d4 eb4 f4 r], "41111222287"],
      [%i[r a4 a4 b4 r], "d2288", 15], [%i[r bb4 bb4 g4 g4 eb4 d4 eb4 f4 a4 r], "312231211a6"]]
br = [
  ["Four books deep, and all win-ter long.", %i[a4 a4 f4 f4 a4 a4 g4 f4 r], "22312113g"],
  ["I know how you cross your sev-ens and t's,", %i[f4 a4 a4 g4 a4 f4 c5 c5 a4 c5 r], "12113121131", 15],
  ["but I could-n't pick you out on the street.", %i[g4 g4 a4 g4 c5 a4 c5 a4 g4 e4 r], "11112221121"],
  ["Then out of the fourth one, a slip hits the floor:", %i[g4 bb4 bb4 a4 bb4 a4 g4 d5 c5 bb4 g4 r], "121121121131", 15],
  ["Seat four-teen. Thurs-days. Six. No more.", %i[a4 c5 c5 d5 c5 e5 r c5 a4 r], "1122221121"],
  ["I shake off the rain, it's Thurs-day, I'm here:", %i[a4 d5 d5 c5 a4 a4 d5 c5 c5 d5 r], "12113121131", 15],
  ["and there's a pen-cil be-hind your ear.", %i[r a4 c5 a4 c5 a4 c5 d5 c5 d5 r], "11112111142"]
]

# verse loop, 4 bars: chords pushed a 16th early, sub locked to the kick
vkeys = [%i[dm r dm r em r em r fa r fa r em r em r], "6432743274327424"]
vbass = [[%i[d2 r d2 d2>e2], "6136"], [%i[e2 r e2 e2>f2], "6136"], [%i[f2 r f2 f2>e2], "6136"], [%i[e2 r b1 e2 r], "61324"],
         [%i[d2 r a1 d2>e2], "6136"], [%i[e2 r e2 e2>f2], "6136"], [%i[f2 r c2 f2>e2], "6136"], [%i[e2 r b1 e2 r], "61324"]]
ckeys = [%i[fa r fa fa r e7 r e7 e7 r eb r eb eb r dm r dm r], "6133271332713327424"]
cbass = [[%i[f2 r f2 f2>e2], "6136"], [%i[e2 r e2 e2>eb2], "6136"], [%i[eb2 r eb2 eb2>d2], "6136"], [%i[d2 r a1 d2 r], "61324"]]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  weather 2, 1.6
  kit nil, [z, "...........kK..."], nil, ["........z.......", z]
  with_fx :reverb, room: 0.5, mix: 0.3 do
    comp [[%i[fa r], "e1", 98, 2, 0, 3], [%i[em r], "98", 98, 2, 15]]       # the tape starts
    in_thread { seq %i[a4 a4 g4 c5 r a4 c5 d5 r], "211622288", bell, 1.3 }   # the hook, on the bell alone
  end
  cues [[1, 0, gt[0, 0.8, 2]], [1, 13, turn]]
  sleep 8
end

define :verse do |num, lines|
  puts "SECTION: Verse #{num}"
  two = num == 2
  weather 8
  kit (two ? ["X" + "." * 15, z, k1, k2, k3, k2, k3, k2] : [k1, k2, k1, k2, k1, k3, k1, k2]),
      [s1, s1, s2, sk, s1, s2, s3, sl],
      (two ? [h1, h1, h2, h3, h2, h3, h2, h3] : [h1, h1, h1, h1, h2, h1, h2, h3]),
      (two ? [p1, p1, "..s...s.....Z...", p1, p2, p2, p2, p2] : [z, z, z, z, p1, p1, p1, p1])
  low vbass
  with_fx :reverb, room: 0.45, mix: 0.22 do
    comp [[*vkeys, 100, 2.2]] * 2
    vox lines, 0.5
    cues(two ? [[0, 14, gt[-2]], [2, 14, gt[1]], [4, 14, gt[5]], [5, 14, gt[0, 1, 2]], [6, 14, gt[-2]], [7, 13, turn]]
             : [[1, 14, gt[0, 1, 2]], [5, 14, gt[0, 1, 2]], [7, 13, turn]])
  end
  sleep 32
end

define :pre do |num, words|
  puts "SECTION: Pre-Chorus #{num}"
  weather 2
  kit ["X.........x.....", "X" + "." * 15], [s1, "....S..........."], [h2, "h.h.h.hhh......."], [p2, "..sS..sS........"]
  low [[%i[g2 r g2 g2>c2], "6136"], [%i[c2 r c2 r], "6424"]]
  with_fx :reverb, room: 0.45, mix: 0.22 do
    comp [[%i[g9 r g9 r], "6432", 104, 2.4], [%i[bb r bb r], "7235", 110, 2.7, 15]]
    vox [[words[0], *pre_n[0]], [words[1], *pre_n[1]]], 0.7
    cues [[1, 13, turn]]
  end
  sleep 8
end

# the hook (8 bars, 26 s): every line ends pickup-pickup-LONG on the next downbeat; the gap after it is answered
define :chorus do |num, last|
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{last ? ', last' : ''})"
  wr = last ? "s.sSs.z...Z....." : "s.sSs.z........."
  weather 8, 0.8
  kit [kc, kd, kc, k2, kc, kd, kc, k2], [s1, s2, s1, sk, s1, s3, s2, sk], [hc] * 8, [pc, pc, pc, wr, pc, pc, pc, wr]
  low cbass * 2
  with_fx :reverb, room: 0.5, mix: 0.25 do
    comp [[*ckeys, 110, 2.8]] * 2
    vox hook_lines(last), (last ? 1.15 : 1)
    in_thread { hm.each { |ns, ds, p| seq ns, ds, harm, 1, p || 0 } } if last
    ans = [[1, 8, gt[3]], [1, 10, gt[0]], [1, 11, gt[-4, 1, 1]], [3, 8, gt[-2, 1, 1]],
           [5, 8, gt[5]], [5, 10, gt[3]], [5, 11, gt[0, 1, 1]], [7, 8, gt[-2, 1, 1]], [7, 13, turn]]
    ans = (ans + [0, 2, 4, 6].map { |b| [b, 14, gt[b % 4 == 0 ? -2 : 3, 0.7]] }).sort_by { |b, s, _| b * 16 + s } if last
    cues ans
  end
  sleep 32
end

# bridge: the beat thins to a heartbeat that quickens; borrowed Bb chords, bass climbing G A Bb C into the last chorus
define :bridge do
  puts "SECTION: Bridge"
  weather 8, 1.5
  kit [hb] * 4 + ["xo......" * 2] * 2 + ["xo.." * 4, "X" + "." * 15],
      [z] * 4 + ["....g.......g...", "....g..g....g...", s3, "....S..........."],
      [z] * 4 + [h1, h1, h2, "h.h.h.hh........"],
      [p1, "..s...z...Z...s.", p1, p1, p2, p2, pc, "s.sSs.sS........"]
  low [[%i[r], "g"]] * 4 + [[%i[g2 r g2>a2], "646"], [%i[a2 r a2>bb2], "646"], [%i[bb2 r bb2>c3], "646"], [%i[c3 r], "88"]]
  with_fx :reverb, room: 0.6, mix: 0.3 do
    comp [[%i[bb r am r bb r am r], "e2e2e2e2", 96, 2], [%i[gm r gm r am r am r bb r bb r bb r], "64337433743388", 106, 2.5]]
    vox br, 0.7
    cues [[1, 4, gt[-2, 1, 1]], [1, 12, gt[-7, 0.8]], [3, 14, gt[-2]], [7, 13, turn]]
  end
  sleep 32
end

# outro: the progression once more, the tape runs down on the home chord; one last line
define :outro do
  puts "SECTION: Outro"
  weather 4, 1.4
  kit [k1, k2, "X" + "." * 15, "x" + "." * 15], [s1, s2, "....g.......g...", z], [h2, h1, "h...h...h...h...", z],
      [p2, p1, "..s...s...z.....", "..Z...z...Z....."]
  low cbass[0, 2] + [[%i[eb2>d2], "g"], [%i[d2], "c"]]
  with_fx :reverb, room: 0.6, mix: 0.3 do
    comp [[%i[fa r fa fa r e7 r e7 e7 r eb], "6133271332h", 106, 2.4], [%i[dm], "g", 104, 2.2, 0, -5]]
    vox [["Seat fif-teen is free.", %i[r r f4 f4 g4 a4 d5 r], "w82222a6"]], 0.8
    cues [[0, 14, gt[-2, 0.8]], [1, 8, gt[3]], [1, 10, gt[0]], [1, 11, gt[-4, 1, 1]]]
  end
  sleep 16
end

# ---- arrangement (74 BPM: one bar = 3.24 s)
intro              # 0:00  rain, vinyl, the tape starts; the hook on a bell; the date stamp
verse 1, v1        # 0:06  the paperback, the pencil in its margins
pre 1, pre1        # 0:32
chorus 1, false    # 0:39  TIKTOK HOOK
verse 2, v2        # 1:05  an answer, and the red one
pre 2, pre2        # 1:31
chorus 2, false    # 1:37  hook
bridge             # 2:03  four books, one winter, a slip of paper
chorus 3, true     # 2:29  last hook: "met you"
outro              # 2:55  seat fifteen
