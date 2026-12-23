# Shared client code for tools/render.rb (audio) and tools/check.rb (fast dry run).
# Talks OSC/UDP to private Sonic Pi 3.2.2 servers built by tools/sp52_patch.rb in /opt/sp52.
require 'socket'
require 'fileutils'
require 'json'

module SP52Client
  WORK = "/tmp/sp-render"
  SRV  = "/opt/sp52/app/server/ruby/bin/sonic-pi-server.rb"
  POOLS = { render: { base: 4557, slots: 10, fast: false }, fast: { base: 4757, slots: 4, fast: true } }
  MAX_RUNS_PER_SERVER = { render: 60, fast: 40 } # restart servers periodically to shed leaked state

  def self.pad(s); s + "\0" * (4 - s.bytesize % 4); end
  def self.osc(addr, *args)
    pad(addr) + pad("," + "s" * args.size) + args.map { |a| pad(a.to_s.b) }.join
  end
  def self.running?(pat); system("pgrep", "-f", pat, out: File::NULL); end

  # Stops a slot's server together with the helper processes it spawned (scsynth, erlang router, MIDI bridges).
  def self.kill_slot(base)
    pids = `pgrep -f 'sonic-pi-server.rb -u #{base} '`.split.map(&:to_i)
    pids.each { |pid| (Process.kill("TERM", -Process.getpgid(pid)) rescue nil); (Process.kill("TERM", pid) rescue nil) }
    ["scsynth -u #{base + 2} ", "pi_server start #{base + 4} #{base + 3} #{base}", "o2m .*-i #{base + 5} ", "m2o .*-o #{base + 6} "].each do |pat|
      system("pkill", "-f", pat)
    end
    sleep 1.5
    ["sonic-pi-server.rb -u #{base} ", "scsynth -u #{base + 2} ", "pi_server start #{base + 4} #{base + 3} #{base}"].each { |pat| system("pkill", "-9", "-f", pat) }
    sleep 0.5
  end

  # The version of the private runtime that tools/sp52_patch.rb builds (changes whenever that script changes).
  def self.wanted_version
    require 'digest'
    Digest::SHA1.hexdigest(File.read(File.join(__dir__, "sp52_patch.rb")))
  end

  def self.ensure_installed
    return if File.exist?(SRV) && (File.read("/opt/sp52/VERSION") rescue nil) == wanted_version
    abort("Sonic Pi is not installed. Run: bash tools/setup_audio.sh") unless File.exist?("/usr/lib/sonic-pi/app/server/ruby/bin/sonic-pi-server.rb")
    FileUtils.mkdir_p(WORK)
    File.open("#{WORK}/build.lock", "w") do |f|
      f.flock(File::LOCK_EX) # one builder at a time; others wait and then find it up to date
      unless File.exist?(SRV) && (File.read("/opt/sp52/VERSION") rescue nil) == wanted_version
        system({ "LC_ALL" => "C.UTF-8" }, "ruby", File.join(__dir__, "sp52_patch.rb"), out: File::NULL) or abort("could not build /opt/sp52")
      end
    end
  end

  # Yields {base:, trace_dir:} for an exclusively locked server slot of the given pool.
  def self.with_server(pool)
    ensure_installed
    FileUtils.mkdir_p(WORK)
    cfg = POOLS.fetch(pool)
    boot = File.open("#{WORK}/boot.lock", "w")
    boot.flock(File::LOCK_EX)
    unless running?("jackd -r -d dummy")
      # "scsynth -u": the servers' own engines only, not the offline renders of tools/nrt.py
      ["sonic-pi-server.rb", "scsynth -u", "jackd", "beam.smp"].each { |p| system("pkill", "-f", p) }
      sleep 1
      spawn("jackd -r -d dummy -r 44100 -p 1024", out: "#{WORK}/jack.log", err: [:child, :out], pgroup: true)
      sleep 2
    end
    boot.flock(File::LOCK_UN)
    slot = lock = nil
    until slot
      cfg[:slots].times do |i|
        f = File.open("#{WORK}/#{pool}#{i}.lock", "w")
        if f.flock(File::LOCK_EX | File::LOCK_NB) then slot, lock = i, f; break else f.close end
      end
      sleep 0.5 unless slot
    end
    base = cfg[:base] + slot * 20
    trace_dir = "#{WORK}/trace-#{pool}#{slot}"
    FileUtils.mkdir_p(trace_dir)
    counter = "#{WORK}/#{pool}#{slot}.runs"
    runs = (File.read(counter).to_i rescue 0)
    pat = "sonic-pi-server.rb -u #{base} "
    verfile = "#{WORK}/#{pool}#{slot}.ver"
    stale = (File.read(verfile) rescue nil) != wanted_version   # the server was booted from an older runtime build
    kill_slot(base) if running?(pat) && (runs >= MAX_RUNS_PER_SERVER[pool] || stale)
    unless running?(pat)
      boot.flock(File::LOCK_EX) # boot servers one at a time
      kill_slot(base)
      log = "#{WORK}/server-#{pool}#{slot}.log"
      File.write(log, "")
      env = { "PATH" => "/usr/bin:/bin:/usr/sbin:/sbin", "SP52_TRACE_DIR" => trace_dir }
      env["SP52_FAST"] = "1" if cfg[:fast]
      ports = [base, base + 1, base + 2, base + 2, base + 3, base + 4, base + 5, base + 6, base + 7]
      spawn(env, "/usr/bin/ruby", SRV, "-u", *ports.map(&:to_s), out: log, err: [:child, :out], pgroup: true)
      ok = false
      90.times { sleep 1; (ok = true; break) if File.read(log).include?("successfully booted") }
      boot.flock(File::LOCK_UN)
      abort("Sonic Pi server failed to boot; see #{log}") unless ok
      File.write(verfile, wanted_version)
      sleep 2
      runs = 0
    end
    File.write(counter, (runs + 1).to_s)
    yield({ base: base, trace_dir: trace_dir })
  ensure
    lock&.close
    boot&.close
  end

  # Runs code on the server at `base`. Returns {status: :done|:error|:timeout|:runaway, errors: [...], run_id:, seconds:}
  # The optional block is called while waiting (about twice a second) with the run id (or nil) and may
  # return :abort to stop the run, or :finished when it can tell by other means that the run is over.
  def self.run(base, code, max:, tail: 0, error_grace: 2.0)
    rx = UDPSocket.new
    rx.setsockopt(Socket::SOL_SOCKET, Socket::SO_REUSEADDR, true)
    rx.bind("127.0.0.1", base + 1)
    tx = UDPSocket.new
    snd = ->(*a) { tx.send(osc(*a), 0, "127.0.0.1", base) }
    snd.("/stop-all-jobs", "sp52"); sleep 0.6
    (rx.recvfrom_nonblock(65535) while true) rescue nil
    abort("script too large for one OSC packet (keep song.rb under 30 KB)") if code.bytesize > 60_000
    snd.("/run-code", "sp52", code)
    t0 = Time.now; status = nil; errors = []; run_id = nil; err_deadline = nil
    until status
      if IO.select([rx], nil, nil, 0.5)
        d, = rx.recvfrom(65535)
        txt = d.gsub(/[^[:print:]]+/, " ")
        if d.start_with?("/error") || d.start_with?("/syntax_error")
          errors << txt[0, 1500].gsub("&#39;", "'").gsub("&gt;", ">").gsub("&lt;", "<").gsub("&quot;", '"').gsub("&amp;", "&")
          # a thread died: the run may never report completion, so stop shortly after the last error
          err_deadline = Time.now + error_grace
          status = :error if d.start_with?("/syntax_error")
        elsif txt =~ /Starting run (\d+)/ then run_id ||= $1
        elsif txt =~ /Completed run (\d+)/ && $1 == run_id then status = (errors.empty? ? :done : :error)
        end
      end
      status ||= :error if err_deadline && Time.now > err_deadline
      if !status && block_given?
        verdict = yield(run_id)
        status = (errors.empty? ? :runaway : :error) if verdict == :abort
        status = (errors.empty? ? :done : :error) if verdict == :finished
      end
      status ||= :timeout if Time.now - t0 > max
    end
    seconds = Time.now - t0
    sleep(tail) if status == :done && tail > 0
    snd.("/stop-all-jobs", "sp52")
    { status: status, errors: errors.uniq, run_id: run_id, seconds: seconds, snd: snd }
  ensure
    rx&.close
  end

  # Runs code with time fast-forwarded (no audio, takes seconds). Returns [result as from run, event trace].
  # Stops with :runaway when the song passes `max` seconds of its own time: fast-forwarded, an endless loop would
  # fill the machine's memory within a minute.
  def self.dry_run(code, max: 600)
    res = trace = nil
    with_server(:fast) do |srv|
      last_size = nil
      res = run(srv[:base], code, max: 90) do |run_id|
        f = run_id && "#{srv[:trace_dir]}/job-#{run_id}.jsonl"
        next unless f && File.exist?(f)
        size = File.size(f)
        song_time = File.binread(f, 4000, [size - 4000, 0].max).to_s.scan(/"t":([\d.]+)/).flatten.last.to_f
        next :abort if size > 60_000_000 || song_time > max
        # Fast mode cannot always rely on Sonic Pi's own "Completed run" message, so also watch the trace:
        # the run is over once every thread that started has ended and nothing new was written for a moment.
        verdict = nil
        if size == last_size
          txt = File.binread(f)   # lyrics may hold any character, whatever the locale
          verdict = :finished if txt.scan('"k":"th"').size == txt.scan('"k":"te"').size && txt.include?('"k":"te"')
        end
        last_size = size
        verdict
      end
      sleep 0.3
      trace = read_trace(srv[:trace_dir], res[:run_id])
      File.delete("#{srv[:trace_dir]}/job-#{res[:run_id]}.jsonl") rescue nil
      kill_slot(srv[:base]) if [:runaway, :timeout].include?(res[:status]) # gives back the memory it has taken
    end
    [res, trace]
  end

  def self.read_trace(trace_dir, run_id)
    path = "#{trace_dir}/job-#{run_id}.jsonl"
    return [] unless run_id && File.exist?(path)
    File.readlines(path).map { |l| JSON.parse(l) rescue nil }.compact
  end
end
