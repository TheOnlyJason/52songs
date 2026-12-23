#!/usr/bin/env ruby
# Audio render + mix analysis for a Sonic Pi song, in real time unless --fast is given.
#   ruby tools/render.rb week-01/song.rb [--fast] [--vox] [--max 300] [--keep-wav]
# Plays the script in a private Sonic Pi 3.2.2 server (JACK dummy driver), records it, then writes
# next to the script: preview.mp3, spectrogram.png, render-report.txt (the report is also printed).
# Takes the song's length plus about 20 s. Up to 10 renders can run at the same time.
# Run tools/check.rb first: it finds errors and musical problems in seconds.
#   --vox   also renders the vocal guide alone (in parallel when a render slot is free) and reports its
#           level against the backing per section: the direct test for a buried or masked lead.
#   --fast  renders offline, in seconds: runs the script fast-forwarded like tools/check.rb, then has the audio
#           engine render the logged events (tools/nrt.py). Same sound, files and report; the one thing it
#           cannot show is whether Sonic Pi keeps up with the script when it plays in real time.
# Exit code: 0 ok, 1 Sonic Pi error (message printed), 2 did not finish in time, 3 render or analysis failed.
require_relative "sp52_lib"

song = File.expand_path(ARGV[0] || abort("usage: render.rb SONG.rb [--fast] [--vox] [--max SECONDS] [--keep-wav]"))
stem = (i = ARGV.index("--stem")) ? ARGV[i + 1] : nil          # internal: render only the vocal guide to --stem-out
max  = (i = ARGV.index("--max")) ? ARGV[i + 1].to_f : 300.0
keep = ARGV.include?("--keep-wav")
fast = ARGV.include?("--fast")
vox  = ARGV.include?("--vox") && !stem
dir  = File.dirname(song)
# the mode switch shares line 1 with the header comment, so error line numbers stay true
code = "::SP52.mode = #{stem == 'vox' ? ':vox_only' : 'nil'}; " + File.read(song)
wav  = stem ? ARGV[ARGV.index("--stem-out") + 1] : "#{SP52Client::WORK}/#{File.basename(dir)}-#{Process.pid}.wav"
stem_wav = "#{SP52Client::WORK}/#{File.basename(dir)}-#{Process.pid}.vox.wav"
stem_pid = nil
if vox && !fast
  stem_pid = spawn("ruby", __FILE__, song, "--stem", "vox", "--stem-out", stem_wav, "--max", max.to_s, out: File::NULL, err: File::NULL)
end
res = late = nil
engine = ""   # what the audio engine complained about (known only for offline renders)
if fast
  res, trace = SP52Client.dry_run(File.read(song), max: max)
  res[:status] = :timeout if res[:status] == :runaway || (res[:status] == :done && trace.any? { |e| e["t"].to_f > max })
  if res[:status] == :done
    events = wav + ".trace.json"
    File.write(events, JSON.generate(trace))
    FileUtils.cp(events, ARGV[ARGV.index("--trace-out") + 1]) if ARGV.include?("--trace-out")
    engine = IO.popen(["python3", File.join(__dir__, "nrt.py"), events, wav, *(stem_wav if vox)], err: [:child, :out], &:read)
    res[:status] = :engine unless $?.success?
    File.delete(events)
  end
else
  SP52Client.with_server(:render) do |srv|
    tx = UDPSocket.new
    snd = ->(*a) { tx.send(SP52Client.osc(*a), 0, "127.0.0.1", srv[:base]) }
    snd.("/stop-all-jobs", "sp52"); sleep 1.0
    snd.("/start-recording", "sp52"); sleep 0.3
    res = SP52Client.run(srv[:base], code, max: max, tail: 4, error_grace: 1.0) # tail: let reverb/echo ring out
    snd.("/stop-recording", "sp52"); sleep 1
    snd.("/save-recording", "sp52", wav); sleep 2
    trace = SP52Client.read_trace(srv[:trace_dir], res[:run_id])
    File.write(ARGV[ARGV.index("--trace-out") + 1], JSON.generate(trace)) if ARGV.include?("--trace-out")
    # warnings in the first second are start-up lag of the render server, not a property of the song
    late = trace.select { |e| e["k"] == "m" && e["t"].to_f > 1.0 && ([2, 3].include?(e["ty"]) || e["x"].to_s.start_with?("!!")) }
    File.delete("#{srv[:trace_dir]}/job-#{res[:run_id]}.jsonl") rescue nil
    SP52Client.kill_slot(srv[:base]) unless res[:status] == :done # never reuse a server after an abnormal end
  end
end

if stem
  exit(res[:status] == :done ? 0 : 1)
end
if res[:status] != :done && stem_pid
  (Process.kill("TERM", stem_pid) rescue nil); (Process.wait(stem_pid) rescue nil); (File.delete(stem_wav) rescue nil)
end
case res[:status]
when :error
  puts "RENDER FAILED: Sonic Pi raised an error#{" after #{res[:seconds].round(1)}s of playback" unless fast}:"
  res[:errors].each { |e| puts "  " + e }
  File.delete(wav) rescue nil
  exit 1
when :timeout
  puts "RENDER FAILED: song still playing after #{max.to_i}s. Songs must be finite (no endless loop) and under the time limit."
  File.delete(wav) rescue nil
  exit 2
when :engine
  puts "RENDER FAILED: #{engine}"
  [wav, stem_wav].each { |f| File.delete(f) rescue nil }
  exit 3
end
puts "RENDER OK: #{File.basename(song)} " + (fast ? "rendered offline to the end with no Sonic Pi errors; whether Sonic Pi keeps up with it was not tested." :
                                                    "played to the end with no Sonic Pi errors (#{res[:seconds].round(1)}s).")
report = IO.popen(["python3", File.join(__dir__, "analyze.py"), wav, dir], err: [:child, :out], &:read)
if late && !late.empty?
  # "running slightly behind" is harmless (events are scheduled half a second ahead); "can't keep up" and
  # "Out of time, skipping" mean notes were late or dropped
  serious = late.select { |e| e["ty"] == 3 || e["x"].to_s.start_with?("!!") }
  if !serious.empty?
    report += "TIMING: Sonic Pi could not keep up #{serious.size} times while playing (first at #{serious[0]['t'].round(1)}s: #{serious[0]['x'].to_s[0, 70]}), " \
              "so notes may be late or missing in this render. This also happens when the render machine is busy: render once more before " \
              "changing the song; if it persists, reduce simultaneous voices, long releases or fx instances.\n"
  elsif late.size > 300
    report += "TIMING note: #{late.size} 'running slightly behind' warnings (harmless in this render, but the script is heavy for Sonic Pi).\n"
  end
end
ok = $?.success?
report += "ENGINE: the audio engine reported problems, so some sound is missing or wrong:\n" + engine.gsub(/^/, "  ") unless engine.empty?
if vox
  Process.wait(stem_pid) if stem_pid
  if (fast || $?.success?) && File.exist?(stem_wav)
    report += IO.popen(["python3", File.join(__dir__, "stem.py"), wav, stem_wav, dir], err: [:child, :out], &:read)
  else
    report += "VOCAL GUIDE vs BACKING: the vocal-guide-only render failed\n"
  end
  File.delete(stem_wav) rescue nil
end
puts report
File.write(File.join(dir, "render-report.txt"), report) if ok # git-ignored; evidence for reviewers
File.delete(wav) unless keep
puts "kept wav: #{wav}" if keep
exit(ok ? 0 : 3)
