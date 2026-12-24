# how near a stretched loop comes to the same music played at that tempo: log-mel distance (dB), and how sharp and how punctual its hits are
import sys; sys.path.insert(0,'/tmp/claude-0/s/704629355729/scratchpad/third/record/py')
import numpy as np, subprocess, wave, os, sys, scipy.signal as sg
D='/tmp/claude-0/s/704629355729/scratchpad/third/judge-builder/snd/'; PV='/tmp/claude-0/s/704629355729/scratchpad/third/maker/pv.mjs'
def rd(f):
    w=wave.open(f); x=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32768; return x.reshape(-1,w.getnchannels()).mean(1), w.getframerate()
def mel(x,sr,n=2048,h=441):
    f,t,S=sg.stft(x,sr,nperseg=n,noverlap=n-h,window='hann'); P=np.abs(S)**2; edges=700*(10**(np.linspace(2595*np.log10(1+60/700),2595*np.log10(1+14000/700),42)/2595)-1); M=np.zeros((40,P.shape[1]))
    for i in range(40):
        a,b,c=edges[i:i+3]; w=np.clip(np.minimum((f-a)/(b-a),(c-f)/(c-b)),0,None); M[i]=w@P
    return 10*np.log10(M+1e-9)
def dist(a,b): n=min(a.shape[1],b.shape[1]); a,b=a[:,:n],b[:,:n]; top=max(a.max(),b.max()); a=np.maximum(a,top-55); b=np.maximum(b,top-55); d=b.mean()-a.mean(); return np.sqrt(np.mean((a+d-b)**2))
def flux(x,sr):
    f,t,S=sg.stft(x,sr,nperseg=512,noverlap=512-88,window='hann'); L=np.log1p(np.abs(S)*200); return np.maximum(np.diff(L,axis=1),0).sum(0)
def lag(a,b):
    n=min(len(a),len(b)); a,b=a[:n]-a[:n].mean(),b[:n]-b[:n].mean(); c=np.correlate(a,b,'full'); m=len(c)//2; w=c[m-30:m+31]; k=int(np.argmax(w)); return (k-30)*88/44100*1000, w.max()/np.sqrt((a*a).sum()*(b*b).sum())
rows={}
for s in ['pop','lofi','trap','house','rnb','folk']:
    b0=float(open(D+f'{s}-1.bpm').read())
    for by in ['1.25','0.8']:
        b1=float(open(D+f'{s}-{by}.bpm').read()); k=b1/b0
        for kind in ['melodic','full','drums']:
            src=D+f'{s}-{kind}-1.wav'; ref,sr=rd(D+f'{s}-{kind}-{by}.wav'); out={}
            subprocess.run(['node',PV,src,D+'o-pv.wav',str(k),'0'],capture_output=True)
            x,_=rd(src); fl=flux(x,sr); pk,_=sg.find_peaks(fl,height=np.percentile(fl,97),distance=20); hits=','.join(f'{(i*88)/sr:.4f}' for i in pk); subprocess.run(['node',PV,src,D+'o-pvh.wav',str(k),'0'],env={**os.environ,'HITS':hits},capture_output=True)
            subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-af',f'atempo={k}',D+'o-at.wav']); subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-af',f'rubberband=tempo={k}',D+'o-rb.wav'])
            R=mel(ref,sr); fr=flux(ref,sr)
            for n,f in [('pv','o-pv'),('pv+hits','o-pvh'),('atempo','o-at'),('rubberband','o-rb')]:
                y,_=rd(D+f+'.wav'); l,c=lag(flux(y,sr),fr); rows.setdefault((kind,n),[]).append((dist(mel(y,sr),R),abs(l),c))
for (kind,n),l in sorted(rows.items()): a=np.array(l); print(f'{kind:8s} {n:11s} distance {a[:,0].mean():5.2f} dB   hits beside {np.median(a[:,1]):4.1f} ms (most {a[:,1].max():4.1f})   likeness of the hits {a[:,2].mean():.2f}')
