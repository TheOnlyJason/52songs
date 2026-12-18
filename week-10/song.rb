# Title: Still Finding Glitter
# Week: 10
# Genre: power soca
# BPM: 160
# Key: F major
# Meter: 4/4 power-soca gallop, straight 16ths (bar = 4 beats)
# Tuning: drum_cowbell rpitch 1.53 (A6; its low partial lands on F5), elec_triangle rpitch -3.49 (F8),
#         toms rpitch 2.24 / 1.24 / -0.82 (F3 / C3 / F2), elec_chime rpitch 3 (its cluster reads D-F-A-C)
use_bpm 160
use_random_seed 10

# ---- sequencers: one slot = a 16th. ns = notes or chord names (:r = rest), ds = lengths in slots (base 36)
define :sq do |ns, ds, fn|
  ns.each_with_index do |n, i|
    b = ds[i].to_i(36) * 0.25
    fn.call(n, b) unless n == :r
    sleep b
  end
end
# 16-step drum rows, one string per bar
define :grid do |rows, fn|
  rows.each { |r| 16.times { |i| fn.call(r[i]) unless r[i] == "."; sleep 0.25 } }
end
# timed one-shots: [[beat, lambda], ...] in time order
define :cues do |evs|
  in_thread do
    t = 0
    evs.each { |b, f| sleep b - t; t = b; f.call }
  end
end

# ---- voices
# vocal guide: a bright two-saw chant
lead = ->(n, b) {
  synth :dsaw, note: n, amp: 1.5, cutoff: 100, detune: 0.12, attack: 0.02, decay: 0.1, sustain_level: 0.85,
        sustain: [b - 0.2, 0.05].max, release: 0.08
}
# road-march crowd: three loose saws (one an octave down), sung through the vowel filter
crowd = ->(n, b) {
  [[-12.1, -0.5], [-0.14, 0.5], [-0.05, 0]].each do |d, p|
    synth :saw, note: note(n) + d, amp: 0.4, cutoff: 96, attack: 0.04, sustain: [b - 0.14, 0.05].max, release: 0.1, pan: p
  end
}
# steelpan: fm with a 1:1 modulator; the index falls with the envelope, so each note clangs and then sings
panv = ->(n, b, a = 1, p = 0.3) {
  synth :fm, note: n, divisor: 1, depth: 2.8, cutoff: 115, amp: a, pan: p,
        attack: 0.008, decay: 0.3, sustain_level: 0.3, sustain: [b - 0.3, 0].max, release: 0.45
}
vo = {  # strummed pan chords: verse voicings, then the higher chorus inversions
  f: %i[f4 a4 c5], bb: %i[f4 bb4 d5], c: %i[e4 g4 c5], gm: %i[g4 bb4 d5], am: %i[e4 a4 c5],
  dh: %i[a4 d5 f5], bh: %i[bb4 d5 f5], fh: %i[a4 c5 f5], ch: %i[g4 c5 e5]
}
pan = ->(n, b, a = 1) {
  if vo[n]
    vo[n].each_with_index { |x, i| panv.call(x, 0.3, 0.42 * a, [-0.45, 0.45, 0][i]) }
  else
    panv.call(n, b, 0.9 * a)
  end
}
pv = {  # supersaw pad: open voicings with the common tone on top
  dm: %i[d4 a4 f5], bb: %i[d4 bb4 f5], f: %i[c4 a4 f5], c: %i[c4 g4 e5],
  gm: %i[d4 bb4 d5], am: %i[e4 c5 e5], b2: %i[f4 d5 f5], c2: %i[g4 e5 g5]
}
pad = ->(c, b, a = 1, cut = 100) {
  pv[c].each_with_index { |n, i| synth :supersaw, note: n, amp: 0.3 * a, cutoff: cut, attack: 0.1, sustain: b - 0.3, release: 0.2, pan: [-0.6, 0, 0.6][i] }
}
# bass: subpulse written an octave above its sub sine (F2 sounds F1 + F2)
bass = ->(n, b, a = 1) {
  synth :subpulse, note: n, amp: 2.2 * a, pulse_width: 0.35, cutoff: 88, attack: 0.005, decay: 0.12, sustain_level: 0.7,
        sustain: [b * 0.8 - 0.2, 0.02].max, release: 0.08
}
kick = ->(c) { sample :bd_ada, amp: (c == "X" ? 2.5 : 2.1) }
snr = ->(c) {
  if c == "g"
    sample :elec_tick, amp: 0.9, pan: 0.2                       # rim ghost
  else
    sample :drum_snare_hard, amp: { "S" => 1.0, "s" => 0.75, "q" => 0.45 }[c]
  end
}
iron = ->(c) {                                                  # the engine room's brake drum
  sample :drum_cowbell, rpitch: 1.53, amp: (c == "X" ? 0.9 : 0.55) * rrand(0.9, 1.1), sustain: 0,
         release: (c == "X" ? 0.5 : 0.3), pan: -0.3
}
tri = ->(c) {
  sample :elec_triangle, rpitch: -3.49, amp: (c == "T" ? 0.6 : 0.3), sustain: 0, release: (c == "T" ? 0.6 : 0.15), pan: 0.4
}
tom = ->(c) {
  sample :drum_tom_hi_hard, rpitch: 2.24, amp: 1.0, pan: -0.3 if c == "h"
  sample :drum_tom_mid_hard, rpitch: 1.24, amp: 1.0 if c == "m"
  sample :drum_tom_lo_hard, rpitch: -0.82, amp: 1.1, pan: 0.3 if c == "l"
}

# ---- layers (each starts its own thread)
define :kit do |k, s, i, t = nil|
  in_thread { grid k, kick } if k
  in_thread { grid s, snr } if s
  in_thread { grid i, iron } if i
  in_thread { grid t, tri } if t
end
define :toms do |rows|
  in_thread { grid rows, tom }
end
# shaker: one long high-passed noise, chopped into 16ths by a slicer
define :shaker do |beats, a = 1|
  in_thread do
    with_fx :hpf, cutoff: 112 do
      with_fx :slicer, phase: 0.25, wave: 0, amp_min: 0.1 do
        synth :noise, amp: 0.9 * a, sustain: beats - 0.1, release: 0.1, cutoff: 130, pan: 0.2
        sleep beats
      end
    end
  end
end
define :low do |bars, a = 1|
  in_thread { bars.each { |ns, ds| sq ns, ds, ->(n, b) { bass.call(n, b, a) } } }
end
define :pans do |bars, a = 1|
  in_thread do
    with_fx(:reverb, room: 0.6, mix: 0.25) { bars.each { |ns, ds| sq ns, ds, ->(n, b) { pan.call(n, b, a) } } }
  end
end
# pad: one chord per bar through a slicer that ducks on every kick and swells back
define :pump do |chs, a = 1, cut = 100|
  in_thread do
    with_fx :slicer, phase: 1, wave: 0, invert_wave: 1, amp_min: 0.2 do
      chs.each { |c| pad.call(c, 4, a, cut); sleep 4 }
    end
  end
end
# vocal guide: lines = [[text, notes, slots], ...]; who = :lead or :both (crowd doubles); at = start beat
define :vocal do |lines, who = :lead, at = 0|
  in_thread do
    sleep at
    puts "VOX: #{lines[0][0]}"
    if who == :both
      in_thread do
        with_fx :compressor, threshold: 0.25, slope_above: 0.3, clamp_time: 0.005, relax_time: 0.1 do
          with_fx :vowel, vowel_sound: 2, voice: 4, mix: 0.4 do
            lines.each { |_, ns, ds| sq ns, ds, crowd }
          end
        end
      end
    end
    with_fx :reverb, room: 0.5, mix: 0.15 do
      lines.each_with_index do |(txt, ns, ds), i|
        puts "VOX: #{txt}" if i > 0
        sq ns, ds, lead
      end
    end
  end
end
# sparkle shower: n very high, randomly panned grains of pretty_bell and elec_chime scattered over len beats
define :shower do |n = 12, len = 1.5, a = 1|
  in_thread do
    t = 0
    Array.new(n) { rrand(0, len) }.sort.each do |x|
      sleep x - t
      t = x
      if one_in(3)
        s = rrand(0, 0.2)
        sample :elec_chime, rpitch: 3, start: s, finish: s + 0.1, attack: 0.004, release: 0.2, amp: 0.6 * a, pan: rrand(-1, 1)
      else
        synth :pretty_bell, note: [101, 103, 105, 108, 110].choose, amp: 0.3 * a, attack: 0.002, release: rrand(0.3, 0.9), pan: rrand(-1, 1)
      end
    end
  end
end
# trilled carnival whistle: [[beats, note], ...]
define :whistle do |pat, a = 1|
  in_thread do
    with_fx :slicer, phase: 0.1, wave: 1, pulse_width: 0.55, smooth: 0.004 do
      pat.each do |b, n|
        synth :beep, note: n, amp: 0.4 * a, attack: 0.02, sustain: b - 0.2, release: 0.05, pan: -0.5 unless n == :r
        sleep b
      end
    end
  end
end
# air horn: tech_saws blasts, [[beats, [notes]], ...]
define :horn do |hits, a = 1|
  in_thread do
    hits.each do |b, ns|
      ns.each { |n| synth :tech_saws, note: n, amp: 0.9 * a, cutoff: 108, attack: 0.02, sustain: b * 0.7, release: 0.1 }
      sleep b
    end
  end
end
# hpf riser over `beats`, and a noise crash
define :riser do |beats, a = 1|
  in_thread do
    with_fx :hpf, cutoff: 60, cutoff_slide: beats do |f|
      control f, cutoff: 118
      synth :noise, amp: 0.9 * a, attack: beats * 0.9, sustain: beats * 0.1, release: 0.05, cutoff: 125
      sleep beats
    end
  end
end
define :crash do
  in_thread do
    with_fx :hpf, cutoff: 104 do
      synth :noise, amp: 0.8, attack: 0.005, decay: 0.4, sustain_level: 0.3, release: 3, cutoff: 128
      sleep 4
    end
  end
end

# ---- patterns
z = "." * 16
k4 = "x...x...x...x..."; kx = "X...x...x...x..."
sn = "...s..S....s..S."; sg = "...s..S..g.s..Sg"; rm = "...g..g....g..g."
ir = "X.xxX.xxX.xxX.xx"; iv = "X.x.X.xxX.x.X.xx"
t8 = "..T...T...T...T."; t16 = "ttTtttTtttTtttTt"
st = ->(c) { [[:r, c, c, c, c], "24442"] }                    # off-beat pan strum
tg = ->(c, x, y, w) { [[:r, c, c, c, x, y, w], "2442112"] }   # strum, then a three-note tag in the vocal gap
lk = ->(c, ns, ds = "22114") { [[:r, c] + ns, "24" + ds] }    # verse: one strum, then an answering lick
tb = ->(r, o, l) { [[r, r, o, r, r, l], "332332"] }           # tresillo bass: root root octave, root root lead-in
eb = ->(r, o, x, y) { [[r, o, r, o, r, o, x, y], "22222222"] } # 8th bass, root to octave, two leading notes
vbass = [tb[:f2, :f3, :a2], tb[:bb2, :bb3, :d3], tb[:c3, :c4, :c3], tb[:bb2, :bb3, :g2]]
cbass = [eb[:d3, :d4, :d3, :c3], eb[:bb2, :bb3, :bb2, :g2], eb[:f2, :f3, :a2, :bb2], eb[:c3, :c4, :e3, :c3]]
cpans = [st[:dh], tg[:bh, :d5, :f5, :bb5], st[:fh], tg[:ch, :e5, :g5, :c6],
         st[:dh], tg[:bh, :bb5, :f5, :d5], st[:fh], tg[:ch, :g5, :c6, :e6]]
licks = [%i[d5 f5 d5 f5 bb5], %i[bb5 a5 g5 f5 d5], %i[f5 g5 bb5 a5 f5], %i[d6 bb5 f5 d5 f5],
         %i[d5 f5 g5 f5 bb5], %i[bb5 f5 d5 f5 d5], %i[f5 bb5 a5 g5 f5], %i[bb5 a5 f5 d5 c5]]

# ---- the vocal guide. Lyric line, then one note per syllable (:r = rest), then lengths in 16th slots.
# verse shapes: X rises F-G-A and leans up into the Bb chord; Y answers from the C chord and falls home to F
xd = "2222222116a"; yd = "2112222226a"
xn = %i[f4 g4 a4 r a4 a4 c5 a4 a4 bb4 r]; yn = %i[g4 e4 e4 g4 r g4 a4 bb4 g4 f4 r]
yb = %i[g4 e4 e4 g4 g4 r a4 bb4 g4 f4 r]
x2 = %i[a4 a4 c5 r c5 c5 d5 c5 c5 d5 r]; y2 = %i[c5 g4 g4 c5 r g4 a4 bb4 g4 f4 r]
v1 = [
  ["Sun came up, I was stuck to the kerb", xn, xd],
  ["Arms fold-ed tight, not a sin-gle word", yn, yd],
  ["Truck rolled by with the bass turned up high", xn, xd],
  ["Stran-ger in feath-ers who caught my eye", yb, yd],
  ["Dipped her thumb in a pot full of gold", x2, xd],
  ["Smeared on my cheek, and the stuff was cold", y2, yd],
  ["Laughed, hold still now, and don't make a fuss", x2, xd],
  ["Gold on your face, now you're one of us", y2, yd]
]
v2 = [
  ["Three weeks home in the cold and the rain", xn, xd],
  ["Gold in a ring round the show-er drain", yn, yd],
  ["Type a word and it shines in the keys", xn, xd],
  ["One in my pass-port, just look at these", yb, yd],
  ["Ev-ery speck is a ti-ny gold screen", x2, xd],
  ["Plays me a clip of the things I've seen", y2, yd],
  ["Truck and horns and the heat and the dust", x2, xd],
  ["Laugh in my ear, now you're one of us", y2, yd]
]
p1 = [
  ["All day I danced till the sun went down", %i[g4 g4 g4 bb4 r g4 g4 bb4 g4 a4 r], yd],
  ["Flew back home to my grey lit-tle town", %i[bb4 bb4 d5 r bb4 bb4 d5 bb4 bb4 c5 r], xd]
]
p3n = %i[d5 d5 d5 r d5 d5 d5 c5 r]; p3d = "33422116a"
p4n = %i[d5 d5 d5 bb4 bb4 d5 d5 d5 d5 e5 r]; p4d = "21122222288"
p2a = [["Scrubbed my face, washed all my clothes", p3n, p3d], ["Thought it was gone, but ev-ery-where I go", p4n, p4d]]
p2b = [["Scrub my face, wash all my clothes", p3n, p3d], ["Think that it's gone, but ev-ery-where I go", p4n, p4d]]
# the hook: a tresillo chant on A that leaps a fourth onto GLIT-ter, then straight 8ths into the list
m = %i[a4 a4 a4 d5 c5 a4 c5]
hd = "332222242244"
c3 = ["One day on the road and it won't let go of me", %i[d5 d5 a4 c5 d5 c5 d5 f5 d5 d5 c5 bb4 r], "3311422222244"]
c4n = %i[a4 a4 a4 d5 c5 f5 d5 e5 c5 r g4 c5 r]
c4 = ["Still find-ing glit-ter, glit-ter, glit-ter on me", c4n, "3322222222244"]
ch_a = [
  ["Still find-ing glit-ter, in my hair, in my sheets", m + %i[d5 d5 c5 bb4 r], hd],
  ["Still find-ing glit-ter, in the car, on the seats", m + %i[e5 e5 d5 c5 r], hd], c3, c4
]
ch_b = [
  ["Still find-ing glit-ter, in my tea, in my bread", m + %i[d5 d5 c5 bb4 r], hd],
  ["Still find-ing glit-ter, on the cat, in my head", m + %i[e5 e5 d5 c5 r], hd], c3, c4
]
yd2 = "2132222242244"
ch_c = [
  ["You'll be find-ing glit-ter, in your hair, in your sheets", %i[a4] + m + %i[d5 d5 c5 bb4 r], yd2],
  ["You'll be find-ing glit-ter, in the car, on the seats", %i[a4] + m + %i[e5 e5 d5 c5 r], yd2],
  ["One day on the road and it won't let go, you'll see", c3[1], c3[2]],
  ["You'll be find-ing glit-ter, glit-ter, glit-ter like me", %i[a4] + c4n, "21322222222244"]
]
tease = ["Still find-ing glit-ter", %i[a4 a4 a4 d5 c5 r], "33224i"]
br = [
  ["No more scrub-bing, let it stay", %i[a4 a4 c5 a4 g4 g4 f4 r], "44444462"],
  ["Jar on my desk for the specks I save", %i[a4 a4 a4 c5 a4 a4 g4 f4 g4 r], "4224224462"],
  ["One more thing, and I did it to-night", %i[c5 c5 d5 c5 c5 d5 c5 a4 c5 r], "4442242262"],
  ["Booked my seat on next year's flight", %i[c5 c5 d5 c5 a4 g4 f4], "4444448"]
]
bu = [
  ["One year on in the same morn-ing sun", xn, xd],
  ["Gold on my thumb, and the feath-ers on", yn, yd],
  ["Some-one stands just like I did last year", x2, xd],
  ["Thumb on their cheek, and I say it clear", y2, yd]
]
us = [["Now you're one of us", %i[f4 g4 a4 bb4 c5 r], "444488"]]
tag = [["Still find-ing glit-ter, glit-ter, glit-ter on me", %i[a4 a4 a4 d5 c5 f5 d5 e5 c5 r c5 f5], "33222222284c"]]

sh = ->(n = 12, len = 1.5, a = 1) { -> { shower n, len, a } }
# sparkle cues for one 8-bar pass of the hook: every "glitter" gets a burst
glit = ->(o) { [[o + 2, sh[]], [o + 10, sh[]], [o + 26, sh[9, 1]], [o + 27, sh[9, 1]], [o + 28, sh[14, 2]]] }

# ---- sections
define :intro do
  puts "SECTION: Intro"
  kit [z, z, z, z, kx, k4, k4, "x...x...x......."], [rm, rm, rm, rm, sn, sg, sn, "...s..S........."], [iv] * 4 + [ir] * 4, [z] * 4 + [t8] * 4
  toms [z, z, z, "............hmml", z, z, z, "..........hhmmll"]
  shaker 32, 0.7
  # the pan states the hook tune before anyone sings it, doubled an octave up
  tune = [[m, "3322222"], [%i[d5 d5 c5 bb4 d5 f5 bb5], "4224112"], [m, "3322222"], [%i[e5 e5 d5 c5 e5 g5 c6], "4224112"]]
  pans tune + [st[:dh], [%i[r bh d5 d5 c5 bb4 f5 bb5], "22222411"], st[:fh], [%i[r ch e5 e5 d5 c5 r], "2222224"]]
  in_thread do
    with_fx :reverb, room: 0.6, mix: 0.25 do
      (tune + [[m, "3322222"], [[:r], "g"], [m, "3322222"]]).each { |ns, ds| sq ns, ds, ->(n, b) { panv.call(note(n) + 12, b, 0.32, -0.3) } }
    end
  end
  in_thread { sleep 16; low cbass }
  in_thread { sleep 16; pump %i[dm bb f c], 0.8, 95 }
  vocal [tease, tease], :both, 16
  cues [[2, sh[]], [10, sh[]], [16, -> { horn [[1.5, %i[d4 a4 d5]]] }], [18, sh[]], [26, sh[]]]
  sleep 32
end

# verse (16 bars): line, pan answer, line, pan answer. opts: quiet = bars before the kick comes in
define :verse do |num, lines, quiet, evs|
  puts "SECTION: Verse #{num}"
  kit [z] * quiet + [kx, k4] * ((16 - quiet) / 2), [rm] * 8 + [sn, sg] * 3 + [sn, "...s..S...s.s.ss"], [iv] * 8 + [ir] * 8, [z] * 8 + [t8] * 8
  toms [z] * 15 + ["............hmml"]
  shaker 32, 0.6 if num == 2
  in_thread { sleep 32; shaker 32, 0.7 }
  low vbass * 4, 0.8
  o = num == 1 ? 0 : 4
  bars = (0..3).flat_map { |i| [st[:f], lk[:bb, licks[(o + 2 * i) % 8]], st[:c], lk[:bb, licks[(o + 2 * i + 1) % 8]]] }
  pans bars, 0.85
  vocal lines
  cues evs
  sleep 64
end

# pre-chorus: the bass pedals 8ths up the scale (Gm - Am - Bb - C); full = 8 bars, otherwise only the last 4
define :pre do |num, lines, full|
  puts "SECTION: Pre-chorus #{num}"
  n = full ? 8 : 4
  kit [kx, k4] * (n / 2 - 1) + [kx, "x......."  + "........"], (full ? [sn, sg, sn, sg] : []) + ["s.s.s.s.s.s.s.s.", "s.s.s.s.s.s.s.ss", "sqsqsqsqsqsqsqsq", "S..............."],
      [ir] * (n - 1) + ["X.xxX.xx........"], [t8] * (n - 1) + [z]
  toms [z] * (n - 1) + ["........h.hmmlll"]
  ped = ->(r, o = r) { [[r, r, r, o, r, r, r, o], "22222222"] }
  low (full ? [ped[:g2], ped[:a2], ped[:bb2], ped[:c3]] : []) + [ped[:g2, :g3], ped[:a2, :a3], ped[:bb2, :bb3], [%i[c3 r], "4c"]]
  in_thread do
    with_fx :lpf, cutoff: 75, cutoff_slide: n * 4 do |f|
      control f, cutoff: 115
      (%i[gm am b2 c2] * (n / 4)).each_with_index { |c, i| pad.call(c, i == n - 1 ? 2 : 4, 1.1, 110); sleep 4 }
    end
  end
  pans (full ? [st[:gm], st[:am], st[:bb], st[:c]] : []) + [st[:gm], st[:am], st[:bb], [%i[r c r], "22c"]], 0.85
  in_thread do
    sleep((n - 4) * 4)
    riser 14
    s = sample :drum_roll, finish: 0.875, amp: 0.8, amp_slide: 14, pan: 0.2
    control s, amp: 4
  end
  cues [[n * 4 - 2, -> { horn [[0.5, %i[g4 c5 e5]], [0.5, %i[g4 c5 e5]], [1, %i[g4 c5 e5]]] }]]
  vocal lines
  sleep n * 4
end

# the hook (16 bars = 24 s): one 8-bar chorus sung twice. big = final chorus
define :chorus do |num, first, second, big|
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{big ? ', final' : ''})"
  kit [kx, k4] * 8, [sn, sg] * 3 + [sn, "...s..S....s.sss"] + [sn, sg] * 3 + [sn, "...s..S.s.s.ssss"], [ir] * 16, [t16] * 16
  toms [z] * 7 + ["............hmml"] + [z] * 7 + ["........h.hmmlll"]
  shaker 64
  low cbass * 4
  pump %i[dm bb f c] * 4, 1, (big ? 108 : 100)
  pans cpans * 2, (big ? 1 : 0.9)
  crash
  in_thread { sleep 32; crash }
  vocal first, (big ? :both : :lead)
  vocal second, :both, 32
  # second pass (both passes in the final chorus): the pan doubles the title an octave up, the whistle answers
  dbl = [[m, "3322222"], [[:r], "g"], [m, "3322222"], [%i[r r], "gw"], [c4n[0, 7], "3322222"], [[:r], "g"]]
  in_thread do
    sleep(big ? 0 : 32)
    with_fx :reverb, room: 0.6, mix: 0.3 do
      (dbl * (big ? 2 : 1)).each { |ns, ds| sq ns, ds, ->(n, b) { panv.call(note(n) + 12, b, 0.4, -0.35) } }
    end
  end
  ws = [[38, [[0.5, :f7], [0.5, :f7], [1, :d8]]], [46, [[0.5, :g7], [0.5, :g7], [1, :c8]]], [54, [[0.5, :f7], [0.5, :f7], [1, :d8]]]]
  evs = glit[0] + glit[32] + ws.map { |b, p| [b, -> { whistle p }] }
  evs += ws.map { |b, p| [b - 32, -> { whistle p }] } if big
  cues evs.sort_by { |b, _| b }
  sleep 64
end

# bridge (8 bars): half-time chant, only kick and iron under the lead and the crowd
define :bridge do
  puts "SECTION: Bridge"
  kit ["X.......x......."] * 4 + ["X.......x.....x."] * 3 + ["X.......x...x.x."], nil,
      ["X...x.x.X...x.x."] * 6 + ["X.x.X.x.X.x.X.x.", "X.xxX.xxX.xxX.xx"]
  vocal br, :both
  cues [[12, sh[10, 2]], [30, -> { whistle [[0.5, :a7], [0.5, :a7], [1, :c8]] }]]
  sleep 32
end

# build (10 bars): the verse tune, a year on, over a rising kit; then five unison hits on "now you're one of us"
define :build do
  puts "SECTION: Build"
  kit [kx, k4] * 4 + ["X...X...X...X...", "X..............."], [rm] * 4 + ["s.s.s.s.s.s.s.s.", "s.s.s.s.s.s.s.ss", "sqsqsqsqsqsqsqsq", "SqSqSqSqSSSSSSSS", "S...S...S...S...", "S.......qqqqssSS"],
      [iv] * 4 + [ir] * 4 + ["X...X...X...X...", "X..............."], [z] * 4 + [t8] * 4 + [z, z]
  toms [z] * 9 + ["........hhmmllll"]
  low vbass * 2 + [[%i[f2 g2 a2 bb2], "4444"], [%i[c3 r], "88"]], 0.85
  pans [st[:f], lk[:bb, licks[0]], st[:c], lk[:bb, licks[1]], st[:f], lk[:bb, licks[2]], st[:c], st[:bb],
        [%i[f g4 a4 bb4], "4444"], [%i[ch r], "88"]], 0.85
  in_thread { sleep 16; riser 16; s = sample :drum_roll, amp: 0.8, amp_slide: 16, pan: 0.2; control s, amp: 4 }
  in_thread { sleep 32; with_fx(:lpf, cutoff: 110) { pad.call(:f, 4, 1.2, 110); sleep 4; pad.call(:c, 2, 1.3, 115); sleep 4 } }
  vocal bu
  vocal us, :both, 32
  cues [[8, sh[10, 1.5]], [32, -> { horn [[1, %i[f3 f4]], [1, %i[g3 g4]], [1, %i[a3 a4]], [1, %i[bb3 bb4]], [2, %i[c4 g4 c5]]] }], [36, sh[16, 3, 1.2]]]
  sleep 40
end

# outro (4 bars): the last line once more, finally landing on F
define :outro do
  puts "SECTION: Outro"
  kit [kx, "X...x..........." , "X...............", z], [sn, "...s............", z, z], [ir, "X.xxX...........", z, z], [t16, "ttTt............", z, z]
  toms [z, "............hmml", z, z]
  low [cbass[0], [%i[c3 c4 r], "22c"]]
  in_thread { sleep 8; bass.call(:f2, 8, 1.1) }
  pans [st[:dh], [%i[r ch r], "22c"], [%i[fh f5 c6 f6], "4444"]], 1
  pump [:dm], 1, 105
  in_thread { sleep 4; pad.call(:c, 1.5, 1, 105); sleep 4; with_fx(:slicer, phase: 1, wave: 0, invert_wave: 1, amp_min: 0.5) { pad.call(:f, 7, 1.3, 110); sleep 8 } }
  in_thread { sleep 8; crash }
  vocal tag, :both
  cues [[2, sh[]], [3, sh[9, 1]], [4, sh[9, 1]], [8, sh[30, 6, 1.2]]]
  sleep 16
end

# ---- arrangement (160 BPM: one bar = 1.5 s)
intro                                                             # 0:00  pan plays the hook, sparkles, then the kick and the crowd's tease
verse 1, v1, 0, [[36, sh[8, 1.5, 0.8]], [56, sh[8, 1.5, 0.8]]]    # 0:12  the kerb, the stranger, the thumb of gold
pre 1, p1 + p2a, true                                             # 0:36  danced all day, flew home, scrubbed
chorus 1, ch_a, ch_b, false                                       # 0:48  TIKTOK HOOK
verse 2, v2, 4, [[8, sh[8, 1.5, 0.8]], [19, sh[6, 1, 0.8]], [34, sh[6, 1, 0.8]]]  # 1:12  three weeks home: drain, keys, passport
pre 2, p2b, false                                                 # 1:36  still scrubbing
chorus 2, ch_a, ch_b, false                                       # 1:42  hook
bridge                                                            # 2:06  half-time chant: the jar, the flight
build                                                             # 2:18  a year on, the thumb is his: "now you're one of us"
chorus 3, ch_a, ch_c, true                                        # 2:33  final hook: "you'll be finding glitter"
outro                                                             # 2:57  last line lands on F, sparkles ring out
