// Kişinin "evet, takıldım / hayır" cevaplarından ölçümü onun sesine göre ayarlar. Cevaplar sonuç kayıtlarında,
// yani bu cihazda durur. Az cevapta ayar neredeyse hiç oynamaz: her cevap başlangıçtaki ölçümle birlikte tartılır.
import type { Sesli } from '../veri/db.ts'
import type { Isaret } from './degerlendir.ts'
import { KESIN, SORU, type Kisi } from './takilma.ts'

/** guven: ölçümün kişi ayarı katılmadan önceki güveni (logit); agirlik: cevabın kesinliği */
export interface Cevap { tur: keyof typeof KESIN; guven: number; dogru: boolean; agirlik?: number; /** kelimenin sırası; cevap geri alınınca bulmak için */ k?: number }

const TURLER = Object.keys(KESIN) as (keyof typeof KESIN)[]
const ogrenir = (t: Isaret['tur']): t is keyof typeof KESIN => (TURLER as string[]).includes(t)
/** Bütün türler için ortak kaymanın ve türe özel farkın ne kadar oynayabileceği (standart sapma, logit) */
const ORTAK = 0.5
const OZEL = 0.35
const EN_COK = 1.5
/** Karar sınırından uzaktaki işaretler (çok emin ya da hiç emin olunmayan) ayar hakkında bir şey söylemez. */
const yakinlik = (c: Cevap) => Math.exp(-(((c.guven - (KESIN[c.tur] + SORU[c.tur]) / 2) / 1.5) ** 2))
/** Kişinin dokunmadığı kesin işaret: büyük ihtimalle doğru, ama onaylanmış değil. */
const DOKUNULMAYAN = 0.3

/** Bir okumanın cevapları. Hiç düzeltme yapılmamış okumadan bir şey öğrenilmez. */
export function cevaplar(s: Pick<Sesli, 'isaret' | 'cevap'>): Cevap[] {
  const c = s.cevap ?? []
  if (!c.length) return []
  const kalan = s.isaret.filter((x) => !x.soru && !x.onay && x.guven !== undefined && ogrenir(x.tur))
  return [...c, ...kalan.map((x) => ({ tur: x.tur as Cevap['tur'], guven: x.guven!, dogru: true, agirlik: DOKUNULMAYAN }))]
}
/** İşarete verilen cevap; kuralla bulunanlardan öğrenilmez. */
export const cevapla = (x: Pick<Isaret, 'tur' | 'guven' | 'k'>, dogru: boolean): Cevap[] => (x.guven !== undefined && ogrenir(x.tur) ? [{ tur: x.tur, guven: x.guven, dogru, k: x.k }] : [])
/** Ölçümün kaçırıp kişinin eklediği yer: ölçüm o kelimede ne kadar kuşkulanmıştı? */
export function kacan(s: Pick<Sesli, 'aday'>, k: number): Cevap[] {
  const g = s.aday?.find(([w]) => w === k)?.[1]
  return g === undefined ? [] : [{ tur: 'tekrar', guven: g, dogru: true, k }]
}

/** Cevaplara en uygun kayma (MAP, Newton adımlarıyla). */
export function kisiKur(l: Cevap[]): Kisi {
  if (!l.length) return {}
  const n = TURLER.length
  const b = new Array<number>(n + 1).fill(0) // [ortak, tür farkları]
  for (let tur = 0; tur < 60; tur++) {
    const g = b.map((x, i) => -x / (i ? OZEL : ORTAK) ** 2)
    const h = b.map((_, i) => 1 / (i ? OZEL : ORTAK) ** 2)
    for (const c of l) {
      const j = TURLER.indexOf(c.tur) + 1
      const p = 1 / (1 + Math.exp(-(c.guven + b[0] + b[j])))
      const w = (c.agirlik ?? 1) * yakinlik(c)
      for (const i of [0, j]) (g[i] += w * ((c.dogru ? 1 : 0) - p)), (h[i] += w * p * (1 - p))
    }
    for (let i = 0; i <= n; i++) b[i] += (0.5 * g[i]) / h[i]
  }
  return Object.fromEntries(TURLER.map((t, i) => [t, Math.max(-EN_COK, Math.min(EN_COK, b[0] + b[i + 1]))]))
}
/** Son okumalar daha ağır basar: en yeni 40 okumanın cevapları alınır. */
export const kisiAyari = (l: Sesli[]): Kisi => kisiKur([...l].sort((a, b) => b.zaman - a.zaman).slice(0, 40).flatMap(cevaplar))
