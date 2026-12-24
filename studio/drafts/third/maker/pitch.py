# chroma and strongest partials of a wav, per stretch: python3 pitch.py file.wav [seconds per stretch]
import sys, wave, numpy as np
def load(f):
    w=wave.open(f); n=w.getnframes(); b=w.getsampwidth(); d=w.readframes(n); a=np.frombuffer(d,dtype='<i2').astype(float)/32768 if b==2 else None
    return a.reshape(-1,w.getnchannels()).mean(1), w.getframerate()
N='C C# D Eb E F F# G Ab A Bb B'.split()
if __name__=='__main__':
    x,r=load(sys.argv[1]); s=float(sys.argv[2]) if len(sys.argv)>2 else 2.4
    print(sys.argv[1],'seconds',round(len(x)/r,2),'peak',round(abs(x).max(),3))
    for k in range(int(len(x)/r/s)):
        y=x[int(k*s*r):int((k+1)*s*r)]; Y=np.abs(np.fft.rfft(y*np.hanning(len(y)),1<<18)); f=np.fft.rfftfreq(1<<18,1/r)
        best=[]; Z=Y.copy(); Z[f<60]=0; Z[f>1200]=0
        for _ in range(6):
            i=Z.argmax(); 
            if Z[i]<Y.max()*0.05: break
            m=69+12*np.log2(f[i]/440); best.append(f"{N[round(m)%12]}{round(m)//12-1}{(m-round(m))*100:+.0f}c"); Z[(f>f[i]*0.97)&(f<f[i]*1.03)]=0
        print(' ',round(k*s,1),best)
