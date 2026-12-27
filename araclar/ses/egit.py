# Aralıklara takılma olasılığı veren ağaç topluluğunu eğitir ve karşılaştırır: egit.py <eğitim kümeleri> <ölçüm kümeleri> [çıktı.json]
import sys;from oku import *
from sklearn.ensemble import HistGradientBoostingClassifier as G
def hazirla(vs):
    X=[];y=[];w=[];g=[]
    for i,v in enumerate(vs):
        x,m=al(v);c=m[:,2];k=(c==0)|(c==1);X.append(x[k]);y.append(c[k]);w.append(np.where(c[k]==1,1,1));g.append(m[k,0]+i*10**6)
    return np.concatenate(X),np.concatenate(y),np.concatenate(w).astype(float),np.concatenate(g)
def egit(vs,agac=260,yaprak=20,lr=.07,**k):
    X,y,w,g=hazirla(vs);m=G(max_iter=agac,max_leaf_nodes=yaprak,learning_rate=lr,min_samples_leaf=30,l2_regularization=2,max_features=.4,random_state=1,early_stopping=False,**k);m.fit(X,y,sample_weight=w);return m
def kaydet(m,yol):
    # düğümler öncelik sırasıyla (sol dal hemen sonra): ipucu no, sağ dala uzaklık, eşik/yaprak değeri
    import base64;I=[];S=[];D_=[];B=[]
    for (t,) in m._predictors:
        n=t.nodes;bas=len(I)
        def yaz(i):
            d=n[i];k=len(I)
            if d['is_leaf']:I.append(255);S.append(0);D_.append(float(d['value']));return
            I.append(int(d['feature_idx']));S.append(0);D_.append(float(np.nextafter(np.float32(d['num_threshold']),np.float32(np.inf))) if np.float32(d['num_threshold'])<d['num_threshold'] and False else float(np.float32(d['num_threshold'])))
            yaz(d['left']);S[k]=len(I)-k;yaz(d['right'])
        yaz(0);B.append(len(I)-bas)
    e=lambda a,t:base64.b64encode(np.array(a,dtype=t).tobytes()).decode()
    json.dump(dict(bas=round(float(np.ravel(m._baseline_prediction)[0]),5),boy=B,ipucu=e(I,'uint8'),sag=e(S,'uint8'),deger=e(D_,'<f4')),open(yol,'w'))
def olay_olc(m,v,esikler):
    """olay başına en yüksek olasılık ve olay dışı yüksek aralıklar"""
    x,M=al(v);p=m.predict_proba(x)[:,1];liste=json.load(open(K+v+'/liste.json'));ol={}
    for i in range(len(M)):
        c=M[i,2]
        if M[i,3]>=0 and c!=-3:q=(int(M[i,0]),int(M[i,3]));ol[q]=max(ol.get(q,0),p[i])
    T=[];
    for n,k in enumerate(liste):
        for j,o in enumerate(k['olay']):
            if o['tur'] not in('atla','farkli','dur'):T.append((o['tur'],ol.get((n,j),0)))
    dk=sum(k['sn'] for k in liste)/60;f=(M[:,2]==0)
    # yan yana yanlışlar tek sayılır
    idx=np.where(f)[0];r=[]
    for e in esikler:
        h=idx[p[idx]>e];n=0;son=(-1,-9)
        for i in h:
            if not(M[i,0]==son[0] and M[i,5]-son[1]<40):n+=1
            son=(M[i,0],M[i,6])
        a=np.array([q>e for _,q in T]);r.append((e,a.mean()*100,n/dk))
    tur={}
    for t,q in T:tur.setdefault(t,[]).append(q)
    return r,tur,len(T)
if __name__=='__main__':
    m=egit(sys.argv[1].split(','))
    if len(sys.argv)>3:kaydet(m,sys.argv[3])
    for v in sys.argv[2].split(','):
        r,tur,n=olay_olc(m,v,[.1,.2,.3,.4,.5,.6,.7,.8,.9]);print(v,n,'olay |',' '.join(f'{e}:%{a:.0f}/{b:.2f}' for e,a,b in r));print('   >.5:',{t:round(100*np.mean(np.array(q)>.5)) for t,q in tur.items()})
