# Title: Line Me Up
# Week: 36
# Genre: boom-bap storytelling rap with sung soul hook
# BPM: 87
# Key: F minor
# Meter: 4/4, 16ths swung 60% (bar = 4 beats)
# Tuning: elec_tick at rate 2.38 / 3 = Eb7 / G7; no other pitched samples
use_bpm 87
use_random_seed 36

# ---- swing grid: one slot = a 16th; odd slots land 0.05 beat late (0.30 + 0.20 = hard sampler swing)
define :sw do |p|
  p * 0.25 + (p.odd? ? 0.05 : 0)
end
# one bar or line: ns = notes / chord names (:r = rest), ds = their lengths in slots, as a digit string
define :run16 do |ns, ds, fn|
  p = 0
  ns.each_with_index do |n, i|
    d = ds[i].to_i
    b = sw(p + d) - sw(p)
    fn.call(n, b) unless n == :r
    sleep b
    p += d
  end
end
# 16-step drum rows, one string per bar, played `lag` beats behind the grid (the dragging backbeat)
define :rows do |rs, lag, fn|
  rs.each do |r|
    16.times do |i|
      time_warp(lag) { fn.call(r[i]) } unless r[i] == "."
      sleep(i.even? ? 0.3 : 0.2)
    end
  end
end
# ear candy: [[bar, slot, lambda], ...] in time order
define :candy do |evs|
  t = 0
  evs.each do |b, s, f|
    x = b * 4 + sw(s)
    sleep x - t
    t = x
    f.call
  end
end

# ---- voices
# rap: a muted pluck with a short tri body, one note per syllable; long and high syllables hit harder
rapv = ->(n, b) {
  a = (b > 0.25 ? 1.1 : 1) * (note(n) > 62 ? 1.08 : 1)
  synth :pluck, note: n, amp: 2.0 * a, coef: 0.05, noise_amp: 0.9, pluck_decay: 5, sustain: b * 0.9, release: 0.1
  synth :tri, note: n, amp: 0.4 * a, attack: 0.005, decay: b * 0.6, sustain: 0, release: 0.05, cutoff: 95
}
tone = ->(s, a, up = 0, pan = 0) {
  ->(n, b) { synth s, note: note(n) + up, amp: a, attack: 0.03, sustain: [b - 0.15, 0.1].max, release: 0.25, pan: pan }
}
lead = tone[:tri, 0.48]            # the sung hook
dbl  = tone[:beep, 0.35, 12, 0.15] # its soft octave double
harm = tone[:tri, 0.2, 0, -0.3]    # the answering harmony
bass = ->(n, b) {                  # round upright-style fm
  synth :fm, note: n, amp: 1.8, divisor: 1, depth: 1.3, attack: 0.01, decay: 0.15, sustain_level: 0.72,
        sustain: [b - 0.22, 0.03].max, release: 0.08, cutoff: 82
}
# chopped piano: rootless voicings from C3 up, cut dead like a sampler gate
vo = {
  fm: %i[ab3 c4 eb4 g4], fmu: %i[c4 eb4 g4], fmx: %i[f3 ab3 c4 eb4 g4 c5],  # Fm9
  db: %i[ab3 c4 eb4 f4], dbu: %i[c4 eb4 f4],                                # Dbmaj9
  bm: %i[ab3 c4 db4 f4], bmu: %i[c4 db4 f4],                                # Bbm9
  c7: %i[e3 bb3 eb4 g4], c7u: %i[bb3 eb4 g4],                               # C7#9
  a6: %i[bb3 c4 eb4 f4], a9: %i[bb3 c4 eb4 g4],                             # Ab6/9 under a sung Ab, else Abmaj9
  cm: %i[g3 bb3 c4 eb4], dx: %i[db3 ab3 c4 f4]                              # Cm7; Dbmaj7 with its root for the bass-less bar
}
keys = ->(n, b, rel = 0.07) {
  v = (b < 0.25 ? 0.3 : 0.4) + (vo[n] ? 0 : 0.15)
  (vo[n] || [n]).each { |x| synth :piano, note: x, vel: v, hard: 0.35, attack: 0.008, sustain: [b - 0.06, 0.1].max, release: rel, amp: 0.12, pan: (vo[n] ? -0.2 : 0.25) }
}
# drums: crisp one-shots, dry and unprocessed
kick  = ->(c) { sample :drum_heavy_kick, amp: { "X" => 2.15, "x" => 1.95, "o" => 1.2 }[c] * rrand(0.94, 1.03) }
snare = ->(c) {
  if c == "g"                      # ghost drag: two soft strokes falling into the backbeat
    sample :drum_snare_soft, amp: rrand(0.8, 1.0), pan: 0.15
    time_warp(0.1) { sample :drum_snare_soft, amp: 0.6, pan: 0.15 }
  else                             # sn_dolf for the body, a short filtered snare for the crack
    sample :sn_dolf, amp: (c == "S" ? 1.8 : 1.6) * rrand(0.93, 1.03)
    sample :elec_filt_snare, amp: 0.7, finish: 0.25, release: 0.05
  end
}
snip = ->(c) {                     # scissor snips: T / u = the two blades, left then right; t = a single tick
  pn = { "T" => -0.5, "u" => 0.5, "t" => 0.2 }[c]
  time_warp(-0.07) { synth :noise, amp: 1.2, attack: 0.045, release: 0.01, cutoff: 125, pan: pn } if c != "t"
  sample :elec_tick, rate: (c == "u" ? 3 : 2.38), amp: (c == "T" ? 1.3 : 1.0), pan: pn
}
hat = ->(c) {
  if c == "o" || c == "O"          # O = let it ring: the crash on the slam
    sample :drum_cymbal_open, amp: 0.9, finish: (c == "O" ? 0.6 : 0.2), release: 0.05, rate: 0.8, pan: -0.25
  else                             # pitched down a little: darker, dustier hats
    sample :drum_cymbal_closed, rate: 0.65, amp: { "H" => 2.0, "h" => 1.3, "i" => 0.8 }[c] * rrand(0.85, 1.1), pan: -0.25
  end
}
snap = ->(c) { sample :perc_snap, amp: 0.5, pan: 0.25 }                      # finger snaps: hook backbeats only
sc = -> { sample :vinyl_scratch, hpf: 70, amp: 1.2, pan: -0.35 }            # scratch cut
sb = -> { sample :vinyl_scratch, rate: -1, hpf: 70, amp: 1.0, pan: -0.35 }
wh = -> { sample :ambi_swoosh, rate: 1.3, hpf: 62, amp: 5, pan: 0.2 }       # the chair spin ...
bk = -> { sample :vinyl_backspin, hpf: 60, amp: 0.8, pan: -0.2 }            # ... and round it comes
rv = -> { sample :ambi_swoosh, finish: 0.48, rate: 0.9, hpf: 62, amp: 3, release: 0.02, pan: 0.2 }   # its rising half: swell into the hook

# ---- layers (each starts its own thread)
define :kit do |k, s, t, h = nil, c = nil|   # rows for kick, snare, snips, hats, snaps (nil = silent)
  in_thread { rows k, 0, kick } if k
  in_thread { rows s, 0.03, snare } if s
  in_thread { rows t, 0.01, snip } if t
  in_thread { rows h, 0.01, hat } if h
  in_thread { rows c, 0.03, snap } if c
end
# piano bars through a low-pass (opening from `from` to `cut`) and a small room
define :pno do |bars, cut, lvl = 1, mix = 0.18, from = cut|
  in_thread do
    with_fx :lpf, cutoff: from, cutoff_slide: bars.size * 4, amp: lvl do |f|
      control f, cutoff: cut
      with_fx(:reverb, room: 0.5, mix: mix) { bars.each { |b| run16(*b, keys) } }
    end
  end
end
define :low do |bars, lvl = 1|
  in_thread { with_fx(:level, amp: lvl) { bars.each { |b| run16(*b, bass) } } }
end
# rap flow letters: l=G3 a=Ab3 b=Bb3 c=C4 e=Eb4 f=F4 g=G4 (F minor pentatonic; G on the C7#9 bars), . = rest
flow = { "l" => :g3, "a" => :ab3, "b" => :bb3, "c" => :c4, "e" => :eb4, "f" => :f4, "g" => :g4, "." => :r }
define :rap do |txt, fl, ds|
  puts "RAP: #{txt}"
  run16 fl.chars.map { |c| flow[c] }, ds, rapv
end
define :sing do |txt, ns, ds|
  puts "VOX: #{txt}"
  run16 ns, ds, lead
end

z  = "." * 16
ka = "x.....xo........"; kb = "x.....x...x....."; kc = "x..o..x...x....."
k1 = "x.....xo..x....."; k2 = "x..o..x...x....o"; kx = "X.....xo..x....."
sa = "....s......gs..."; sd = "....s....g..s..g"; fill = "....s.......s.gs"
ta = "..Tu..t...Tu..t."; tb = "..t...Tu..t...Tu"
ha = "h.Hhh.H.h.Hhh.H."; hb = "h.Hhh.H.h.Hhh.o."; cl = "....c.......c..."

# verse riff, one bar per chord: two chops, then an answering lick; the C7#9 bar stutters
prog = %i[fm db bm c7]
riff = {
  fm: [%i[fm fm r fmu r c5 bb4 ab4 f4], "312221122"], db: [%i[db r dbu r ab4 f4 ab4 c5], "33222112"],
  bm: [%i[bm bm r bmu r db5 c5 ab4 f4], "312221122"], c7: [%i[c7 r c7u r c7 r c7 c7 c7], "332211112"]
}
bare = ->(c) { [[c, c, :r, :"#{c}u", :r], "31228"] }   # the same chops without the lick
vbass = {
  fm: [%i[f2 r f2 c2 r eb2 f2 c2], "33121222"], db: [%i[db2 r db2 ab1 r f2 db2 c2], "33121222"],
  bm: [%i[bb1 r bb1 f2 r f2 eb2 db2], "33121222"], c7: [%i[c2 r c2 g1 r bb1 c2 e2], "33121222"]
}

# ---- the story: one rapped line per bar = syllables, flow letters, lengths in 16th slots
rf = ->(a, b) { ["#{a} up straight, #{b}, the mir-ror's watch-ing", "gege.cecec", "2222111122"] }   # the barber's line
v1 = [
  ["Sev-en years old, first hair-cut, scared of ev-ery-thing", "ccceefeececc", "112221111112"],
  ["Ma-ma's hand in mine, my hair too thick for an-y-thing", "ececcbececcba", "1111311111112"],
  ["Old Mis-ter Ray points: chair three, that's the throne", "cececffecc", "2112222112"],
  ["Board a-cross the arms so I sit up on my own", "ececcbcegecb.", "1111211111122"],
  ["Cape snaps round my neck like a he-ro's, way too long", "efeccccececc", "221121111112"],
  ["Feet a mile off the floor, clip-pers hum-ming like a song", "ececcbececcba", "1121121111112"],
  ["I flinch at the buzz, he just waits, stead-y hands", ".cfececceccb", "112112112112"],
  ["One fin-ger lifts my chin, like he's got no oth-er plans", "eececgcceccbl", "2111121111112"],
  ["First fade of my life fall-ing soft on the tile", "efcceecbaab", "22112112112"],
  ["A lol-li-pop is wait-ing if I hold still a while", ".ceccceccceeca", "11111111112112"],
  ["I start to slouch, his comb taps on my shoul-der, knock-ing", ".cecbceeccecec", "11113111111111"],
  rf["Sit", "son"]
]
v2 = [
  ["Sev-en-teen, same chair, no board, my knees up high", "cceefecceef", "11222211112"],
  ["In-ter-view at ten, in my cous-in's bor-rowed tie", "ecccecceccba.", "1111211111122"],
  ["My leg won't quit bounc-ing un-der-neath the cape", ".cecefefeccc", "111121111312"],
  ["He says, breathe, I can't line up an earth-quake", "ccecegecel", "1141121122"],
  ["Cut's twelve dol-lars, son, the ad-vice is free", "efeccccecf", "2211211222"],
  ["Look 'em in the eye the way you're look-ing at me", "ecccf.cececba", "1111211111122"],
  ["Job fell through, two weeks, and the phone stayed dead", "eeccecceca", "2222211112"],
  ["He don't ask, hands me a broom: work here in-stead", "cceeccgeecl", "11221122112"],
  ["A year of sweep-ing curls, I learn the guards and blades", ".cecececfeecc", "1111111111114"],
  ["Then he holds the clip-pers out, han-dle first: now fade", "ccececcecefa", "111111211222"],
  ["First head, I'm hunched and squint-ing, he's be-hind me, talk-ing", "eecececccecec", "2111111111122"],
  rf["Stand", "son"]
]
v3 = [
  ["First head in chair three is the man who stood be-hind it", "eecffccececec", "2112211111111"],
  ["For-ty years on his feet, now he sits: go on, line it", "ececceccecefc", "1121121121111"],
  ["Cape snaps round his neck, his old trick, my wrist", "efecccceec", "2211211222"],
  ["His hands shake in his lap, mine don't, he taught me this", ".ceecccgececl", "1111112121112"],
  ["One fin-ger lifts his chin, like I've got no oth-er plans", "eececfcceccba", "2111121111112"],
  ["Clip-pers hum-ming that same song in a diff-erent pair of hands", "ececcefccececa", "11111121111112"],
  ["He starts to slouch, my comb taps on his shoul-der, knock-ing", ".cecbceeccecec", "11113111111111"],
  rf["Sit", "sir"]
]

# ---- the hook: four bars, sung twice. The title climbs Ab-C-Eb, then Ab-C-F; a 16th to breathe after each line
hl = [
  ["Line me up, line me up", %i[ab4 c5 eb5 r ab4 c5 f5 r], "31313131"],
  ["Walked in hea-vy, walk-ing out clean", %i[eb5 c5 bb4 g4 g4 bb4 c5 eb5 r], "312221131"],
  ["Spin the chair, turn me round to see", %i[f4 ab4 c5 ab4 bb4 c5 db5 eb5], "21311213"],
  ["A brand-new man in chair num-ber three", %i[c5 eb5 c5 eb5 c5 eb5 c5 bb4 c5 r], "2313121131"]
]
hm = [[%i[r eb4 ab4 c5 r], "83131"], nil, nil, [%i[c5 g4 c5 g4 c5 g4 g4 g4 r], "313121131"]]   # harmony: the echo and line 4
hkeys = [[%i[a6 r a9 r a6 r a9], "3131314"], [%i[cm r cm r cm cm], "332224"], [%i[dx dx], "88"], riff[:c7]]
hbass = [
  [%i[ab1 r eb2 ab1 ab1 r g1 ab1 bb1], "312121222"], [%i[c2 r g1 c2 c2 r g1 bb1 c2], "312121222"],
  [%i[r r], "88"], [%i[c2 r g1 c2 c2 r e2 g1 c2], "312121222"]
]
br = [%i[f4 f4 ab4 f4 ab4 ab4 c5 ab4], "22222222"]
bridge_lines = [
  ["Years went by, his hands were shak-ing", *br],
  ["Could-n't hold a stead-y line", %i[eb4 eb4 ab4 eb4 ab4 g4 f4], "3131224"],
  ["One last cape un-clipped and fold-ed", *br],
  ["Said, your chair now, son, it's time", %i[g4 g4 bb4 g4 bb4 bb4 c5], "2231314"]
]

# ---- sections
define :intro do
  puts "SECTION: Intro"
  kit [z, z, ka, kb], [z, z, sa, fill], [ta, tb, ta, tb]   # two bars of scissors and radio, then the beat walks in
  pno [riff[:fm], riff[:db]], 100, 0.9, 0.18, 74          # the riff as if from the shop radio, opening up
  in_thread { sleep 8; pno [riff[:bm], riff[:c7]], 105, 0.55 }
  low [[%i[r r], "88"]] * 2 + [vbass[:bm], vbass[:c7]], 0.72
  in_thread { candy [[1, 13, sc], [1, 15, sb], [3, 13, sc]] }
  sleep 16
end

# verse: one rapped line per bar; in the last bar the music stops and the barber's line rides the drums.
# nbare = bars that start without the lick; hats_at = bar where soft hats join (earlier in every verse)
define :verse do |num, lines, nbare, hats_at, cues|
  n = lines.size
  puts "SECTION: Verse #{num}"
  cut = ->(a, last) { a[0, n - 1] + [last] }
  kit cut[[ka, kb, ka, kc] * 3, "x.....x........."], cut[[sa, sd] * 6, fill], cut[[ta, tb] * 6, z],
      (hats_at && [z] * hats_at + ["i.i.i.i.i.i.i.i."] * (n - hats_at))
  low Array.new(n - 1) { |i| vbass[prog[i % 4]] } + [[%i[c2 r r], "385"]], 0.72
  pno Array.new(n - 1) { |i| i < nbare ? bare[prog[i % 4]] : riff[prog[i % 4]] } + [[%i[c7 r r], "385"]], 105, 0.55
  in_thread { candy cues + [[n - 1, 10, rv]] }
  in_thread { lines.each { |l| rap(*l) } }
  sleep 4 * n
end

# the hook (2 x 4 bars, 22 s): drums and bass drop out for "Spin the chair" and slam back on "brand-new man"
define :hook do |num, big|
  puts "SECTION: Chorus #{num} (TIKTOK HOOK#{big ? ', last' : ''})"
  h1, h2 = big ? ["hhHhhhHhhhHhhhHh", "hhHhhhHhhhHhhho."] : [ha, hb]
  kit [k1, k2, z, kx] * 2, [sa, sd, z, "....S......gs...", sa, sd, z, "....S.......s.ss"], [ta, tb, z, ta] * 2, [h1, h2, z, "O" + h2[1..-1]] * 2, [cl, cl, z, cl] * 2
  low hbass * 2
  pno hkeys * 2, 112, 0.8, 0.2
  in_thread { with_fx(:reverb, room: 0.6, mix: 0.22) { 2.times { hl.each { |l| sing(*l) } } } }
  in_thread { 2.times { hl.each { |_, ns, ds| run16 ns, ds, dbl } } }   # the octave double, in its own thread
  in_thread do                                                          # harmony: second pass (both in the last chorus)
    sleep 16 unless big
    (big ? 8 : 4).times { |i| hm[i % 4] ? run16(*hm[i % 4], harm) : sleep(4) }
  end
  in_thread { candy [[0, 7, sc], [2, 0, wh], [2, 8, bk], [3, 15, sb], [4, 7, sc], [6, 0, wh], [6, 8, bk], [7, 14, sc], [7, 15, sb]] }
  sleep 32
end

# bridge: the chops stop; held chords tremble like his hands over a falling bass, the lead sings low and plain
define :bridge do
  puts "SECTION: Bridge"
  kit ["o..............."] * 3 + ["o.........o....."], [z, z, z, "............g.gs"], ["....t.......t..."] * 3 + ["....t.......Tu.."]
  in_thread do
    with_fx :reverb, room: 0.7, mix: 0.3 do
      with_fx :tremolo, phase: 0.25, depth: 0.5, amp: 2 do
        %i[fm fm db c7].each { |c| keys.call(c, 3.4, 0.6); sleep 4 }
      end
    end
  end
  low [[%i[f2 c2], "88"], [%i[eb2 eb2], "88"], [%i[db2 ab1], "88"], [%i[c2 g1 e2], "844"]], 0.7
  in_thread { with_fx(:reverb, room: 0.6, mix: 0.25, amp: 0.8) { bridge_lines.each { |l| sing(*l) } } }
  in_thread { candy [[3, 15, sc]] }
  sleep 16
end

define :outro do
  puts "SECTION: Outro"
  kit [k1, "X..............."], ["....s......gs.gs", z], [ta, "........T...u..."], [ha, z]
  in_thread { run16(*vbass[:fm], bass); synth :fm, note: :f2, amp: 1.1, depth: 1.3, divisor: 1, sustain: 2, release: 3, cutoff: 82 }
  pno [riff[:fm]], 105, 0.8, 0.25
  in_thread { sleep 4; with_fx(:reverb, room: 0.7, mix: 0.3, amp: 2.2) { keys.call(:fmx, 3, 3); sleep 4 } }   # last chord, then two last snips
  sleep 8
end

# ---- arrangement (87 BPM: one bar = 2.76 s); the master trim keeps the downbeats under Sonic Pi's limiter
with_fx :level, amp: 0.8 do
  intro  # 0:00  snips and the riff on the shop radio, then the beat walks in
  verse 1, v1, 4, 8, [[3, 13, sc], [7, 13, sc], [7, 15, sb]]  # 0:11  age seven: the first fade
  hook 1, false  # 0:44  TIKTOK HOOK
  verse 2, v2, 0, 4, [[3, 13, sc], [5, 14, sc], [7, 14, sb]]  # 1:06  seventeen: the interview, the broom, the clippers
  hook 2, false  # 1:39  hook
  bridge  # 2:01  his hands shake; "your chair now"
  verse 3, v3, 0, 0, [[3, 13, sc], [3, 15, sb]]  # 2:12  first customer in chair three: the old man
  hook 3, true  # 2:34  last hook, the old man's: "line me up"
  outro  # 2:57  one more bar of the groove, last chord, two last snips
end
