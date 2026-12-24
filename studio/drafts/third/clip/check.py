# every clip: what kind of file, does it decode, does it close, is the picture in time with the sound
import subprocess, json, numpy as np, sys, os
D='/tmp/claude-0/s/704629355729/scratchpad/third/clip/out/'
for f in sys.argv[1:]:
    j=json.loads(subprocess.run(['ffprobe','-v','error','-show_streams','-show_format','-of','json',D+f],capture_output=True,text=True).stdout); v,a=[next(s for s in j['streams'] if s['codec_type']==k) for k in ('video','audio')]
    bad=subprocess.run(['ffmpeg','-v','error','-i',D+f,'-f','null','-'],capture_output=True,text=True).stderr.strip()
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',D+f,'-ac','2','-ar','44100','-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2); m=x.mean(1); n=round(float(v['duration'])*44100); y=m[:n]
    jump=abs(y[0]-y[-1]); steps=np.abs(np.diff(y)); rms=lambda s: 20*np.log10(np.sqrt(np.mean(s**2))+1e-9)
    loud=subprocess.run(['ffmpeg','-hide_banner','-i',D+f,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; I=[l for l in loud.splitlines() if 'I:' in l][-1].split()[1]; P=[l for l in loud.splitlines() if 'Peak:' in l][-1].split()[1]
    print(f"{f:22} {v['codec_name']} {v['profile']} {v['width']}x{v['height']} {v['avg_frame_rate']} {v['pix_fmt']}/{v.get('color_range')} {float(v['duration']):.2f}s | {a['codec_name']} {a['sample_rate']} {float(a['duration']):.3f}s | {os.path.getsize(D+f)/1e6:.1f} MB | errors: {bad[:60] or 'none'} | {I} LUFS, peak {P} dB")
    print(f"{'':22} seam: jump {jump:.4f}, largest step inside {steps.max():.3f}, 99.9 % of steps under {np.quantile(steps,.999):.3f}; level 50 ms before {rms(y[-2205:]):.1f} dB, after {rms(y[:2205]):.1f} dB")
