# independent look at the A/B pairs of the record view: sides share, side/mid by band, phone loudness (300 Hz-10 kHz, one speaker), loudness
import subprocess, sys, numpy as np, re
D='/tmp/claude-0/s/704629355729/scratchpad/third/record/listen/'
def load(f, af=None):
    c=['ffmpeg','-v','error','-i',f]+(['-af',af] if af else [])+['-f','f32le','-ac','2','-ar','44100','-']
    a=np.frombuffer(subprocess.run(c,capture_output=True).stdout,dtype='<f4').reshape(-1,2); return a
def lufs(f, af=''):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af',(af+',' if af else '')+'ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',o)[-1])
for s in ['pop','trap','boombap','folk','rnb']:
    for v in 'AB':
        f=f'{D}{s}-{v}.mp3'; x=load(f); n=len(x); half=x[n//2:]; m=(half[:,0]+half[:,1])/2; d=(half[:,0]-half[:,1])/2
        side=100*(d**2).sum()/((d**2).sum()+(m**2).sum()); M=np.abs(np.fft.rfft(m))**2; S=np.abs(np.fft.rfft(d))**2; fr=np.fft.rfftfreq(len(m),1/44100)
        b=lambda lo,hi: 10*np.log10(S[(fr>=lo)&(fr<hi)].sum()/M[(fr>=lo)&(fr<hi)].sum())
        print(f'{s:8}{v} sec {n/44100:5.1f} LUFS {lufs(f):6.1f} sides in the hook {side:5.1f} %  side/mid 250-8k {b(250,8000):6.1f} dB  below 120 {b(20,120):6.1f} dB  8-16k {b(8000,16000):6.1f}')
