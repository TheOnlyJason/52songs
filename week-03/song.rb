# Title: Spin Cycle Sunday
# Week: 3
# Genre: neo-soul
# BPM: 88
# Key: E dorian
# Meter: 4/4, 16ths swung 58 %, rim and off-beat kicks laid late (bar = 4 beats)
# Tuning: bd_fat rpitch 2.59 = B1; sn_dolf rpitch 7 = D4; elec_triangle rpitch -4.49 / -9.49 / -2.49 = E8 / B7 / F#8
use_bpm 88
use_random_seed 3

# ---- time: one slot = a 16th. Off-16ths land 0.04 beat late (58 % swing); every voice adds its own lag on top.
define :sw do |p|
  p.odd? ? 0.04 : 0
end
# one bar: ns = notes / chord names (:r = rest), ds = their lengths in slots as base-17 digits (a = 10 ... g = 16 = a bar)
define :line16 do |ns, ds, lag, fn|
  p = 0
  ns.each_with_index do |n, i|
    d = ds[i].to_i(17)
    time_warp(lag + sw(p)) { fn.call(n, d * 0.25) } unless n == :r
    sleep d * 0.25
    p += d
  end
end
# 16-step drum rows, one string per bar
define :row16 do |bars, fn|
  bars.each do |r|
    16.times do |i|
      time_warp(sw(i)) { fn.call(r[i]) } unless r[i] == "."
      sleep 0.25
    end
  end
end
# ear candy: [[bar, slot, lambda], ...] in time order
define :candy do |evs|
  in_thread do
    t = 0
    evs.each do |b, s, f|
      x = b * 4 + s * 0.25
      sleep x - t
      t = x
      f.call
    end
  end
end

# ---- voices
# fm e-piano: rootless voicings from E3 up with no stacked semitones, rolled; a bark on the attack, a bell on the top two notes
vo = {
  em: %i[g3 d4 fs4 b4], bm: %i[a3 d4 fs4 cs5], a13: %i[g3 cs4 fs4 b4],                        # verse: Em9 Bm9 A13
  cs: %i[g3 cs4 e4 b4], c9: %i[g3 d4 e4 b4], b7: %i[a3 ds4 g4 d5],                            # chorus: C#m7b5 Cmaj9 B7#5#9
  fs: %i[a3 cs4 e4 b4], g9: %i[a3 d4 fs4 b4], a9: %i[cs4 g4 b4 fs5], b7h: %i[ds4 a4 d5 g5],   # pre: F#m11 Gmaj9 A13 B7#5#9
  am: %i[g3 c4 e4 b4], d13: %i[fs3 c4 e4 b4], gl: %i[fs3 b3 d4 a4], cl: %i[e3 b3 d4 g4], f5: %i[a3 c4 e4 b4] # bridge
}
ep = ->(c, b) {
  ns = vo[c] || [c]
  v = (b < 0.8 ? 0.75 : 1) * (vo[c] ? 1 : 1.5)
  ns.each_with_index do |n, k|
    time_warp(k * 0.02) do
      a = v * rrand(0.85, 1.05)
      synth :fm, note: n, amp: 0.22 * a, divisor: 1, depth: 2.4, attack: 0.006, decay: 0.35, sustain_level: 0.5,
            sustain: [b - 0.3, 0.05].max, release: 0.35, cutoff: 115, pan: -0.2
      if k >= ns.size - 2
        synth :fm, note: note(n) + 24, amp: 0.07 * a, divisor: 1, depth: 0.4, attack: 0.003, decay: 0.3, sustain_level: 0.15,
              sustain: b * 0.4, release: 0.2, cutoff: 125, pan: -0.2
      end
    end
  end
}
# subpulse bass: "a>b" slides off into the next root at the end of the note, "a/b" is a ghost note scooping up into b
bass = ->(n, b) {
  a, t = n.to_s.split(/[>\/]/)
  up = n.to_s.include?("/")
  s = synth :subpulse, note: a.to_sym, amp: (up ? 1.0 : 1.5), pulse_width: 0.4, sub_amp: 0.4, attack: 0.012, decay: 0.15,
            sustain_level: 0.8, sustain: [b - 0.2, 0.05].max, release: 0.1, cutoff: 74, note_slide: (up ? 0.1 : 0.2)
  time_warp(up ? 0.02 : b - 0.24) { control s, note: t.to_sym } if t
}
# zawa "talkbox" licks (through a wobble)
zw = ->(n, b) {
  synth :zawa, note: n, amp: 0.34, attack: 0.01, sustain: [b - 0.1, 0.05].max, release: 0.12, cutoff: 102, res: 0.5,
        phase: 0.5, range: 12, pan: 0.3
}
# drums. Kick: K on the grid, k and g (ghost) dragged late, each hit a few ms early or late at random
kick = ->(c) {
  a, l = { "K" => [2.2, 0.008], "k" => [1.8, 0.045], "g" => [1.1, 0.045] }[c]
  time_warp(l + rrand(-0.008, 0.012)) { sample :bd_fat, amp: a, rpitch: 2.59 }
}
# rim: high-tuned sn_dolf laid 30 ms late; g m r R = ghost to accent; R adds a finger snap, p is the snap alone
rim = ->(c) {
  time_warp(0.045) do
    a = { "g" => 0.22, "m" => 0.45, "r" => 0.85, "R" => 0.95 }[c]
    sample :sn_dolf, rpitch: 7, amp: a, sustain: (a < 0.5 ? 0.04 : 0.1), release: 0.08 if a
    sample :perc_snap, amp: (c == "p" ? 0.6 : 0.4), pan: -0.15 if c == "R" || c == "p"
  end
}
hat = ->(c) {
  if c == "o"
    sample :drum_cymbal_open, amp: 0.55, finish: 0.18, release: 0.05, pan: 0.25
  else
    sample :drum_cymbal_closed, amp: { "H" => 1.4, "h" => 1.0, "g" => 0.45 }[c] * rrand(0.85, 1.1), pan: 0.25
  end
}
shk = ->(c) { synth :pnoise, amp: (c == "S" ? 2.2 : 1.2) * rrand(0.85, 1.1), attack: 0.02, release: 0.08, cutoff: 130, pan: -0.3 }
coin = ->(rp = -4.49, a = 0.55, pn = 0.35) { sample :elec_triangle, rpitch: rp, amp: a, pan: pn }   # a quarter drops
c2 = -> { coin.call(-9.49, 0.5, -0.3) }
c3 = -> { coin.call(-2.49, 0.45, 0.1) }
buzz = ->(a = 1) {                                                                                # the dryer buzzer: B2, the mains hum
  synth :square, note: :b2, amp: 0.6 * a, attack: 0.005, sustain: 0.5, release: 0.03, cutoff: 108
  synth :square, note: 59.12, amp: 0.3 * a, attack: 0.005, sustain: 0.5, release: 0.03, cutoff: 108, pan: 0.1
}

# ---- layers (each starts its own threads)
define :kit do |k, r, h, s = nil|
  in_thread { row16 k, kick } if k
  in_thread { row16 r, rim } if r
  in_thread { row16 h, hat } if h
  in_thread { with_fx(:hpf, cutoff: 100) { row16 s, shk } } if s
end
define :comp do |bars, lvl = 1|
  in_thread do
    with_fx(:tremolo, phase: 0.25, depth: 0.35, wave: 3, amp: lvl) { bars.each { |ns, ds| line16 ns, ds, 0.015, ep } }
  end
end
define :low do |bars|
  in_thread { with_fx(:lpf, cutoff: 80) { bars.each { |ns, ds| line16 ns, ds, 0.02, bass } } }
end
define :licks do |bars, lvl = 1|
  in_thread do
    with_fx :wobble, phase: 0.5, cutoff_min: 72, cutoff_max: 112, res: 0.4, wave: 3, amp: lvl do
      bars.each { |ns, ds| line16 ns, ds, 0.02, zw }
    end
  end
end
# The washing-machine drum: brown noise -> resonant low-pass swept three times a bar -> panslicer turning three times a
# bar (3 against 4). up = beats of spin-up riser at the end (faster turns, rising filter, more level), down = beats of
# winding down to a stop, stop = beat where the drum cuts dead (default: the end of the section).
define :washer do |bars, lvl, up = 0, down = 0, stop = nil|
  total = stop || bars * 4.0
  in_thread do
    with_fx :hpf, cutoff: 62 do
      with_fx :panslicer, phase: 4.0 / 3, wave: 3, pan_min: -0.8, pan_max: 0.8 do |ps|
        with_fx :rlpf, cutoff: 70, res: 0.7 do |f|
          n = synth :bnoise, amp: lvl, attack: 0.3, sustain: total - 0.35, release: 0.05, cutoff: 125, amp_slide: [up, down, 0.1].max
          turns = [4.0 / 3] * ((total - up - down) * 3 / 4).round
          k = (up > 0 ? 16 : 6)
          if up + down > 0
            w = (0...k).map { |i| (up > 0 ? 0.86 : 1.3)**i }
            turns += w.map { |x| x * (up + down) / w.inject(:+) }
          end
          turns.each_with_index do |p, i|
            j = i - (turns.size - k)
            r = (up + down > 0 && j >= 0) ? (j + 1.0) / k : 0
            r *= -0.6 if down > 0
            control n, amp: lvl * (up > 0 ? 3 : 0.1) if j == 0 && up + down > 0
            control ps, phase: p
            control f, cutoff: 96 + 22 * r, cutoff_slide: p / 2
            sleep p / 2
            control f, cutoff: 70 + 34 * r, cutoff_slide: p / 2
            sleep p / 2
          end
        end
      end
    end
  end
end

# The vocal guide: dtri, one note per syllable, a soft tanh drive for edge. In the note lists :r = rest, "~x" glides the
# sounding note to x (melisma); in a harmony list :h holds the note under a melisma.
define :vline do |lines, harm|
  p = 0
  cur = nil
  lines.each_with_index do |(txt, ns, ds, hs), li|
    puts "VOX: #{txt}" unless harm || li == 0
    seq = harm ? hs : ns
    ns.size.times do |i|
      d = ds[i].to_i(17)
      n = seq && seq[i]
      if n && n != :r && n != :h
        time_warp(0.02 + sw(p)) do
          if n.to_s[0] == "~"
            control cur, note: n.to_s[1..-1].to_sym
          else
            len = d
            j = i + 1
            while %w[~ h].include?(seq[j].to_s[0])
              len += ds[j].to_i(17)
              j += 1
            end
            cur = synth :dtri, note: n, amp: 0.42, detune: 0.12, attack: 0.03, sustain: len * 0.25 - 0.13, release: 0.15,
                        note_slide: 0.07, cutoff: 125
          end
        end
      end
      sleep d * 0.25
      p += d
    end
  end
end
define :vox do |lines, lvl, harm = false|
  in_thread do
    with_fx :reverb, room: 0.6, mix: 0.2 do
      puts "VOX: #{lines[0][0]}"
      in_thread { with_fx(:tanh, krunch: 4, amp: lvl * 0.6) { vline lines, true } } if harm
      with_fx(:tanh, krunch: 4, amp: lvl) { vline lines, false }
    end
  end
end

# ---- drum rows
z = "." * 16
kv1 = "K......g..k....."; kv2 = "K......g..k....g"; kv4 = "K......k..k....g"
kc1 = "K..k...g..k....."; kc2 = "K..k...g..k...g."
rv = "....r.......r..."; rg = "....r....g..r..."; rf = "....r.......r.gr"
rc = "....R.......R..."; rcg = "....R....g..R..g"
hv = "h.h.h.hgh.h.h.hg"; hv2 = "h.hgh.hgh.hgh.hg"
hc1 = "h.hgH.hgh.hgH.hg"; hc2 = "h.hgH.hgh.hgH.o."
sk = "ssSsssSsssSsssSs"; sv = "s.s.s.sSs.s.s.sS"
rest = [[:r], "g"]

# ---- keys: one [chords, lengths] row per bar
kv = [[%i[em r em r], "6127"], [%i[bm r bm r bm], "61252"], [%i[em r em r em], "61243"], [%i[bm r a13 r], "6172"]]
kc = [[%i[em r em em r], "61342"], [%i[cs r cs cs r], "61342"], [%i[c9 r c9 c9 r], "61342"], [%i[b7 r b7 b7 r], "61342"],
      [%i[em r em em r], "61342"], [%i[cs r], "88"], [%i[c9 r c9 c9 r], "61342"], [%i[b7 r b7 r b7 r], "612322"]]
kp = [[%i[fs r fs r], "6127"], [%i[g9 r g9 r], "6127"], [%i[a9 r a9 r a9], "61252"], [%i[b7h b7h b7h r], "3328"]]
kb = [[%i[am r], "e2"], [%i[d13 r], "e2"], [%i[gl r], "e2"], [%i[cl r cl], "c13"],
      [%i[am r am r], "6127"], [%i[d13 r], "88"], [%i[gl r f5 r], "6262"], [%i[b7 b7 r], "466"]]
# ---- bass: verse vamp E - B (A on the push), chorus falling E - C# - C - B, pre climbing F# - G - A - B
bv = [[%i[e2 r b1 r d2 e2 cs2>b1], "6112222"], [%i[b1 r fs2 r a1 b1 d2], "6112222"],
      [%i[e2 r e2 r g2 e2 cs2>b1], "6112222"], [%i[b1 r a1 cs2 d2>e2], "61522"]]
bv8 = [%i[b1 r a1 cs2 e2>fs2], "61522"]
bc = [[%i[e2 e2 r e2 r b1 e2 d2>cs2], "33112222"], [%i[cs2 r cs2 r g2 cs2 cs2>c2], "6112222"],
      [%i[c2 c2 r c2 r g2 c2 c2>b1], "33112222"], [%i[b1 r b1 r a1 b1 ds2>e2], "6112222"],
      [%i[e2 e2 r e2 r b1 e2 d2>cs2], "33112222"], [%i[cs2 r cs2 r], "6118"],
      [%i[c2 c2 r c2 r g2 c2 c2>b1], "33112222"]]
bc8 = [%i[b1 r b1 r a1 b1 cs2 ds2>e2], "61122112"]
bc8b = [%i[b1 r b1 r a1 b1 b1>a1], "6112222"]
bp = [[%i[fs2 r fs2 e2 fs2>g2], "82222"], [%i[g2 r g2 d2 g2>a2], "82222"], [%i[a2 r a2 e2 a2>b2], "82222"],
      [%i[b2 b2 b2 r], "3328"]]
bb = [[%i[a1 e2], "c4"], [%i[d2 fs2>g2], "c4"], [%i[g2 d2], "c4"], [%i[c2 c2>a1], "c4"],
      [%i[a1 r e2 a1], "a222"], [%i[d2 r], "88"], [%i[g2 fs2], "88"], [%i[b1 b1 r], "466"]]
# ---- zawa answers
la = [%i[r b4 d5 e5 g5 e5 r], "8111122"]
lb = [%i[r e5 g5 e5 d5 b4 r], "8111122"]
l1 = [%i[r g5 e5 d5], "d111"]
l2 = [%i[r e5 fs5 g5], "d111"]

# ---- the song: [lyric line, notes (one per syllable), lengths in 16ths, (harmony)]
va = %i[r e4 a4 g4 b4 g4 b4 a4 g4 e4 r]                 # the verse shape, sung four times a verse
vb = %i[g4 a4 fs4 a4 e4 a4 fs4 b4 r]                    # its answer over Bm9
vc = %i[b4 g4 a4 fs4 e4 g4 e4 fs4 r]                    # the turn over the A13 push
vd = %i[b4 g4 a4 fs4 e4 g4 a4 b4 r]                     # ... rising into the pre-chorus
v1 = [
  ["It's Sun-day, ten, the coin-op on Pine", va, "11113121130"],
  ["same plas-tic chairs, same blink-ing sign", vb, "122312231"],
  ["He takes the wash-er right next to mine", va, "11113121131"],
  ["does the cross-word in pen each time", vc, "222113131"],
  ["We nod a-cross the fold-ing ta-ble", va, "11113122111"],
  ["that's all so far, just hey and hi", vb, "122312231"],
  ["He sets his wash for for-ty min-utes", va, "11113122112"],
  ["that's the win-dow I get to try", vd, "222113131"]
]
v2 = [
  ["These days I wash what's bare-ly been worn", va, "11113121130"],
  ["and split my loads to stay some more", vb, "122312231"],
  ["He's short a quar-ter, I've got a roll", va, "11113121131"],
  ["says he'll owe me. I hope that's so", vc, "222113131"],
  ["Twelve down, four let-ters: go in cir-cles", va, "11113122111"],
  ["I lean a-cross and whis-per, spin", vb, "122312231"],
  ["He folds my fit-ted sheet like noth-ing", va, "11113122112"],
  ["that's the mo-ment he reeled me in", vd, "222113131"]
]
# pre-chorus: three steps up the scale, one per chord, and the fourth step is the chorus's first word
pre_lines = [
  ["Let it soak", %i[r g4 a4 b4 r], "e1186", %i[r r r g4 r]],
  ["let it wash", %i[a4 b4 cs5 r], "1186", %i[r r a4 r]],
  ["let it rinse", %i[b4 cs5 d5 r], "1168", %i[r r b4 r]],
  ["let it -", %i[cs5 d5], "11"]
]
# chorus: the title tumbles down from E5 in 3+3+2; bar 6 turns 3 against 4 like the drum; "slow" slides down
tm = %i[e5 d5 b4 d5 b4 r]
define :hook_lines do |last|
  [[last ? "Spin cy-cle Sun-day, at your place now, you and me" : "Spin cy-cle Sun-day, for-ty min-utes, you and me",
    tm + %i[b4 b4 cs5 b4 g4 a4 b4 r], "32125511222222", %i[cs5 b4 g4 b4 g4 r r r r r e4 fs4 g4 r]],
   ["Quar-ter for your thoughts, I got change for three",
    tm + %i[a4 a4 b4 a4 d5 r], "321255112253", %i[c5 b4 g4 b4 g4 r r r r r b4 r]],
   [last ? "Your socks, my shirts, one load, round they go" : "Your socks, my shirts, round and round they go",
    %i[r b4 e5 r b4 d5 r e5 cs5 e5 cs5 b4 r], "2233222333322", %i[r r cs5 r r b4 r g4 e4 g4 e4 g4 r]],
   ["Spin cy-cle Sun-day - tum-ble dry slow~~",
    tm + %i[b4 b4 d5 b4 ~a4 ~g4 r], "3212551142222", %i[c5 b4 g4 b4 g4 r g4 g4 b4 g4 h h r]]]
end
bridge_lines = [
  ["Then a sign on the door: Clos-ing for good,", %i[e4 e4 g4 e4 e4 g4 c5 b4 a4 g4 r], "11211221131"],
  ["last day, next Sun-day. And there I stood,", %i[r a4 a4 fs4 a4 fs4 r e4 fs4 e4 d4], "11112211113"],
  ["a fist full of quar-ters and noth-ing to show.", %i[d4 b4 a4 g4 a4 g4 fs4 g4 fs4 e4 d4 r], "121121121131"],
  ["He caps his pen and says, real slow:", %i[r e4 g4 e4 g4 e4 g4 a4 b4 r], "1111312231"],
  ["My build-ing's got ma-chines, you know...", %i[r e4 a4 a4 b4 a4 c5 b4 g4 r], "1111222231"],
  ["...and a kitch-en.", %i[r fs4 a4 d5 b4 r], "422332"],
  ["One bas-ket, two han-dles,", %i[r g4 b4 a4 r a4 c5 b4], "22222222"],
  ["out the door we go.", %i[g4 a4 b4 a4 d5 r], "111164"],
  ["let it -", %i[cs5 d5], "11"]
]
outro_lines = [
  ["Tum-ble dry slow~~", %i[r r b4 b4 cs5 b4 ~a4 ~g4 r], "g21142222"],
  ["tum-ble dry slow~~", %i[r r g4 g4 a4 g4 ~fs4 ~e4], "g2114228"]
]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  washer 4, 0.9                                              # the drum turns alone: three quarters, push the slide
  thunk = -> { sample :bd_fat, amp: 1.6, rpitch: 2.59; sample :sn_dolf, rpitch: 7, amp: 0.3, sustain: 0.04, release: 0.05 }
  candy [[0, 0, coin], [0, 3, c2], [0, 6, coin], [0, 10, thunk], [3, 14, c3]]
  comp [rest, [%i[em r], "e2"], kv[2], kv[3]]
  licks [rest, la, rest, rest]
  low [rest, rest, bv[2], bv[3]]
  kit [z, z, kv1, kv4], [z, z, rv, rf], [z, z, hv, hv]
  sleep 16
end

# verse: eight one-bar lines over the Em9 - Bm9 vamp. Verse 2 adds a shaker and busier hats, and the band stops for "spin"
define :verse do |num, lines|
  puts "SECTION: Verse #{num}"
  two = num == 2
  washer 8, 0.35
  h = two ? hv2 : hv
  if two
    kit [kv1, kv2, kv1, kv4, kv1, "K......g..k.....", kv1, kv4], [rv, rg, rv, rg, rv, "....r...........", rv, rf],
        [h, h, h, h, h, "h.hgh.hgh.hg....", h, "h.hgh.hgh.hgh.o."], [sv, sv, sv, sv, sv, "s.s.s.sSs.s.....", sv, sv]
    low bv + [bv[0], [%i[b1 r fs2 r a1 r], "611224"], bv[2], bv8]
    comp kv + [kv[0], [%i[bm r bm r], "6127"], kv[2], kv[3]]
    candy [[2, 14, coin], [2, 15, c2], [5, 14, c3]]
  else
    kit [kv1, kv2, kv1, kv4, kv1, kv2, kv1, kv4], [rv, rg, rv, rv, rv, rg, rv, rf], [h] * 7 + ["h.h.h.hgh.h.h.o."]
    low bv + bv[0, 3] + [bv8]
    comp kv + kv
    candy [[3, 14, coin]]
  end
  vox lines, 1.3
  sleep 32
end

# pre-chorus: soak, wash, rinse climb with the bass; the drum spins up, everything stops, the buzzer goes
define :pre do |num|
  puts "SECTION: Pre-chorus #{num}"
  washer 4, 0.35, 6, 0, 14
  kit ["K.........k.....", "K.........k.....", "K......g..k..g..", "K..k..k........."],
      [rv, rv, rg, "ggmmrrRR........"], ["h.h.h.h.h.h.h.h.", "h.h.h.h.h.h.h.hg", hv2, "hghghghg........"]
  low bp
  comp kp
  licks [rest, la, lb, rest]
  vox pre_lines, 1.4, num == 2
  candy [[3, 8, buzz]]
  sleep 16
end

# the hook (8 bars, 22 s): bar 6 drops to voice and drum for "round and round they go", the buzzer cuts back in
define :chorus do |num, last|
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{last ? ', last' : ''})"
  washer 8, (last ? 0.5 : 0.45)
  kit [kc1, kc2, kc1, kc2, kc1, "K..k...g........", kc1, "K..k...g..k..k.g"],
      [rc, rcg, rc, rcg, rc, "....R...........", rc, "....R.......R.gr"],
      [hc1, hc2, hc1, hc2, hc1, "h.hgH.hg........", hc1, hc2], [sk] * 5 + ["ssSsssSs........", sk, sk]
  low bc + [num == 2 ? bc8b : bc8]
  comp kc
  licks [l1, rest, l1, l2, rest, rest, l1, rest], (last ? 1.2 : 1)
  vox hook_lines(last), 1.6, last
  candy [[2, 14, c3], [4, 8, coin], [4, 14, c2], [5, 14, buzz]]
  sleep 32
end

# bridge: the drum winds down and stops with the bad news; held chords, snaps, and "kitchen" sung into silence
define :bridge do
  puts "SECTION: Bridge"
  washer 2, 0.4, 0, 8
  in_thread { sleep 16; washer 4, 0.25, 6.5, 0, 14.5 }       # it starts turning again under his offer
  sn = "....p.......p..."
  kit ["K...............", "K.........k.....", "K...............", "K.........k.....",
       "K.........k.....", "K...............", kv1, "K..k..k..k......"],
      [sn, sn, sn, sn, sn, "....p...........", rv, "ggggmmmrrR......"],
      [z, z, z, z, "h.h.h.h.h.h.h.h.", "h.h.h.h.........", hv2, "hghghghghg......"]
  low bb
  comp kb
  vox bridge_lines, 1.3
  candy [[5, 14, coin], [7, 10, buzz]]
  sleep 32
end

# outro: the vamp once more, the tag twice, the drum runs down, last chord, and the dryer is done
define :outro do
  puts "SECTION: Outro"
  washer 5, 0.45, 0, 12
  kit [kv1, kv2, "K.........k.....", "K...............", "K..............."],
      [rv, rg, "....r.......r...", "............r...", z], [hv2, hv2, "h.h.h.h.h.h.h.h.", "h...h...h...h...", z]
  low [[%i[e2 r e2 r d2 e2 b1>a1], "6112222"], [%i[a1 r a1 r e2 a1 d2>e2], "6112222"],
       [%i[e2 r e2 r d2 e2 b1>a1], "6112222"], [%i[a1 r a1 r e2 r d2>e2], "6112222"]]
  ka = [%i[a13 r a13 r], "6127"]
  comp [kv[0], ka, kv[0], ka]
  licks [la, rest, lb, rest]
  vox outro_lines, 1.3
  in_thread do
    sleep 16                                                 # bar 5: home
    s = synth :subpulse, note: :e2, amp: 1.5, pulse_width: 0.4, sub_amp: 0.4, attack: 0.02, sustain: 4, release: 2.5,
              cutoff: 72, note_slide: 6
    control s, note: :e1
    with_fx :reverb, room: 0.8, mix: 0.35 do
      with_fx :tremolo, phase: 0.5, depth: 0.3, wave: 3 do
        %i[e3 b3 d4 g4 b4 fs5].each_with_index do |n, k|
          time_warp(k * 0.05) do
            synth :fm, note: n, amp: 0.2, divisor: 1, depth: 2, attack: 0.01, decay: 1, sustain_level: 0.5, sustain: 2,
                  release: 4.4, cutoff: 112, pan: -0.2
          end
        end
        sleep 8
      end
    end
  end
  candy [[5, 0, -> { buzz.call(0.7) }], [5, 6, coin]]
  sleep 24
end

# ---- arrangement (88 BPM: one bar = 2.73 s)
intro                         # 0:00  coins, the drum starts turning, keys, the groove falls in
verse 1, v1                   # 0:11  the coin-op on Pine; his forty-minute wash
pre 1                         # 0:33  soak, wash, rinse - spin-up, buzzer
chorus 1, false               # 0:44  TIKTOK HOOK
verse 2, v2                   # 1:05  barely-worn laundry, quarters, twelve down, the fitted sheet
pre 2                         # 1:27  with a harmony
chorus 2, false               # 1:38  TIKTOK HOOK
bridge                        # 2:00  closing for good; his building has machines ... and a kitchen
chorus 3, true                # 2:22  TIKTOK HOOK, last: one load, harmonies
outro                         # 2:44  tag, the drum runs down, last chord, buzzer
