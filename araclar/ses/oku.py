import json,numpy as np,glob,re
K=__import__('os').environ['SES_KLASOR']+'/veri/';D=48
AD="icinde durak soluk oCop xCop n xBas boy dKel dBas sure sureF konF konO sus susBas dur durBas parca ada adaSes kuyruk harf kom1 kom2 kanit kanitBas kutle enGuc cesit eO eX kisa kisaO kisaU uzun uzunO uzunU bas basO basU guc fark degisim sesli ayni patla kural".split()
def al(v):
    X=[];M=[]
    for f in sorted(glob.glob(K+v+'/oz*.bin')):
        X.append(np.fromfile(f,'float32').reshape(-1,D));M.append(np.array(json.load(open(f[:-3]+'json')),dtype=float).reshape(-1,8))
    return np.concatenate(X),np.concatenate(M)
