// Eski kurallar ile yeni ölçümü aynı ölçüyle karşılaştırır: karsilastir.mjs <küme> <agaclar.json> [ayrıntı]
import { readFileSync } from 'node:fs'
import { hizala, sozlukKur } from '../../src/ses/hizala.ts'
import { akustik, sesOzeti, takilmaBul, metinHazirla, birlestir, kesinMi, ESIK, SORU, KESIN } from '../../src/ses/takilma.ts'
import { tartKur } from '../../src/ses/tart.ts'
import { K, kayitlar, s } from './yuk.mjs'
const [, , V, A, AY] = process.argv
const tart = tartKur(JSON.parse(readFileSync(A)))
const TUR = new Set(['tekrar', 'uzatma', 'durma'])
const [PI, PN] = (process.env.P ?? '0/1').split('/').map(Number), K0 = { ...KESIN }, S0 = { ...SORU }; SORU.tekrar = SORU.uzatma = -4; SORU.durma = -4
const L = []
for (const k of kayitlar(V, PI, PN)) {
  const m = metinHazirla(k.ham), ak = akustik(k.ozet), ad = hizala(k.e, m.kel, s).adim
  const y = takilmaBul(k.e, ad, ak, m, s, ESIK, tart)
  L.push({ k: { olay: k.olay, sn: k.sn, wav: k.ad }, m, eski: takilmaBul(k.e, ad, ak, m, s).takilma, yeni: y.ham ?? y.takilma })
}
function say(ad, sec) {
  let T = 0, B = 0, Y = 0, dk = 0; const t = {}, f = {}
  for (const q of L) {
    const l = sec(q), al = new Set(); dk += q.k.sn / 60
    for (const o of q.k.olay) { const e = l.filter((x) => x.t0 < o.t1 + 0.5 && x.t1 > o.t0 - 0.5); e.forEach((x) => al.add(x)); T++; (t[o.tur] ??= [0, 0])[1]++; if (e.length) B++, t[o.tur][0]++; else if (AY === 'kacti') console.log('KAÇTI', o.tur, o.w, o.t0, o.t1, q.k.wav) }
    for (const x of l) if (!al.has(x)) { Y++; f[x.tur] = (f[x.tur] ?? 0) + 1; if (AY === "fazla" && ad === "yeni 0") console.log('FAZLA', x.tur, q.m.kel.slice(Math.max(0, x.kel - 2), x.kel).join(' ') + ' <' + q.m.kel[x.kel] + '>', x.t0.toFixed(2), x.t1.toFixed(2), x.guven?.toFixed(1), q.k.wav) }
  }
  console.log(ad.padEnd(12), `bulunan ${B}/${T} %${(100 * B / T).toFixed(1)}  fazla/dk ${(Y / dk).toFixed(2)} `, Object.entries(t).sort().map(([a, [b, c]]) => `${a} ${Math.round(100 * b / c)}`).join(' '), '|', Object.entries(f).map(([a, b]) => `${a} ${(b / dk).toFixed(2)}`).join(' '))
}
console.log('==', V, L.length)
say('eski', (q) => q.eski)
{ // uygulamadaki ayarla: kesin işaretler + sorular
  const uygun = (x, o) => x.t0 < o.t1 + 0.5 && x.t1 > o.t0 - 0.5, r = { T: 0, eski: 0, eskiF: 0, kesin: 0, soru: 0, fazla: 0, soruN: 0, soruD: 0, dk: 0, tur: {} }
  for (const q of L) {
    const l = birlestir(q.yeni.filter((x) => x.guven === undefined || x.guven > S0[x.tur])), g = l.filter(kesinMi), z = l.filter((x) => !kesinMi(x)); r.dk += q.k.sn / 60
    for (const o of q.k.olay) { const t = (r.tur[o.tur] ??= [0, 0, 0, 0]); r.T++; t[0]++; if (q.eski.some((x) => uygun(x, o))) r.eski++, t[1]++; if (g.some((x) => uygun(x, o))) r.kesin++, t[2]++; else if (z.some((x) => uygun(x, o))) r.soru++, t[3]++ }
    r.fazla += g.filter((x) => !q.k.olay.some((o) => uygun(x, o))).length; r.eskiF += q.eski.filter((x) => !q.k.olay.some((o) => uygun(x, o))).length; r.soruN += z.length; r.soruD += z.filter((x) => q.k.olay.some((o) => uygun(x, o))).length
  }
  console.log('SONUC', JSON.stringify({ V, ...r }))
}
if (!process.env.KISA) for (const g of [2, 1.5, 1, 0.5, 0, -0.5, -1, -1.5, -2, -2.5]) say('yeni ' + g, (q) => { KESIN.tekrar = KESIN.uzatma = KESIN.durma = g; return birlestir(q.yeni.filter((x) => x.guven === undefined || x.guven >= (x.kural ? Math.max(-1.4, g) : g))) })
