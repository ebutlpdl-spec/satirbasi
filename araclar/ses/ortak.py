import json,csv,numpy as np,soundfile as sf,onnxruntime as ort,os
K=os.environ['SES_KLASOR']
vocab=json.load(open(K+'/m/align_vocab.json'));ters={v:k for k,v in vocab.items()}
o=ort.SessionOptions();o.intra_op_num_threads=1
_s=None
def align():
    global _s
    if _s is None:_s=ort.InferenceSession(K+'/m/align.onnx',o)
    return _s
def logp(x):
    L=align().run(None,{align().get_inputs()[0].name:x[None].astype('float32')})[0][0]
    L=L-L.max(-1,keepdims=True);return L-np.log(np.exp(L).sum(-1,keepdims=True))
def acgoz(lp):
    a=lp.argmax(-1);s=[];p=-1
    for t in a:
        if t!=p and t!=0:s.append(ters[t])
        p=t
    return ''.join(s)
def fleurs():
    r=[]
    for l in open(K+'/veri/dev.tsv',encoding='utf8'):
        c=l.rstrip('\n').split('\t');y=K+'/veri/dev/'+c[1]
        if os.path.exists(y):r.append(dict(id=c[0],yol=y,ham=c[2],metin=c[3],cins=c[6]))
    return r
def oku(y):
    x,sr=sf.read(y,dtype='float32');assert sr==16000;return x
TR='abcçdefgğhıijklmnoöprsştuüvyz'
IDX=[0,4]+[vocab[c] for c in TR]            # 0: boş, 1: kelime arası, 2..: harfler
def duzle(x):                                # ses düzeyini eşitle: konuşulan kısım -23 dB civarı
    e=np.sqrt(np.mean(x[:len(x)//320*320].reshape(-1,320)**2,1)+1e-12)
    k=np.sqrt(np.mean(e[e>=np.quantile(e,.6)]**2));return np.clip(x*(0.07/k),-1,1).astype('float32')
def logtr(x):
    L=align().run(None,{'input_values':x[None]})[0][0][:,IDX]
    L=L-L.max(-1,keepdims=True);return L-np.log(np.exp(L).sum(-1,keepdims=True))
def acTr(lp):
    s=[];p=-1
    for t in lp.argmax(-1):
        if t!=p and t:s.append('| '[1] if t==1 else TR[t-2])
        p=t
    return ''.join(s)
import librosa
_k=None
_mel=librosa.filters.mel(sr=16000,n_fft=512,n_mels=80,fmin=0,fmax=8000,norm='slaney').astype('float32')
ktok=[l.rsplit(' ',1)[0] for l in open(K+'/m/kulak_tokens.txt',encoding='utf8').read().split('\n') if l]
def kulak_oz(x):
    x=np.concatenate([x[:1],x[1:]-.97*x[:-1]])
    S=np.abs(librosa.stft(x,n_fft=512,hop_length=160,win_length=400,window='hann',center=True,pad_mode='constant'))**2
    m=np.log(_mel@S+2**-24)[:,:len(x)//160]
    return ((m-m.mean(1,keepdims=True))/(m.std(1,ddof=1,keepdims=True)+1e-5)).astype('float32')
def kulak(x):
    global _k
    if _k is None:_k=ort.InferenceSession(K+'/m/kulak.onnx',o)
    m=kulak_oz(x)[None];i=[a.name for a in _k.get_inputs()]
    return _k.run(None,{i[0]:m,i[1]:np.array([m.shape[2]],dtype='int64')})[0][0]
def kulakyaz(x):
    a=kulak(x).argmax(-1);b=len(ktok)-1;s=[];p=-1
    for t in a:
        if t!=p and t!=b:s.append(ktok[t])
        p=t
    return ''.join(s).replace('▁',' ').strip()
def kucuk(s):
    import re
    s=s.replace('İ','i').replace('I','ı').lower().replace('i̇','i').replace('â','a').replace('î','i').replace('û','u')
    return re.sub(r"[^a-zçğıöşü ]",' ',s.replace("'",'').replace('’','')).split()
def leven(a,b):
    d=list(range(len(b)+1))
    for i,x in enumerate(a):
        p=d[:];d[0]=i+1
        for j,y in enumerate(b):d[j+1]=min(p[j+1]+1,d[j]+1,p[j]+(x!=y))
    return d[-1]
