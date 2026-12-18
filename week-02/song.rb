# Title: Kept the Receipts
# Week: 2
# Genre: dark bell trap
# BPM: 132
# Key: Eb minor
# Meter: 4/4 half-time, clap on beat 3 (bar = 4 beats)
# Tuning: dull_bell rings a minor 7th below the note it is given, so it is always played 10 semitones up;
#         perc_till rpitch -0.51 (ring on Gb6) and fired 0.69 beat early, so its "ching" lands on beat 3;
#         elec_ping rpitch +1 / +6 (Bb5 / Eb6)
use_bpm 132
use_random_seed 2

# ---- one grid language for every part ------------------------------------------------------------
# A line is "bar|bar": 12 characters per bar = triplet 8ths, 16 = 16ths; "pickup/bar" starts early.
# letter = a new note or drum hit, "-" = hold, "." = rest, "~x" = glide to x without re-striking.
# Sung and rapped lines are [lyric, grid] with one letter per syllable; an integer skips that many bars.
# Pitches: z b c d m e f g a = Ab3 Bb3 B3 Db4 D4 Eb4 F4 Gb4 Ab4,  B C D n E F G A = Bb4 B4 Db5 D5 Eb5 F5 Gb5 Ab5
pt = { "z" => 56, "b" => 58, "c" => 59, "d" => 61, "m" => 62, "e" => 63, "f" => 65, "g" => 66, "a" => 68,
       "B" => 70, "C" => 71, "D" => 73, "n" => 74, "E" => 75, "F" => 77, "G" => 78, "A" => 80 }
define :seq do |lines, tag, fn|
  ev = []
  bar = 0
  lines.each do |l|
    if l.is_a?(Integer)
      bar += l
      next
    end
    text, grid = l.is_a?(Array) ? l : [nil, l]
    pick, body = grid.include?("/") ? grid.split("/") : [nil, grid]
    bars = body.split("|")
    segs = bars.map { |b| [b, Rational(4, b.delete("~").size)] }
    t = Rational(bar * 4)
    if pick
      t -= pick.size * segs[0][1]
      segs.unshift([pick, segs[0][1]])
    end
    last = nil
    gl = false
    n0 = ev.size
    segs.each do |s, st|
      s.each_char do |c|
        if c == "~"
          gl = true
          next
        end
        if c == "-"
          last[:d] += st if last
        elsif c == "."
          last = nil
        else
          last = { t: t, c: c, n: pt[c], d: st, g: gl }
          ev << last
        end
        gl = false
        t += st
      end
    end
    ev[n0][:x] = text if text && ev[n0]
    ev[-1][:fin] = true if ev.size > n0
    bar += bars.size
  end
  (ev.size - 1).downto(0) do |i|
    nx = ev[i + 1]
    ev[i][:tot] = (ev[i][:d] + (nx && nx[:g] ? nx[:tot] : 0)).to_f
  end
  t = 0
  ev.each do |e|
    sleep((e[:t] - t).to_f)
    t = e[:t]
    puts "#{tag}: #{e[:x]}" if e[:x]
    fn.call(e)
  end
end

# ---- voices ----------------------------------------------------------------------------------------
# the sung guide: a glassy fm lead (odd harmonics); "~" steps the held note to a new pitch
lead = ->(a = 0.85, pan = 0) {
  v = nil
  ->(e) {
    if e[:g]
      control v, note: e[:n]
    else
      v = synth :fm, note: e[:n], amp: a, divisor: 0.5, depth: 3.2, cutoff: 118, attack: 0.02,
                sustain: [e[:tot] - 0.14, 0.08].max, release: 0.16, note_slide: 0.08, pan: pan
    end
  }
}
# the rapped guide: a staccato low fm blip, louder on the beat; the last syllable of a line drops a fourth
rapv = ->(e) {
  d = e[:d].to_f
  a = (e[:t] % 1 == 0 ? 1.15 : 0.95) * (e[:n] > 66 ? 1.1 : 1)
  s = synth :fm, note: e[:n], amp: a, divisor: 0.5, depth: 3, cutoff: 110, attack: 0.005,
            decay: (e[:fin] ? 0.4 : [d - 0.12, 0.12].max), sustain: 0, release: 0.06, note_slide: 0.3
  control s, note: e[:n] - 5 if e[:fin] && d < 0.4
}
# 808: bd_808 knock on every new note, a sine sub two octaves under the letter, glides on "~"
sub = -> {
  v = nil
  ->(e) {
    if e[:g]
      control v, note: e[:n] - 24
    else
      v = synth :beep, note: e[:n] - 24, attack: 0.01, sustain: [e[:tot] - 0.12, 0.1].max, release: 0.1, note_slide: 0.35
    end
  }
}
kick = ->(e) { sample :bd_808, rpitch: 9, amp: 3.2 unless e[:g] }
# bells: dull_bell arpeggios (written pitch + up) and the pretty_bell music box (an octave above its letters)
bell = ->(up, a) {
  k = 0
  ->(e) {
    k += 1
    synth :dull_bell, note: e[:n] + up + 10, amp: a, release: 1.4, pan: (k.odd? ? 0.35 : -0.35)
  }
}
box = ->(a) { ->(e) { synth :pretty_bell, note: e[:n] + 12, amp: a * (e[:t] % 1 == 0 ? 1.15 : 0.9), release: 1.1 } }
# drums. hats: h/H closed, o open, 2 = two 32nds, 3 = 16th triplet; the same rows drive the printer
hat = ->(lv) {
  ->(e) {
    c = e[:c]
    if c == "o"
      sample :drum_cymbal_open, amp: 0.6 * lv, sustain: 0.5, release: 0.3, pan: 0.25
    elsif c != "4"
      n, gap = { "2" => [2, 0.125], "3" => [3, 1 / 6.0] }[c] || [1, 1]
      n.times do |i|
        time_warp(i * gap) do
          sample :drum_cymbal_closed, amp: (c == "H" ? 0.9 : 0.6) * lv * rrand(0.85, 1.1) * (n > 1 ? 0.55 + 0.15 * i : 1), pan: -0.2
        end
      end
    end
  }
}
# receipt printer: bit-crushed noise bursts on every hat roll; "4" = a buzzing paper feed
zz = ->(e) {
  n, gap = { "2" => [2, 0.125], "3" => [3, 1 / 6.0], "4" => [4, 0.0625] }[e[:c]]
  if n
    n.times do |i|
      time_warp(i * gap) { synth :noise, amp: 2.2 + 0.3 * i, sustain: gap * 0.45, release: gap * 0.3, pan: 0.35 }
    end
  end
}
clap = ->(e) {
  if e[:c] == "s"
    sample :perc_snap, amp: 0.35, pan: 0.15
  else
    sample :elec_filt_snare, rate: 0.5, sustain: 0.25, release: 0.2, amp: 1.2
    sample :elec_filt_snare, rate: 0.8, sustain: 0.15, release: 0.15, amp: 0.8
    sample :perc_snap, amp: 0.5
  end
}
# ear candy: p / q = coins (Bb5 / Eb6), r = paper rustle
candy = ->(e) {
  case e[:c]
  when "p" then sample :elec_ping, rpitch: 1, amp: 0.6, pan: -0.4
  when "q" then sample :elec_ping, rpitch: 6, amp: 0.5, pan: -0.25
  when "r" then synth :pnoise, amp: 0.6, attack: 0.04, sustain: 0.05, release: 0.25, cutoff: 120, pan: 0.4
  end
}

# ---- layers (each starts its own threads) -------------------------------------------------------------
define :low do |grid, lvl = 2.6, kicks = true|
  in_thread { with_fx(:tanh, krunch: 5, amp: lvl) { seq grid, nil, sub.call } }
  in_thread { seq grid, nil, kick } if kicks
end
define :drums do |hats, claps, lv = 1|
  in_thread { seq hats, nil, hat.call(lv) } if hats
  if hats
    in_thread do
      with_fx :bpf, centre: 100, res: 0.3 do
        with_fx(:bitcrusher, sample_rate: 4000, bits: 4) { seq hats, nil, zz }
      end
    end
  end
  in_thread { seq claps, nil, clap } if claps
end
# the cash register: its "ching" replaces the clap on beat 3 of the listed bars
define :till do |bars, a = 2.2|
  in_thread do
    t = 0
    bars.each do |b|
      x = b * 4 + 2 - 0.69
      sleep x - t
      t = x
      sample :perc_till, rpitch: -0.51, amp: a, pan: 0.1
    end
  end
end
# bell bus: dotted-8th echo into a big dark room; arp = dull_bell lines, tune = music-box lines
define :bells do |len, arp, up, tune, ta = 0.8, aa = 0.6|
  in_thread do
    with_fx :gverb, room: 20, release: 3, mix: 1, dry: 1, ref_level: 0.15, tail_level: 0.15 do
      with_fx :echo, phase: 0.75, decay: 2.5, mix: 0.3 do
        in_thread { seq arp, nil, bell.call(up, aa) } if arp
        in_thread { seq tune, nil, box.call(ta) } if tune
        sleep len
      end
    end
  end
end
# pad: a breathy hollow chord voiced from B3 up, over a dark_ambience drone on its Eb or F
ch = { em: [63, 66, 70], bm: [61, 65, 70], cb: [59, 63, 66, 70], am: [59, 63, 68], b7: [62, 65, 68, 70],
       db: [61, 65, 68], e7: [61, 63, 66, 70], bs: [63, 65, 68, 70] }
define :pad do |names, a = 1|
  in_thread do
    names.each do |c|
      if c
        ch[c].each { |n| synth :hollow, note: n, amp: 0.55 * a, attack: 0.5, sustain: 2.7, release: 0.8, cutoff: 95 }
        synth :dark_ambience, note: (ch[c].include?(63) ? 63 : 65), amp: 2.5 * a, attack: 0.6, sustain: 2.4, release: 1, cutoff: 100
      end
      sleep 4
    end
  end
end
define :fxrow do |rows|
  in_thread { with_fx(:hpf, cutoff: 100) { seq rows, nil, candy } }
end
# reverse cymbal that peaks `at` beats into the section
define :swell do |at, a = 1.2|
  in_thread do
    sleep at - 4
    sample :drum_cymbal_open, rate: -1, amp: a, pan: -0.2
  end
end
define :sing do |lines, a = 0.85|
  in_thread do
    with_fx :reverb, room: 0.7, mix: 0.22 do
      with_fx(:echo, phase: 0.75, decay: 1.5, mix: 0.12) { seq lines, "VOX", lead.call(a) }
    end
  end
end

# ---- patterns ---------------------------------------------------------------------------------------
# 808 lines (letters sound two octaves down: e = Eb2, b = Bb1, c = B1, z = Ab1)
s1, s2, s3, s4 = "e---------e-----", "b---------b-----", "c---------c-----", "z---------z---b-"
b1, b2, b3, b4 = "e-----e---e-----", "b--b------b---d-", "c-----c---c-~g---", "z--z------z---b-"
h1, h2, h3, h4 = "z--z--z---z-~a---", "e-----e--e--b-d-", "c--c--c---c-~g---", "b-----b--b-~f--b-"
p1, p2 = "e--e--e---e-~E---", "e-----e--e--d---"
# hats
hx, ha, hb, hc, hd = "h...h...h...h...", "h.h.h.h.h.h.h.h.", "h.h.h.h.h.h.h.22", "h.h.h.3.h.h.h.o.", "h.h.hhh.h.3.h.22"
ka, kb, kc, kd = "HhhhHhhhHhhhHhhh", "HhhhHh3.HhhhHh22", "HhhhHhhhHh3.Hho.", "Hh22HhhhHhhh3.o."
fd = "............4444"
cl, cg, sn = "........c.......", "........c.....s.", "........s......."
# dull_bell arpeggios: verse Ebm - Bbm - Cbmaj7 - Abm, hook Abm - Ebm - Cbmaj7 - Bb7
va = ["G.....E.....B...", "F.....D.....B...", "G.....E.....C...", "E.....C.....a..."]
ca = ["E..C..a..C..E.C.", "G..E..B..E..G.E.", "G..E..C..E..B.E.", "F..n..a..n..F.n."]
# the music-box riff: the title motif rising, then falling (Ebm - Ebm - Cbmaj7 - Bb7)
r1, r2, r4 = "..BBBEG.....", "..GFEDB.....", "..FEnCB....."

# ---- the words ----------------------------------------------------------------------------------------
v1 = [
  ["Shoe-box, rub-ber band, un-der the bed", "ge.geegede.."],
  ["No dia-ry, no jour-nal, I kept these in-stead", "d/fddfddfddb.."],
  ["Two sev-en-ty-five for the num-ber nine bus", "e/geeaeegeee.."],
  ["To an o-pen mic night where the crowd was just us", "ee/aeeaeeaeee.."],
  ["The trans-fer says Tues-day, six for-ty p-m", "e/geegedgedb.."],
  ["Signed up at sev-en, went on af-ter ten", "fddfddfddb.."],
  ["Lay-a-way slip for a pawn-shop mic", "geegeegg.e.."],
  ["Twen-ty down, twen-ty more, six Fri-days, mine", "aeeaeeaeee.."],
  ["Hun-dred and for-ty, the first thing I owned", "geeBeegeee.."],
  ["Wrapped in my coat on the bus ride home", "fddfddff.b.."],
  ["One plate of fried rice, split it three ways", "geegg.geee.."],
  ["Six dol-lars e-ven, and those were good days", "aeeaeeaeae.."],
  ["Ev-ery-one laughed when I said what I'd be", "geegeegeeg.."],
  ["Told me that talk's cheap, o-kay, we'll see", "fddffdf.df.."],
  ["Did-n't keep a grudge", "g.eg.ee....."],
  ["did-n't make a speech", "a.ea.ea--..."]
]
v2 = [
  ["Flip through the stack and the num-bers get fat", "geegeegeeB.."],
  ["Same rub-ber band and it's rea-dy to snap", "fddfddfddf.."],
  ["Check stub, two-eight-y, my first paid set", "ggeaeegg.e.."],
  ["Dou-ble the mic, and I ain't done yet", "aeeaeeaa.e.."],
  ["Board-ing pass, win-dow seat, first time I flew", "geegeegeeB-."],
  ["Mon-ey or-der stub: Ma-ma's rent, times two", "fdfdf.fdf.d.f..."],
  ["She said, Ba-by, that's too much, I said, Keep it", "e/g.ge.ege.eg.ge.."],
  ["Stub's in the box in case she ev-er needs it", "a.eea.e.aeaeae.."],
  ["Same ones who laughed wan-na know how it's done", "geeBeegeee.."],
  ["Prove it, they tell me. O-kay, which one?", "fddfddf.df-."],
  ["Dat-ed and timed, ev-ery line of my life", "geegeegeeg.."],
  ["Rung up by stran-gers in black and white", "aeeaeeae.e.."],
  ["You brought the ru-mors, you brought the talk", "e/g.egeeg.eg.."],
  ["I brought a shoe-box. Go on, take a look", "d/f.dfddfddf.."],
  ["You want proof?", "e--g--B--..."],
  ["Pull up a seat", "a--e.ea--..."]
]
# the hook: the title climbs its chord twice (Abm, then Ebm with a stepped fall), two falling lines,
# then stop-time: "check the date" (hit) "check the time" (hit), and the title alone with the till
t1 = ["I kept the re-ceipts, I kept the re-ceipts~~", "..aaaCE----.|..BBBEG-~F~E-."]
t2 = ["Ev-ery dol-lar that I stretched~ till it squeaked", "E.ED.DC.CB--|-~n-.nEF....."]
t3 = "E.ED.DC.CB.B|B.DE.DE---.."
t4 = "E.EG..n.nF..|..BBBnE----."
hk = [t1, t2, ["Shoe-box full of pa-per, ev-ery lean and hun-gry week", t3],
      ["Check the date, check the time, I kept the re-ceipts", t4]]
hk3 = [t1, t2, ["Last slip in the shoe-box: Ma-ma's house on Ma-ple Street", t3],
       ["Check the date, check the time, it's stamped paid in full", t4],
       ["I kept the re-ceipts, I kept the re-ceipts", "..BBBEG----.|..GFEDB----."],
       ["I kept the re-ceipts, I kept the re-ceipts", "..BBBEG----.|..FEnCB----."]]
# last-hook harmony, a chord tone under the title
hm = ["..eeeaC----.|..gggBE----.", 6, "..gggBE----.|..EDCBg----.", "..gggBE----.|..nCBaf----."]
br = [
  ["No re-ceipt for six months on my aunt-ie's couch", "g.gB.ag.a.gf|a--f--d----."],
  ["Or my teach-er's car when the last bus was out", "g.gB.ag...gf|g--e.de----."],
  ["Some debts nev-er print, so there's noth-ing to file", "g.gB.ag...ga|a--f.aD----."],
  ["Those I pay in per-son, and I stay a while", "B.BE.DE.D.BB|n----EF----."]
]

# verse kits (16 bars each): 808 line, hats, claps, music-box fragments, ear candy
k1 = [[s1, s2, s3, s4] + [b1, b2, b3, b4] * 2 + [b1, b2, "c---------------", "z-------~b-....."],
      [hx, hx, hx, hb, ha, hb, ha, hc, ha, hd, ha, hc, ha, hb, 1, fd],
      [sn, sn, sn, sn] + [cl, cg] * 5 + [sn], nil,
      [3, "..............p.", 3, "............p.q.", 1, "..........r.....", 1, "..............p.", 3, "........r......."]]
k2 = [[2, b3, b4] + [b1, b2, b3, b4] * 2 + [b1, b2, "c---------------", "z-------~b-....."],
      [2, hd, hc, ha, hb, hd, hc, hx, hx, ha, hd, ha, "h.h.h.3.3.3.2222", 1, fd],
      [2] + [cl, cg] * 6 + [sn], [2, r1, 3, r2, 3, r1, 3, r2],
      ["......r.........", 2, "..............p.", 3, "............p.q.", 3, "..............p.", 1, "........r......."]]

# ---- sections ---------------------------------------------------------------------------------------
define :intro do
  puts "SECTION: Intro"
  pad [:em, :em, :cb, :b7], 0.8
  bells 16, nil, 0, [r1, r2, r1, r4], 0.9
  drums [1, "..............22", 1, "........3.3.4444"], nil
  till [1, 3], 1.8
  fxrow ["..........p.....", "......p.....p...", "..........p.q...", "..p...p...p.q.r."]
  swell 16
  low [3, "........E-~e----"], 2.0, false
  sleep 16
end

# verse: one rapped line per bar over the verse loop; the last two bars drop the drums and hand over to the hook
define :verse do |num, lines, kit|
  bass, hats, claps, tune, cnd = kit
  puts "SECTION: Verse #{num}"
  low bass, 2.2
  drums hats, claps, 0.9
  pad %i[em bm cb am] * 3 + %i[em bm cb] + [nil], 0.7
  bells 64, va * 3 + va[0, 3], 0, tune, 0.45
  fxrow cnd
  swell 64, 1.4
  in_thread { with_fx(:reverb, room: 0.4, mix: 0.12) { seq lines, "RAP", rapv } }
  sleep 64
end

# hook (12 bars, 21.8 s): six bars of full beat, two bars of stop-time, then the music-box drop
define :hook do |num, big|
  puts "SECTION: Hook #{num} (TIKTOK HOOK#{big ? ', last' : ''})"
  low [h1, h2, h3, h4, h1, h2, ".....c.....b", 1, p1, p2, h3, h4], 2.8
  drums [ka, kb, ka, kc, ka, kd, 1, fd, ka, kb, kc, kd], [cl, sn, cg, sn, cl, sn, ".....c.....c", sn, cl, sn, cg, sn]
  till [1, 3, 5, 7, 9, 11]
  pad %i[am em cb b7 am em] + [nil, nil] + %i[em em cb b7], 1.1
  bells 48, ca + ca[0, 2], 12, [8, r1, r2, r1, r4], 1.0
  bells 48, [8, ca[1], ca[1], ca[2], ca[3]], 0, nil, 0, 0.45
  fxrow [3, "..............p.", 4, "....p.....p.q...", "......p...p.....", "....p.....p.q...", "..p...p...p.q.q."]
  in_thread do                                   # the two stop-time stamps: bell chords on the hits
    sleep 24 + 5 / 3.0
    [:cb, :b7].each do |c|
      ch[c].each { |n| synth :pretty_bell, note: n + 12, amp: 0.5, release: 0.6 }
      sleep 2
    end
  end
  swell 32
  sing(big ? hk3 : hk)
  if big
    in_thread { with_fx(:reverb, room: 0.7, mix: 0.25) { seq hm, nil, lead.call(0.38, -0.3) } }
    fxrow ["p...p...p...p.q."] * 6
  end
  sleep 48
end

# bridge: no drums; music-box lullaby over long subs, the lead low and plain, then a roll back up
define :bridge do
  puts "SECTION: Bridge"
  pad %i[cb db e7 e7 cb db bs b7], 1.2
  low ["c---------------", "d---------------", "e---------------", "e---------------",
       "c---------------", "d---------------", "b---------------", "b-------........"], 2.0, false
  bells 32, nil, 0, ["g.B.E.B.g.B.E.B.", "f.a.D.a.f.a.D.a.", "g.B.D.B.g.B.E.B.", "g.B.D.B.g.B.E.B.",
                     "g.B.E.B.g.B.E.B.", "f.a.D.a.f.a.D.a.", "f.B.E.B.f.B.E.B.", "f.a.n.a.f.a.n.F."], 0.5
  drums [6, "........h.h.h.h.", "h.h.hhhh22224444"], [sn, sn, sn, sn, sn, sn, cl, "c...c...c.c.cccc"]
  fxrow ["............p...", 1, "............q...", "..........r.....", "............p...", 1, "............q..."]
  swell 32, 1.5
  sing br, 0.8
  sleep 32
end

define :outro do
  puts "SECTION: Outro"
  low ["e---------------", 3, "e---------------|----------------"], 2.4
  drums ["HhhhHhhh........", 1, "........44444444"], nil
  till [0, 3]
  pad %i[em em em em em], 0.9
  bells 24, nil, 0, [1, r2, r1, "..GFEDE.....", "e--g--B--E--"], 0.9
  sing [["I kept the re-ceipts", "..BBBnE-----"]]
  fxrow [1, "..........p.....", "......p.....q...", 1, "r..............."]
  sleep 24
end

# ---- arrangement (132 BPM: one bar = 1.82 s) ----------------------------------------------------------
intro             # 0:00  music box, coins, printer, till
verse 1, v1, k1   # 0:07  the small receipts
hook 1, false     # 0:36  TIKTOK HOOK
verse 2, v2, k2   # 0:58  the numbers grow; the laughers want proof
hook 2, false     # 1:27  hook
bridge            # 1:49  the debts that never printed
hook 3, true      # 2:03  last hook: paid in full
outro             # 2:25  one more receipt, ring out
