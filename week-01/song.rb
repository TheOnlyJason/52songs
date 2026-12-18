# Title: Day One (Again)
# Week: 01
# Genre: synth-punk power-pop
# BPM: 168
# Key: E major
# Meter: 4/4 straight 8ths (bar = 4 beats); half-time verses, double-time choruses
use_bpm 168
use_random_seed 101

# ---- voices
# vocal guide: octave-doubled saw (dsaw, detune 12) over a plain saw; long notes get a slow vibrato
lead = ->(n, b) {
  s = [b - 0.2, 0.2].max
  synth :dsaw, note: n, detune: 12, amp: 0.55, attack: 0.02, sustain: s, release: 0.2, cutoff: 112
  if b >= 1.5
    synth :mod_saw, note: note(n) - 0.15, mod_range: 0.3, mod_phase: 0.5, mod_wave: 3, amp: 0.35, attack: 0.05, sustain: s, release: 0.2, cutoff: 105
  else
    synth :saw, note: n, amp: 0.35, attack: 0.02, sustain: s, release: 0.2, cutoff: 105
  end
}
harm = ->(n, b) { synth :saw, note: n, amp: 0.3, attack: 0.03, sustain: [b - 0.2, 0.2].max, release: 0.2, cutoff: 100, pan: -0.3 }
# the gang: three saw voices (low, middle, top) panned left, right, centre
gang = ->(ns, b, a = 1) {
  ns.each_with_index do |n, i|
    synth :saw, note: n, amp: 0.34 * a, attack: 0.05, sustain: [b - 0.3, 0.1].max, release: 0.3, cutoff: 102, pan: [-0.5, 0.5, 0][i]
  end
}
gc = { e: %i[gs4 b4 e5], el: %i[e4 gs4 b4], a: %i[a4 cs5 e5], al: %i[cs4 e4 a4], c: %i[gs4 cs5 e5], cl: %i[e4 gs4 cs5],
       b: %i[fs4 b4 ds5], bl: %i[ds4 fs4 b4] }
# bass: saw + tri, picked; lv = level, gt = share of each note that sounds, sub = a heavier tri (choruses)
bs = ->(n, b, lv, gt, sub) {
  synth :saw, note: n, amp: 0.5 * lv, attack: 0.005, sustain: b * gt, release: b * 0.3, cutoff: 98
  synth :tri, note: n, amp: (sub ? 0.95 : 0.65) * lv, attack: 0.005, sustain: b * gt, release: b * 0.3
}
# chords: guitar fifths (root, fifth, octave), rpitch of the pick-attack sample (an E chord), bass root, synth triad
ch = {
  e: [%i[e3 b3 e4], 0, :e2, %i[b3 e4 gs4]], a: [%i[a2 e3 a3], 5, :a1, %i[cs4 e4 a4]], b: [%i[b2 fs3 b3], -5, :b1, %i[b3 ds4 fs4]],
  c: [%i[cs3 gs3 cs4], -3, :cs2, %i[cs4 e4 gs4]], g: [%i[ds3 gs3 ds4], -3, :gs1, %i[b3 ds4 gs4]]
}
# bass bars: n 8ths on the chord's root, the last ones replaced by the walk in tail
bb = ->(k, n = 8, tail = []) { [[ch[k][2]] * (n - tail.size) + tail, "1" * n] }
# one guitar stroke, both sides: m = palm mute (bright pick, then the filter slams shut), o = open; capitals accent.
# One synth per string (no chord groups), each at the stroke's level divided by the number of strings.
# The two sides are hard left and right, each with its own detune and palm-mute filter, so they do not fold to mono
stk = ->(k, c, full, len) {
  ns, rp = ch[k]
  ns = ns[0, 2] unless full
  a = (c == c.upcase ? 1.0 : 0.7) / ns.size
  [[-0.9, 0.06, 104, 64], [0.9, 0.28, 112, 74]].each do |pn, dt, m0, m1|
    ns.each do |n|
      if c.downcase == "m"
        s = synth :dsaw, note: n, amp: a, detune: dt, pan: pn, sustain: 0.18, release: 0.12, cutoff: m0, cutoff_slide: 0.15
        control s, cutoff: m1
      else
        synth :dsaw, note: n, amp: a, detune: dt, pan: pn, sustain: len - 0.1, release: (len >= 4 ? 1.5 : 0.2), cutoff: 115
      end
    end
  end
  sample :guit_e_fifths, finish: 0.017, rpitch: rp, amp: 0.7 * a * ns.size
}
# drums, one char per 16th: [sample, amp, pan, finish, rpitch]; toms tuned to D#3 B2 F#2; k = stick click (tuned to B6)
dr = {
  "x" => [:drum_heavy_kick, 1.8], "X" => [:drum_heavy_kick, 2.1], "s" => [:drum_snare_hard, 1.05], "S" => [:drum_snare_hard, 1.5],
  "q" => [:drum_snare_hard, 0.6], "g" => [:drum_snare_hard, 0.28], "h" => [:drum_cymbal_closed, 0.7, 0.25],
  "H" => [:drum_cymbal_closed, 1.1, 0.25], "o" => [:drum_cymbal_open, 0.5, 0.25, 0.25], "c" => [:drum_cymbal_hard, 1.2, -0.25],
  "1" => [:drum_tom_hi_hard, 1.2, -0.3, 1, 0.24], "2" => [:drum_tom_mid_hard, 1.2, 0, 1, 0.24], "3" => [:drum_tom_lo_hard, 1.3, 0.3, 1, 0.18]
}
hit = ->(c) {
  if c == "k"   # stick click: a pitched-up tabla stroke, a tick for the crack and a short B6 sine for the wood
    sample :tabla_na_s, rpitch: 14.55, amp: 1.8
    sample :elec_tick, rpitch: 11, amp: 0.8
    synth :beep, note: :b6, amp: 0.6, attack: 0.002, sustain: 0, release: 0.12
  else
    s, a, pn, fin, rp = dr[c]
    sample s, amp: a * rrand(0.93, 1.05), pan: pn || 0, finish: fin || 1, rpitch: rp || 0, release: 0.1
    synth :pnoise, amp: 0.2 * a, release: 0.03, cutoff: 118 if s == :drum_heavy_kick   # beater click
  end
}
tm = ->(s, rp) { -> { sample s, rpitch: rp, amp: 1.2 } }                                       # tuned tom
hm = ->(rp) { -> { sample :guit_harmonics, start: 0.113, rpitch: rp, amp: 2.2, pan: -0.3 } }   # harmonic chime (E + B)
swell = -> { sample :drum_cymbal_open, rate: -1, amp: 0.7 }                                   # reversed cymbal, 5 beats

# ---- helpers
# seq: ns = notes (:r = rest), ds = lengths in 8th notes as base-36 digits, fn = voice(note, beats)
define :seq do |ns, ds, fn|
  ns.each_with_index do |n, i|
    b = ds[i].to_i(36) * 0.5
    fn.call(n, b) unless n == :r
    sleep b
  end
end
define :rows do |rs|
  rs[0].size.times do |i|
    rs.each { |r| hit.call(r[i]) unless r[i] == "." }
    sleep 0.25
  end
end
# kit: dry = kick and cymbal rows; wet = snare, tom and click rows in a small room
define :kit do |dry, wet|
  in_thread { rows dry }
  in_thread { with_fx(:reverb, room: 0.4, mix: 0.18) { rows wet } }
end
# gtr: bars = [[chord, pattern, full?], ...], one char per 8th ("-" lets the stroke ring, "." rests);
# full = root-fifth-octave instead of root-fifth; distortion, a cabinet low-pass opening from c0 to c1, a high-pass
define :gtr do |bars, full = false, lvl = 1, c0 = 110, c1 = c0|
  in_thread do
    with_fx :hpf, cutoff: 50 do
      with_fx :lpf, cutoff: c0, cutoff_slide: bars.sum { |b| b[1].size } * 0.5 do |f|
        control f, cutoff: c1
        with_fx :distortion, distort: 0.65, amp: 0.7 * lvl do
          bars.each do |k, pat, fl|
            pat.size.times do |i|
              c = pat[i]
              if c != "." && c != "-"
                h = 1
                h += 1 while pat[i + h] == "-"
                stk.call(k, c, fl.nil? ? full : fl, h * 0.5)
              end
              sleep 0.5
            end
          end
        end
      end
    end
  end
end
define :bass do |bars, lv = 1, gt = 0.6, sub = false|
  in_thread { bars.each { |ns, ds| seq ns, ds, ->(n, b) { bs.call(n, b, lv, gt, sub) } } }
end
define :pad do |bars, a = 1|   # one sustained saw triad per bar (nil = rest)
  in_thread do
    bars.each do |k|
      ch[k][3].each { |n| synth :saw, note: n, amp: 0.4 * a / 3, attack: 0.05, sustain: 3.5, release: 0.4, cutoff: 96, pan: 0.2 } if k
      sleep 4
    end
  end
end
define :gng do |ns, ds, pre = 0, a = 1|
  in_thread do
    sleep pre
    with_fx(:reverb, room: 0.6, mix: 0.25) { seq ns, ds, ->(c, b) { gang.call(c, b, a) } }
  end
end
define :cues do |evs|   # ear candy: [[beat, lambda], ...] in time order
  in_thread do
    with_fx :reverb, room: 0.6, mix: 0.25 do
      t = 0
      evs.each { |b, f| sleep b - t; t = b; f.call }
    end
  end
end
# the vocal guide sings [lyric, notes, lengths], one note per syllable, through light distortion and a small room;
# lv = its level (verses sit lower, choruses and the outro higher)
define :vx do |lines, pre = 0, lv = 0.8|
  in_thread do
    sleep pre
    with_fx :reverb, room: 0.5, mix: 0.18 do
      with_fx :distortion, distort: 0.3, amp: lv do
        lines.each do |t, ns, ds|
          puts "VOX: #{t}"
          seq ns, ds, lead
        end
      end
    end
  end
end

# ---- drum bars
z   = "." * 16
ck  = "k...k...k...k..."   # the count-in: four stick clicks
ckk = "x...x...x...x..."   # chorus: kick on every beat ...
csn = "..s...s...s...s."   # ... snare on every off-beat
crw = "c...o...o...o..."   # crash, then the open-hat wash
coh = "o...o...o...o..."
h8  = "H.h.H.h.H.h.H.h."
st3 = "S...S...S......."   # three unison stabs

# ---- lyrics and melody
# verse: one line per two bars; odd lines run straight 8ths from the downbeat (a falling cell, then a peak on beat 4),
# even lines answer with a breath on beat 4 and the peak pushed onto the and-of-4, tied over the bar line
d11 = "111111111133"
la = [%i[gs4 gs4 fs4 e4 gs4 gs4 b4 gs4 fs4 fs4 e4 e4 r], "1111111111123"]   # 12 syllables on E5
lb = [%i[a4 a4 gs4 fs4 a4 a4 r cs5 a4 e4 fs4 e4 r], "1111111211122"]        # 11 on A5, syncopated answer
lc = [%i[gs4 gs4 fs4 e4 gs4 gs4 b4 gs4 gs4 b4 b4 r], d11]                   # 11 on E5, lifting
ld = [%i[fs4 fs4 e4 ds4 fs4 fs4 r b4 fs4 e4 ds4 b3 r], "1111111211122"]     # 11 on B5, syncopated, falling to low B
le = [%i[gs4 gs4 fs4 e4 gs4 gs4 b4 gs4 gs4 fs4 e4 r], d11]                  # 11 on E5, falling home
lh = [%i[b4 b4 gs4 gs4 b4 b4 cs5 b4 gs4 fs4 e4 e4 r], "1111111111123"]      # 12 on E5, a third higher: the band builds
pun = %i[fs4 fs4 b4 fs4 ds4 ds4 e4 e4 fs4 fs4 fs4 r]                        # the stop-time punchline
v1 = [
  ["Mon-day, six a.-m., the first of Jan-u-ar-y", *la],
  ["Fire-works in the gut-ter, sky still black and blue", *lb],
  ["Brand new shoes, the plan says Week One, Day One: Go!", lc[0], "111111112231"],   # DAY. ONE. GO! on the beats
  ["Know page one by heart, I've nev-er seen page two", *ld],
  ["Half-way to the cor-ner, lungs al-read-y burn-ing", *lh],
  ["Wheels be-hind me: here's the guy from num-ber nine", *lb],
  ["Jog-ging with a dou-ble pram, the twins a-sleep", *le],
  ["Hap-py New Year! - gone. I tie a lace that's fine", %i[fs4 fs4 fs4 b4 ds4 ds4 e4 e4 fs4 fs4 fs4 r], "111131111131"]
]
v2 = [
  ["Eight first les-sons, dust-ing off that old gui-tar", *le],
  ["Nev-er made it past the F chord, les-son four", *lb],
  ["Five-year di-ary, just e-lev-en pag-es done", *lc],
  ["Ev-ery sin-gle en-try starts: This time, for sure", *ld],
  ["Kev-in was the name I gave my sour-dough start-er", *lh],
  ["Fed him like a ba-by, sang him songs at night", *lb],
  ["Kev-in One went grey and Kev-in Two went green", *le],
  ["Kev-in Three's in-side the fridge. He looks all right.", pun, "111111311131"]
]
# pre-chorus: a step higher per line, left hanging on the leading note
pc = [
  ["Brand new me on Mon-day morn-ing", %i[a4 a4 a4 gs4 a4 a4 b4 b4], "22312222"],
  ["Wednes-day night, the so-fa wins", %i[b4 b4 b4 a4 b4 b4 cs5], "2231224"],
  ["On-ly thing I'm good at: start-ing", %i[cs5 cs5 cs5 b4 cs5 cs5 ds5 ds5], "22312221"],
  ["So one more time - count me in!", %i[b4 cs5 cs5 cs5 b4 cs5 ds5 r], "12242231"]
]
# hook: 1-3-5-6-8 up to the title word; line 2 hammers the same climb; line 3 tumbles down; line 4 = line 1 with a pickup
define :hook_lines do |last|
  [["It's day one - a-gain!", %i[e4 gs4 b4 cs5 e5 r], "14316i"],
   ["New shoes, same street, six a.-m.", %i[gs4 b4 r gs4 b4 r cs5 cs5 e5 r], "121121224f"],
   [last ? "She kept count of the re-starts: fif-ty-two, and then -" : "I lost count of the re-starts some-where af-ter ten",
    %i[b4 e5 e5 ds5 cs5 b4 gs4 a4 a4 cs5 b4 a4 r], "122111111114d"],
   ["So here's to day one. A-gain!", %i[fs4 fs4 fs4 gs4 b4 cs5 e5 r], "1114317h"]]
end
br = [
  ["Here's the la-dy with the ter-ri-er", %i[r e4 e4 e4 cs4 e4 e4 gs4 fs4 e4 r], "21111112132"],
  ["Out at six in an-y weath-er", %i[e4 e4 e4 cs4 e4 e4 fs4 e4 r], "111111143"],
  ["She says, Fif-ty-two, love. I count-ed.", %i[e4 fs4 gs4 gs4 b4 gs4 r e4 gs4 fs4 r], "11222211222"],
  ["Ev-ery Mon-day, all last year.", %i[fs4 fs4 b4 fs4 b4 fs4 ds4], "2222224"],
  ["Fif-ty-two times I quit by Wednes-day", %i[gs4 gs4 cs5 b4 b4 cs5 b4 gs4 gs4 r], "1121111134"],
  ["Fif-ty-two times I laced up Mon-day", %i[a4 a4 cs5 b4 b4 cs5 b4 a4 a4 r], "1121111134"],
  ["Fif-ty-two day ones, one a week -", %i[b4 b4 ds5 cs5 cs5 ds5 cs5 b4 r], "112111144"],
  ["That's not quit-ting. That's a streak!", %i[b4 b4 cs5 cs5 ds5 ds5 e5 r], "22222231"]
]

# ---- sections
# bar 1 count-in, bar 2 the chorus slams in, bar 3 it falls downstairs, bars 4-5 the tape rewinds, bar 6 count-in again;
# bars 7-10 take two: the title lands at chorus level on E A C#m B, the gang answers, a tom fill drops into the verse
define :intro do
  puts "SECTION: Intro (false start, take two)"
  kit [z + ckk + z * 4 + ckk * 4, z + crw + z * 4 + crw + coh * 3], [ck + csn + z * 3 + ck + csn * 3 + "..s...s.1.1.2.33"]
  gtr [[:e, "........"], [:e, "OoooOooo"]] + [[:e, "........"]] * 4 + %i[e a c b].map { |k| [k, "OoooOooo"] }, true, 1, 112
  bass [[[:r] + [:e2] * 8, "811111111"]]
  in_thread { sleep 24; bass [bb[:e, 8, [:b1]], bb[:a, 8, [:b1]], bb[:c], bb[:b, 8, %i[cs2 ds2]]], 1, 0.6, true }
  pad [nil, :e]
  in_thread { sleep 24; pad %i[e a c b], 0.7 }
  gng [gc[:c], gc[:cl], gc[:b]], "356", 32   # take two lands: the gang answers "whoa-oh-oh"
  vx [["It's day one, a-", %i[r e4 gs4 b4 cs5], "71431"]], 0, 1.0
  vx [["It's day one - a-gain!", %i[e4 gs4 b4 cs5 e5 r], "14316i"]], 23.5, 1.1
  cues [
    [8, -> {
      hit.call("X")
      %i[a2 e3 a3].each do |n|   # the A chord slides down an octave while its filter shuts
        d = synth :dsaw, note: n, amp: 0.4, sustain: 2.5, release: 1, note_slide: 3.5, cutoff: 105, cutoff_slide: 3.5
        control d, note: note(n) - 12, cutoff: 65
      end
      b = synth :saw, note: :a1, amp: 0.6, sustain: 2.5, release: 1, note_slide: 3.5, cutoff: 90
      control b, note: :a0
    }],
    [8, tm[:drum_tom_hi_hard, 0.24]], [8.5, tm[:drum_tom_hi_hard, -1.76]], [9, tm[:drum_tom_mid_hard, 0.24]],
    [9.75, tm[:drum_tom_mid_hard, -1.76]], [10.5, tm[:drum_tom_lo_hard, 0.18]], [11.25, tm[:drum_tom_lo_hard, -1.82]],
    [12, -> { sample :vinyl_rewind, amp: 3 }]
  ]
  sleep 40
end

# verse: half-time, palm-muted fifths E5 A5 E5 B5 (two bars each), a crash on the first downbeat, fuller mutes and
# another crash from bar 9; the last line in stop time
define :verse do |n, lines|
  puts "SECTION: Verse #{n}"
  two = n == 2
  ka, kb = two ? [ckk, "x...x...x...x.x."] : ["x.....x.........", "x...x.........x."]
  sn = "........s.....g." + "........s......."
  hp = h8 + (two ? "H.h.H.h.H.h.H.o." : h8)
  cb = "c.h.H.h.H.h.H.h."   # a crash lands the fill that leads in, and marks bar 9
  kit [(ka + kb) * 7 + "X..............." + "........x...x...", cb + hp[16, 16] + hp * 3 + cb + hp[16, 16] + hp * 2 + "c..............." + z],
      [sn * 3 + "........s.....g." + "........s...s.s." + sn * 3 + "S..............." + "........s.s.2233"]
  g = %i[e e a a e e b b e e a a e e].each_with_index.map { |k, i| [k, i.odd? ? "MmmmMmmo" : "MmmmMmmm", i >= 8] } +
      [[:b, "O---....", true], [:b, "........"]]
  g[0, 4] = [[:e, "........"]] * 4 if two   # verse 2 starts on bass and drums alone
  gtr g, false, (two ? 0.6 : 0.5), 96, 108
  half = [bb[:e, 16, %i[cs2 b1]], bb[:a, 16, %i[b1 cs2 ds2]], bb[:e, 16, %i[ds2 cs2]]]
  bass half + [bb[:b, 16, %i[cs2 ds2]]] + half + [[%i[b1 r], "1f"]], 0.8, 0.45
  pad [nil] * 8 + %i[e e a a e e], (two ? 0.7 : 0.45)
  vx lines
  cues (two ? [[0, hm[0]], [8, hm[5]], [16, hm[0]], [24, hm[-5]]] : [[14, hm[0]], [30, hm[-5]], [46, hm[0]]]) + [[59, swell]]
  sleep 64
end

# pre-chorus: normal time, ringing A and B, then C#m G#m with the snare on every beat, unison stabs, silence
define :pre do |n|
  puts "SECTION: Pre-Chorus #{n}"
  kit ["x.......x......." * 4 + ckk * 2 + "x...x...x......." + "X...X...X.......",
       "c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 3 + coh * 2 + "o...o...c......." * 2],
      ["....s.......s..." * 4 + "s...s...s...s..." * 2 + "S...S...S...ssss" + st3]
  gtr [[:a, "O-------"], [:a, "O---o-o-"], [:b, "O-------"], [:b, "O---o-o-"], [:c, "OoooOooo"], [:g, "OoooOooo"],
       [:a, "O-O-O---"], [:b, "O-O-O-.."]], true, 0.85
  bass [bb[:a, 16], bb[:b, 16], bb[:c], bb[:g], [%i[a1 r a1 r a1], "11114"], [%i[b1 r b1 r b1 r], "111122"]]
  pad %i[a a b b c g], 0.6
  gng [gc[:cl], %i[ds4 gs4 b4]], "88", 16, 0.6 if n == 2
  vx pc, 0, 0.95
  cues [[11, swell]]
  sleep 32
end

# the hook (17 bars, 24 s): the count-in bar, then E A C#m B in double time; the gang answers every line.
# The last chorus is the peak: a crash on every bar, louder and brighter guitars, more bass and guide, a synth answer
define :chorus do |n, last = false|
  puts "SECTION: Chorus #{n} (TIKTOK HOOK)"
  cym = last ? z + crw * 12 + "c.......c......." + crw * 2 + "c...o...o......." : z + (crw + coh * 3) * 3 + "c.......c......." + crw + coh + "o...o...o......."
  kit [z + ckk * 12 + "X.......X......." + ckk * 3, cym],
      [ck + csn * 3 + "..s...s...s.ssss" + csn * 3 + "..s...s.1.1.2.33" + csn * 3 + "..s...s...s.s.ss" +
       "S.......S......." + csn * 2 + "..s...s.1.2.3.33"]
  op = "OoooOooo"
  gtr [[:e, "........"]] + %i[e a c b e a c b e a c b].map { |k| [k, op] } + [[:e, "O...O..."], [:a, op], [:c, op], [:b, op]], true,
      (last ? 1.15 : 1), (last ? 116 : 112)
  four = [bb[:e, 8, [:b1]], bb[:a, 8, [:b1]], bb[:c], bb[:b, 8, %i[cs2 ds2]]]
  bass [[[:r], "8"]] + four * 3 + [[%i[e2 r e2 r], "1313"]] + four[1, 3], (last ? 1.1 : 1), 0.6, true
  pad [nil] + %i[e a c b] * 3 + [nil, :a, :c, :b], 0.7
  w = [gc[:c], gc[:cl], gc[:b]]   # "whoa-oh-oh"
  gng [:r] + w + [:r] + w + [:r] + w + [:r, gc[:a], :r] + w + [:r], "o356i356i356a623562"
  if last
    in_thread do   # the gang answers the count-in
      sleep 1
      puts "VOX: Fif-ty-three!"
      with_fx(:reverb, room: 0.6, mix: 0.25) { seq [gc[:el], gc[:el], gc[:e]], "113", ->(c, b) { gang.call(c, b, 1.3) } }
    end
    gng [gc[:el], gc[:al], :r] * 3, "88g88g88g", 4, 0.5   # held chords under the lines
    in_thread do   # harmony a third below on lines 1, 2 and 4
      sleep 4
      seq %i[e4 gs4 a4 cs5 r e4 gs4 r e4 gs4 r a4 a4 cs5 r r r e4 gs4 a4 cs5], "4316i121121224ggg4317", harm
    end
    top = %i[r e5 cs5 ds5 r e5 cs5 ds5 r e5 cs5 ds5 r e5 r e5 cs5 ds5 r]   # the gang's top line an octave up, in the guide's gaps
    in_thread do
      with_fx(:reverb, room: 0.5, mix: 0.2) do
        seq top, "o356i356i356a623562", ->(n, b) {
          synth :dsaw, note: note(n) + 12, detune: 0.1, amp: 0.2, attack: 0.02, sustain: b - 0.2, release: 0.2, cutoff: 108, pan: 0.35 }
      end
    end
  end
  vx hook_lines(last), 3.5, (last ? 1.3 : 1.1)
  sleep 68
end

# bridge: the band drops out, the old lady counts; then the build to "that's a streak"
define :bridge do
  puts "SECTION: Bridge"
  kit ["x..............." * 8 + "x.......x......." * 4 + ckk * 2 + "X...X...X...X..." + "X...X...X.......",
       "h...h...h...h..." * 8 + h8 * 4 + coh * 2 + "c...o...c...o..." + "o...o...c......."],
      ["........k......." * 8 + "g...g...g...g..." * 2 + "q...q...q...q..." * 2 + "s.s.s.s.s.s.s.s." * 2 + "S...S...S...S..." + st3]
  m = "MmmmMmmm"
  gtr [[:e, "........"]] * 8 + [[:c, m], [:c, m], [:a, m], [:a, m], [:b, m], [:b, "MmMmMmMm"], [:a, "O-O-O-O-"], [:b, "O-O-"], [:e, "O-.."]],
      true, 1, 88, 114
  bass [[%i[cs2 cs2 a1 a1 e2 e2 b1 b1], "88888888"]], 0.75   # whole notes under the old lady, then 8ths for the build
  bass [[%i[r r], "ww"], bb[:c, 16], bb[:a, 16], bb[:b, 16], [%i[a1 r a1 r a1 r a1 r], "11111111"], [%i[b1 r b1 r e2 r], "111122"]]
  pad %i[c c a a e e b b], 0.55
  pad [nil] * 8 + %i[c c a a b b], 0.9
  gng [gc[:al]] * 4 + [gc[:bl]] * 2 + [gc[:el]], "2222223", 56, 1.2   # the gang shouts the last line too
  vx br, 0, 0.85
  cues [[0, hm[0]], [8, hm[5]], [16, hm[0]], [24, hm[-5]], [27, swell],
        [48, -> { s = synth :bnoise, amp: 0.3, attack: 7.5, release: 0.3, cutoff: 70, cutoff_slide: 7.5; control s, cutoff: 125 }]]
  sleep 64
end

# outro: the hook at half speed, one last count-in, and this time "again" lands on the home chord
define :outro do
  puts "SECTION: Outro"
  kit ["X..............." + "X.......X......." + z + "X..............." + z * 2, "c..............." + "c.......c......." + z + "c..............." + z * 2],
      ["S.......1.1.2.3." + "S.......S......." + ck + "S..............." + z * 2]
  gtr [[:e, "O-------"], [:e, "O---O---"], [:e, "........"], [:e, "O---------------"]], true, 0.65, 112
  bass [[%i[e2 e2 e2 r e2], "8448g"]]
  pad [:e, :e, nil, :e, :e], 0.5
  gng [:r, gc[:el]], "oc", 0, 1.0
  vx [["Here's to day one -", %i[r e4 fs4 gs4 b4], "42244"], ["A-gain!", %i[r cs5 e5], "71g"]], 0, 1.25
  cues [[12, hm[0]], [16, hm[0]]]
  sleep 24
end

# ---- arrangement (168 BPM: one bar = 1.43 s); a master trim keeps the loudest downbeats off the limiter
with_fx :level, amp: 0.68 do
  intro             # 0:00  count-in, false start, tom tumble, tape rewind, count-in again; take two lands the title
  verse 1, v1       # 0:14  half-time: Monday, 6 a.m., January 1st
  pre 1             # 0:37  the climb; "count me in!"
  chorus 1          # 0:49  TIKTOK HOOK: four stick clicks + 16 bars
  verse 2, v2       # 1:13  the guitar, the diary, Kevin
  pre 2             # 1:36
  chorus 2          # 1:47  hook
  bridge            # 2:11  the lady with the terrier kept count
  chorus 3, true    # 2:34  final hook, the peak: the gang shouts "fifty-three!" over the count-in
  outro             # 2:59  half-speed hook, count-in, "again!" on the home chord
end
