#!/usr/bin/env ruby
# Headless render + mix analysis for a Sonic Pi song.
#   ruby tools/render.rb week-01/song.rb [--max 300] [--keep-wav]
# Boots jackd (dummy driver) + the Sonic Pi 3.2.2 server if needed, runs the
# script in REAL TIME, records it, then writes next to the script:
#   preview.mp3, spectrogram.png  and prints an analysis report.
# Exit code: 0 ok, 1 Sonic Pi error (message printed), 2 did not finish in time.
require 'socket'
require 'fileutils'

song = File.expand_path(ARGV[0] || abort("usage: render.rb SONG.rb [--max SECONDS] [--keep-wav]"))
max  = (i = ARGV.index("--max")) ? ARGV[i + 1].to_f : 300.0
keep = ARGV.include?("--keep-wav")
dir  = File.dirname(song)
work = "/tmp/sp-render"; FileUtils.mkdir_p(work)
SRV = "/usr/lib/sonic-pi/app/server/ruby/bin/sonic-pi-server.rb"

def pad(s); s + "\0" * (4 - s.bytesize % 4); end
def osc(addr, *args)
  pad(addr) + pad("," + "s" * args.size) + args.map { |a| pad(a.to_s.b) }.join
end

# Up to 4 renders can run at once; each slot owns a Sonic Pi server on its own ports.
boot = File.open("#{work}/boot.lock", "w"); boot.flock(File::LOCK_EX)
def running?(pat); system("pgrep", "-f", pat, out: File::NULL); end
unless running?("jackd -r -d dummy")
  %w[sonic-pi-server.rb scsynth jackd beam.smp].each { |p| system("pkill", "-f", p) }; sleep 1
  spawn("jackd -r -d dummy -r 44100 -p 1024", out: "#{work}/jack.log", err: [:child, :out], pgroup: true)
  sleep 2
end
boot.flock(File::LOCK_UN)
slot = lock = nil
until slot
  4.times do |i|
    f = File.open("#{work}/slot#{i}.lock", "w")
    if f.flock(File::LOCK_EX | File::LOCK_NB) then slot, lock = i, f; break else f.close end
  end
  sleep 2 unless slot
end
base = 4557 + slot * 20
ports = [base, base + 1, base + 2, base + 2, base + 3, base + 4, base + 5, base + 6, base + 7]
unless running?("sonic-pi-server.rb -u #{base} ")
  boot.flock(File::LOCK_EX) # boot servers one at a time
  log = "#{work}/server#{slot}.log"; File.write(log, "")
  env = { "PATH" => "/usr/bin:/bin:/usr/sbin:/sbin" }
  spawn(env, "/usr/bin/ruby", SRV, "-u", *ports.map(&:to_s), out: log, err: [:child, :out], pgroup: true)
  90.times { sleep 1; break if File.read(log).include?("successfully booted") }
  abort("Sonic Pi server failed to boot; see #{log}") unless File.read(log).include?("successfully booted")
  sleep 2
  boot.flock(File::LOCK_UN)
end

rx = UDPSocket.new
rx.setsockopt(Socket::SOL_SOCKET, Socket::SO_REUSEADDR, true)
rx.bind("127.0.0.1", base + 1)
tx = UDPSocket.new
snd = ->(*a) { tx.send(osc(*a), 0, "127.0.0.1", base) }
drain = -> { rx.recvfrom_nonblock(65535) while true rescue nil }

snd.("/stop-all-jobs", "render"); sleep 1.5; drain.()
wav = "#{work}/#{File.basename(dir)}-#{Process.pid}.wav"
snd.("/start-recording", "render"); sleep 0.3
code = File.read(song)
abort("script too large for one OSC packet") if code.bytesize > 60_000
snd.("/run-code", "render", code)
t0 = Time.now; status = nil; errors = []; run_id = nil
until status
  if IO.select([rx], nil, nil, 0.5)
    d, = rx.recvfrom(65535)
    txt = d.gsub(/[^[:print:]]+/, " ")
    if d.start_with?("/error") || d.start_with?("/syntax_error")
      errors << txt[0, 1200].gsub("&#39;", "'").gsub("&gt;", ">").gsub("&lt;", "<"); status = :error
    elsif txt =~ /Starting run (\d+)/ then run_id ||= $1
    elsif txt =~ /Completed run (\d+)/ && $1 == run_id then status = :done
    end
  end
  status ||= :timeout if Time.now - t0 > max
end
played = Time.now - t0
sleep(status == :done ? 4 : 0.2) # let reverb/echo tails ring out
snd.("/stop-all-jobs", "render")
snd.("/stop-recording", "render"); sleep 1
snd.("/save-recording", "render", wav); sleep 2

case status
when :error
  puts "RENDER FAILED: Sonic Pi raised an error after #{played.round(1)}s of playback:"
  errors.each { |e| puts "  " + e }
  File.delete(wav) rescue nil
  exit 1
when :timeout
  puts "RENDER FAILED: song still playing after #{max.to_i}s. Songs must be finite (no endless live_loop) and under the time limit."
  File.delete(wav) rescue nil
  exit 2
end
puts "RENDER OK: #{File.basename(song)} ran to completion with no Sonic Pi errors (#{played.round(1)}s incl. scheduling)."
system("python3", File.join(__dir__, "analyze.py"), wav, dir) or exit 3
File.delete(wav) unless keep
puts "kept wav: #{wav}" if keep
