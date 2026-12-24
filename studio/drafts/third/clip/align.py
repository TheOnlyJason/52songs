# Can the studio line up a film that somebody made with a phone while the hook was playing in the room? The hook as a phone hears it (small loudspeaker, room, noise, somebody singing over it), begun at an unknown moment; found again by the onsets in bands
import numpy as np, subprocess
D='/tmp/claude-0/s/704629355729/scratchpad/third/clip/out/'
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',D+f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
rng=np.random.default_rng(5); R=16000
def biquad_hp(x,f):
    from math import pi,sin,cos
    for q in (0.541,1.307):
        w=2*pi*f/R; a=sin(w)/2/q; c=cos(w); n=1+a; b0=(1+c)/2/n; b1=-(1+c)/n; a1=-2*c/n; a2=(1-a)/n; y=np.zeros_like(x); p1=p2=q1=q2=0.0
        for i,v in enumerate(x): o=b0*v+b1*p1+b0*p2-a1*q1-a2*q2; p2,p1=p1,v; q2,q1=q1,o; y[i]=o
        x=y
    return x
def room(x):
    n=int(.35*R); ir=np.exp(-np.arange(n)/(.09*R))*rng.standard_normal(n)*.18; ir[0]=1; L=len(x)+n; F=1<<int(np.ceil(np.log2(L))); return np.fft.irfft(np.fft.rfft(x,F)*np.fft.rfft(ir,F),F)[:len(x)]
def onsets(x,hop=80):
    n=512; w=np.hanning(n); m=(len(x)-n)//hop; S=np.abs(np.fft.rfft(np.stack([x[i*hop:i*hop+n]*w for i in range(m)]),axis=1)); edges=[8,16,28,48,80,130,200,256]; B=np.log(np.stack([S[:,a:b].sum(1) for a,b in zip(edges,edges[1:])],1)+1e-3); d=np.maximum(np.diff(B,axis=0),0); return d-d.mean(0)
def find(clean,film,hop=80):
    a,b=onsets(clean),onsets(film); L=len(a)+len(b); F=1<<int(np.ceil(np.log2(L))); c=np.zeros(F)
    for k in range(a.shape[1]): c+=np.fft.irfft(np.fft.rfft(b[:,k],F)*np.conj(np.fft.rfft(a[:,k],F)),F)
    k=int(np.argmax(c)); s=np.sort(c)[::-1]; k2=k if k<F/2 else k-F; far=np.ones(F,bool); far[(np.arange(-40,41)+k)%F]=False; return k2*hop/R, c[k]/c[far].max()
for f in ('proof-w01-10s.mp4','week12-sing.mp4','week01-built.mp4'):
    x=load(f); err=[]; sure=[]
    for trial in range(4):
        off=rng.uniform(.4,3.5); a=int(off*R); y=biquad_hp(room(x),350); y=y/np.std(y); voice=np.zeros(len(y)); t=np.arange(len(y))/R
        for k in range(int(len(y)/R/.45)): s=int(k*.45*R); e=min(s+int(.4*R),len(y)); fr=rng.choice([220,247,262,294,330,392]); voice[s:e]=sum(np.sin(2*np.pi*fr*h*t[s:e])/h for h in range(1,7))*np.hanning(e-s)
        voice=voice/np.std(voice); film=np.concatenate([np.zeros(a),y+voice*1.0,np.zeros(R)]); film=film+rng.standard_normal(len(film))*.35; g,c=find(x,film); err.append((g-a/R)*1000); sure.append(c)
    print(f, 'error ms', [round(e,1) for e in err], 'peak over the next best', [round(s,2) for s in sure])
