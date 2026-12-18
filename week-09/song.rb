# Title: Fourteen Floors
# Week: 09
# Genre: new jack swing
# BPM: 106
# Key: G# minor
# Meter: 4/4, 16ths swung 63% (bar = 4 beats)
# Tuning: perc_bell rpitch -1.49 (rings on G#7), drum_cowbell rpitch -4.45 (D#6), toms rpitch 4.24 / 0.24 / -2.76 (D#3 B2 G#2)
use_bpm 106
use_random_seed 1409

# ---- swing grid: one slot = a 16th; odd slots land 0.065 beat late (0.315 + 0.185 = 63 % swing)
sw = ->(p) { p * 0.25 + (p.odd? ? 0.065 : 0) }
# a bar or phrase: ns = notes / chord names (:r = rest), ds = their lengths in slots (base-36 digits: a = 10, g = 16)
define :phr do |ns, ds, fn|
  q = 0
  ns.each_with_index do |n, i|
    d = ds[i].to_i(36)
    b = sw[q + d] - sw[q]
    fn[n, b] unless n == :r
    sleep b
    q += d
  end
end
# 16-step drum rows, one string per bar
define :rows do |rs, fn|
  rs.each do |r|
    16.times do |i|
      fn[r[i]] unless r[i] == "."
      sleep(i.even? ? 0.315 : 0.185)
    end
  end
end
# overlay two rows (the second wins where it plays)
ov = ->(a, b) { a.chars.zip(b.chars).map { |x, y| y == "." ? x : y }.join }

# ---- voices
# vocal guide: a nasal double pulse; the harmony voice only sings in the last chorus
lead = ->(n, b) {
  synth :dpulse, note: n, amp: 0.85, detune: 0.12, pulse_width: 0.2, dpulse_width: 0.3,
        attack: 0.02, sustain: [b - 0.14, 0.06].max, release: 0.12, cutoff: 112
}
harm = ->(n, b) {
  synth :dpulse, note: n, amp: 0.3, pan: 0.3, detune: 0.1, pulse_width: 0.25, dpulse_width: 0.3,
        attack: 0.03, sustain: [b - 0.14, 0.06].max, release: 0.12, cutoff: 105
}
# slap-style fm bass: the modulation follows the envelope, so every note starts bright and closes; pops from G#2 up
bass = ->(n, b) {
  pop = note(n) > 43
  synth :fm, note: n, amp: (pop ? 1.3 : 1.8), divisor: 1, depth: (pop ? 4 : 3), attack: 0.005, decay: 0.15,
        sustain_level: 0.5, sustain: [b - 0.25, 0.02].max, release: 0.08, cutoff: 100
}
# chords, voiced from B3 up (the bass has the roots)
vo = {
  gm: %i[b3 ds4 fs4 as4], cm: %i[b3 e4 gs4 ds5], dx: %i[g3 cs4 fs4 as4],            # verse keys: G#m9 C#m9 D#7#9
  p1: %i[e4 gs4 b4 ds5], p2: %i[fs4 as4 cs5 fs5], p3: %i[gs4 b4 cs5 fs5], p4: %i[b4 e5 gs5 b5],  # pre: C#m9 D#m7 E6/9 F#11
  bm: %i[ds4 fs4 as4 ds5], da: %i[ds4 g4 as4 cs5], g7: %i[ds4 fs4 gs4 b4], cn: %i[f4 gs4 b4 ds5],   # Bmaj7 D#7/A# G#m7 C#9
  em: %i[e4 gs4 b4 ds5], dh: %i[g4 as4 cs5 fs5], gr: %i[b3 fs4 as4 ds5],                        # Emaj7 D#7#9 G#m9
  x1: %i[fs4 as4 ds5], x2: %i[g4 as4 cs5], x3: %i[ds4 g4 as4],                                  # the three-hit cell
  y1: %i[fs4 b4 ds5], y2: %i[fs4 as4 cs5], y3: %i[ds4 fs4 as4],                                 # the cell over G#m
  b1: %i[fs4 b4 ds5], b2: %i[fs4 as4 ds5], b3: %i[e4 gs4 ds5], b4: %i[ds4 fs4 cs5],             # bridge: G#m7 F#6 Emaj7 D#m7
  b5: %i[e4 b4 ds5], b6: %i[e4 b4 cs5], b7: %i[ds4 fs4 as4 cs5]                                 # C#m9 F#11 Bmaj9
}
# fm bell keys (1:3 ratio): a chord name or one note
keys = ->(c, b, a = 1, pan = -0.25) {
  (vo[c] || [c]).each do |n|
    synth :fm, note: n, amp: 0.3 * a * (vo[c] ? 1 : 2.2), pan: pan, divisor: 0.3333, depth: 6, attack: 0.004, decay: 0.25,
          sustain_level: 0.3, sustain: [b - 0.3, 0].max, release: 0.3, cutoff: 115
  end
}
# orchestra-hit stab: supersaw chord, a pulse above and one below, always short
hit = ->(c, b, a = 1) {
  ns = vo[c]
  len = [b * 0.6, 0.3].min
  ns.each_with_index do |n, i|
    synth :supersaw, note: n, amp: 0.3 * a, attack: 0.004, sustain: len, release: 0.12, cutoff: 114, pan: (i.even? ? -0.3 : 0.3)
  end
  synth :pulse, note: note(ns[-1]) + 12, amp: 0.14 * a, pulse_width: 0.3, attack: 0.004, sustain: len, release: 0.1, cutoff: 120
  synth :pulse, note: note(ns[0]) - 12, amp: 0.2 * a, pulse_width: 0.4, attack: 0.004, sustain: len, release: 0.1, cutoff: 105
}
# drums
kick = ->(c) {
  a = { "X" => 1.2, "x" => 1, "o" => 0.45 }[c]
  sample :bd_klub, amp: 1.5 * a
  sample :bd_zum, rpitch: 2.18, amp: 0.9 * a
}
snare = ->(c) {
  sample :drum_snare_hard, amp: 1.3
  synth :noise, amp: 0.5, attack: 0, sustain: 0.04, release: 0.08, cutoff: 125
}
perc = ->(c) {
  case c
  when "g" then sample :drum_snare_hard, amp: rrand(0.22, 0.32), pan: 0.1                        # swung ghost
  when "S" then sample :drum_snare_hard, amp: 1.2
  when "a", "b", "f", "F" then sample :elec_hi_snare, amp: { "a" => 0.4, "b" => 0.6, "f" => 0.9, "F" => 1.2 }[c], pan: -0.15
  when "c" then sample :drum_cowbell, rpitch: -4.45, amp: 0.45, pan: 0.35
  when "1", "2", "3" then sample :drum_tom_mid_hard, rpitch: [4.24, 0.24, -2.76][c.to_i - 1], amp: 0.9, pan: [-0.3, 0, 0.3][c.to_i - 1]
  when "r", "l", "b"                                                                              # footsteps on the stairs
    sample :drum_snare_hard, finish: 0.12, hpf: 95, amp: 1.4, pan: 0.35 unless c == "l"
    time_warp(c == "b" ? 0.03 : 0) { sample :drum_snare_hard, finish: 0.1, hpf: 90, rate: 0.9, amp: 1.4, pan: -0.35 } unless c == "r"
  end
}
hat = ->(c) {
  case c
  when "o" then sample :drum_cymbal_open, amp: 0.6, finish: 0.25, release: 0.05, pan: -0.2
  when "C" then sample :drum_splash_hard, amp: 0.55, pan: 0.2
  else sample :drum_cymbal_closed, amp: (c == "H" ? 1.3 : 0.7) * rrand(0.85, 1.1), pan: -0.2
  end
}
# the elevator: a ding on G# (the bell's ring is tuned to G#7, sines give it a body), and the doors
ding = ->(a = 1) {
  sample :perc_bell, rpitch: -1.49, hpf: 95, lpf: 110, amp: 2.4 * a, sustain: 0.9, release: 0.8
  synth :beep, note: :gs6, amp: 0.35 * a, attack: 0.002, release: 0.9
  synth :beep, note: :gs5, amp: 0.12 * a, attack: 0.002, release: 0.5
}
door = ->(open) {
  sample :ambi_swoosh, rate: (open ? 1.6 : 1.3), hpf: 70, amp: 2, pan: (open ? -0.3 : 0.3)
  s = synth :noise, amp: 0.3, attack: 0.3, sustain: 0.1, release: 0.5, cutoff: (open ? 90 : 122), cutoff_slide: 0.9, pan: (open ? -0.3 : 0.3)
  control s, cutoff: (open ? 122 : 85)
}
rise = ->(b) {
  s = synth :noise, amp: 0.45, attack: b, sustain: 0, release: 0.05, cutoff: 80, cutoff_slide: b
  control s, cutoff: 126
}
# a floor number: the ding plus the sung pitch an octave up on the bell keys
cnt = ->(n) { ding.call; keys[n, 1.5, 0.6, 0.25] }

# ---- layers (each starts its own thread)
# kit: rows for kick, backbeat snare (reverb -> compressor -> gate that opens on 2 and 4), perc and hats
define :kit do |k, s, p, h|
  in_thread { rows k, kick } if k
  if s
    in_thread do
      with_fx :slicer, phase: 2, wave: 1, pulse_width: 0.22, phase_offset: 0.5, smooth: 0.01 do
        with_fx :compressor, threshold: 0.2, slope_above: 0.4, amp: 3 do
          with_fx(:reverb, room: 0.85, mix: 0.55, damp: 0.3) { rows s, snare }
        end
      end
    end
  end
  in_thread { rows p, perc } if p
  in_thread { rows h, hat } if h
end
define :low do |bars|
  in_thread { bars.each { |b| phr(b[0], b[1], bass) } }
end
define :comp do |bars, a = 1|
  in_thread { with_fx(:reverb, room: 0.6, mix: 0.25) { bars.each { |b| phr(b[0], b[1], ->(c, d) { keys[c, d, a] }) } } }
end
define :stab do |bars, a = 1|
  in_thread { with_fx(:reverb, room: 0.7, mix: 0.3) { bars.each { |b| phr(b[0], b[1], ->(c, d) { hit[c, d, a] }) } } }
end
# ear candy: [[bar, slot, proc], ...] in time order
define :candy do |evs|
  in_thread do
    with_fx :reverb, room: 0.7, mix: 0.3 do
      t = 0
      evs.each do |b, s, f|
        x = b * 4 + sw[s]
        sleep x - t
        t = x
        f.call
      end
    end
  end
end
# the vocal guide: lines = [[lyric, notes, lengths in slots, harmony notes or nil], ...] sung back to back
define :vox do |lines|
  in_thread do
    with_fx :reverb, room: 0.55, mix: 0.2 do
      q = 0
      lines.each do |txt, ns, ds, hs|
        puts "VOX: #{txt}"
        ns.each_with_index do |n, i|
          d = ds[i].to_i(36)
          b = sw[q + d] - sw[q]
          lead[n, b] unless n == :r
          harm[hs[i], b] if hs && hs[i] != :r
          sleep b
          q += d
        end
      end
    end
  end
end

# ---- patterns
z = "." * 16
n1 = [[:r], "g"]                                             # a silent bar
ka = "x..x..x...x....."; kb = "x..x...x..xx...."            # chorus kick: the swung 16th before the backbeat
kv = "x..x......x....."; kw = "x..x...x..x....."            # verse kick
sb = "....s.......s..."
ga = ".......g.......g"; gb = ".......g.g.....g"
cb = "..c...c...c..c.."
hv = "H.h.H.hhH.h.H.hh"; hx = "H.hhH.hhH.hhH.hh"
h1 = "HhhhHhhhHhhhHhhh"; h2 = "HhhhHhhhHhhhHho."; hc = "ChhhHhhhHhhhHhhh"
# slap bass, one bar each: thumb on the root, pops an octave up, a walk into the next chord
bl = {
  g1: [%i[gs1 gs1 r gs2 r fs2 gs2 r ds2 fs2], "3121311211"], g2: [%i[gs1 gs1 r gs2 r fs2 gs2 b1 c2], "312131122"],
  c: [%i[cs2 cs2 r cs3 r b2 cs3 cs2 d2], "312131122"], d: [%i[ds2 ds2 r ds3 r ds2 cs2 b1 as1], "312112222"],
  d2: [%i[ds2 ds2 r ds3 r ds2 r ds2 d2], "312112222"],
  dm: [%i[ds2 ds2 r ds3 r cs3 ds3 ds2 ds2], "312131122"], e: [%i[e2 e2 r e3 r ds3 e3 e2 f2], "312131122"],
  f: [%i[fs2 fs3 fs2 fs3 fs2 fs3 fs2 r], "22222222"],
  c1: [%i[b1 b1 r b2 r fs2 b2 r b1], "312131122"], c2: [%i[as1 as1 r as2 r g2 as2 r a1], "312131122"],
  c3: [%i[gs1 gs1 r gs2 r fs2 gs2 b1 c2], "312131122"], c4: [%i[cs2 cs2 r cs3 r b2 cs3 cs2 c2], "312131122"],
  c6: [%i[as1 as1 r as2 r cs2 ds2], "3121522"], c7: [%i[e2 e2 r e3 r ds2 ds2 ds3 r as1], "3121131112"],
  c8: [%i[gs1 r], "6a"]
}
kc = ->(c) { [[:r, c, :r, c, :r, c, :r], "3131224"] }       # verse keys: three clipped chords a bar
kcell = [%i[r dx r dx r dx ds6 cs6 as5], "313122112"]       # ... and the three notes "inside my head"
# orchestra hits in the chorus; bars 1-2 end with the three-hit cell (the three words he does not say)
st = [
  [%i[bm bm r x1], "31a2"], [%i[x2 x3 r da da r], "352114"], [%i[r g7 r g7 r g7 r], "2222224"],
  [%i[cn r cn r cn cn r], "3321124"], [%i[r bm r bm r bm r], "2222224"], [%i[da r da r], "312a"],
  [%i[em em dh dh], "4444"], [%i[gr r], "4c"]
]

# ---- the vocal guide
# verse melody: long line (10 syllables), short answer (7); "three short words" sings the cell D#5 C#5 A#4
ra = "2221122112"; rs = "21322141"
vm = [
  [%i[gs4 fs4 gs4 fs4 ds4 fs4 fs4 gs4 gs4 b4], ra], [%i[gs4 gs4 b4 gs4 fs4 ds4 gs4 r], rs],
  [%i[b4 gs4 b4 gs4 e4 gs4 gs4 b4 b4 cs5], ra], [%i[ds5 cs5 as4 fs4 as4 fs4 as4 r], rs],
  [%i[gs4 fs4 gs4 fs4 ds4 fs4 fs4 gs4 gs4 b4], ra], [%i[gs4 gs4 b4 gs4 fs4 ds4 gs4 r], rs],
  [%i[b4 gs4 b4 gs4 e4 gs4 gs4 b4 cs5 ds5], ra], [%i[ds5 cs5 as4 as4 cs5 ds5 fs5 r], rs]
]
v1 = ["Mon-day morn-ing, you lock up Four-teen B", "Pep-per's bark-ing bye at me",
      "Three months in and I still have nev-er said", "Three short words in-side my head",
      "You press down and you check your hair, your coat", "Got my line, I clear my throat",
      "Thir-ty sec-onds from four-teen to the street", "Ten a word, how hard's that be"]
v2 = ["Tues-day morn-ing: they say it's gon-na rain", "Wednes-day: Oat milk, same a-gain",
      "Thurs-day morn-ing: did Pep-per eat my shoe", "An-y-thing ex-cept the truth",
      "I've got lines for the whole ride, ev-ery floor", "Weath-er, cof-fee, dog, then door",
      "I can talk from your door down to the street", "Nev-er get to what I mean"]
# pre-chorus: three two-word punches, each a step higher, then the ramp up to the title note
pm = [[%i[cs5 b4 r gs4 b4 b4 cs5], "2231224"], [%i[ds5 cs5 r as4 cs5 cs5 ds5], "2231224"],
      [%i[e5 ds5 r b4 cs5 ds5 cs5 ds5 e5 ds5 e5 fs5], "242224224224"]]
# chorus: every floor number is one scale step lower (14 = G#5 ... 8 = A#4); the lobby is the tonic
c1n = %i[gs5 gs5 fs5 ds5 fs5 ds5 r]
c2 = [%i[fs5 fs5 e5 e5 ds5 ds5 r cs5 ds5 f5 ds5 r], "22312221124a"]
c3 = [%i[cs5 b4 as4 as4 b4 b4 cs5 cs5 ds5 cs5 r], "44312222246"]
c4 = [%i[gs5 gs5 fs5 ds5 ds5 fs5 ds5 cs5 as4 gs4], "2221122224"]
ch = [
  ["Four-teen floors to say it", c1n, "223122k"],
  ["Thir-teen, twelve, e-lev-en, I de-lay it", *c2],
  ["Ten, nine, eight, I'm run-ning out of build-ing", *c3],
  ["Four-teen floors, and I still ain't said a thing", *c4],
  ["Have a good one", %i[r b4 b4 ds5 b4], "42222"]
]
ily = "I love you"
chl = [
  ["Four-teen floors to say it", c1n, "2231222", %i[ds5 ds5 ds5 b4 ds5 b4 r]],
  [ily, %i[ds5 cs5 as4 r], "2358", %i[as4 as4 g4 r]],
  ["Thir-teen, twelve, e-lev-en, why de-lay it", *c2],
  ["Ten, nine, eight, we've got a lot of build-ing", *c3],
  ["Four-teen floors, and I say it ev-ery ding", *c4, %i[e5 e5 ds5 b4 b4 ds5 cs5 as4 g4 ds4]],
  [ily, %i[r ds5 cs5 b4], "2235", %i[r b4 as4 gs4]]
]
# bridge: each line a step lower, like flights of stairs; "six" and "five" land on scale steps 6 and 5
br = [
  ["Fri-day: sign says Out of Or-der", %i[ds5 cs5 r b4 b4 b4 as4 gs4 gs4], "222112222"],
  ["So we take the stairs, no bell, no doors", %i[r as4 as4 cs5 as4 as4 gs4 fs4 fs4 fs4], "2112222112"],
  ["No more count-down I can hide be-hind", %i[b4 b4 gs4 gs4 fs4 fs4 gs4 fs4 e4], "222211222"],
  ["Just your foot-steps fall-ing in with mine", %i[as4 as4 fs4 fs4 fs4 ds4 fs4 ds4 ds4], "222211222"],
  ["Some-where be-tween six and five", %i[gs4 gs4 b4 cs5 e5 cs5 ds5], "2222313"],
  ["I stall, out of breath, let it fall", %i[cs5 cs5 r b4 b4 cs5 gs4 fs4 e4], "131222114"],
  [ily, %i[ds5 cs5 b4], "448"],
  ["And you say it right back", %i[r b4 b4 cs5 b4 cs5 ds5], "8112112"]
]
ou = [
  ["Sev-en, six, five", %i[fs5 fs5 e5 ds5], "2246"], [ily, %i[ds5 cs5 b4 r], "2358"],
  ["Four, three, two", %i[cs5 b4 as4], "446"], [ily, %i[ds5 cs5 as4 r], "2358"],
  ["One", %i[gs4 r], "6a"],
  ["And you grin: Have a good one", %i[b4 b4 ds5 b4 b4 ds5 b4], "2242226"]
]
# dings on every floor number: [bar, slot, sung note an octave up]
fl = ->(a) { a.map { |b, s, n| [b, s, -> { cnt[n] }] } }
dd = ->(b) { [[b, 0, ding], [b, 3, -> { ding[0.8] }], [b, 4, -> { door[true] }]] }   # two dings: going down, doors open

# ---- sections
define :intro do
  puts "SECTION: Intro"
  kit [ka, kb, ka, kb], [sb] * 4, [ga, gb, ga, ".......g.....fff"], [hc, hv, hv, hv]
  low [bl[:g1], bl[:g2], bl[:c], bl[:d]]
  comp [kc[:gm], kc[:gm], kc[:cm], kc[:dx]]
  stab [[%i[gr r], "4c"], [%i[r y1 y2 y3], "6235"], [%i[p1 r], "4c"], [%i[dh r x1 x2 x3], "33235"]]
  candy [[0, 0, ding], [0, 2, -> { door[true] }], [2, 0, ding]]
  sleep 16
end

# verse: sparse kit, slap bass, clipped bell chords; the elevator arrives in the last bar
define :verse do |num, txts|
  puts "SECTION: Verse #{num}"
  two = num == 2
  fill = ".......g......ff"
  kit [kv, kw] * 4, [sb] * 8, (two ? [ov[cb, ga], ov[cb, gb]] * 3 + [ov[cb, ga], fill] : [ga, gb] * 3 + [ga, fill]),
      (two ? [hx] * 8 : [hv] * 4 + [hx] * 4)
  low [bl[:g1], bl[:g2], bl[:c], bl[:d], bl[:g1], bl[:g2], bl[:c], bl[:d2]]
  comp [kc[:gm], kc[:gm], kc[:cm], kcell, kc[:gm], kc[:gm], kc[:cm], kc[:dx]], 0.9
  ans = two ? [%i[r gr gr], "d12"] : n1
  stab [n1, ans, n1, n1, n1, ans, n1, [%i[r dh dh], "c22"]]
  candy [[7, 12, ding], [7, 14, -> { door[true] }]]
  vox txts.each_with_index.map { |t, i| [t, *vm[i]] }
  sleep 32
end

# pre-chorus: the bass climbs C# D# E F#, hits answer each punch, a snare roll and a riser lead to the count
define :pre do |num, l1, l2|
  puts "SECTION: Pre-Chorus #{num}"
  kit ["x..x......x.....", "x..x......x.....", "x..x..x...x.....", "x...x...x...x..."], [sb, sb, sb, "....s..........."],
      [ga, ga, gb, "a.a.b.b.bbfffFF."], [hv, hv, hx, "HhhhHhhhHhhhHh.."]
  low [bl[:c], bl[:dm], bl[:e], bl[:f]]
  comp [[[:p1], "g"], [[:p2], "g"], [[:p3], "g"], [[:p4], "g"]], 0.8
  stab [[%i[r p1 p1 r], "4219"], [%i[r p2 p2 r], "4219"], [%i[r p3 p3 r], "4219"], [%i[p4 p4 p4 p4 p4 r], "442222"]]
  cl = [num == 3 ? 1 : 0, 4, -> { door[false] }]
  candy (num == 3 ? [[0, 0, ding], cl] : [cl]) + [[2, 0, -> { rise[7.5] }]]
  vox [[l1, *pm[0]], [l2, *pm[1]], ["Deep breath, here it comes, here it comes, here it comes", *pm[2]]]
  sleep 16
end

# chorus (8 bars, 18 s): a ding on every floor number, the three-hit cell in the gap, tom fall,
# two dings as the doors open, then the band stops for what he actually says
define :chorus do |num|
  last = num == 3
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{last ? ', last' : ''})"
  pr = [ga, ".......g.....f.f", ga, ".......g.g..f.ff", ga, "........1.12.233", gb, z]
  pr = pr.each_with_index.map { |r, i| i < 5 ? ov[cb, r] : r } if num > 1
  kit [ka, kb, ka, kb, ka, "x..x............", "x.......x.......", "X..............."],
      [sb, sb, sb, sb, sb, "....s...........", sb, z], pr, [hc, h2, h1, h2, h1, "HhhhHhhh........", h1, z]
  low [bl[:c1], bl[:c2], bl[:c3], bl[:c4], bl[:c1], bl[:c6], bl[:c7], bl[:c8]]
  comp [[[:bm], "g"], [[:da], "g"], [[:g7], "g"], [[:cn], "g"], [[:bm], "g"], [[:da], "g"], [%i[em dh], "88"], [%i[gr r], "6a"]], 0.6
  stab st, (last ? 1.1 : 1)
  ev = fl[[[0, 0, :gs6], [2, 0, :fs6], [2, 4, :e6], [2, 8, :ds6]]]
  ev += [[3, 6, :ds6], [3, 8, :cs6], [3, 11, :b5]].map { |b, s, n| [b, s, -> { keys[n, 1, 0.9, 0.3] }] } if last   # she answers
  candy ev + fl[[[4, 0, :cs6], [4, 4, :b5], [4, 8, :as5], [6, 0, :gs6]]] + dd[7]
  vox(last ? chl : ch)
  sleep 32
end

# bridge, on the stairs: no dings, no backbeat; two sets of footsteps (hers on the beat, his late, then in step),
# a heartbeat kick, chords stepping down; the cell is finally sung, resolved, on a B major chord
define :bridge do
  puts "SECTION: Bridge (the stairs)"
  kit ["o..o............"] * 6 + [z, z], nil,
      ["r.l.r.l.r.l.r.l."] * 3 + ["b...b...b...b..."] * 2 + ["b...............", z, "........a.a.b.bf"], nil
  low [[[:gs2], "g"], [[:fs2], "g"], [[:e2], "g"], [[:ds2], "g"], [[:cs2], "g"], [%i[fs2 r], "88"], [[:b1], "g"], [%i[e2 fs2], "88"]]
  comp %i[b1 b2 b3 b4 b5].map { |c| [[c], "g"] } + [[%i[b6 r], "88"], [[:b7], "g"], [%i[b3 b6], "88"]], 1.1
  candy [[7, 0, :ds6], [7, 2, :cs6], [7, 5, :b5]].map { |b, s, n| [b, s, -> { keys[n, 1, 1, 0.3] }] } + [[7, 6, -> { rise[2.4] }]]
  vox br
  sleep 32
end

# outro: the count finally runs all the way down (seven ... one = scale steps 7 ... 1), the doors open,
# and she hands him his own line back on a B major cadence
define :outro do
  puts "SECTION: Outro"
  kit [ka, kb, ka, kb, "X...............", z, "X...............", z], [sb, sb, sb, sb, z, z, z, z],
      [ov[cb, ga], ov[cb, gb], ov[cb, ga], ov[cb, ".......g.g..f.ff"], z, z, "S...............", z],
      [hc, h2, h1, h2, z, z, "C...............", z]
  low [bl[:c3], bl[:c4], bl[:c1], bl[:c2], bl[:c8], [%i[e2 fs2], "88"], [[:b1], "g"]]
  comp [[[:g7], "g"], [[:cn], "g"], [[:bm], "g"], [[:da], "g"], [%i[gr r], "6a"], [%i[b3 b6], "88"], [[:b7], "g"]], 0.7
  stab [st[2], st[3], st[4], [%i[x2 x3 r da da r], "352114"], st[7], n1, [%i[b7 r], "6a"]]
  candy fl[[[0, 0, :fs6], [0, 4, :e6], [0, 8, :ds6], [2, 0, :cs6], [2, 4, :b5], [2, 8, :as5]]] + dd[4] +
        [[6, 0, ding], [6, 8, -> { door[false] }]]
  vox ou
  sleep 32
end

# ---- arrangement (106 BPM: one bar = 2.26 s)
intro                                                   # 0:00  ding, doors, the groove and the three-hit cell
verse 1, v1                                             # 0:09  Monday: locking up 14B, rehearsing
pre 1, "Doors close, it's just us two", "Floor drops, my stom-ach too"   # 0:27  the climb
chorus 1                                                # 0:36  TIKTOK HOOK: the countdown, then "Have a good one"
verse 2, v2                                             # 0:54  everything he says instead
pre 2, "Doors close, it's just us two", "Floor drops, my stom-ach too"   # 1:12
chorus 2                                                # 1:21  hook, cowbell joins
bridge                                                  # 1:40  out of order: the stairs, and he says it
pre 3, "Mon-day, it's good as new", "Doors close, it's just us two"      # 1:58  the ding is back
chorus 3                                                # 2:07  last hook: he says it on every ding
outro                                                   # 2:25  seven down to one, doors open, her line
