# align-20m ile zorunlu hizalama: kelime başı/sonu (sn). Deneme verisi üretmek için bağımsız cetvel.
from ortak import *
def hizala(x,metin):
    lp=logtr(duzle(x));k=kucuk(metin);d=[1];sah=[-1]
    for w,s in enumerate(k):
        for c in s.replace('w','v').replace('q','k').replace('x','k'):d.append(2+TR.index(c));sah.append(w)
        d.append(1);sah.append(-1)
    S=[0]
    for t in d:S+=[t,0]
    T=len(lp);N=len(S);V=np.full(N,-1e9);V[0]=lp[0,0];V[1]=lp[0,S[1]];B=np.zeros((T,N),'int8');E=lp[:,S]
    ar=np.arange(N)
    izin=np.array([i>=2 and S[i]!=0 and S[i]!=S[i-2] for i in range(N)])
    for t in range(1,T):
        a=V;b=np.r_[-1e9,V[:-1]];c=np.r_[-1e9,-1e9,V[:-2]].copy();c[~izin]=-1e9
        M=np.stack([a,b,c]);j=M.argmax(0);B[t]=j;V=M[j,ar]+E[t]
    n=N-1 if V[-1]>V[-2] else N-2;y=np.zeros(T,int);skor=V[n]/T
    for t in range(T-1,-1,-1):y[t]=n;n-=int(B[t,n])
    r=[]
    for w in range(len(k)):
        f=[t for t in range(T) if y[t]%2==1 and sah[(y[t]-1)//2]==w]
        r.append((k[w],f[0]*.02,(f[-1]+1)*.02+.01))
    return r,skor
