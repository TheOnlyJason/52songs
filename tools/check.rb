#!/usr/bin/env ruby
# Fast dry run + musical lint of a Sonic Pi song (no audio, takes seconds).
#   ruby tools/check.rb week-01/song.rb [--full] [--trace-out FILE]
# Runs the script in a real Sonic Pi 3.2.2 runtime with time fast-forwarded, so every Sonic Pi error
# shows up, then analyses the complete note-level event trace: structure, lead sheet (lyrics against
# melody and harmony), syllable/note alignment, clashes, key, range, layer balance.
# Exit code: 0 ok, 1 Sonic Pi error, 2 did not finish (endless loop / too long), 4 lint errors.
require_relative "sp52_lib"

song = File.expand_path(ARGV[0] || abort("usage: check.rb SONG.rb [--full] [--trace-out FILE]"))
code = File.read(song)
dir = File.dirname(song)
res = trace = nil
SP52Client.with_server(:fast) do |srv|
  last_size = nil
  res = SP52Client.run(srv[:base], code, max: 90) do |run_id|
    f = run_id && "#{srv[:trace_dir]}/job-#{run_id}.jsonl"
    next unless f && File.exist?(f)
    size = File.size(f)
    next :abort if size > 60_000_000
    # Fast mode cannot always rely on Sonic Pi's own "Completed run" message, so also watch the trace:
    # the run is over once every thread that started has ended and nothing new was written for a moment.
    verdict = nil
    if size == last_size
      txt = File.read(f)
      verdict = :finished if txt.scan('"k":"th"').size == txt.scan('"k":"te"').size && txt.include?('"k":"te"')
    end
    last_size = size
    verdict
  end
  sleep 0.3
  trace = SP52Client.read_trace(srv[:trace_dir], res[:run_id])
  File.delete("#{srv[:trace_dir]}/job-#{res[:run_id]}.jsonl") rescue nil
end

case res[:status]
when :error
  puts "CHECK FAILED: Sonic Pi raised #{res[:errors].size} error(s):"
  res[:errors].each { |e| puts "  " + e }
  exit 1
when :timeout, :runaway
  puts "CHECK FAILED: the song did not finish (#{res[:status]}). It must be finite: no live_loop, no endless loop, under 10 minutes."
  exit 2
end
tfile = (i = ARGV.index("--trace-out")) ? ARGV[i + 1] : File.join(dir, "trace.json")
File.write(tfile, JSON.generate(trace))
args = ["python3", File.join(__dir__, "lint.py"), tfile, song]
args << "--full" if ARGV.include?("--full")
report = IO.popen(args, err: [:child, :out], &:read)
puts report
code = $?.exitstatus
File.write(File.join(dir, "check-report.txt"), report)
exit(code == 0 ? 0 : 4)
