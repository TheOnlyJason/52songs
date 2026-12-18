# Title: No Results Found
# Week: 12
# Genre: music-box lullaby
# BPM: 52
# Key: Gb major
# Meter: 6/8 (bar = 2 beats)
use_bpm 52
use_random_seed 1203

# One beat is a dotted quarter: e = eighth, q = quarter, d = dotted quarter.
e = 1.0 / 3
q = 2.0 / 3
d = 1.0

# Chord book: bass note, hollow-pad voicing, four music-box tones (low to high).
book = {
  gb: [:gb2, [:bb3, :db4, :gb4], [:gb5, :bb5, :db6, :gb6]],
  dba: [:ab2, [:b3, :db4, :f4], [:ab5, :b5, :db6, :f6]],   # Db7/Ab
  gbb: [:bb2, [:bb3, :db4, :gb4], [:bb5, :db6, :gb6, :bb6]],   # Gb/Bb
  db7: [:db3, [:ab3, :b3, :f4], [:ab5, :b5, :f6, :ab6]],
  cbd: [:db2, [:b3, :eb4, :gb4], [:gb5, :b5, :eb6, :gb6]],   # Cb/Db
  gbd: [:db2, [:bb3, :db4, :gb4], [:gb5, :bb5, :db6, :gb6]],   # Gb/Db
  cbh: [:db2, [:eb4, :gb4, :b4], [:b5, :eb6, :gb6, :b6]],   # Cb/Db, higher
  dbh: [:db2, [:f4, :ab4, :b4], [:ab5, :b5, :f6, :ab6]],   # Db7, higher
  ebm: [:eb2, [:bb3, :db4, :gb4], [:gb5, :bb5, :db6, :eb6]],   # Ebm7
  ab7: [:ab2, [:c4, :eb4, :gb4], [:ab5, :c6, :eb6, :gb6]],
  cbM: [:b2, [:eb4, :gb4, :bb4], [:gb5, :bb5, :eb6, :gb6]],   # Cbmaj7
  abm: [:ab2, [:b3, :eb4, :gb4], [:ab5, :b5, :eb6, :gb6]],   # Abm7
  dbs: [:db3, [:ab3, :b3, :gb4], [:ab5, :b5, :db6, :gb6]]   # Db7sus4
}
ver = [:gb, :dba, :gbb, :db7] * 2
pre = [:cbd, :gbd, :cbh, :dbh]
cho = [:ebm, :ab7, :cbM, :gbb, :abm, :dbs, :gb, [:gb, :gbd]]

# Music-box patterns: which of the four tones sounds on each eighth.
lilt  = [nil, 1, 2, nil, 1, 3]
flow  = [0, 2, 1, 3, 1, 2]
rock  = [0, 1, 2, 3, 2, 1]
climb = [0, 1, 2, 1, 2, 3]

room = { room: 0.8, mix: 0.4 }   # reverb for the box, chime and piano
hall = { room: 0.6, mix: 0.25 }   # reverb for the hum

# ---- the tunes: verse va-vd, pre-chorus pa-pc, chorus c2-c4 (Cb is written :b)
hum   = [:gb4, :bb4, :eb5, :db5, :ab4]   # all there ever was of it
hum_t = [q, e, q, e, d]
va = [:bb4, :gb4, :bb4, :gb4, :ab4, :f4, :ab4]
va_t = [q, e, q, e, q, e, q]
vb = [:f4, :bb4, :gb4, :db5, :bb4, :ab4, :f4, :ab4, :r]
vb_t = [e, q, e, q, e, q, e, q, e]
vc = [:bb4, :gb4, :bb4, :ab4, :gb4, :ab4, :f4, :ab4]
vc_t = [q, e, e, e, e, q, e, q]
vd = [:f4, :bb4, :gb4, :gb4, :db5, :bb4, :gb4, :ab4, :f4, :db4]
vd_t = [e, e, e, e, e, e, e, q, e, d]
pa = [:gb4, :gb4, :ab4, :ab4, :bb4, :bb4, :db5]
pb = [:bb4, :db5, :b4, :bb4, :ab4, :b4, :ab4, :ab4, :r]
pb_t = [e, d, e, e, e, q, e, q, e]
pc = [:bb4, :db5, :b4, :db5, :bb4, :ab4, :b4, :ab4, :r]
pc_t = [e, q, e, e, e, e, d, q, e]
c2 = [:eb5, :bb4, :db5, :bb4]
c2_t = [d + q, e, d, q]
c3 = [:bb4, :eb5, :db5, :b4, :db5, :b4, :ab4, :b4, :ab4, :b4, :ab4, :gb4]
c3_t = [e, e, e, e, e, e, e, q, e, q, e, q]
c4 = [:gb4, :db5, :bb4, :ab4, :bb4, :ab4, :gb4]
c4_t = [e, e, e, e, q, e, d]

# ---- voices
# the hum: a sine with a faint detuned twin; Mum: an octave lower, a band-passed triangle
define :phone do |&blk|
  with_fx :bpf, centre: 86, res: 0.6, amp: 3 do
    with_fx :hpf, cutoff: 68, &blk
  end
end

define :voice do |ns, ds, amp = 0.53, mum = false|
  ns.zip(ds).each do |n, t|
    if n != :r && mum
      synth :tri, note: note(n) - 12, attack: 0.04, sustain: t * 0.78, release: t * 0.25 + 0.08, cutoff: 120, amp: amp * 5.6
    elsif n != :r
      [0, 0.07].each do |x|
        synth :beep, note: note(n) - x, attack: 0.05, sustain: t * 0.78, release: t * 0.25 + 0.08, amp: amp * (1 - x * 10)
      end
    end
    sleep t
  end
end

define :vox do |line, ns, ds, amp = 0.53, who = :me|
  puts "VOX: #{line}"
  in_thread { phone { voice ns, ds, amp * 0.8, true } } if who == :both   # Mum joins in
  who == :mum ? phone { voice ns, ds, amp, true } : voice(ns, ds, amp)
end

# ---- layers (a bar written [:x, :y] changes chord on the second beat)
# sine sub on both beats plus a soft octave; lead: a pickup into the next bar
define :sub do |prog, amp = 0.85, lead = false|
  in_thread do
    prog.each_with_index do |c, i|
      [[[*c][0], 0.7, 1, d], [[*c][-1], 0.5, 0.75, q]].each do |x, len, g, t|
        synth :beep, note: book[x][0], attack: 0.03, sustain: len, release: 0.3, amp: amp * g
        synth :beep, note: note(book[x][0]) + 12, attack: 0.03, sustain: len * 0.6, release: 0.3, amp: amp * g * 0.35
        sleep t
      end
      if lead && prog[i + 1]
        synth :beep, note: book[[*prog[i + 1]][0]][0], attack: 0.02, sustain: 0.15, release: 0.15, amp: amp * 0.45
      end
      sleep e
    end
  end
end

define :pad do |prog, amp = 2|
  in_thread do
    prog.each do |c|
      a, b = *c, *c
      if a == b
        synth :hollow, note: book[a][1], attack: 0.5, sustain: 1.3, release: 1, cutoff: 96, amp: amp
        sleep 2
      else
        [a, b].each do |x|
          synth :hollow, note: book[x][1], attack: 0.3, sustain: 0.6, release: 0.7, cutoff: 96, amp: amp
          sleep d
        end
      end
    end
  end
end

# sparse piano: a low shell on beat 1; full: a rocking answer on top
define :keys do |prog, amp = 0.3, full = true|
  in_thread do
    prog.each do |c|
      a, b = *c, *c
      v = book[a][1]
      w = book[b][1]
      [[[note(book[a][0]) + 12, v[1]], 1.3, q], [v[2], 0.6, e], [[w[0], w[2]], 1.4, q], [w[1], 0.5, e]].each_with_index do |(n, g, t), i|
        synth :piano, note: n, amp: amp * g, vel: 0.3, hard: 0.2, release: 1.8 if full || i == 0
        sleep t
      end
    end
  end
end

# the music box: pretty_bell arpeggio, a slightly detuned twin on the other side
define :box do |prog, pat, amp = 0.45, up = 0|
  in_thread do
    prog.each do |c|
      a, b = *c, *c
      6.times do |i|
        if pat[i]
          n = note(book[i < 3 ? a : b][2][pat[i]]) + up
          v = amp * (i % 3 == 0 ? 1.15 : 0.9) * rrand(0.9, 1.1)
          synth :pretty_bell, note: n, release: 1.5, amp: v, pan: -0.5
          synth :pretty_bell, note: n + 0.09, release: 1.3, amp: v * 0.6, pan: 0.5
          synth :pretty_bell, note: n + 12, release: 0.6, amp: v * 0.9 if up == 0   # the comb's plink
        end
        sleep e
      end
    end
  end
end

# a melody line on the music box
define :bell do |ns, ds, amp = 0.65|
  in_thread do
    ns.zip(ds).each do |n, t|
      synth :pretty_bell, note: n, release: 2, amp: amp, pan: 0.15
      synth :pretty_bell, note: note(n) + 0.08, release: 1.6, amp: amp * 0.5, pan: -0.3
      sleep t
    end
  end
end

# the box's clockwork on every eighth, and the air of its click
define :ticks do |n, amp = 0.6|
  in_thread do
    n.times do |i|
      sample :elec_tick, rpitch: 13, amp: amp * (i % 3 == 0 ? 1 : 0.5), pan: -0.25
      sleep e
    end
  end
  with_fx :hpf, cutoff: 110 do
    in_thread do
      n.times do |i|
        synth :cnoise, release: 0.03, cutoff: 125, amp: amp * (i % 3 == 0 ? 0.7 : 0.35), pan: -0.25
        sleep e
      end
    end
  end
end

# the app's "listening" pulse: soft blips circling the stereo field once a bar
define :blips do |n, amp = 0.32|
  in_thread do
    n.times do |i|
      a = i * Math::PI / 3
      synth :beep, note: :bb6, attack: 0.005, release: 0.13, amp: amp * (0.65 + 0.35 * Math.cos(a)), pan: 0.85 * Math.sin(a)
      sleep e
    end
  end
end

# the "no result" chime; dull_bell sounds a minor 7th below the written note
define :chime do |wait, hi = :eb7, lo = :ab6, amp = 1.1, syn = :dull_bell|
  in_thread do
    sleep wait
    synth syn, note: hi, release: 1.3, amp: amp, pan: 0.25
    sleep e
    synth syn, note: lo, release: 2.2, amp: amp, pan: 0.25
  end
end

# chorus kit: soft kick on 1, tick on 4 (of 6), quiet shaker on the eighths
define :drums do |bars, amp = 1.0|
  in_thread do
    bars.times do |b|
      sample :drum_bass_soft, rpitch: 1, amp: 1.8 * amp
      sleep d
      sample :elec_tick, rpitch: 1, amp: 0.9 * amp, pan: 0.15
      sleep q
      sample :drum_bass_soft, rpitch: 1, amp: 0.9 * amp if b % 4 == 3
      sleep e
    end
  end
  with_fx :hpf, cutoff: 105 do
    in_thread do
      (bars * 6).times do |i|
        r = i % 24 == 23 ? 2 : 1   # a double shake into every fifth bar
        r.times do
          synth :cnoise, attack: 0.01, release: 0.09, cutoff: 118, pan: 0.3,
                amp: [1, 0.4, 0.6, 0.9, 0.4, 0.6][i % 6] * amp * rrand(0.85, 1.1)
          sleep e / r
        end
      end
    end
  end
end

# a breath in before a section
define :swell do |wait, len = 1.5|
  in_thread do
    sleep wait
    synth :hollow, note: [:db5, :ab5], attack: len, sustain: 0, release: 0.2, cutoff: 110, amp: 2
    synth :cnoise, attack: len, sustain: 0, release: 0.1, cutoff: 100, amp: 0.1
  end
end

# ---- sections
define :intro do
  puts "SECTION: Intro"
  prog = [:ebm, :ab7, :cbM, :db7]
  ticks 24
  pad prog
  with_fx :reverb, room do
    blips 9
    chime 3
    in_thread do
      sleep 4
      box prog[2, 2], climb, 0.4
    end
  end
  in_thread do
    sleep 4
    sub prog[2, 2], 0.8
  end
  with_fx :reverb, hall do
    in_thread do
      vox "Mm-mm, mm-mm-mm", hum + [:r], hum_t + [d]
      vox "No re-sults found", [:eb5, :bb4, :db5, :ab4], c2_t, 0.5
    end
  end
  sleep 8
end

define :verse do |n|
  puts "SECTION: Verse #{n}"
  sub ver
  pad ver
  with_fx :reverb, room do
    if n == 1
      box ver[0, 4], lilt
      blips 22, 0.22   # the phone listens...
      chime 7 + e, :eb7, :ab6, 0.65   # ...and gives up
      in_thread do
        sleep 8
        box ver[4, 4], flow, 0.4
        keys ver[4, 4], 0.28, false
      end
    else
      sample :elec_tick, rpitch: -11, amp: 0.6, pan: 0.3   # she picks up
      box ver[0, 4], flow, 0.4
      keys ver, 0.28, false
      in_thread do
        sleep 8
        box ver[4, 4], lilt, 0.4   # thinner under the phone voice
      end
    end
    in_thread do
      sleep 15
      bell [:ab5, :b5, :db6, :f6, :ab6, :b6], [e / 2] * 6, 0.3   # a run up into the pre-chorus
    end
  end
  with_fx :reverb, hall do
    in_thread do
      if n == 1
        vox "Half past two. My phone's all ears.", va, va_t, 0.49
        vox "I rock and hum the bit I've got.", vb, vb_t, 0.49
        vox "For-ums swear it's an ice-cream van;", vc, vc_t, 0.49
        vox "the man in the rec-ord shop says it's not.", vd, vd_t, 0.49
      else
        vox "Morn-ing comes. I ring you, Mum.", va, va_t, 0.49
        vox "I hum; you laugh a-bove the sink:", vb, vb_t, 0.49
        vox "That old thing? Oh, I made it up", vc, vc_t, 0.49, :mum
        vox "the week you would-n't sleep a wink.", vb[0, 8], vb_t[0, 7] + [d], 0.49, :mum
      end
    end
  end
  sleep 16
end

define :prechorus do |n|
  puts "SECTION: Pre-Chorus #{n}"
  sub pre, 1.0
  pad pre, 2.3
  swell 6.5
  in_thread do
    4.times do |b|
      sleep d
      sample :elec_tick, rpitch: 1, amp: 0.6, pan: 0.15
      sample :drum_bass_soft, rpitch: 1, amp: 1.1 if n == 2 && b > 1
      sleep d
    end
  end
  with_fx :reverb, room do
    keys pre, 0.32
    box pre[0, 3], climb
    in_thread do
      sleep 4
      blips 12, 0.3 if n == 1   # the app wakes up again
      sleep 2
      box [:dbh], [0, 1, 2, nil, nil, nil], 0.5   # the band holds its breath
    end
  end
  with_fx :reverb, hall do
    in_thread do
      if n == 1
        vox "All my life, five notes, no name,", pa, va_t, 0.55
        vox "I hum it to my phone a-gain:", pb, pb_t, 0.55
      else
        vox "Nev-er had a name or end;", pa, va_t, 0.55, :mum
        vox "I just went round till you dropped off.", pc, pc_t, 0.55, :mum
      end
    end
  end
  sleep 8
end

define :chorus do |n|
  puts "SECTION: Chorus #{n} (TIKTOK HOOK)"
  drums 8
  sub cho, (n == 3 ? 1.2 : 1.1), true
  pad cho, 2.3
  with_fx :reverb, room do
    keys cho, 0.38
    box [:ebm], rock, 0.5
    box cho, [nil, nil, 3, nil, nil, 2], 0.15 + n * 0.1, 12   # sparkle, more each time
    in_thread do
      sleep 2
      box [:ab7], [0, 1, 2, nil, nil, nil], 0.5   # ...a hole for the chime
      sleep 2
      box cho[2, 6], rock, (n == 3 ? 0.55 : 0.45)
      # the box echoes the hum under "No", then doubles "-sults found"
      bell [:gb5, :bb5, :eb6, :db6, :db6, :bb5], [q, e, q, e, d, d]
      sleep 4 - e
      bell (c3 + c4).map { |x| note(x) + 12 }, c3_t + c4_t, 0.32 if n == 3   # ...and sings along
    end
    if n < 3
      blips 9, (n == 1 ? 0.32 : 0.22)
      chime 3, :eb7, :ab6, (n == 1 ? 1.1 : 0.9)
    else
      chime 3, :c6, :eb6, 0.8, :pretty_bell   # the answer turns upward
    end
  end
  if n == 3   # Mum hums along an octave under the title and the last line
    phone do
      in_thread do
        sleep 4
        voice c2, c2_t, 0.3, true
        sleep 5
        voice c4, c4_t, 0.3, true
      end
    end
  end
  last = n == 3 ? "Just you in my arms right now" : "Just you at the sink back then"
  lvl = n == 3 ? 0.76 : 0.62
  with_fx :reverb, hall do
    in_thread do
      vox "Mm-mm, mm-mm-mm", hum + [:r], hum_t + [d], lvl, (n == 2 ? :both : :me)
      vox "No re-sults found", c2, c2_t, lvl
      vox "No rec-ord, no ra-di-o, nev-er writ-ten down", c3, c3_t, lvl
      vox last, c4, c4_t, lvl
    end
  end
  sleep 16
end

define :ringback do
  puts "SECTION: Breakdown (ring-back tone)"
  synth :hollow, note: book[:gb][1], attack: 0.3, sustain: 3, release: 1.5, cutoff: 92, amp: 1.7
  in_thread do
    2.times do
      sleep 1
      2.times do   # brr-brr: two sines a tone apart, like a UK ring-back tone
        synth :beep, note: [:ab4, :bb4], attack: 0.01, sustain: 0.3, release: 0.03, amp: 0.6, pan: 0.3
        sleep 0.5
      end
    end
  end
  sleep 4
end

define :bridge do
  puts "SECTION: Bridge"
  prog = [:cbM, :gbb] + ver[0, 4] + [:gbb, :dbh]
  pad prog
  sub prog, 0.85
  swell 14.5
  in_thread do
    sleep 15
    sample :drum_bass_soft, rpitch: 1, amp: 1
    sleep q
    sample :drum_bass_soft, rpitch: 1, amp: 1.4
  end
  with_fx :reverb, room do
    keys prog[0, 2], 0.28, false
    in_thread do
      sleep 4
      ticks 24, 0.45   # the clockwork turns while the two of them go round
      box prog[2, 4], lilt, 0.42
      sleep 4
      bell hum.map { |n| note(n) + 12 }, hum_t, 0.5   # second time round, the box has it too
      sleep 4
      box prog[6, 2], climb
      keys prog[6, 2], 0.32
    end
  end
  with_fx :reverb, hall do
    in_thread do
      vox "All it's ev-er had is us:", [:eb5, :db5, :bb4, :bb4, :db5, :bb4, :ab4], va_t[0, 6] + [d]
      vox "Mm-mm, mm-mm-mm", hum + [:r], hum_t + [d], 0.57, :both
      vox "Mm-mm, mm-mm-mm", hum + [:r], hum_t + [q], 0.57, :both
      vox "The ba-by on my shoul-der's all ears.", [:ab4, :bb4, :bb4, :gb4, :gb4, :ab4, :f4, :ab4, :b4], [e, d, e, e, e, e, e, e, d], 0.57
    end
  end
  sleep 16
end

define :outro do
  puts "SECTION: Outro"
  prog = ver[0, 2]
  slow = (0..8).map { |j| e * 1.1 * 1.11**j }   # nine eighths, each longer than the last
  pad prog, 2.2
  sub prog, 0.85
  ticks 12
  with_fx :reverb, room do
    box prog, lilt, 0.3
    bell hum.map { |n| note(n) + 12 }, hum_t, 0.6   # the box goes round once with the hum...
    in_thread do
      sleep 4
      # ...then round again on its own, running down, and stops on the fifth note
      k = 0
      hum.zip([2, 1, 2, 1, 3]).each do |n, len|
        synth :pretty_bell, note: note(n) + 12, release: 2.5, amp: 0.8, pan: 0.15
        len.times do
          sample :elec_tick, rpitch: 13, amp: 0.6 - k * 0.04, pan: -0.25
          sleep slow[k]
          k += 1
        end
      end
      sleep 0.5
      # home: one last hummed note, and the chime, at last, goes up
      synth :hollow, note: book[:gb][1], attack: 0.6, sustain: 2.5, release: 3, cutoff: 92, amp: 1.6
      synth :beep, note: :gb2, attack: 0.5, sustain: 1.5, release: 2.5, amp: 0.3
      synth :piano, note: :gb3, amp: 0.3, vel: 0.3, hard: 0.2, release: 4
      chime 1.5, :db6, :gb6, 0.6, :pretty_bell
    end
  end
  with_fx :reverb, hall do
    in_thread do
      vox "Mm-mm, mm-mm-mm", hum + [:r], hum_t + [d]
      sleep slow.sum + 0.5
      vox "Mm", [:gb4], [3], 0.36
    end
  end
  sleep 4 + slow.sum + 0.5 + 4
end

# ---- arrangement (inside a little master headroom)
with_fx :level, amp: 0.8 do
  intro          # 0:00  the app listens, the hum, the "no result" chime
  verse 1        # 0:09
  prechorus 1    # 0:28
  chorus 1       # 0:37  TIKTOK HOOK
  ringback       # 0:55  brr-brr
  verse 2        # 1:00  Mum on the phone
  prechorus 2    # 1:18
  chorus 2       # 1:28  TIKTOK HOOK
  bridge         # 1:46  round and round, together
  chorus 3       # 2:05  TIKTOK HOOK, hummed to the baby
  outro          # 2:23  the box runs down
end
