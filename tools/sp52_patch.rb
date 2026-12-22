#!/usr/bin/env ruby
# encoding: utf-8
# Builds /opt/sp52: a private copy of the Sonic Pi 3.2.2 server runtime with two additions.
#  1. Tracing: every synth / sample / fx / control / puts event is appended as a JSON line to
#     $SP52_TRACE_DIR/job-<run id>.jsonl (format: see "Trace format" below).
#  2. Fast mode ($SP52_FAST=1): `sleep` only advances virtual time and no audio is scheduled, so a
#     3 minute song "plays" in seconds. The threads take turns in the order of their virtual times, so the
#     events are those of real playback. Used by tools/check.rb and, for its trace, by tools/render.rb --fast.
#     Real-time renders never use fast mode.
# The installed Sonic Pi under /usr/lib/sonic-pi is left untouched.
require 'fileutils'
require 'digest'
SRC = "/usr/lib/sonic-pi/app/server"
FINAL = "/opt/sp52"
STAGE = "/opt/sp52.build.#{Process.pid}"
DST = "#{STAGE}/app/server"
FileUtils.rm_rf(STAGE)
FileUtils.mkdir_p(DST)
FileUtils.cp_r("#{SRC}/ruby", "#{DST}/ruby")
FileUtils.ln_s("#{SRC}/erlang", "#{DST}/erlang")
LIB = "#{DST}/ruby/lib/sonicpi"

File.write("#{LIB}/sp52.rb", <<~'RUBY')
  require 'json'
  module SP52
    FAST = !!ENV['SP52_FAST']
    DIR = ENV['SP52_TRACE_DIR']
    MUTEX = Mutex.new
    def self.clean(v)
      case v
      when Hash then v.each_with_object({}) { |(k, x), h| h[k.to_s] = clean(x) }
      when Array then v.map { |x| clean(x) }
      when Integer, Float, String, true, false, nil then v
      when Symbol then v.to_s
      else (v.respond_to?(:to_a) ? v.to_a.map { |x| clean(x) } : v.to_s)
      end
    end
    # kill -USR2 <server pid> writes every thread's backtrace to $SP52_TRACE_DIR/threads.txt (debugging aid)
    Signal.trap("USR2") do
      Thread.new do
        dump = Thread.list.map { |t| "#{t.inspect}\n  " + (t.backtrace || []).first(14).join("\n  ") }.join("\n\n")
        File.write("#{DIR || '/tmp'}/threads.txt", dump)
      end
    end
    # Stem rendering: tools/render.rb sets the mode at the top of a run. A thread becomes a "vocal guide"
    # thread when it logs a VOX:/RAP: marker; threads it spawns inherit that.
    class << self; attr_accessor :mode; end   # nil (everything plays) | :vox_only | :no_vox
    def self.mark_vox(text)
      Thread.current.thread_variable_set(:sp52_vox, true) if text.to_s =~ /\A"?\s*(VOX|RAP)\s*[:|]/i
    end
    def self.muted?
      m = @mode or return false
      v = Thread.current.thread_variable_get(:sp52_vox)
      (m == :vox_only && !v) || (m == :no_vox && v)
    end
    def self.vox?; Thread.current.thread_variable_get(:sp52_vox) ? true : nil; end
    # song.rb line numbers on the call stack, innermost first (the song is eval'ed under the name 'eval',
    # starting at line 0); only in fast mode, because walking the stack costs time
    def self.src
      return {} unless FAST
      l = caller_locations(2, 60).select { |c| c.path == 'eval' }.map { |c| c.lineno + 1 }
      l.empty? ? {} : {ln: l}
    end
    FX_ID = [0]
    def self.next_fx; MUTEX.synchronize { FX_ID[0] += 1 }; end
    # Test aid: a run whose code starts with `::SP52.osc = true;` also logs the engine commands it would send.
    class << self; attr_accessor :osc; end
    def self.emit_osc(ts, args)
      return unless DIR && @osc
      line = JSON.generate({at: ts.to_f, m: args.map { |x| x.is_a?(Numeric) ? x : x.to_s }})
      MUTEX.synchronize { File.open("#{DIR}/osc.jsonl", "a") { |f| f.puts(line) } }
    rescue StandardError
      nil
    end
    # Fast mode: what the clock does in real playback. A thread that sleeps until virtual time t goes on when no other
    # thread of the run is behind t (at equal times: first come, first served). Otherwise a variable that one thread
    # changes and another reads would give other events than in real playback.
    CLOCKS = Hash.new { |h, run| h[run] = {} }   # run => { thread => [virtual time, number of its turn, its signal] }
    def self.now; Process.clock_gettime(Process::CLOCK_MONOTONIC); end
    def self.enter(run, time)   # the current thread takes part in the run from now on
      return unless FAST
      Thread.current.thread_variable_set(:sp52_run, run)
      MUTEX.synchronize { CLOCKS[run][Thread.current] = [time, @turn = @turn.to_i + 1, ConditionVariable.new] }
    end
    def self.clock(time)        # it has reached this time (nil: it ends or waits for a cue); returns when it may go on
      return unless FAST && (run = Thread.current.thread_variable_get(:sp52_run))
      MUTEX.synchronize do
        clocks, me = CLOCKS[run], Thread.current
        clocks.delete(me)
        clocks[me] = [time, @turn += 1, ConditionVariable.new] if time
        @moved = now
        loop do
          first, (_, _, signal) = clocks.min_by { |_, c| c[0, 2] }
          break if first.nil? || first == me
          signal.signal
          break unless time
          clocks[me][2].wait(MUTEX, 5)
          clocks.delete_if { |th, _| !th.alive? }
          break if now - @moved > 4.9   # the thread in front is blocked for good, on something Sonic Pi does not know
        end
      end
    end
    def self.emit(job, h)
      return unless DIR && job
      h.delete(:v) unless h[:v]
      line = JSON.generate(h)
      MUTEX.synchronize { File.open("#{DIR}/job-#{job}.jsonl", "a") { |f| f.puts(line) } }
    rescue StandardError
      nil
    end
  end
RUBY

def patch(file, desc, old, new)
  path = "#{LIB}/#{file}"
  s = File.read(path, encoding: "UTF-8")
  n = s.scan(old).size
  abort("sp52_patch: #{desc}: expected exactly 1 match in #{file}, found #{n}") unless n == 1
  File.write(path, s.sub(old) { new }, encoding: "UTF-8")
end

# Trace format, one JSON object per line. tools/lint.py reads what a listener would hear in it, tools/studio_export.py
# builds the studio's tracks from it, and tools/nrt.py rebuilds the whole engine session from it. So `a` holds the
# arguments exactly as they go to the audio engine (times in seconds, slide: expanded), without bus and buffer numbers.
#   all:  k kind, t virtual time in s since run start, th thread, bpm, f id of the innermost with_fx (null: none),
#         v true in a vocal-guide thread, ln the song.rb lines that led to it, innermost first (fast mode only)
#   s     synth: synth name, def synth definition, node, a; chord: true = a.note is a list, node is the chord's group
#   p     sample: path, dur (s), sn sample player, def, node, a
#   c     control: node, a, d delay in s after t (5 ms, 10 ms for the second control of a node at the same time, ...)
#   k     kill: node, d
#   fx    with_fx starts: id, fx name, a as written in the song; f is the parent effect
#   fn    its effect node, right after fx: id, node, def, a, kd seconds it outlives its last sound; now: true = the
#         node starts at t itself, not after the scheduling delay every other sound has; early: seconds before that
#   fe    the with_fx block (not yet its sound) ends: id
#   th te thread starts (parent, name) / ends
#   m     puts text and warnings: ty type, x text
#   u     x = name of a function whose effect only exists in a live engine, so tools/nrt.py has to refuse the song
EV = '__current_job_id, {t: __current_local_run_time, th: Thread.current.object_id, bpm: current_bpm, ' \
     'f: __system_thread_locals.get(:sp52_fx), v: SP52.vox?, **SP52.src'

patch "runtime.rb", "require sp52",
  %(require_relative "util"\n), %(require_relative "sp52"\nrequire_relative "util"\n)

patch "runtime.rb", "trace user messages and warnings",
  "      delayed_messages << [m_type, m]\n",
  "      delayed_messages << [m_type, m]\n" \
  "      SP52.mark_vox(m) if m_type == 1\n" \
  "      SP52.emit(__current_job_id, {k: 'm', ty: m_type, t: __current_local_run_time, th: Thread.current.object_id, x: m.to_s, **SP52.src}) if m_type != 0 || m.to_s.start_with?('!!')\n"

patch "runtime.rb", "fast: do not queue GUI log messages",
  "        Thread.new do\n            Kernel.sleep(sleep_time) if sleep_time > 0\n          __msg_queue.push msg\n",
  "        Thread.new do\n            next if SP52::FAST\n            Kernel.sleep(sleep_time) if sleep_time > 0\n          __msg_queue.push msg\n"

patch "lang/core.rb", "fast: sleep only advances virtual time",
  "        sat = current_sched_ahead_time\n        __change_time!(new_vt)\n",
  "        sat = current_sched_ahead_time\n        __change_time!(new_vt)\n" \
  "        if SP52::FAST\n          SP52.clock(new_vt) unless in_time_warp\n" \
  "          __system_thread_locals.set_local :sonic_pi_local_control_deltas, {}\n          return\n        end\n"

patch "runtime.rb", "fast: a new thread joins the others on the clock before its parent goes on",
  "          job_subthread_add(job_id, main_in_thread, name)\n",
  "          job_subthread_add(job_id, main_in_thread, name)\n          SP52.enter(job_id, __system_thread_locals.get(:sonic_pi_spider_time))\n"

patch "lang/core.rb", "fast: nobody waits for a thread that waits for a cue",
  "        se = @event_history.sync(t, p, i, d, b, m, cue_id, arg_matcher)\n",
  "        SP52.clock(nil)\n        se = @event_history.sync(t, p, i, d, b, m, cue_id, arg_matcher)\n        SP52.enter(__current_job_id, se.time)\n"

patch "event_history.rb", "fast: reading a setting takes no time (1 ms otherwise, to let the other threads catch up)",
  "      Kernel.sleep 0.001\n      return true\n",
  "      Kernel.sleep 0.001 unless SP52::FAST\n      return true\n"

patch "lang/sound.rb", "fast: never behind time",
  "      def time_diff\n",
  "      def time_diff\n        return -1.0 if SP52::FAST\n"

patch "lang/sound.rb", "fast: fx cleanup does not wait for audio",
  "              tracker.block_until_finished\n              Kernel.sleep(kill_delay)\n",
  "              tracker.block_until_finished unless SP52::FAST\n              Kernel.sleep(kill_delay) unless SP52::FAST\n"

patch "server.rb", "fast: do not wait until the engine confirms a new group (20 ms each)",
  "        g.wait_until_started\n",
  "        SP52::FAST ? g : g.wait_until_started\n"

patch "server.rb", "fast: drop timestamped audio bundles",
  "    def osc_bundle(ts, *args)\n",
  "    def osc_bundle(ts, *args)\n      if SP52::FAST\n        SP52.emit_osc(ts, args)\n        return\n      end\n"

# The first use of a sample on a server loads it in a thread of its own. Without a seed that thread would shift the
# random numbers of all threads started after it, so a song would play differently on a fresh server and on a used one.
patch "lang/sound.rb", "the same random numbers whether or not a sample is loaded already",
  "          in_thread { res.deliver!(trigger_sampler path, args_h)}\n",
  "          in_thread(seed: 0) { res.deliver!(trigger_sampler path, args_h)}\n"

patch "lang/sound.rb", "trace samples",
  "        add_arg_slide_times!(args_h, info)\n        args_h[:buf] = buf_id\n",
  "        return BlankNode.new(args_h) if SP52.muted?\n" \
  "        add_arg_slide_times!(args_h, info)\n        sp52_args = SP52.clean(args_h)\n        args_h[:buf] = buf_id\n" \
  "        sp52_node = trigger_synth(sn, args_h, group, info)\n" \
  "        SP52.emit(#{EV}, k: 'p', path: path.to_s, dur: (buf_info.duration rescue nil), node: (sp52_node.id rescue nil), sn: sn.to_s, def: info.scsynth_name, a: sp52_args})\n" \
  "        return sp52_node\n"

patch "lang/sound.rb", "trace synths",
  "        add_arg_slide_times!(processed_args, info) if info\n        out_bus = current_out_bus\n        trigger_synth(synth_name, processed_args, group, info, false, out_bus)\n",
  "        return BlankNode.new(args_h) if SP52.muted?\n" \
  "        add_arg_slide_times!(processed_args, info) if info\n        out_bus = current_out_bus\n" \
  "        sp52_args = SP52.clean(processed_args)\n" \
  "        sp52_node = trigger_synth(synth_name, processed_args, group, info, false, out_bus)\n" \
  "        SP52.emit(#{EV}, k: 's', synth: synth_name.to_s, def: (info ? info.scsynth_name : synth_name.to_s), node: (sp52_node.id rescue nil), a: sp52_args})\n" \
  "        sp52_node\n"

patch "lang/sound.rb", "trace chords",
  "        # Scale down amplitude based on number of notes in chord\n",
  "        return BlankNode.new(args_h) if SP52.muted?\n" \
  "        SP52.emit(#{EV}, k: 's', synth: sn.to_s, def: (info ? info.scsynth_name : sn.to_s), chord: true, node: (cg.id rescue nil), a: SP52.clean({note: notes}.merge(args_h))})\n" \
  "        # Scale down amplitude based on number of notes in chord\n"

# changes to a running node are sent this much after the note itself (see sched_ahead_time_for_node_mod in server.rb)
DELAY = '((__system_thread_locals.get(:sonic_pi_local_control_deltas) || {})[sp52_id] || @mod_sound_studio.control_delta)'

patch "lang/sound.rb", "trace control",
  "        node.control args_h\n\n        unless __thread_locals.get(:sonic_pi_mod_sound_synth_silent)\n",
  "        sp52_id = (node.is_a?(ChordGroup) && args_h[:notes] ? node.sub_nodes.first.id : node.id) unless node.is_a?(BlankNode)\n" \
  "        sp52_delay = #{DELAY}\n        sp52_args = SP52.clean(args_h)\n        node.control args_h\n" \
  "        SP52.emit(#{EV}, k: 'c', node: (node.id rescue nil), d: sp52_delay, a: sp52_args}) unless node.is_a?(BlankNode)\n\n" \
  "        unless __thread_locals.get(:sonic_pi_mod_sound_synth_silent)\n"

patch "lang/sound.rb", "trace fx",
  "        tracker = SynthTracker.new\n        orig_tracker = __system_thread_locals.get(:sonic_pi_local_mod_fx_tracker)\n",
  "        sp52_fx = SP52.next_fx\n" \
  "        SP52.emit(#{EV}, k: 'fx', id: sp52_fx, fx: fx_name.to_s, a: SP52.clean(args_h)})\n" \
  "        tracker = SynthTracker.new\n        orig_tracker = __system_thread_locals.get(:sonic_pi_local_mod_fx_tracker)\n"

# trigger_fx normalises args_h in place, so the kill delay computed after it is the one the effect's clean-up thread uses
patch "lang/sound.rb", "trace fx nodes",
  "        fx_synth = trigger_fx(fx_synth_name, args_h, info, new_bus, fx_container_group, !use_logical_clock, t_minus_delta)\n",
  "        fx_synth = trigger_fx(fx_synth_name, args_h, info, new_bus, fx_container_group, !use_logical_clock, t_minus_delta)\n" \
  "        SP52.emit(#{EV}, k: 'fn', id: sp52_fx, def: (info ? info.scsynth_name : fx_synth_name.to_s), node: (fx_synth.id rescue nil), now: !use_logical_clock, " \
  "early: (t_minus_delta ? @mod_sound_studio.control_delta : 0), kd: (args_h[:kill_delay] || (info && info.kill_delay(args_h)) || 1), " \
  "a: SP52.clean(fx_synth.args.to_h.reject { |k, _| %w[in_bus out_bus rand_buf].include?(k.to_s) })})\n"

patch "lang/sound.rb", "fx id in scope inside the block",
  "        __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, new_bus)\n",
  "        __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, new_bus)\n" \
  "        sp52_fx_outer = __system_thread_locals.get(:sp52_fx)\n        __system_thread_locals.set(:sp52_fx, sp52_fx)\n"

patch "lang/sound.rb", "fx id out of scope after the block",
  "          __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, orig_out_bus)\n",
  "          __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, orig_out_bus)\n" \
  "          __system_thread_locals.set(:sp52_fx, sp52_fx_outer)\n          SP52.emit(#{EV}, k: 'fe', id: sp52_fx})\n"

patch "lang/sound.rb", "trace kill",
  "        alive = node.live?\n        node.kill\n",
  "        alive = node.live?\n        sp52_id = node.id\n        sp52_delay = #{DELAY}\n        node.kill\n" \
  "        SP52.emit(#{EV}, k: 'k', node: sp52_id, d: sp52_delay})\n"

{ "lang/sound.rb" => ["live_audio(*params)", "set_audio_latency!(delta_ms)", "reset_mixer!()", "set_mixer_control!(opts)", "set_mixer_invert_stereo!",
                      "set_mixer_mono_mode!", "set_volume!(vol, now=false, silent=false)"],
  "lang/core.rb" => ["set_sched_ahead_time!(sat)", "use_sched_ahead_time t", "with_sched_ahead_time t, &blk", "use_real_time", "with_real_time(&blk)"]
}.each do |file, heads|
  heads.each do |head|
    patch file, "trace #{head}", "      def #{head}\n", "      def #{head}\n        SP52.emit(#{EV}, k: 'u', x: '#{head[/\w+!?/]}'})\n"
  end
end

patch "runtime.rb", "remember where a thread is started",
  "      parent_t = Thread.current\n      job_id = __current_job_id\n      reg_with_parent_completed = Promise.new\n",
  "      parent_t = Thread.current\n      sp52_src = SP52.src\n      job_id = __current_job_id\n      reg_with_parent_completed = Promise.new\n"

patch "runtime.rb", "trace thread parentage",
  "          main_in_thread = Thread.current\n          main_in_thread.priority = 10\n",
  "          main_in_thread = Thread.current\n          main_in_thread.priority = 10\n" \
  "          main_in_thread.thread_variable_set(:sp52_vox, parent_t.thread_variable_get(:sp52_vox))\n" \
  "          SP52.emit(job_id, {k: 'th', th: main_in_thread.object_id, parent: parent_t.object_id, f: new_system_tls.get(:sp52_fx), name: name&.to_s, **sp52_src})\n"

patch "synthtracker.rb", "fast: threads do not wait for synth nodes that are never created",
  "    def block_until_finished\n",
  "    def block_until_finished\n      return true if SP52::FAST\n"

patch "runtime.rb", "trace thread end",
  "            block.call\n            # ensure delayed jobs and messages are honoured for this\n",
  "            begin\n              block.call\n            ensure\n" \
  "              SP52.emit(job_id, {k: 'te', th: Thread.current.object_id, t: (__current_local_run_time rescue nil), f: __system_thread_locals.get(:sp52_fx)})\n" \
  "              SP52.clock(nil)\n            end\n" \
  "            # ensure delayed jobs and messages are honoured for this\n"

# Sonic Pi 3.2.2 can deadlock its own event thread: when a group with more than 50 live sub-nodes is
# destroyed, the handler pushes one event per sub-node onto the bounded queue it is itself draining.
patch "incomingevents.rb", "event queue must not block its own consumer",
  "      @event_queue = SizedQueue.new(50)\n",
  "      @event_queue = Queue.new\n"

# Sonic Pi 3.2.2 reads at most 16384 bytes per OSC datagram, so a /run-code message for a song longer than
# about 16 KB arrives truncated and is silently dropped. Accept the UDP maximum instead (the clients still
# refuse scripts over 60 KB; songs stay under 30 KB by convention).
patch "osc/udp_server.rb", "accept OSC packets up to the UDP maximum",
  "@socket.recvfrom( 16384 )",
  "@socket.recvfrom( 65507 )"

# every patched file loads the helper itself, whatever the load order
{ "synthtracker.rb" => "sp52", "server.rb" => "sp52", "lang/core.rb" => "../sp52", "lang/sound.rb" => "../sp52" }.each do |file, rel|
  path = "#{LIB}/#{file}"
  File.write(path, %(require_relative "#{rel}"\n) + File.read(path, encoding: "UTF-8"), encoding: "UTF-8")
end

File.write("#{STAGE}/VERSION", Digest::SHA1.hexdigest(File.read(__FILE__)))
old = "#{FINAL}.old.#{Process.pid}"
File.rename(FINAL, old) if File.exist?(FINAL)
File.rename(STAGE, FINAL)
FileUtils.rm_rf(old)
puts "sp52: patched Sonic Pi runtime built at #{FINAL}"
