# Gerçekçi yapay takılmalar. Kullanım: sentez.py <tsv> <klasör> <çıktı> <tohum> [en çok]
# Tekrarlar birebir kopya değildir: perdesi, hızı, tınısı ve kesildiği yer her seferinde değişir. Temiz kayıtlara tuzak sesler (soluk, tıkırtı, kısa ara) eklenir.
import sys,json,os
from multiprocessing import Pool
from ortak import *
from hiza import hizala
from scipy.signal import lfilter,butter
HZ=16000
def yum(p,k=120):
    p=p.copy();k=min(k,len(p)//4)
    if k:p[:k]*=np.linspace(0,1,k);p[-k:]*=np.linspace(1,0,k)
    return p
def ornek(p,o):
    n=max(8,int(len(p)/o));return np.interp(np.linspace(0,len(p)-1,n),np.arange(len(p)),p).astype('float32')
def sureyle(p,n):                             # perdeyi bozmadan süreyi n örneğe getir (örtüşen taneler)
    t=640;h=320
    if len(p)<t+200 or n<t:return ornek(p,len(p)/max(8,n))
    c=np.zeros(n+t,'float32');a=np.zeros(n+t,'float32');w=np.hanning(t).astype('float32');son=None
    for i in range(0,n,h):
        m=max(0,min(len(p)-t,int(i/n*(len(p)-t))))
        if son is not None:
            en=-9;b=m
            for d in range(max(0,m-160),min(len(p)-t,m+160)+1,8):
                s=float(np.dot(p[d:d+h],son)/(np.linalg.norm(p[d:d+h])*np.linalg.norm(son)+1e-6))
                if s>en:en=s;b=d
            m=b
        c[i:i+t]+=p[m:m+t]*w;a[i:i+t]+=w;son=p[m+h:m+t] if m+t<=len(p) else p[-h:]
    return (c/np.maximum(a,.1))[:n]
def degis(p,rng):                             # aynı kişinin başka bir söyleyişi gibi
    o=rng.uniform(.9,1.12);s=rng.uniform(.78,1.3);n=max(400,int(len(p)*s))
    y=sureyle(ornek(p,o),n);e=rng.uniform(-.35,.35);y=lfilter([1,e],[1],y).astype('float32')
    f=rng.uniform(.6,1.6);b,a=butter(1,[max(80,300*f)/8000,min(7600,3400*f)/8000],'band');y=y+rng.uniform(-.35,.5)*lfilter(b,a,y).astype('float32')
    z=np.interp(np.arange(len(y)),np.linspace(0,len(y),5),rng.uniform(.65,1.15,5)).astype('float32')
    return y*z*float(rng.uniform(.6,1.1))
def sesli_yeri(p):                            # ses gerçekten nerede başlıyor
    e=np.array([np.sqrt(np.mean(p[i:i+160]**2)) for i in range(0,max(1,len(p)-160),80)]);return int(np.argmax(e>.12*e.max()))*80 if len(e) else 0
def ortam(x,rng):                             # kayda oda sesi, yankı, mikrofon tınısı ekle
    y=x
    if rng.random()<.35:
        rt=rng.uniform(.15,.5);n=int(rt*HZ);h=rng.normal(size=n).astype('float32')*np.exp(-6.9*np.arange(n)/n).astype('float32');h*=rng.uniform(.03,.12);h[0]=1
        y=np.convolve(y,h)[:len(x)].astype('float32')
    if rng.random()<.5:
        a=rng.uniform(.0,.97);g=lfilter([1],[1,-a],rng.normal(size=len(y))).astype('float32');g/=np.std(g)+1e-9
        r=np.sqrt(np.mean(y**2));y=y+g*r*10**(-rng.uniform(14,34)/20)
    if rng.random()<.4:
        b,a=butter(1,rng.uniform(80,220)/8000,'high');y=lfilter(b,a,y).astype('float32')
    return (y*rng.uniform(.3,1)).astype('float32')
def bir(a):
    r,tohum,cik=a;rng=np.random.default_rng([tohum,int(os.path.basename(r['yol'])[:15])])
    x=oku(r['yol']);x=duzle(x);kel=kucuk(r['metin'])
    if len(kel)<6 or len(x)>26*HZ:return None
    k=kucuk(kulakyaz(x));kh=leven(''.join(kel),''.join(k))/len(''.join(kel))
    if kh>.08:return dict(atla=1)
    h,s=hizala(x,r['metin']);ad=os.path.basename(r['yol'])[:-4]
    e=np.array([np.mean(x[i:i+800]**2) for i in range(0,len(x)-800,400)]);i=int(e.argmin())*400;oda=x[i:i+800]
    def sus(n):                               # kaydın kendi oda sesi, birebir döngü değil
        n=max(0,int(n))
        if n<8:return np.zeros(0,'float32')
        q=np.concatenate([(oda[::rng.choice([-1,1])]*rng.choice([-1,1]))[int(rng.integers(0,300)):] for _ in range(n//480+2)])[:n];return q.astype('float32')
    def soluk(n):                             # nefes ya da hışırtı
        g=rng.normal(size=int(n)).astype('float32');b,a=butter(2,[rng.uniform(300,900)/8000,rng.uniform(2500,6500)/8000],'band');g=lfilter(b,a,g);g/=np.std(g)+1e-9
        return (g*np.hanning(len(g))*np.sqrt(np.mean(x**2))*rng.uniform(.03,.22)).astype('float32')
    def tik():
        n=int(rng.uniform(.008,.03)*HZ);g=rng.normal(size=n)*np.exp(-5*np.arange(n)/n);return (g*np.sqrt(np.mean(x**2))*rng.uniform(.3,2)).astype('float32')
    kay=[]
    def tuzak(par,w1):                        # takılma olmayan araya giren sesler
        u=rng.random();n=rng.uniform(.05,.45)*HZ
        if u<.4:par.append(sus(n))
        elif u<.75:par+=[sus(n*.3),soluk(rng.uniform(.12,.4)*HZ),sus(n*.3)]
        else:par+=[sus(n*.5),tik(),sus(n*.5)]
    def yaz(par,olay,ek):
        y=ortam(np.concatenate(par),rng);tp=np.abs(y).max();y=y/tp*.95 if tp>.99 else y
        sf.write(f'{cik}/{ad}_{ek}.wav',y,HZ,subtype='PCM_16');kay.append(dict(wav=f'{ad}_{ek}.wav',metin=r['metin'],ham=r['ham'],olay=olay,sn=len(y)/HZ))
    # 1) temiz + tuzak
    par=[];son=0
    for y in sorted(rng.choice(np.arange(1,len(kel)-1),size=min(int(rng.integers(0,4)),len(kel)-2),replace=False)):
        i=max(son,int((h[y][1]-.015)*HZ));par.append(x[son:i]);son=i;tuzak(par,y)
    par.append(x[son:]);yaz(par,[],'t')
    # 2) takılmalı
    tur=['hece']*5+['yarim']*5+['kelime']*3+['uzat']*3+['ickelime']*2+['dur']*1+['oncekiler']*1
    adet=int(rng.integers(2,4+len(kel)//8));yer=sorted(rng.choice(np.arange(1,len(kel)-1),size=min(adet,(len(kel)-2)//2),replace=False));yer=[y for j,y in enumerate(yer) if j==0 or y-yer[j-1]>1]
    par=[];son=0;olay=[]
    for y in yer:
        w,t0,t1=h[y];i=max(son,int((t0-.02)*HZ));j=max(i+800,int((t1+.01)*HZ));ks=x[i:j]
        if len(ks)<1000:continue
        b0=min(sesli_yeri(ks),len(ks)//3);tu=str(rng.choice(tur));par.append(x[son:i]);son=i
        if rng.random()<.12:tuzak(par,y)      # takılmadan hemen önce soluk da olabilir
        T0=sum(map(len,par))/HZ;ara=lambda a,b:sus(rng.uniform(a,b)*HZ if rng.random()>.12 else 0)
        if tu=='dur':par.append(sus(rng.uniform(1.1,2.6)*HZ))
        elif tu=='ickelime':o=b0+int((len(ks)-b0)*rng.uniform(.25,.7));par+=[yum(ks[:o],80),sus(rng.uniform(.36,1.6)*HZ)];son=i+o
        elif tu=='hece':
            L=rng.uniform(.06,.24)*HZ
            for _ in range(int(rng.choice([1,1,2,2,3,4]))):
                o=min(len(ks),b0+int(L*rng.uniform(.75,1.25)));par+=[yum(degis(ks[:o],rng),100),ara(.02,.3)]
        elif tu=='kelime':
            for _ in range(int(rng.choice([1,1,2]))):par+=[yum(degis(ks,rng)),ara(.02,.5)]
        elif tu=='yarim':
            o=b0+int((len(ks)-b0)*rng.uniform(.35,.8));par+=[yum(degis(ks[:o],rng),int(rng.uniform(60,500))),ara(.03,.8)]
        elif tu=='oncekiler':                  # birkaç kelime geriden baştan alma
            g=max(0,y-int(rng.integers(1,3)));a0=int((h[g][1]-.02)*HZ);a1=int((h[y-1][2]+.01)*HZ)
            if a1-a0<1500:par+=[yum(degis(ks,rng)),ara(.05,.5)]
            else:par+=[ara(.05,.5),yum(degis(x[max(0,a0):a1],rng))]
        else:
            u=w[0] in 'pçtkbcdg';b=i+b0+int((.05 if u else .01)*HZ);e_=min(j-200,b+int(rng.uniform(.06,.13)*HZ))
            if e_-b<500:par.append(sus(1.2*HZ));tu='dur'
            else:
                n=int(rng.uniform(.3,1.4)*HZ);q=sureyle(x[b:e_],(e_-b)+n);q=q*(1+.12*np.sin(2*np.pi*rng.uniform(2,6)*np.arange(len(q))/HZ+rng.uniform(0,6))*rng.random()).astype('float32');par+=[x[i:b],q];son=e_
        olay.append(dict(tur=tu,kel=int(y),w=w,t0=round(T0,2),t1=round(sum(map(len,par))/HZ,2)))
    par.append(x[son:]);yaz(par,olay,'y');return kay
if __name__=='__main__':
    tsv,kls,cik,tohum=sys.argv[1:5];enc=int(sys.argv[5]) if len(sys.argv)>5 else 10**9;os.makedirs(cik,exist_ok=True);f=[]
    for l in open(tsv,encoding='utf8'):
        c=l.rstrip('\n').split('\t');y=f'{kls}/{c[1]}'
        if os.path.exists(y):f.append(dict(yol=y,ham=c[2],metin=c[3]))
    np.random.default_rng(int(tohum)).shuffle(f);f=f[:enc]
    with Pool(4) as p:r=p.map(bir,[(a,int(tohum),cik) for a in f],chunksize=8)
    t=[k for a in r if isinstance(a,list) for k in a];json.dump(t,open(cik+'/liste.json','w'),ensure_ascii=False)
    import collections;print(len(f),'kayıt; kullanılan',len(t)//2,'; tutmayan',sum(isinstance(a,dict) for a in r),collections.Counter(o['tur'] for k in t for o in k['olay']),round(sum(k['sn'] for k in t)/60),'dk')
