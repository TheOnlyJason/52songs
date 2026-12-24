# where the hits are and how sharp: python3 onset.py file expected_step_seconds count
import sys, numpy as np
from pitch import load
x,r=load(sys.argv[1]); step=float(sys.argv[2]); n=int(sys.argv[3]); skip=set(int(v) for v in sys.argv[4].split(',')) if len(sys.argv)>4 else set()
e=np.abs(x); w=int(0.002*r); env=np.sqrt(np.convolve(x*x,np.ones(w)/w,'same')); d=[];s=[]
for i in range(n):
    if i in skip: continue
    c=int(i*step*r); a=max(0,c-int(0.04*r)); b=min(len(x),c+int(0.05*r)); seg=env[a:b]; pre=np.median(env[max(0,c-int(0.04*r)):max(1,c-int(0.015*r))]) if i else 0; pk=seg.max(); lo=pre+(pk-pre)*0.1; hi=pre+(pk-pre)*0.9; k=int(np.argmax(seg)); j=k
    while j>0 and seg[j]>hi: j-=1
    m=j
    while m>0 and seg[m]>lo: m-=1
    d.append((a+m-c)/r*1000); s.append((j-m)/r*1000)
print(sys.argv[1],'start against the beat ms: median',round(float(np.median(d)),1),'spread',round(float(np.percentile(np.abs(np.array(d)-np.median(d)),90)),1),'| attack ms median',round(float(np.median(s)),1))
