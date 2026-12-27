# Yapay konuşmacılarla kitap metni: tekrarlar kopya değil, her seferinde yeniden söylenir. ttsuret.py <çıktı> <tohum> <adet> <sesler>
import sys,json,os,glob,re
import warnings;warnings.filterwarnings('ignore')
from multiprocessing import Pool
sys.path.insert(0,'.')
from sentez import *
import librosa
V={}
def ses(m):
    if m not in V:
        from piper import PiperVoice
        V[m]=PiperVoice.load(K+f'/tts/{m}/tr_TR-{m}-medium.onnx')
    return V[m]
def soyle(m,t,rng,hiz):
    from piper import SynthesisConfig
    v=ses(m);p=[c.audio_float_array for c in v.synthesize(t,SynthesisConfig(length_scale=float(hiz),noise_scale=float(rng.uniform(.5,.8)),noise_w_scale=float(rng.uniform(.6,1.1))))]
    x=np.concatenate(p) if p else np.zeros(2000,'float32');return librosa.resample(x,orig_sr=v.config.sample_rate,target_sr=HZ).astype('float32')
def kirp(x,once=.02,sonra=.03):                # baştaki/sondaki sessizliği at
    e=np.array([np.sqrt(np.mean(x[i:i+160]**2)) for i in range(0,max(1,len(x)-160),80)]);
    if not len(e):return x
    k=np.where(e>.05*e.max())[0];return x[max(0,k[0]*80-int(once*HZ)):min(len(x),k[-1]*80+160+int(sonra*HZ))]
UN='aeıioöuü'
def hece(w):                                   # kelimenin ilk hecesinden başlayan parça
    m=re.match(r'[^aeıioöuü]*[aeıioöuü]',w);return m.group(0) if m else w[:2]
def bir2(a):
    n,c,m,tohum,cik,takil=a;rng=np.random.default_rng([tohum,n]);kel=c.split(' ');hz=rng.uniform(.8,1.35)
    oda=(rng.normal(size=8000)*10**(-rng.uniform(52,66)/20)).astype('float32')
    sus=lambda s:np.resize(oda[int(rng.integers(0,900)):],max(0,int(s*HZ))).astype('float32')
    W=len(kel);k=int(rng.integers(2,3+W//8));yer=sorted(rng.choice(np.arange(1,W-1),size=min(k,(W-2)//3),replace=False));yer=[y for i,y in enumerate(yer) if i==0 or y-yer[i-1]>2]
    par=[sus(.3)];son=0;olay=[]
    for y in yer:
        par.append(kirp(soyle(m,' '.join(kel[son:y]),rng,hz)));son=y;w=re.sub(r'[^a-zçğıöşü]','',kel[y].replace('İ','i').replace('I','ı').lower())
        T0=sum(map(len,par))/HZ
        if not takil or len(w)<2:par.append(sus(rng.uniform(.02,.4)));continue
        tu=str(rng.choice(['hece','hece','yarim','kelime','uzat','oncekiler']));par.append(sus(rng.uniform(.02,.25)))
        if tu=='hece':
            for _ in range(int(rng.choice([1,2,2,3]))):
                q=kirp(soyle(m,hece(w),rng,hz*rng.uniform(.5,.95)),.01,.01);q=q[:int(rng.uniform(.09,.26)*HZ)] if rng.random()<.7 else q;par+=[yum(q,160),sus(rng.uniform(.03,.3))]
        elif tu=='yarim':
            q=kirp(soyle(m,kel[y],rng,hz*rng.uniform(.8,1.1)),.01,.01);par+=[yum(q[:int(len(q)*rng.uniform(.35,.75))],int(rng.uniform(80,600))),sus(rng.uniform(.05,.7))]
        elif tu=='kelime':
            for _ in range(int(rng.choice([1,1,2]))):par+=[kirp(soyle(m,w,rng,hz*rng.uniform(.8,1.1))),sus(rng.uniform(.04,.5))]
        elif tu=='oncekiler':par+=[kirp(soyle(m,' '.join(kel[max(0,y-2):y]),rng,hz)),sus(rng.uniform(.05,.4))]
        else:
            i=w.find(next((c for c in w if c in UN+'smnrlşfzvj'),w[0]));q=kirp(soyle(m,kel[y],rng,hz),.01,.01);b=int(.05*HZ) if i else int(.02*HZ);u=q[b:b+int(.08*HZ)]
            if len(u)<800:continue
            par+=[q[:b],sureyle(u,len(u)+int(rng.uniform(.3,1.2)*HZ)),q[b+len(u):]];son=y+1
        olay.append(dict(tur=tu,kel=int(y),w=w,t0=round(T0,2),t1=round(sum(map(len,par))/HZ,2) if tu!='uzat' else round((sum(map(len,par))-len(q)+b+len(u))/HZ,2)))
    if son<W:par.append(kirp(soyle(m,' '.join(kel[son:]),rng,hz)))
    par.append(sus(.3));z=ortam(np.concatenate(par),rng);z=z/max(1,np.abs(z).max()*1.02);ad=f'{m}_{n}_{int(takil)}.wav';sf.write(f'{cik}/{ad}',z,HZ,subtype='PCM_16')
    return dict(wav=ad,metin=c,ham=c,olay=olay,sn=len(z)/HZ)
if __name__=='__main__':
    cik,tohum,adet,sesler=sys.argv[1:5];os.makedirs(cik,exist_ok=True);rng=np.random.default_rng(int(tohum));C=[]
    for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/kitaplar/*.json'))):
        for b in json.load(open(f))['bolumler']:
            for p in b['p']:
                for c in re.split(r'(?<=[.!?…])\s+',p):
                    c=re.sub(r'[—–“”"()«»]','',c).strip();c=re.sub(r'\s+',' ',c)
                    if 9<=len(c.split(' '))<=30 and not re.search(r'\d',c):C.append(c)
    rng.shuffle(C);S=sesler.split(',');adet=int(adet)
    is_=[(i,C[i%len(C)],S[i%len(S)],int(tohum),cik,i%3!=0) for i in range(adet)]
    with Pool(4) as p:r=p.map(bir2,is_,chunksize=4)
    json.dump(r,open(cik+'/liste.json','w'),ensure_ascii=False);import collections;print(len(C),'cümle',len(r),'kayıt',collections.Counter(o['tur'] for k in r for o in k['olay']),round(sum(k['sn'] for k in r)/60),'dk')
