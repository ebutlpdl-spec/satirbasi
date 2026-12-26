// İş kuralları: gün toplamı, seri, okuma hızı, tahmini bitiş, pazar sorusu.
import type { Alinti, Hafta, Okuma } from './turler'
import { gunEkle, haftaGunu, pazar } from './tarih'

export interface GunOzeti { olculen: number; toplam: number; hedef: number; z: number }
export function gunOzetleri(okumalar: Okuma[]) {
  const m = new Map<string, GunOzeti>()
  for (const o of okumalar) {
    const g = m.get(o.tarih) ?? { olculen: 0, toplam: 0, hedef: 0, z: -1 }
    g.toplam += o.sure
    if (o.olculdu) {
      g.olculen += o.sure
      if (o.zaman > g.z) { g.z = o.zaman; g.hedef = o.hedef } // günün son okumasındaki hedef
    }
    m.set(o.tarih, g)
  }
  return m
}
export const gunTamam = (g: GunOzeti | undefined, hedefDk?: number) =>
  !!g && g.olculen > 0 && g.olculen >= (hedefDk ?? g.hedef) * 60

/** Üst üste hedefe ulaşılan gün sayısı. Bugün henüz tamam değilse seri bozulmaz, dünden sayılır. */
export function seri(m: Map<string, GunOzeti>, bugun: string, hedefDk: number) {
  let n = gunTamam(m.get(bugun), hedefDk) ? 1 : 0
  for (let g = gunEkle(bugun, -1); gunTamam(m.get(g)); g = gunEkle(g, -1)) n++
  return n
}

/** Saatte kaç sayfa. 5 dakikadan az veri varsa null (yanıltıcı olmasın). */
export function hiz(okumalar: Okuma[]) {
  let sn = 0, sayfa = 0
  for (const o of okumalar) if (o.sayfa_bit > o.sayfa_bas) { sn += o.sure; sayfa += o.sayfa_bit - o.sayfa_bas }
  return sn >= 300 ? sayfa / (sn / 3600) : null
}
/** Günde hedef kadar okursa kaç günde biter. */
export const kalanGun = (kalanSayfa: number, sayfaSaat: number | null, hedefDk: number) =>
  sayfaSaat && kalanSayfa > 0 ? Math.ceil((kalanSayfa / sayfaSaat) * 60 / hedefDk) : null

/**
 * Uygulama açılınca sorulacak hafta (pazar gününün tarihi) ya da null.
 * Pazar günü egzersizden sonra zaten sorulur; burada geçen pazar cevapsız kaldıysa sorulur.
 */
export function acilistaSorulacakHafta(bugun: string, haftalar: Hafta[], ilkGun: string | null) {
  if (haftaGunu(bugun) === 6) return null
  const gecen = gunEkle(pazar(bugun), -7)
  if (!ilkGun || ilkGun > gecen) return null // o hafta uygulama henüz kullanılmıyordu
  return haftalar.some((h) => h.id === gecen) ? null : gecen
}

/** Günün alıntısı: gün boyunca aynı kalır, yıldızlılar iki kat sık çıkar. */
export function gununAlintisi(alintilar: Alinti[], bugun: string) {
  const h = alintilar.filter((a) => a.metin.trim()).sort((a, b) => (a.id < b.id ? -1 : 1)).flatMap((a) => (a.yildiz ? [a, a] : [a]))
  if (!h.length) return null
  let n = 7
  for (const c of bugun) n = (n * 31 + c.charCodeAt(0)) >>> 0
  return h[n % h.length]
}
/** Türkçe arama: büyük/küçük harf ve İ/ı farkı önemsiz. */
export const sade = (s: string) => s.toLocaleLowerCase('tr').normalize('NFC')
