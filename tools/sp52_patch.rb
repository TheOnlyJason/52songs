#!/usr/bin/env ruby
# encoding: utf-8
# Builds /opt/sp52: a private copy of the Sonic Pi 3.2.2 server runtime with two additions.
#  1. Tracing: every synth / sample / fx / control / puts event is appended as a JSON line to
#     $SP52_TRACE_DIR/job-<run id>.jsonl (time in seconds since run start, thread id, bpm, args). In fast
#     mode each event also carries `ln` (the song.rb lines that led to it, innermost first) and `f` (the
#     id of the innermost with_fx around it), which is what tools/studio_export.py builds tracks from.
#  2. Fast mode ($SP52_FAST=1): `sleep` only advances virtual time and no audio is scheduled, so a
#     3 minute song "plays" in seconds. Used by tools/check.rb. Audio renders never use fast mode.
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
    def self.emit(job, h)
      return unless DIR && job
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

EV = '__current_job_id, {t: __current_local_run_time, th: Thread.current.object_id, bpm: current_bpm, f: __system_thread_locals.get(:sp52_fx), **SP52.src'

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
  "        if SP52::FAST\n          __system_thread_locals.set_local :sonic_pi_local_control_deltas, {}\n          return\n        end\n"

patch "lang/sound.rb", "fast: never behind time",
  "      def time_diff\n",
  "      def time_diff\n        return -1.0 if SP52::FAST\n"

patch "lang/sound.rb", "fast: fx cleanup does not wait for audio",
  "              tracker.block_until_finished\n              Kernel.sleep(kill_delay)\n",
  "              tracker.block_until_finished unless SP52::FAST\n              Kernel.sleep(kill_delay) unless SP52::FAST\n"

patch "server.rb", "fast: drop timestamped audio bundles",
  "    def osc_bundle(ts, *args)\n",
  "    def osc_bundle(ts, *args)\n      if SP52::FAST\n        SP52.emit_osc(ts, args)\n        return\n      end\n"

patch "lang/sound.rb", "trace samples",
  "        add_arg_slide_times!(args_h, info)\n        args_h[:buf] = buf_id\n",
  "        return BlankNode.new(args_h) if SP52.muted?\n" \
  "        sp52_args = SP52.clean(args_h)\n" \
  "        add_arg_slide_times!(args_h, info)\n        args_h[:buf] = buf_id\n" \
  "        sp52_node = trigger_synth(sn, args_h, group, info)\n" \
  "        SP52.emit(#{EV}, k: 'p', path: path.to_s, dur: (buf_info.duration rescue nil), node: (sp52_node.id rescue nil), sn: sn.to_s, a: sp52_args})\n" \
  "        return sp52_node\n"

patch "lang/sound.rb", "trace synths",
  "        add_arg_slide_times!(processed_args, info) if info\n        out_bus = current_out_bus\n        trigger_synth(synth_name, processed_args, group, info, false, out_bus)\n",
  "        return BlankNode.new(args_h) if SP52.muted?\n" \
  "        sp52_args = SP52.clean(processed_args)\n" \
  "        add_arg_slide_times!(processed_args, info) if info\n        out_bus = current_out_bus\n" \
  "        sp52_node = trigger_synth(synth_name, processed_args, group, info, false, out_bus)\n" \
  "        SP52.emit(#{EV}, k: 's', synth: synth_name.to_s, node: (sp52_node.id rescue nil), a: sp52_args})\n" \
  "        sp52_node\n"

patch "lang/sound.rb", "trace chords",
  "        # Scale down amplitude based on number of notes in chord\n",
  "        return BlankNode.new(args_h) if SP52.muted?\n" \
  "        SP52.emit(#{EV}, k: 's', synth: sn.to_s, chord: true, node: (cg.id rescue nil), a: SP52.clean({note: notes}.merge(args_h))})\n" \
  "        # Scale down amplitude based on number of notes in chord\n"

patch "lang/sound.rb", "trace control",
  "        node.control args_h\n\n        unless __thread_locals.get(:sonic_pi_mod_sound_synth_silent)\n",
  "        node.control args_h\n        SP52.emit(#{EV}, k: 'c', node: (node.id rescue nil), a: SP52.clean(args_h)}) unless node.is_a?(BlankNode)\n\n" \
  "        unless __thread_locals.get(:sonic_pi_mod_sound_synth_silent)\n"

patch "lang/sound.rb", "trace fx",
  "        tracker = SynthTracker.new\n        orig_tracker = __system_thread_locals.get(:sonic_pi_local_mod_fx_tracker)\n",
  "        sp52_fx = SP52.next_fx\n" \
  "        SP52.emit(#{EV}, k: 'fx', id: sp52_fx, fx: fx_name.to_s, a: SP52.clean(args_h)})\n" \
  "        tracker = SynthTracker.new\n        orig_tracker = __system_thread_locals.get(:sonic_pi_local_mod_fx_tracker)\n"

patch "lang/sound.rb", "trace fx node and its normalised args",
  "        n = trigger_synth(synth_name, args_h, group, info, now, out_bus, t_minus_delta, :tail)\n        FXNode.new(n, in_bus, out_bus)\n",
  "        sp52_args = SP52.clean(args_h)\n" \
  "        n = trigger_synth(synth_name, args_h, group, info, now, out_bus, t_minus_delta, :tail)\n" \
  "        SP52.emit(__current_job_id, {k: 'fn', th: Thread.current.object_id, node: (n.id rescue nil), kd: (args_h[:kill_delay] || info.kill_delay(args_h) rescue 1), a: sp52_args}) if SP52::FAST\n" \
  "        FXNode.new(n, in_bus, out_bus)\n"

patch "lang/sound.rb", "fx id in scope inside the block",
  "        __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, new_bus)\n",
  "        __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, new_bus)\n" \
  "        sp52_fx_outer = __system_thread_locals.get(:sp52_fx)\n        __system_thread_locals.set(:sp52_fx, sp52_fx)\n"

patch "lang/sound.rb", "fx id out of scope after the block",
  "          __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, orig_out_bus)\n",
  "          __system_thread_locals.set(:sonic_pi_mod_sound_synth_out_bus, orig_out_bus)\n" \
  "          __system_thread_locals.set(:sp52_fx, sp52_fx_outer)\n"

patch "runtime.rb", "remember where a thread is started",
  "      parent_t = Thread.current\n      job_id = __current_job_id\n      reg_with_parent_completed = Promise.new\n",
  "      parent_t = Thread.current\n      sp52_src = SP52.src\n      job_id = __current_job_id\n      reg_with_parent_completed = Promise.new\n"

patch "runtime.rb", "trace thread parentage",
  "          main_in_thread = Thread.current\n          main_in_thread.priority = 10\n",
  "          main_in_thread = Thread.current\n          main_in_thread.priority = 10\n" \
  "          main_in_thread.thread_variable_set(:sp52_vox, parent_t.thread_variable_get(:sp52_vox))\n" \
  "          SP52.emit(job_id, {k: 'th', th: main_in_thread.object_id, parent: parent_t.object_id, **sp52_src})\n"

patch "synthtracker.rb", "fast: threads do not wait for synth nodes that are never created",
  "    def block_until_finished\n",
  "    def block_until_finished\n      return true if SP52::FAST\n"

patch "runtime.rb", "trace thread end",
  "            block.call\n            # ensure delayed jobs and messages are honoured for this\n",
  "            begin\n              block.call\n            ensure\n              SP52.emit(job_id, {k: 'te', th: Thread.current.object_id, t: (__current_local_run_time rescue nil)})\n            end\n" \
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
