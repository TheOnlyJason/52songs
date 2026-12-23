import json, os, subprocess, sys, tempfile
import numpy as np
here=os.path.dirname(os.path.abspath(__file__));work=tempfile.mkdtemp()
jobs=[subprocess.Popen(['node',f'{here}/sounds.mjs',seed,part,count,f'{work}/{seed}.json'],stderr=subprocess.DEVNULL) for seed,part,count in (('11','train','500'),('777','train','500'),('5','test','200'))]
if any(j.wait() for j in jobs): sys.exit('sounds.mjs failed')
load=lambda n:json.load(open(f'{work}/{n}.json'))
r=load(11)+load(777);e=load(5)
X=np.array([a[2] for a in r]);Y=np.array([a[3] for a in r],float);E=np.array([a[2] for a in e]);T=np.array([a[3] for a in e]);K=np.array([a[1] for a in e])
k=Y.sum(1)>0;X,Y=X[k],Y[k];m=X.mean(0);d=X.std(0)+1e-3;Z=(X-m)/d;g=np.random.default_rng(1)
def rep(p,T,K):
    P=(p>.5)|((p==p.max(1,keepdims=True))&(p>=.3));o=[]
    for kind in sorted(set(K)):
        s=(K==kind)&(T.sum(1)>0);A=[]
        for j in range(3):
            tp=(P[s,j]&(T[s,j]==1)).sum();A.append(2*tp/(P[s,j].sum()+T[s,j].sum()))
        o.append(f"{kind} n={s.sum()} F kick/snare/hat "+' '.join(f'{a:.3f}' for a in A)+f" all right {(P[s]==(T[s]==1)).all(1).mean():.3f}")
    return ' | '.join(o)
H=12;W=g.normal(0,.2,(H,X.shape[1]+1));V=g.normal(0,.2,(3,H+1));mo=[np.zeros_like(W),np.zeros_like(V)];ve=[np.zeros_like(W),np.zeros_like(V)];A=np.c_[Z,np.ones(len(Z))];t=0
f=lambda A,W,V:(1/(1+np.exp(-np.c_[np.tanh(A@W.T),np.ones(len(A))]@V.T)))
Ae=np.c_[(E-m)/d,np.ones(len(E))]
for ep in range(40):
    for b in np.array_split(g.permutation(len(A)),len(A)//128):
        a=A[b]+np.r_[g.normal(0,.15,A.shape[1]-1),0];h=np.tanh(a@W.T);h1=np.c_[h,np.ones(len(h))];p=1/(1+np.exp(-h1@V.T));q=(p-Y[b])/len(b);gV=q.T@h1+1e-4*V;gW=((q@V[:,:-1])*(1-h*h)).T@a+1e-4*W;t+=1
        for i,(w,gg) in enumerate([(W,gW),(V,gV)]):
            mo[i]=.9*mo[i]+.1*gg;ve[i]=.999*ve[i]+.001*gg*gg;w-=(.004*(1-ep/42))*mo[i]/(1-.9**t)/(np.sqrt(ve[i]/(1-.999**t))+1e-8)
print('train',rep(f(A,W,V),Y,np.array(['x']*len(A))));print('unseen',rep(f(Ae,W,V),T,K))
R=lambda a:[[round(float(v),3) for v in q] for q in a]
open(f'{here}/../../studio/src/split/beats-weights.js','w').write('export const WEIGHTS = '+json.dumps(dict(mean=[round(float(v),3) for v in m],dev=[round(float(v),3) for v in d],hidden=R(W),out=R(V)),separators=(',',':'))+';\n')
