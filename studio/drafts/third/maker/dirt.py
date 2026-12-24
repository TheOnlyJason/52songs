# share of the energy that is not where the chords' notes and their harmonics are (artefacts of a stretch), in dB; each chord takes a quarter of the 16 beats
import sys, numpy as np
from pitch import load
C=[(57,60,64),(53,57,60),(60,64,67),(55,59,62)]
def dirt(f, total):
    x,r=load(f); q=total/4; out=[]
    for k,c in enumerate(C):
        y=x[int((k*q+0.12)*r):int(((k+1)*q-0.12)*r)]; n=1<<18; Y=np.abs(np.fft.rfft(y*np.hanning(len(y)),n))**2; fr=np.fft.rfftfreq(n,1/r); good=np.zeros(len(fr),bool)
        for m in [*c,*[v+12 for v in c]]:
            for h in (1,2,3): f0=440*2**((m-69)/12)*h; good|=(fr>f0*2**(-0.6/12))&(fr<f0*2**(0.6/12))
        band=(fr>60)&(fr<6000); out.append(10*np.log10(Y[band&~good].sum()/Y[band&good].sum()))
    return [round(float(v),1) for v in out]
for f,t in [('snd/drop-before.wav',9.6),('snd/drop-after.wav',9.6*100/142),('snd/ref-atempo.wav',9.6*100/142)]: print(f, dirt(f,t))
