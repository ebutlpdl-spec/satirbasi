// Kişiye göre ayar işe yarıyor mu, zarar veriyor mu? Kullanıcının cevapları taklit edilir: kisi.mjs <küme> <agaclar.json> [okuma başına kayıt]
import { readFileSync } from 'node:fs'
import { hizala } from '../../src/ses/hizala.ts'
import { akustik, takilmaBul, metinHazirla, birlestir, kesinMi, ESIK, SORU } from '../../src/ses/takilma.ts'
import { tartKur } from '../../src/ses/tart.ts'
import { kisiKur } from '../../src/ses/ogren.ts'
import { kayitlar, s } from './yuk.mjs'
const [, , V, A, N = '25'] = process.argv, tart = tartKur(JSON.parse(readFileSync(A)))
const S0 = { ...SORU }; SORU.tekrar = SORU.uzatma = SORU.durma = -6
const L = []
for (const k of kayitlar(V)) { const m = metinHazirla(k.ham), y = takilmaBul(k.e, hizala(k.e, m.kel, s).adim, akustik(k.ozet), m, s, ESIK, tart); L.push({ olay: k.olay, sn: k.sn, ham: y.ham ?? [] }) }
Object.assign(SORU, S0)
let T = 3; const rnd = () => (T = (T * 16807) % 2147483647) / 2147483647
for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]] }
const isaretle = (q, kisi) => birlestir(q.ham.map((x) => (x.guven === undefined ? x : { ...x, ham: x.guven, guven: x.guven + (kisi[x.tur] ?? 0) })).filter((x) => x.guven === undefined || x.guven > S0[x.tur]))
const dogru = (x, q) => q.olay.some((o) => x.t0 < o.t1 + 0.5 && x.t1 > o.t0 - 0.5)
const cevap = []; const say = (kisi, l) => { let kacan = 0, fazla = 0, soru = 0, sorudan = 0, dk = 0; for (const q of l) { const y = isaretle(q, kisi), g = y.filter(kesinMi), z = y.filter((x) => !kesinMi(x)); dk += q.sn / 60; fazla += g.filter((x) => !dogru(x, q)).length; soru += z.length; for (const o of q.olay) { const v = (x) => x.t0 < o.t1 + 0.5 && x.t1 > o.t0 - 0.5; if (!g.some(v)) (z.some(v) ? sorudan++ : kacan++) } } return `kaçan ${kacan} fazla ${fazla} soru ${soru} (doğru ${sorudan}) ${dk.toFixed(0)}dk` }
const n = +N
for (let i = 0, t = 0; i + n <= L.length; i += n, t++) {
  const l = L.slice(i, i + n), kisi = kisiKur(cevap)
  if (t < 8) console.log(t, 'ayarsız:', say({}, l), '| ayarlı:', say(kisi, l), Object.values(kisi).map((x) => x.toFixed(2)).join(' '))
  for (const q of l) { const y = isaretle(q, kisi); let c = []; for (const x of y) if (x.ham !== undefined && x.tur in S0) { const d = dogru(x, q); if (!kesinMi(x) || !d) c.push({ tur: x.tur, guven: x.ham, dogru: d }); else c.push({ tur: x.tur, guven: x.ham, dogru: true, agirlik: 0.3 }) } cevap.push(...c) }
}
const son = kisiKur(cevap); console.log('hepsi ayarsız', say({}, L), '\nhepsi ayarlı ', say(son, L), JSON.stringify(son), cevap.length)
