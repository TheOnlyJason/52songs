# Title: Do, Re, Fa
# Week: 6
# Genre: solo-piano confessional ballad
# BPM: 63
# Key: C major
# Meter: 4/4 (bar = 4 beats)
use_bpm 63
use_random_seed 606

s = 0.25   # sixteenth
e = 0.5    # eighth
d = 0.75   # dotted eighth
q = 1.0    # quarter
dead = true   # the E above middle C: a thunk until the tuner has been

# Rubato. Every two-bar phrase leans forward and then eases back, so no bar is
# metronomic but each phrase (and each section) keeps its exact length. All
# layers count nominal beats from the start of their section and move on this
# shared clock, so they breathe together. The clock runs a tenth of a beat
# behind the section markers at phrase ends and catches up mid-phrase, so no
# note ever sounds before its written beat.
define :rb do |p|
  p + 0.1 * Math.cos(Math::PI * (p % 8) / 8.0)**2
end
define :from do |b|     # first move of a layer: wait for beat b of the section
  sleep rb(b)
  b
end
define :go do |p, t|    # then t beats on from beat p
  sleep rb(p + t) - rb(p)
  p + t
end

# ---- the upright
# The dead key: a felt thud at its own pitch (E), and the case knocking an octave below.
define :thunk do |amp = 1|
  sample :elec_wood, rpitch: 3, lpf: 95, amp: 3.5 * amp
  in_thread do
    sleep 0.012
    sample :elec_wood, rpitch: -9, lpf: 80, amp: 2.5 * amp
  end
end

# One key. Left-hand notes are struck softer and rounder; the model's weak and
# hot key-groups are evened out. E4 only thuds until it is mended.
define :key do |n, amp = 0.5, len = 1|
  m = note(n)
  if m == 64 && dead
    thunk amp
  elsif m <= 52
    synth :piano, note: m, vel: 0.33, hard: 0.35, sustain: len, release: 0.4,
          amp: amp * 0.9 * (m < 34 ? 1.4 : 1) * rrand(0.93, 1.07)
  else
    synth :piano, note: m, vel: 0.3, hard: 0.75, sustain: len, release: 0.4, pan: 0.12,
          amp: amp * 0.9 * (m > 57 && m < 62 ? 1.25 : 1) * rrand(0.9, 1.1)
  end
end

# Plays rows of [beat, note, amp, length], beats counted from the start of the section.
define :part do |rows|
  in_thread do
    p = from 0
    rows.sort_by { |r| r[0] }.each do |b, n, a, l|
      p = go p, b - p
      key n, a, l || 1
    end
  end
end

define :room do |&blk|   # the piano's small room
  with_fx :reverb, room: 0.75, mix: 0.4, damp: 0.6, &blk
end
define :air do |&blk|    # the voice: a little further back, with a faint echo
  with_fx :reverb, room: 0.85, mix: 0.3 do
    with_fx :echo, phase: 0.75, decay: 2, mix: 0.12, &blk
  end
end

# Chords: bass, tenor (both an octave higher in the verses), right-hand voicing.
# Nothing touches E4, so the home chord has no third: a hole in it, too.
book = {
  c:  [:c2,  :g2,  [:g3, :c4, :d4]],
  em: [:b1,  :e2,  [:b3, :d4, :g4]],    # Em7/B
  fa: [:a1,  :f2,  [:a3, :c4, :f4]],    # F/A
  gs: [:g1,  :d2,  [:c4, :d4, :g4]],    # Gsus4
  g:  [:g1,  :d2,  [:g3, :b3, :d4]],
  g7: [:g1,  :d2,  [:g3, :b3, :f4]],
  gb: [:b1,  :g2,  [:g3, :b3, :d4]],    # G/B
  bb: [:bb1, :f2,  [:bb3, :d4, :f4]],
  ab: [:ab1, :eb2, [:ab3, :c4, :eb4]],
  cg: [:g1,  :c2,  [:g3, :c4, :f4]],    # C/G with the riff's fa on top
  d7: [:fs1, :d2,  [:a3, :c4, :fs4]],   # D7/F#
  fm: [:f1,  :c2,  [:ab3, :c4, :f4]],
  ce: [:e1,  :c2,  [:g3, :c4, :g4]]     # C/E
}

# the riff: do, re, (mi), fa in quarters from bar b
riff = lambda do |b, a = 1|
  [[0, :c4, 0.9], [1, :d4, 0.8], [2, :e4, 0.9], [3, :f4, 0.85]].map { |t, n, g| [b * 4 + t, n, g * a, 1] }
end

# verse bar b: bass, the right hand rising through chord x in eighths, tenor on
# beat 3 (y: the chord of the second half); more: a busier left hand (verse 2)
arp = lambda do |b, x, y = x, a = 1, more = false|
  cx, cy = book[x], book[y]
  rows = [[0, note(cx[0]) + 12, 0.85, 1.75], [0.5, cx[2][0], 0.42, 0.5], [1, cx[2][1], 0.48], [1.5, cx[2][2], 0.55],
          [2, note(cy[1]) + 12, 0.6, 1.75], [2.5, cy[2][1], 0.42], [3, cy[2][2], 0.5], [3.5, cy[2][0], 0.4, 0.5]]
  rows += [[1, note(cx[1]) + 12, 0.4], [3, note(cy[0]) + 24, 0.4]] if more
  rows.map { |t, n, g, l| [b * 4 + t, n, g * a, l || 1] }
end

# chorus half-bar from beat t: rocking left-hand octaves, right hand on chord x
half = lambda do |t, x, rh = true, a = 1|
  c = book[x]
  lo = note(c[0])
  rows = [[0, lo, 1.0, 1.75], [0.5, lo + 12, 0.5], [1, note(c[1]) + 12, 0.5], [1.5, lo + 12, 0.45, 0.5]]
  rows += [[0, c[2][0], 0.45], [0, c[2][2], 0.55], [0.5, c[2][1], 0.42], [1, c[2][2], 0.5], [1.5, c[2][1], 0.4, 0.5]] if rh
  rows.map { |u, n, g, l| [t + u, n, g * a, l || 1] }
end

# bridge bar b: chord x spread slowly from the bottom; full: it keeps moving
roll = lambda do |b, x, a = 1, full = false|
  c = book[x]
  rows = [[0, note(c[0]) + 12, 0.8, 3.5], [0.5, note(c[1]) + 12, 0.5, 3], [1, c[2][0], 0.45, 2], [1.5, c[2][1], 0.45, 2], [2, c[2][2], 0.5, 2]]
  rows += [[2.5, c[2][1], 0.4], [3, c[2][0], 0.4], [3.5, c[2][1], 0.42]] if full
  rows.map { |t, n, g, l| [b * 4 + t, n, g * a, l || 1] }
end

# room tone, restarted every two bars
define :tone do |beats, fade = 0.3|
  in_thread do
    (beats / 8.0).ceil.times do |i|
      len = [8, beats - 8 * i].min
      sample :vinyl_hiss, hpf: 59, amp: 5, attack: 0.2, sustain: len - 0.2, release: fade
      sleep len
    end
  end
end

# a low piano smear on the downbeat (rpitch 2 = C, 7 = F)
define :smear do |r, amp = 1.2|
  in_thread do
    from 0
    sample :ambi_piano, rpitch: r, amp: amp
  end
end

# sine sub under the left hand: rows of [beat, note, length]
define :subs do |rows, amp = 0.5|
  in_thread do
    p = from 0
    rows.each do |b, n, l|
      p = go p, b - p
      synth :beep, note: n, attack: 0.04, sustain: l - 0.4, release: 0.4, amp: amp
    end
  end
end

# a bell line from beat b0, up an octave (or two)
define :bells do |b0, ns, ds, amp = 0.5, up = 12|
  in_thread do
    p = from b0
    ns.zip(ds).each do |n, t|
      synth :pretty_bell, note: note(n) + up, release: 1.6, amp: amp, pan: 0.35 if n != :r
      p = go p, t
    end
  end
end

# the tuner's fork: a steady sine and a flat one pulled up to meet it (they beat, then agree)
define :tune do |n, len = 3, amp = 0.1, flat = 0.3|
  in_thread do
    synth :beep, note: n, attack: 0.01, sustain: len, release: 1.5, amp: amp, pan: 0.4
    x = synth :beep, note: note(n) - flat, note_slide: len, attack: 0.01, sustain: len, release: 1.5, amp: amp, pan: 0.4
    sleep 0.05
    control x, note: note(n)
  end
end

# ---- the vocal guide: a soft triangle with a slow, shallow vibrato; an FM twin
# adds its octave so it carries on small speakers, and a little breath on top.
define :voice do |n, t, amp|
  o = { note: note(n) - 0.12, mod_range: 0.24, mod_phase: 0.21, mod_wave: 3, attack: 0.05, sustain: t * 0.85, release: t * 0.15 + 0.15 }
  synth :mod_tri, o.merge(amp: amp * 0.5)
  synth :mod_fm, o.merge(divisor: 1, depth: 1.1, amp: amp * 0.55)
  synth :noise, attack: 0.1, sustain: t * 0.8, release: 0.15, cutoff: 110, amp: amp * 0.22
end

# sing one line from beat p of the section: [lyric, notes, durations]; returns the beat after it
define :sing do |p, line, amp = 0.7|
  puts "VOX: #{line[0]}"
  line[1].zip(line[2]).each do |n, t|
    voice n, t, amp if n != :r
    p = go p, t
  end
  p
end
define :vox do |lines, amp = 0.7|
  air do
    in_thread do
      p = from 0
      lines.each { |l| p = sing p, l, amp }
    end
  end
end

# ---- the tunes (one note per syllable; :r = rest)
verse1 = [
  # Six-ty bucks at a church-hall sale,
  ["Six-ty bucks at a church-hall sale,", %i[d4 d4 g4 f4 d4 c4 d4 d4 r], [e, e, e, s, s, e, e, e, s]],
  # four friends, three flights of stairs.
  ["four friends, three flights of stairs.", %i[d4 d4 d4 g4 a4 b4 r], [s, d, s, e, e, q, d]],
  # The E a-bove mid-dle C was dead:
  ["The E a-bove mid-dle C was dead:", %i[f4 a4 a4 a4 g4 f4 c4 d4 a3], [s, e, e, e, s, s, e, e, d]],
  # you press it down, it just goes -   (the thunk finishes the line)
  ["you press it down, it just goes -", %i[d4 g4 g4 c4 c4 b3 d4 r], [s, e, e, d, s, e, e, q]],
  # You'd be in the kitch-en, dry-ing plates,
  ["You'd be in the kitch-en, dry-ing plates,", %i[d4 d4 d4 d4 g4 f4 d4 c4 d4 r], [s, s, s, s, e, e, e, e, e, s]],
  # and when I got that far
  ["and when I got that far", %i[d4 d4 d4 g4 a4 b4 r], [s, e, e, e, e, q, d]],
  # you'd hum the one note it could-n't play;
  ["you'd hum the one note it could-n't play;", %i[f4 a4 a4 a4 c5 a4 a4 g4 f4 r], [s, e, s, s, e, e, e, e, e, s]],
  # five years, I nev-er heard the gap.
  ["five years, I nev-er heard the gap.", %i[g4 g4 g4 a4 a4 b4 a4 b4], [s, e, e, e, e, e, e, d]]
]
verse2 = [
  # You were gone by the first real snow;
  ["You were gone by the first real snow;", verse1[0][1], verse1[0][2]],
  # the plates dry by them-selves.
  ["the plates dry by them-selves.", verse1[1][1], verse1[1][2]],
  # I reach that key and the kitch-en's still,
  ["I reach that key and the kitch-en's still,", verse1[2][1], verse1[2][2]],
  # so now I write in A-flat:   ("flat" is sung on A flat)
  ["so now I write in A-flat:", %i[d4 g4 g4 c4 d4 g4 ab4 r], [s, e, e, d, s, q, d, s]],
  # four flats, and there's not an E in sight,   ("E" is sung on E flat)
  ["four flats, and there's not an E in sight,", %i[eb4 eb4 eb4 eb4 ab4 f4 eb4 c4 eb4 r], verse1[4][2]],
  # and ev-ery tune swerves round
  ["and ev-ery tune swerves round", %i[c4 d4 d4 f4 d4 f4 r], verse1[5][2]],
  # a gap no wid-er than one white key -
  ["a gap no wid-er than one white key -", %i[f4 a4 a4 c5 a4 a4 a4 g4 f4 r], [s, e, e, e, s, s, e, e, e, s]],
  # my hands still know right where it is.
  ["my hands still know right where it is.", verse1[7][1], verse1[7][2]]
]
# Do, re, ___, fa   (the hole is a rest; the piano's dead key thunks in it)
dorefa = ["Do, re, ___, fa", %i[c4 d4 r f4 r], [q, q, q, d, s]]
# Do, re, me, fa
doremefa = ["Do, re, me, fa", %i[c4 d4 e4 f4 r], [q, q, q, d, s]]
# Ev-ery song has a hole in it   /   Ev-ery song had a hole in it
hole_n = %i[bb4 bb4 d5 c5 bb4 a4 g4 f4 r]
hole_t = [e, e, e, s, s, e, e, d, s]
# And I keep fall-ing in-to it   /   And I'm the note that goes in it
fall_n = %i[a4 a4 c5 d5 a4 g4 g4 d4]
fall_t = [s, s, e, e, e, e, e, q]
bridge_l = [
  # The tun-er came on Tues-day,
  ["The tun-er came on Tues-day,", %i[r c4 f4 f4 ab4 g4 f4 c4], [d, s, e, e, e, e, e, e]],
  # lift-ed the lid and shone a light:
  ["lift-ed the lid and shone a light:", %i[g4 g4 g4 c5 a4 g4 a4 c5 r], [e, s, s, e, e, e, e, d, s]],
  # Snapped ham-mer shank - that's all it is.
  ["Snapped ham-mer shank - that's all it is.", %i[ab4 ab4 ab4 f4 f4 ab4 g4 f4 r], [e, s, s, d, s, e, e, d, s]],
  # Half an hour, eight-y bucks.
  ["Half an hour, eight-y bucks.", %i[g4 g4 b4 b4 a4 g4 r], [e, e, q, e, e, d, s]],
  # Half an hour. Eight-y bucks.
  ["Half an hour. Eight-y bucks.", %i[f4 f4 ab4 ab4 g4 f4 r], [e, e, q, e, e, d, s]],
  # I could have called him years a-go.
  ["I could have called him years a-go.", %i[g4 g4 g4 c5 g4 c5 a4 g4 r], [s, s, e, e, e, e, e, d, s]],
  # Truth is, I liked that it need-ed you.
  ["Truth is, I liked that it need-ed you.", %i[ab4 ab4 f4 ab4 g4 f4 c5 bb4 ab4], [e, s, s, e, s, s, e, e, q]],
  # I liked that I need-ed you.
  ["I liked that I need-ed you.", %i[r d4 g4 g4 g4 b4 a4 g4], [d, s, e, s, s, e, e, q]]
]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  tone 8
  smear 2, 1.5   # a low C: the lid coming up
  room do
    part riff.(0, 0.9) + riff.(1) + [[4, :c3, 0.8, 3.5], [5.5, :g3, 0.35]]
  end
  sleep 8
end

define :verse do |n|
  puts "SECTION: Verse #{n}"
  tone 32
  top = [[0, :c3, 0.85, 3.5], [1.5, :g3, 0.35]]
  rows = riff.(0) + top + arp.(1, :em, :em, 1, n == 2)
  if n == 1
    rows += arp.(2, :fa) + arp.(3, :gs, :g).reject { |r| r[0] >= 15 } + [[15, :e4, 1.1]]   # "it just goes" (thunk)
    rows += riff.(4) + top.map { |t, k, a, l| [t + 16, k, a, l] } + arp.(5, :em) + arp.(6, :fa)
    in_thread do   # ...and he hums the E from the kitchen, an octave down
      from 18
      air { synth :mod_sine, note: 51.9, mod_range: 0.2, mod_phase: 0.2, mod_wave: 3, attack: 0.25, sustain: 1.2, release: 0.9, amp: 0.4, pan: -0.4 }
    end
  else
    rows += [[8, :a2, 0.85, 1], [8.5, :a3, 0.42], [9, :e4, 1.1]]                            # "that key" (thunk), then stillness
    rows += arp.(3, :gs, :g, 1, true).reject { |r| r[0] >= 14.5 } + [[14.5, :b3, 0.42, 0.5], [15, :ab2, 0.8, 1], [15, :c4, 0.45], [15.5, :eb3, 0.45]]
    rows += arp.(4, :ab, :ab, 1, true) + arp.(5, :bb, :bb, 1, true) + arp.(6, :fa, :fa, 1, true)   # she writes around it
  end
  rows += arp.(7, :gs, :g, 1.15, n == 2)
  room { part rows }
  vox (n == 1 ? verse1 : verse2), 0.62
  sleep 32
end

# n = 1, 2: the hole. n = 3, 4: the E is back (bell, octaves over a sub); 4 resolves.
define :chorus do |n|
  mended = n > 2
  puts "SECTION: Chorus #{n} (TIKTOK HOOK)"
  bars = n == 1 || n == 4 ? 5 : 4
  tone bars * 4
  a = [1, 1.06, 1.12, 1.2][n - 1]
  smear 2
  rows = half.(0, :c, false, a) + half.(2, :gb, false, a) + riff.(0, a) +
         [[0, :g3, 0.45], [1.5, :g3, 0.35], [2.5, :d4, 0.4], [3, :b3, 0.45], [3.5, :d4, 0.35]].map { |t, k, g| [t, k, g * a, 0.5] }
  rows += half.(4, :bb, true, a) + half.(6, :fa, true, a)
  rows += [[8, :ab1, 1.0, 1.75], [8.5, :eb3, 0.45, 0.5], [9, :ab2, 0.5], [9.5, :c3, 0.45, 0.5], [8, :ab3, 0.45]].map { |t, k, g, l| [t, k, g * a, l] }
  rows += half.(10, :cg, false, a) + riff.(2, a) + [[10.5, :g3, 0.4], [11, :c4, 0.45], [11.5, :g3, 0.35]].map { |t, k, g| [t, k, g * a, 0.5] }
  rows += half.(12, :d7, true, a) + half.(14, (n == 4 ? :g7 : :g), true, a)
  if n == 1
    rows += [[16, :e4, 1.3], [19, :g2, 0.5], [19.5, :b2, 0.5]]   # "falling into it": the thunk, alone
  elsif n == 4
    # the open fifth, and her voice is the third; then the piano agrees
    rows += %i[c2 g2 c3 g3 c4 g4].each_with_index.map { |k, i| [16 + i * 0.08, k, 0.8, 3.5] } + [[18, :e4, 0.85, 2]]
  end
  if mended
    low = %i[c2 b1 bb1 a1 ab1 g1 fs1 g1].each_with_index.map { |k, i| [i * 2, k, 2] }
    subs low + (n == 4 ? [[16, :c2, 4]] : []), (n == 4 ? 0.55 : 0.48)
  end
  la = mended ? doremefa : dorefa
  had = mended ? "had" : "has"
  lines = [la, ["Ev-ery song #{had} a hole in it", hole_n, hole_t], la]
  lines << (mended ? "And I'm the note that goes in it" : "And I keep fall-ing in-to it")
  lines[3] = n == 4 ? [lines[3], fall_n[0, 5] + %i[g4 f4 e4], fall_t[0, 5] + [q, q, 3]] : [lines[3], fall_n, fall_t]
  room do
    part rows
    if mended   # the bell doubles the voice an octave up; last time it also answers with the whole riff
      ba = n == 4 ? 0.5 : 0.42
      bells 0, la[1], la[2], ba
      bells 4, hole_n, hole_t, ba * 0.8
      bells 8, la[1], la[2], ba
      bells 12, lines[3][1], lines[3][2], ba * 0.8
      bells 6, %i[c5 d5 e5 f5], [e, e, e, e], 0.3, 12 if n == 4
      bells 18, [:e4], [q], 0.5, 12 if n == 4
    end
  end
  vox lines, [0.74, 0.76, 0.8, 0.84][n - 1]
  sleep bars * 4
end

define :bridge do
  puts "SECTION: Bridge"
  tone 32
  smear 7
  rows = [[0, :e4, 1.2]]                                 # ...falling into it
  %i[fm ce fm g fm ce fm g].each_with_index { |x, b| rows += roll.(b, x, (b < 4 ? 0.9 : 1.05), b >= 4) }
  room do
    part rows
    in_thread do
      from 5
      tune :c6                                            # he lifts the lid, strikes a C fork
      go 5, 16
      tune :c6, 3, 0.08, 0.2
    end
  end
  vox bridge_l, 0.66
  sleep 32
end

define :fix do
  puts "SECTION: Interlude (the E rings)"
  dead = false
  tone 4
  room do
    part [[0, :e4, 0.8, 2], [1, :e4, 0.55, 2], [2, :e4, 0.95, 2], [2, :g2, 0.7, 2]]
    tune :e4, 2, 0.12, 0.35
  end
  in_thread do
    from 2
    sample :drum_cymbal_soft, rate: -0.5, amp: 1.5   # one reversed swell into the last choruses
  end
  sleep 4
end

define :outro do
  puts "SECTION: Outro"
  ts = [e, e, e, 0.55, 0.6, 0.7, 0.85, 1.15]   # the whole scale, slowing down
  sample :vinyl_hiss, hpf: 59, amp: 5, attack: 0.2, sustain: 4, release: 4   # the room tone fades under the scale
  room do
    in_thread do
      from 0
      synth :beep, note: :c2, attack: 0.05, sustain: ts.sum + 3, release: 3, amp: 0.4
      key :c3, 0.8, 4
      %i[c4 d4 e4 f4 g4 a4 b4 c5].zip(ts).each_with_index do |(n, t), i|
        key n, 0.62 + i * 0.03, 1.2
        key :g2, 0.6, 3 if i == 4
        synth :pretty_bell, note: note(n) + 12, release: 1.6, amp: 0.3, pan: 0.35
        sleep t
      end
      %i[c2 g2 c3 g3 c4 g4].each do |n|   # the open chord once more...
        key n, 0.75, 5
        sleep 0.07
      end
      sleep 2 - 0.42
      key :e4, 0.95, 4                     # ...and the note that goes in it
      synth :pretty_bell, note: :e5, release: 4, amp: 0.5, pan: 0.35
    end
  end
  sleep ts.sum + 6.6
end

# ---- arrangement
with_fx :level, amp: 1.0 do
  intro       # 0:00  do, re, thunk, fa
  verse 1     # 0:08
  chorus 1    # 0:38  TIKTOK HOOK
  verse 2     # 0:57
  chorus 2    # 1:28  TIKTOK HOOK
  bridge      # 1:43  the tuner
  fix         # 2:13  the E rings
  chorus 3    # 2:17  TIKTOK HOOK, mended
  chorus 4    # 2:32  TIKTOK HOOK, resolves on the E
  outro       # 2:51  the whole scale
end
