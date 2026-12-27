// İpuçlarını ve doğru cevapları eğitim için dosyaya yazar: cikar.mjs <küme> [i/n]
import { writeFileSync } from 'node:fs'
import { hizala } from '../../src/ses/hizala.ts'
import { akustik, takilmaBul, metinHazirla } from '../../src/ses/takilma.ts'
import { OZELLIK } from '../../src/ses/aday.ts'
import { K, kayitlar, s } from './yuk.mjs'
const V = process.argv[2], [pi, pn] = (process.argv[3] ?? '0/1').split('/').map(Number)
const X = [], M = []; let ms = 0, dk = 0
for (const k of kayitlar(V, pi, pn)) {
  const n = k.n, m = metinHazirla(k.ham), t = Date.now()
  const r = takilmaBul(k.e, hizala(k.e, m.kel, s).adim, akustik(k.ozet), m, s, undefined, undefined, {}, true)
  ms += Date.now() - t; dk += k.sn / 60
  if (!r.aralik) continue
  X.push(r.ipucu)
  r.aralik.forEach((q, i) => {
    // cevap: 0 yok, 1.. takılma türü; -1 belirsiz (kenar)
    let c = 0, olay = -1
    k.olay.forEach((o, j) => { const a = q.a / 100, b = q.b / 100, or = Math.min(b, o.t1) - Math.max(a, o.t0); if (or >= Math.min(0.06, (o.t1 - o.t0) * 0.5)) (c = o.tur === 'dur' ? -2 : o.tur === 'atla' || o.tur === 'farkli' ? -3 : 1), (olay = j); else if (!c && or > -0.12) (c = -1), (olay = j) })
    M.push([n, i, c, olay, q.x.kel, q.a, q.b, q.kural])
  })
}
const n = M.length, B = new Float32Array(n * OZELLIK); let i = 0; for (const x of X) (B.set(x, i), (i += x.length))
writeFileSync(K + `veri/${V}/oz${pi}.bin`, Buffer.from(B.buffer)); writeFileSync(K + `veri/${V}/oz${pi}.json`, JSON.stringify(M))
console.log(V, n, 'aralık', M.filter((x) => x[2] === 1).length, 'takılmalı; dakikası', (ms / dk).toFixed(0), 'ms')
