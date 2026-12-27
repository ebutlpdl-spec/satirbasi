import { readFileSync } from 'node:fs'
import { hizala, sozlukKur, CEZA } from '../../src/ses/hizala.ts'
import { akustik, sesOzeti, takilmaBul, metinHazirla, ESIK } from '../../src/ses/takilma.ts'
const K=process.env.SES_KLASOR + '/';const tok=readFileSync(K+'m/kulak_tokens.txt','utf8').split('\n').filter(Boolean).map(l=>l.slice(0,l.lastIndexOf(' ')))
export const s=sozlukKur(tok)
const onbellek={}
export function yukle(V){return onbellek[V]??=JSON.parse(readFileSync(K+'veri/'+V+'/liste.json')).map(k=>{const y=K+'veri/'+V+'/'+k.wav;const mb=readFileSync(y+'.m')
 return{...k,...metinHazirla(k.ham),e:new Uint8Array(readFileSync(y+'.e')),ak:akustik(sesOzeti(new Float32Array(mb.buffer.slice(mb.byteOffset,mb.byteOffset+mb.length))))}})}
const BEK={dur:['durma'],ickelime:['durma','tekrar'],hece:['tekrar','ekleme'],kelime:['tekrar'],yarim:['tekrar','ekleme'],uzat:['uzatma'],atla:['atlama','farkli'],farkli:['farkli','atlama','ekleme']}
export function puanla(l,ceza=CEZA,esik=ESIK,ayrinti=0){
 const bul={},top={},tam={},yan={};let dk=0,kelime=0,fazlaY=0,dkY=0
 for(const k of l){const r=hizala(k.e,k.kel,s,ceza);const {takilma}=takilmaBul(k.e,r.adim,k.ak,k,s,esik)
  if(!k.olay.length){dk+=k.sn/60;kelime+=k.kel.length;for(const x of takilma){yan[x.tur]=(yan[x.tur]??0)+1;if(ayrinti&1)console.log('YANLIŞ',x.tur,k.kel[x.kel],x.t0.toFixed(2),x.t1.toFixed(2),x.olcu.toFixed(2),k.wav)}}
  else{dkY+=k.sn/60;const al=new Set();for(const o of k.olay){top[o.tur]=(top[o.tur]??0)+1;const e=takilma.filter(x=>x.t0<o.t1+.5&&x.t1>o.t0-.5);e.forEach(x=>al.add(x));if(e.length)bul[o.tur]=(bul[o.tur]??0)+1;else if(ayrinti&2)console.log('KAÇTI',o.tur,o.w,o.t0,o.t1,k.wav);if(e.some(x=>BEK[o.tur].includes(x.tur)))tam[o.tur]=(tam[o.tur]??0)+1}
   const f=takilma.filter(x=>!al.has(x));fazlaY+=f.length;if(ayrinti&4)f.forEach(x=>console.log('FAZLA',x.tur,k.kel[x.kel],x.t0.toFixed(2),x.t1.toFixed(2),k.wav))}}
 const T=Object.values(top).reduce((a,b)=>a+b,0),B=Object.values(bul).reduce((a,b)=>a+b,0),M=Object.values(tam).reduce((a,b)=>a+b,0),Y=Object.values(yan).reduce((a,b)=>a+b,0)
 return{T,B,M,isabet:B/T,dogruTur:M/T,yanlisDk:Y/dk,yanlis100:Y/kelime*100,fazlaDk:fazlaY/dkY,tur:Object.fromEntries(Object.keys(top).sort().map(t=>[t,`${bul[t]??0}/${top[t]} (tür ${tam[t]??0})`])),yan}}
if(process.argv[1].endsWith('puan.mjs')){const t=Date.now();const l=yukle(process.argv[2]??'s_dev');console.log(puanla(l,CEZA,ESIK,+(process.argv[3]??0)),Date.now()-t,'ms')}
