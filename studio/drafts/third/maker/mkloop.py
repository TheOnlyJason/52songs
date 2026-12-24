# a drum loop (2 bars, 100 BPM) and a chord loop (4 bars, 100 BPM, A minor) of my own, as wav
import numpy as np, subprocess, struct, wave, os
R=44100; S='/usr/share/sonic-pi/samples/'
def load(n):
    raw=subprocess.run(['ffmpeg','-v','error','-i',S+n+'.flac','-f','f32le','-ac','1','-ar',str(R),'-'],capture_output=True).stdout
    return np.frombuffer(raw,dtype='<f4')
def save(name,x):
    x=np.clip(x/max(1e-9,np.abs(x).max())*0.8,-1,1); w=wave.open(name,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
q=60/100
n=int(8*q*R); x=np.zeros(n+R)
def put(s,b,a):
    i=int(b*q*R); s=s[:len(x)-i]; x[i:i+len(s)]+=s*a
k=load('bd_haus'); sn=load('sn_dub'); h=load('drum_cymbal_closed')
for bar in (0,4):
    for b in (0,2.5): put(k,bar+b,1.0)
    for b in (1,3): put(sn,bar+b,0.8)
    for i in range(8): put(h,bar+i/2,0.35)
put(k,7.75,0.7)
save('snd/zork drum loop.wav',x[:n])
n=int(16*q*R); y=np.zeros(n)
def note(m,b,l,a):
    f=440*2**((m-69)/12); i=int(b*q*R); L=int(l*q*R); t=np.arange(min(L,n-i))/R; e=np.minimum(1,t/0.01)*np.exp(-t*1.2)*np.minimum(1,(len(t)-np.arange(len(t)))/(0.02*R)); y[i:i+len(t)]+=a*e*(np.sin(2*np.pi*f*t)+0.4*np.sin(4*np.pi*f*t)+0.2*np.sin(6*np.pi*f*t))
for i,c in enumerate([(57,60,64),(53,57,60),(60,64,67),(55,59,62)]):
    for m in c: note(m,i*4,3.9,0.3)
    for j,m in enumerate([c[0]+12,c[1]+12,c[2]+12,c[1]+12]): note(m,i*4+j,0.9,0.35)
save('snd/zork chords.wav',y)
print(os.listdir('snd'))
