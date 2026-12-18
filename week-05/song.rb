# Title: Snow Day (Spoon Under My Pillow)
# Week: 5
# Genre: future bass / kawaii bass
# BPM: 77
# Key: Ab major
# Meter: 4/4, half-time feel of 154 (bar = 4 beats)
# Tuning (rpitch): elec_triangle -5.49/1.51 = Eb8/Bb8, perc_bell 5.51 + hpf = Eb8, elec_chime 1.1, sn_dolf -4 = Eb3, bd_808 8 = C2
use_bpm 77
use_random_seed 5

# Grid: one slot = a 16th. A row is one bar of 16 steps (trailing rests left off).
define :rows do |rs, fn|
  rs.each { |r| 16.times { |i| fn.(r[i]) if r[i] && r[i] != "."; sleep 0.25 } }
end
# Notes: c d e f g a b = C4 Db4 Eb4 F4 G4 Ab4 Bb4, capitals an octave up, "." = rest.
# Lengths: one base-36 digit per note, in slots.
nm = { "c" => 60, "d" => 61, "e" => 63, "f" => 65, "g" => 67, "a" => 68, "b" => 70 }
nm.keys.each { |k| nm[k.upcase] = nm[k] + 12 }
define :mel do |ns, ds, fn, up = 0|
  ns.size.times do |i|
    d = ds[i].to_i(36)
    fn.(nm[ns[i]] + up, d) if ns[i] != "."
    sleep d * 0.25
  end
end
# One-shots: [[slot, fn, *args], ...] from the section start, in order.
define :hits do |evs|
  pos = 0
  evs.each { |s, f, *a| sleep (s - pos) * 0.25; pos = s; f.(*a) }
end

# ---- vocal guide: pretty_bell over a triangle an octave down; har = last-chorus harmony
vox = ->(n, d) {
  b = d * 0.25
  synth :pretty_bell, note: n, amp: 1, attack: 0.005, sustain: b * 0.55, release: b * 0.45 + 0.15
  synth :tri, note: n - 12, amp: 0.45, attack: 0.02, sustain: b - 0.08, release: 0.1, cutoff: 110
}
har = ->(n, d) { synth :pretty_bell, note: n, amp: 0.45, sustain: d * 0.14, release: d * 0.11 + 0.15, pan: -0.3 }
# sung lines: [lyric, first slot, notes, lengths, harmony]; e = echo mix
define :lead do |ls, e = 0|
  in_thread do
    with_fx :reverb, room: 0.6, mix: 0.2 do
      with_fx :echo, phase: 0.75, decay: 2, mix: e do
        pos = 0
        ls.each do |tx, s, ns, ds, hs|
          sleep (s - pos) * 0.25
          puts "VOX: " + tx
          in_thread { mel hs, ds, har } if hs
          mel ns, ds, vox
          pos = s + ds.chars.sum { |c| c.to_i(36) }
        end
      end
    end
  end
end

# ---- chords (an octave below the note letters): supersaw stacks, hollow pads (A J B E D)
ch = { db: "daCFA", fm: "faCEA", eb: "ebEGB", cm: "cbEGB", ab: "aCEAB", es: "ebEAB", pc: "gbEG", pd: "aDFA", ps: "bDEA",
       A: "CEA", J: "CEG", B: "DFA", E: "bEG", D: "CFA" }
cn = ->(k) { ch[k].chars.map { |c| nm[c] - 12 } }
saw = ->(k, b, a = 1, sh = [0.3, 0.4, 0.3]) {      # sh = attack / sustain / release shares of b
  ns = cn.(k)
  [[ns.values_at(0, 2, 4).compact, -0.3], [ns.values_at(1, 3), 0.3]].each do |g, p|
    synth :supersaw, note: g, amp: a * g.size * 0.42, attack: b * sh[0], sustain: b * sh[1], release: b * sh[2], cutoff: 112, pan: p
  end
}
pad = ->(k, b, c = 100) { synth :hollow, note: cn.(k), amp: 3, attack: b * 0.2, sustain: b * 0.6, release: b * 0.5, cutoff: c }
# stabs pushed on dotted 8ths: a chord and a row per bar; X = hard attack, x = swell
define :stabs do |cs, rs, a = 1|
  cs.each_with_index do |c, i|
    r = rs[i % rs.size]
    hs = (0..15).select { |j| r[j] && r[j] != "." } + [16]
    hs.each_cons(2) do |h, n|
      saw.(c, (n - h) * 0.25, a, r[h] == "X" ? [0.06, 0.6, 0.34] : [0.3, 0.4, 0.3])
      sleep (n - h) * 0.25
    end
  end
end
# pluck arpeggios over the pad chords: a row of chord-tone numbers per bar
define :arps do |cs, rs, a = 1|
  rs.each_with_index do |r, i|
    t = cn.(cs[i % cs.size])
    rows [r], ->(x) { synth :pluck, note: (t + [t[0] + 12])[x.to_i] + 12, amp: a, coef: 0.25, release: 0.8, pan: -0.35 }
  end
end

# ---- bass: sine sub with a triangle octave, sliding to `to` over its last 16th
sub = ->(n, b, to = nil, a = 1) {
  s = synth :beep, note: n, amp: 1.3 * a, attack: 0.02, sustain: b - 0.07, release: 0.05, note_slide: 0.2
  t = synth :tri, note: note(n) + 12, amp: 0.3 * a, attack: 0.02, sustain: b - 0.07, release: 0.05, cutoff: 85, note_slide: 0.2
  time_warp(b - 0.25) { control s, note: to; control t, note: note(to) + 12 } if to
}
# it locks to the kick row of each bar and slides into the next root
define :low do |rts, ks, a = 1|
  rts.each_with_index do |r, i|
    hs = (0..15).select { |j| ks[i][j] && ks[i][j] != "." } + [16]
    sleep hs[0] * 0.25
    hs.each_cons(2) do |h, n|
      sub.(r, (n - h) * 0.25, n == 16 && rts[i + 1] != r ? rts[i + 1] : nil, a)
      sleep (n - h) * 0.25
    end
  end
end

# ---- drums and ear candy
kick = ->(c) { sample :bd_808, rpitch: 8, amp: { "X" => 4.6, "o" => 2.4 }[c] || 3.8 }
clap = ->(c) {                                     # C snare + wide snaps, s snaps, S soft snare + snaps, g ghost
  sample :sn_dolf, rpitch: -4, amp: 0.85 if c == "C"
  sample :drum_snare_soft, amp: 1, pan: 0.15 if "gS".include?(c)
  if c != "g"
    sample :perc_snap, amp: 0.55, pan: -0.55
    time_warp(0.02) { sample :perc_snap, rate: 1.06, amp: 0.45, pan: 0.55 }
  end
}
hat = ->(c) {                                      # H h g = loud, normal, ghost; r = two 32nds; t = 16th triplet
  n, gap = c == "r" ? [2, 0.125] : c == "t" ? [3, 1.0 / 6] : [1, 0]
  n.times do |i|
    time_warp(i * gap) { sample :drum_cymbal_closed, amp: ({ "H" => 1, "g" => 0.35 }[c] || 0.65) * rrand(0.85, 1.1), pan: 0.25 }
  end
}
tk = ->(c) { sample :elec_tick, rate: (c == "T" ? 2 : 1.5), amp: (c == "T" ? 0.55 : 0.35), pan: -0.25 }
# sleigh bells: elec_triangle 16ths on Eb8, a Bb8 every fourth; f = 1 fades in, -1 fades out
define :sleigh do |n, a = 1, f = 0|
  n.times do |i|
    v = a * (f > 0 ? 0.2 + 0.8 * i / n : f < 0 ? 1 - i.to_f / n : 1) * (i.even? ? 1 : 0.55) * rrand(0.8, 1.1)
    sample :elec_triangle, rpitch: (i % 4 == 2 ? 1.51 : -5.49), amp: 0.17 * v, pan: (i.even? ? -0.4 : 0.4)
    sleep 0.25
  end
end
# a snare roll that doubles, [[hits, slots], ...], rising in level and pitch
define :roll do |gs|
  k = 0.0
  tot = gs.sum { |h, _| h }
  gs.each do |h, s|
    h.times do
      sample :drum_snare_soft, amp: 0.5 + 1.4 * k / tot, rate: 1 + 0.5 * k / tot, pan: 0.1
      sleep s * 0.25 / h
      k += 1
    end
  end
end
chime = ->(a = 0.7, p = 0.35) { sample :elec_chime, rpitch: 1.1, amp: a, pan: p }
bell = ->(a = 2.4) { sample :perc_bell, rpitch: 5.51, hpf: 105, amp: a, pan: -0.3 }
crash = -> { sample :drum_splash_soft, amp: 1.6, pan: 0.2 }
rev = -> { sample :drum_cymbal_open, rate: -1.155, amp: 0.6, pan: -0.2 }   # two beats, backwards
wind = ->(b, c0, c1, a = 0.5, up = 0.7) {          # pnoise gust: filter c0 -> c1 over b beats
  s = synth :pnoise, amp: a, attack: b * up, release: b * (1 - up), cutoff: c0, cutoff_slide: b, res: 0.2
  control s, cutoff: c1
}
chop = ->(n, d, a = 1) {                           # dtri "vocal chop": a scooped, detuned blip
  s = synth :dtri, note: n - 2, note_slide: 0.05, detune: 0.14, amp: 1.1 * a, attack: 0.01, sustain: d * 0.14, release: d * 0.09, cutoff: 118, pan: 0.3
  control s, note: n
}

# ---- the words: verse lines run one per bar, later lines start on a pickup 16th
v1 = [
  ["Sun-day night, a stack of spell-ing tests", 0, "eeafgfefe", "113111113"],
  ["The weath-er-man says six inch-es, at best", 15, "effffbafef", "1111121213"],
  ["My class wants a day off - I want it more", 31, "egggbgfgfe", "1211211113"],
  ["They taught me what the ice cube tray is for", 47, "effffaaCba", "1111111315"],
  ["Three cubes down the toi-let - flush - good-bye", 64, "eeafgfcce", "113111113"],
  ["I hav-en't wished this hard since I was nine", 79, "effffbafef", "1111131113"],
  ["A soup spoon, cold, tucked in right where I sleep", 95, "egggbgfgfe", "1112112113"],
  ["Lights out. I'm count-ing schools in-stead of sheep", 112, "affaaCabbC", "2311111114"]]
v2 = [
  ["Five-thir-ty, dark, T-V glow-ing low", 0, "eeeagfefe", "211211113"],
  ["The clos-ings crawl from A to Z, so slow", 15, "effffbafef", "1111121213"],
  ["I teach at Pine-wood - P's a long way down", 31, "eggbggfgfe", "1112211113"],
  ["I hold my spoon. The M's are com-ing round", 47, "effafaaCbC", "1113111114"]]
br = [
  ["Noon on Mil-ler's Hill, cook-ie sheet for a sled", 0, "ffabD.bbCbbg", "222262222116"],
  ["Half my class comes scream-ing past my head", 32, "EECCbggfe", "111122114"],
  ["And in the pile-up at the bot-tom - guess who?", 79, "fffafffdd.fb", "111111112123"],
  ["My prin-ci-pal: My P-Js were in-side out, too!", 95, "bEbg.aCaabCa.E", "122471321114g4"]]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  with_fx :reverb, room: 0.8, mix: 0.35 do
    in_thread do                                   # two far-off gusts of the drop's chords
      with_fx :wobble, phase: 4, wave: 0, invert_wave: 1, cutoff_min: 70, cutoff_max: 110, res: 0.2 do
        saw.(:db, 4, 0.5, [0.6, 0.3, 0.1])
        sleep 4
        saw.(:es, 4, 0.7, [0.7, 0.25, 0.05])
        sleep 4
      end
    end
    in_thread { with_fx(:echo, phase: 0.75, decay: 2, mix: 0.3) { mel ".ECECFECb", "g33331111", chop, 12 } }   # the hook, far away
    in_thread { with_fx(:hpf, cutoff: 90) { wind.(8, 85, 120) } }
    in_thread { sleep 4; sleigh 16, 0.7, 1 }
    chime.()
  end
  in_thread { rows ["T...t...T...t", "T.t.T.t.T.t.TtTt"], tk }
  in_thread { sub.(:db2, 4, :eb2, 0.6); sleep 4; sub.(:eb2, 3.75, nil, 0.7) }
  sleep 8
end

# verse: hollow pad, sub and a half-time skeleton; hats and plucks join at bar 5; verse 2 starts there, with the ticker
define :verse do |num, ls, cues|
  puts "SECTION: Verse #{num}"
  one = num == 1
  n = ls.size
  ks = ["x.........x", "x......o..x", "x.........x", one ? "x" : "x.....o...x...o"]
  hs = ["h.g.h.g.h.g.h.r", "h.g.h.ghh.g.t.h", "h.g.hrg.h.g.h.hh", one ? "h.g.h" : "h.g.h.g.h.g.t.rr"]
  as = ["..0.1.2...3.2.1", "..0.2.1...3.1.2", "..0.1.2...3.2.3", one ? "" : "..0.2.3...2.1"]
  if one
    ks = ["x", "x.........o", "x", "x.........o...o"] + ks
    hs = ["..g...g...g...g"] * 4 + hs
    as = [""] * 4 + as
  end
  lead ls
  with_fx :reverb, room: 0.8, mix: 0.35 do
    in_thread do
      n.times do |i|
        cut = one && i == 7 ? 78 : 100             # "Lights out": the pad goes dark
        if i % 4 == 0                              # Ab, then the major seventh slips in
          pad.(:A, 2, cut)
          sleep 2
          pad.(:J, 2, cut)
          sleep 2
        else
          pad.(%i[A B E A][i % 4], 4, cut)
          sleep 4
        end
      end
    end
    in_thread { rows [one ? "....s.......s" : "....s......gs"] * n, clap }
    in_thread { with_fx(:echo, phase: 0.75, decay: 2, mix: 0.3) { arps %i[A B E A], as } }
    in_thread { with_fx(:hpf, cutoff: 90) { hits cues } }
  end
  in_thread { rows ks, kick }
  in_thread { low %i[ab2 bb2 eb2 f2] * (n / 4), ks, 0.85 }
  in_thread { rows hs, hat }
  in_thread { rows ["T.t...t.T.t...t"] * 4, tk } unless one
  sleep 4 * n
end

# the roll-call build: the beat strips to the ticker, lead and bass climb a step per school,
# the snare roll doubles, and everything cuts on beat 4 for the last word
define :pre do |num|
  puts "SECTION: Pre-Chorus #{num}"
  lead [["Mar-shall: closed.", 0, "eec", "224"], ["North-field: closed.", 16, "ffd", "224"], ["Oak-dale: closed.", 32, "aae", "224"],
        num == 1 ? ["Pine-wood: please!", 56, "bbC", "224"] : ["Pine-wood: closed!", 56, "bbE", "224"]], 0.2
  with_fx :reverb, room: 0.8, mix: 0.3 do
    in_thread do                                   # the chords open like a curtain
      with_fx :lpf, cutoff: 72, cutoff_slide: 15 do |f|
        control f, cutoff: 118
        saw.(:pc, 4, 0.6, [0.4, 0.4, 0.2])
        sleep 4
        saw.(:pd, 4, 0.7, [0.4, 0.4, 0.2])
        sleep 4
        saw.(:ps, 7, 0.85, [0.6, 0.39, 0.01])
        sleep 8
      end
    end
    in_thread { with_fx(:echo, phase: 0.75, decay: 3, mix: 0.4) { mel ".g.a.b", "82e2e2", chop, 12 } }
    in_thread { sleep 8; roll [[4, 8], [8, 8], [8, 8], [8, 4]] }
    in_thread { with_fx(:hpf, cutoff: 90) { hits [[32, wind, 7, 80, 128, 0.7, 0.97]] } }
    in_thread { hits [[52, rev]] + (num == 2 ? [[60, bell], [60, chime, 0.5]] : []) }
  end
  in_thread { rows ["T.t.T.t.T.t.T.t", "T.t.T.t.T.t.T.t", "TtttTtttTtttTttt", "TtttTtttTttt"], tk }
  in_thread { rows ["o", "o", "o.......o", "o...o...o.o"], kick }
  in_thread { sub.(:c2, 4, :db2, 0.75); sleep 4; sub.(:db2, 4, :eb2, 0.8); sleep 4; sub.(:eb2, 7, nil, 0.9) }
  sleep 16
end

# the drop (8 bars, 24.9 s): sleigh-bell 16ths on supersaw gusts. The hook is a playground falling third
# on the title that tumbles down, then climbs back up.
define :chorus do |num|
  fin = num == 3
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{fin ? ', final' : ''})"
  cs = %i[db fm eb cm db fm eb] + [fin ? :ab : :cm]
  ks = ["X.....x....x", "x.....x...x....x", "x.....x..x", "x.....x...x...x", "X.....x....x", "x.....x...x....x", "x.....x..x", fin ? "X" : "x.....x...x"]
  tr = "X..x..x.x..x..x"                            # 3+3+2 twice
  hm = "X..x..x..x..x"                             # title bars: 3+3+3+3+4, with the voice
  cues = [[0, crash], [0, chime], [0, wind, 3, 122, 85, 0.6, 0.05], [64, bell]]
  cues = (cues + [[32, bell], [96, bell], [112, chime]]).sort_by { |e| e[0] } if num > 1
  lead [[fin ? "Spoons un-der our pil-lows, P-Js in-side out" : "Spoon un-der my pil-low, P-Js in-side out", 0, "CaabCa.CabCa", "321222433114"],
        ["Snow day, snow day, let it all come down!", 32, "ECECFECbg", "333311116", fin && "bgbgCbgfe"],
        ["No bell, no bus, no way, no how", 62, "fa.aC.CE.EF", "23323323326"],
        num == 1 ? ["Snow day, snow day, shut the whole town down!", 96, "ECECgbCEC", "333322228"]
                 : ["Snow day, snow day, the whole town's shut down", 96, "ECECgbCEC", "333412228", fin && "bgbgegaCa"]]
  with_fx :reverb, room: 0.75, mix: 0.28 do
    in_thread do
      with_fx :wobble, phase: 4, wave: 0, invert_wave: 1, cutoff_min: 90, cutoff_max: 125, res: 0.2 do
        stabs cs, [tr, tr, hm, tr, tr, tr, hm, fin ? "X" : tr], (fin ? 1.12 : 1)
      end
    end
    in_thread { rows ["....C.......C"] * 7 + [fin ? "....C" : "....C.......C.gg"], clap }
    in_thread do                                   # chop answers in the gaps; the last chorus doubles the title up high
      with_fx :echo, phase: 0.75, decay: 1.5, mix: 0.25 do
        in_thread { mel ".ECEC..ECEC", "w3333zh3333", chop, 12 } if fin
        mel ".Ca.abC.gbCEC..Cb#{fin ? 'a' : 'g'}e", "c22c112k21322zn2222", chop, 12
      end
    end
    in_thread { with_fx(:hpf, cutoff: 90) { hits cues } }
    in_thread { sleigh 128, (fin ? 1.2 : 1) }
    in_thread { arps %i[D A E E], ["0.1.2.3.2.1.2.3"] * 8, 0.8 } if fin
  end
  in_thread { rows ks, kick }
  in_thread { low %i[db2 f2 eb2 c2 db2 f2 eb2] + [fin ? :ab1 : :c2], ks }
  in_thread { rows ["h.h.h.h.h.h.h.r", "h.h.hhh.h.h.t.h", "h.hrh.h.h.h.h.hh", "h.h.h.h.t.h.rrrr"] * 2, hat }
  sleep 32
end

# bridge: the top of the hill, the sled run in double time, a stop for the principal, one more roll call
define :bridge do
  puts "SECTION: Bridge"
  lead br
  with_fx :reverb, room: 0.8, mix: 0.32 do
    in_thread do
      %i[B E E A B].each { |c| pad.(c, 4); sleep 4 }
      3.times { saw.(:eb, 0.5, 1, [0.05, 0.6, 0.35]); sleep 0.5 }   # "prin-ci-pal"
      sleep 2.5
      pad.(:D, 4)
      sleep 4
      with_fx :lpf, cutoff: 80, cutoff_slide: 3 do |f|
        control f, cutoff: 120
        saw.(:ps, 3, 0.9, [0.7, 0.29, 0.01])
      end
    end
    in_thread { sleep 8; rows ["..S...S...S...S"] * 3 + ["....C"], clap }
    in_thread { sleep 8; with_fx(:echo, phase: 0.75, decay: 2, mix: 0.3) { arps %i[E A B], ["0.1.2.3.2.1.2.3", "3.2.1.0.1.2.3.2", "0.1.2.3.2.1.2.3"], 1.1 } }
    in_thread do                                   # the run downhill
      sleep 12
      s = synth :dtri, note: :eb6, note_slide: 3.5, detune: 0.2, amp: 0.8, attack: 0.05, sustain: 3.3, release: 0.3, cutoff: 115, pan: 0.2
      control s, note: :eb5
    end
    in_thread { sleep 28; roll [[2, 4], [4, 4], [8, 4]] }
    in_thread do
      with_fx :hpf, cutoff: 90 do
        hits [[0, chime], [0, wind, 8, 80, 110, 0.4], [32, wind, 2, 120, 85, 0.5, 0.05], [104, bell], [112, wind, 3, 80, 128, 0.7, 0.97], [116, rev], [124, bell], [124, chime, 0.5]]
      end
    end
    in_thread { sleep 4; sleigh 16, 0.7, 1 }
  end
  in_thread { rows ["o", "o.......o", "x...x...x...x", "x...x...x...x", "x...x...x...x", "x.x.X", "", "o...o...o.o"], kick }
  in_thread do
    sub.(:bb2, 4, :eb2, 0.8)
    sleep 4
    sub.(:eb2, 4, :c2, 0.8)
    sleep 4
    %i[c2 f2 bb1].each { |r| 4.times { sub.(r, 0.5); sleep 0.5; sub.(note(r) + 12, 0.5, nil, 0.7); sleep 0.5 } }
    [0.5, 0.5, 1].each { |b| sub.(:eb2, b); sleep b }
    sleep 2
    sub.(:db2, 4, :eb2, 0.75)
    sleep 4
    sub.(:eb2, 3, nil, 0.9)
  end
  in_thread { sleep 8; rows ["HhhhHhhhHhhhHhhh", "HhhhHhhhHhhhHhhh", "HhhhHhhhHhhhrrrr"], hat }
  in_thread { sleep 24; rows ["T.t.T.t.T.t.T.t", "TtttTtttTttt"], tk }
  sleep 32
end

define :outro do
  puts "SECTION: Outro"
  lead [["The spoon worked.", 6, "eCa", "248"]]
  with_fx :reverb, room: 0.9, mix: 0.4 do
    in_thread do
      with_fx :lpf, cutoff: 115, cutoff_slide: 7 do |f|
        control f, cutoff: 72
        saw.(:ab, 8, 0.8, [0.02, 0.4, 0.58])
      end
    end
    in_thread { sleigh 24, 1, -1 }
    in_thread { hits [[0, chime], [16, bell], [28, chime, 0.4, -0.3]] }
  end
  in_thread { rows ["X"], kick }
  in_thread { sub.(:ab1, 6, nil, 0.9) }
  in_thread { rows ["T...t...T...t", "T.......t"], tk }
  sleep 8
end

# ---- arrangement (77 BPM: one bar = 3.12 s)
intro                                                                          # 0:00  wind, ticker, a far-off gust of the drop
verse 1, v1, [[72, wind, 2, 118, 80, 0.5, 0.05], [97, bell, 1.8], [112, tk, "T"]]   # 0:06  Sunday night: the forecast, the rituals
pre 1                                                                          # 0:31  roll call, counted like sheep
chorus 1                                                                       # 0:44  TIKTOK HOOK: the wish
verse 2, v2, [[0, wind, 2, 118, 80, 0.4, 0.05], [50, bell, 1.8]]               # 1:09  5:30 a.m., the closings crawl
pre 2                                                                          # 1:21  roll call, for real
chorus 2                                                                       # 1:34  TIKTOK HOOK: the whole town's shut down
bridge                                                                         # 1:58  the sledding hill and the principal
chorus 3                                                                       # 2:23  TIKTOK HOOK, final: "our pillows", harmony, plucks
outro                                                                          # 2:48  Ab at last: "The spoon worked."
