// Uzun oturum: 14 kayıt art arda, metin tek parça; gürültü ve oda yankısı eklenebilir; ortadan paragraf atlanabilir.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { serialize } from 'node:v8'
import { Akis } from '../../src/ses/akis.ts'
import { hizala } from '../../src/ses/hizala.ts'
import { akustik, takilmaBul, metinHazirla } from '../../src/ses/takilma.ts'
import { s } from './puan.mjs'
const K=process.env.SES_KLASOR + '/';const ort=createRequire(K+'dugum/')('onnxruntime-node')
const [,,V,tur,kac,parca]=process.argv;const [pi,pn]=(parca??'0/1').split('/').map(Number)
const wav=(y)=>{const b=readFileSync(y);const i=b.indexOf('data')+8;const q=new Int16Array(b.buffer.slice(b.byteOffset+i));return Float32Array.from(q,v=>v/32768)}
let T0=1;const rnd=()=>{T0=(T0*16807)%2147483647;return T0/2147483647}
const ham=JSON.parse(readFileSync(K+'veri/'+V+'/liste.json'));const cins=Object.fromEntries(readFileSync(K+'veri/'+(V=='s_dev'||V=='n_dev'?'dev':V=='n_tr'?'train':'test')+'.tsv','utf8').split('\n').filter(Boolean).map(r=>{const c=r.split('\t');return[c[1].slice(0,-4),c[6]]}))
// her cümleden bir okuyuş, cinsiyete göre gruplu; bir temiz bir takılmalı
const l=[];for(const c of ['FEMALE','MALE']){const gor=new Set();let z=0;for(const k of ham){const ad=k.wav.slice(0,-6);if(cins[ad]!==c||gor.has(k.ham)||(k.olay.length>0)!==(z%2==1))continue;gor.add(k.ham);l.push(k);z++}while(l.length%14)l.pop()}
const N=14
const oturum=await ort.InferenceSession.create(K+'m/kulak.onnx',{intraOpNumThreads:1})
let msM=0;const model=async(g,T)=>{const t=Date.now();const r=await oturum.run({audio_signal:new ort.Tensor('float32',g,[1,80,T]),length:new ort.Tensor('int64',BigInt64Array.from([BigInt(T)]),[1])});msM+=Date.now()-t;return r.logprobs.data}
const boz=(x)=>{if(tur=='temiz')return x;const y=new Float32Array(x.length);let sn=0;for(const v of x)sn+=v*v;const rms=Math.sqrt(sn/x.length);const db=tur=='gurultu'?18:12
 if(tur!='gurultu'){const t0=T0;T0=77;const dal=Array.from({length:220},()=>{const d=Math.floor(80+rnd()*6400);return[d,(rnd()<.5?-1:1)*Math.exp(-6.9*d/6400)*.12]});T0=t0;y.set(x);for(const [d,c] of dal)for(let i=d;i<x.length;i++)y[i]+=c*x[i-d]}else y.set(x)
 let a=0,b=0;const g=rms/10**(db/20);for(let i=0;i<y.length;i++){const w=(rnd()+rnd()+rnd()-1.5)*2;a=.97*a+.25*w;y[i]=(y[i]+g*(a*.8+w*.3))*.25}return y}
let top=0,bul=0,yan=0,dk=0,kel=0;const tb={},fz={}
for(let n=0,g=0;g+N<=l.length&&n<+kac;g+=N,n++){if(n%pn!==pi)continue;let metin='',parcalar=[],olay=[],t=0
 const atla=tur=='atla'?6:-9
 for(let i=0;i<N;i++){const k=l[g+i];metin+=k.ham.trim()+(i%3==2?'\n':' ');if(i==atla||i==atla+1)continue;let x=wav(K+'veri/'+V+'/'+k.wav);{let tp=0;for(const v of x)tp=Math.max(tp,Math.abs(v));const se=(i)=>{let q=0;for(let j=i;j<i+320;j++)q=Math.max(q,Math.abs(x[j]??0));return q>tp*.07};let a=0,b=x.length-320;while(!se(a))a+=320;while(!se(b))b-=320;a=Math.max(0,a-(.2+.2*rnd())*16000|0);b=Math.min(x.length,b+(.2+.3*rnd())*16000|0);x=x.slice(a,b);for(const o of k.olay)olay.push({...o,t0:o.t0+t-a/16000,t1:o.t1+t-a/16000})}parcalar.push(x);t+=x.length/16000}
 const x=new Float32Array(parcalar.reduce((a,p)=>a+p.length,0));let i=0;for(const p of parcalar){x.set(p,i);i+=p.length}
 const ON=+(process.env.ON??0);let bas='';if(ON){const w=l.slice(Math.max(0,l.length-60-g%30)).map(k=>k.ham).join(' ').split(' ');bas=w.slice(0,ON).join(' ')+'\n'}
 const y=boz(x);const m=metinHazirla(bas+metin+' '+l.slice(g+N,g+N+20).map(k=>k.ham).join(' '))
 const ak=new Akis(model);for(let i=0;i<y.length;i+=4096)ak.ekle(y.slice(i,i+4096));const r=await ak.bitir();if(process.env.KAYDET){mkdirSync(K+'veri/'+process.env.KAYDET,{recursive:true});writeFileSync(K+'veri/'+process.env.KAYDET+'/oturum'+n+'.bin',serialize({e:r.e,ozet:r.ozet,ham:bas+metin+' '+l.slice(g+N,g+N+20).map(k=>k.ham).join(' '),olay,sn:r.sure}));console.log(n,r.sure.toFixed(0));continue}const AKU=akustik(r.ozet);const t1=Date.now();const h=hizala(r.e,m.kel,s);const q=takilmaBul(r.e,h.adim,akustik(r.ozet),m,s);const ms=Date.now()-t1
 const al=new Set();for(const o of olay){top++;tb[o.tur]??=[0,0];tb[o.tur][1]++;const e=q.takilma.filter(z=>z.t0<o.t1+.5&&z.t1>o.t0-.5);e.forEach(z=>al.add(z));if(e.length){bul++;tb[o.tur][0]++}}
 const f=q.takilma.filter(z=>!al.has(z));for(const z of f){fz[z.tur]=(fz[z.tur]??0)+1;if(process.env.AY)console.log('  FAZLA',z.tur,z.olcu.toFixed(2),m.kel.slice(Math.max(0,z.kel-2),z.kel).join(' ')+' <'+m.kel[z.kel]+'> '+m.kel.slice(z.kel+1,z.kel+3).join(' '),z.t0.toFixed(1),z.t1.toFixed(1),z.duyulan??'');if(process.env.AY==='2'){const a=Math.round(z.t0*100)-45,b=Math.round(z.t1*100)+30;if(b-a<260){const ix={};for(const d of h.adim)if(d.t*8>=a&&d.t*8<b)ix[d.t*8]=(d.tur=='cop'?'{':'')+(s.parca[d.no].yazi||'·');let u='',v='',w='';for(let t=a;t<b;t++){u+=AKU.konusma[t]?(AKU.degisim[t]<1.05?'=':'#'):AKU.zayif[t]?'-':'.';w+=AKU.sesli[t]?'s':' ';if(v.length<=t-a)v+=(t%8==0&&ix[t])?ix[t]+' ':' '}console.log('      ',u);console.log('      ',w);console.log('      ',v)}}}yan+=f.length;dk+=r.sure/60;kel+=q.son-q.ilk+1
 console.log(n,'ilk',q.ilk,m.kel.slice(q.ilk,q.ilk+3).join(' '),'süre',r.sure.toFixed(0),'kelime',q.son+1,'/',m.kel.length,'olay',olay.length,'bulunan',olay.length?olay.filter(o=>q.takilma.some(z=>z.t0<o.t1+.5&&z.t1>o.t0-.5)).length:0,'fazla',f.length,'eşleme ms',ms,tur=='atla'?JSON.stringify(q.takilma.filter(z=>z.olcu>5)):'')}
if(!process.env.KAYDET)console.log(tur,'isabet',(bul/top*100).toFixed(1),'fazla/dk',(yan/dk).toFixed(2),'fazla/100 kelime',(yan/kel*100).toFixed(2),'model hız',(msM/1000/dk/60).toFixed(3),JSON.stringify(tb),JSON.stringify(fz))
