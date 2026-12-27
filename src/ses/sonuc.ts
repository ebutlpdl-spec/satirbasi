// Sesli okumanın sonucu: ölçümü okunan bölüme indirger, istatistikleri hesaplar.
import { gunEkle, gunFarki, gunu, pazar } from '../core/tarih.ts'
import type { Sesli } from '../veri/db.ts'
import type { Isaret, Rapor } from './degerlendir.ts'
import { kelimelere } from './metin.ts'

/** Takılma: okurken durma, uzatma, tekrar. Yanlış okuma: yazılandan farklı söyleme. */
export const TAKILMA = new Set<Isaret['tur']>(['durma', 'uzatma', 'tekrar', 'elle'])
export const YANLIS = new Set<Isaret['tur']>(['farkli', 'atlama', 'ekleme'])
export const EN_COK_SORU = 10
export const EN_KISA = 20 // sn; bundan kısa okumada dakikaya oranlamak yanıltır

/** Okuma istatistiğe girebilir mi? Giremezse nedeni. */
export function gecersiz(r: Rapor): string | null {
  if (r.kelime < 5 || r.uyum < 0.6) return 'Söylediklerin bu sayfadaki metinle eşleşmedi. Ekranda açık olan yeri okuduğundan emin ol. Ortam gürültülüyse mikrofona biraz daha yakın oku.'
  if (r.okuma < EN_KISA || r.kelime < 20) return `Sonuç çıkması için en az ${EN_KISA} saniye okumak gerekiyor.`
  return null
}
/** Metnin okunmayan başını ve sonunu atar; hata sayılmaması gereken işaretleri eler. */
export function sonucKur(metin: string, r: Rapor, duraklar: number[] = []): Pick<Sesli, 'metin' | 'isaret' | 'anlar' | 'aday'> {
  const k = kelimelere(metin)
  const ilk = r.zaman.findIndex((z) => z !== null)
  const son = r.zaman.findLastIndex((z) => z !== null)
  if (ilk < 0) return { metin: '', isaret: [], anlar: [] }
  const bas = metin.lastIndexOf('\n', k[ilk].bas) + 1
  const sonu = metin.indexOf('\n', k[son].son)
  const kes = metin.slice(bas, sonu < 0 ? undefined : sonu)
  const a = k.findIndex((x) => x.bas >= bas)
  const n = kelimelere(kes).length
  const isaret = r.isaret.filter((x) => {
    // Paragrafı ya da başlığı bütün olarak geçmek hata değildir.
    if (x.tur === 'atlama' && (x.k === 0 || k[x.k - 1].durak === 3)) {
      let w = x.k
      for (let t = 0; w < k.length && t + k[w].okunus.length <= x.olcu; w++) t += k[w].okunus.length
      if (w > x.k && k[w - 1].durak === 3) return false
    }
    // Duraklatıp sürdürünce son kelimelerden yeniden başlamak normaldir.
    return x.tur === 'atlama' || !duraklar.some((d) => x.t0 < d + 4 && x.t1 > d - 1)
  }).map((x) => ({ ...x, k: x.k - a })).filter((x) => x.k >= 0 && x.k < n)
  // En çok EN_COK_SORU yer sorulur; en güçlü kuşkular kalır.
  const esik = isaret.filter((x) => x.soru).map((x) => x.guven ?? 0).sort((x, y) => y - x)[EN_COK_SORU - 1] ?? -99
  return {
    metin: kes, isaret: isaret.filter((x) => !x.soru || (x.guven ?? 0) >= esik), anlar: r.zaman.slice(a, a + n),
    aday: (r.aday ?? []).map(([k, g]): [number, number] => [k - a, g]).filter(([k]) => k >= 0 && k < n),
  }
}

export const takilmaSay = (s: Pick<Sesli, 'isaret'>) => s.isaret.filter((x) => !x.soru && TAKILMA.has(x.tur)).length
export const yanlisSay = (s: Pick<Sesli, 'isaret'>) => s.isaret.filter((x) => !x.soru && YANLIS.has(x.tur)).length
/** Deneme okumaları istatistiğe girmez. */
export const sayilan = (l: Sesli[]) => l.filter((s) => s.kitap_id !== null)
/** Dakikada takılma ve kelime. Kısa okumalar uzunlarla aynı ağırlıkta sayılmaz. */
export function ortalama(l: Sesli[]) {
  const dk = l.reduce((t, s) => t + s.okuma, 0) / 60
  return dk > 0 ? { takilma: l.reduce((t, s) => t + takilmaSay(s), 0) / dk, hiz: l.reduce((t, s) => t + s.kelime, 0) / dk } : null
}
export const sonGunler = (l: Sesli[], bitis: string, gun: number) => l.filter((s) => { const f = gunFarki(s.tarih, bitis); return f >= 0 && f < gun })
/** Son haftalar, eskiden yeniye; okuma olmayan hafta atlanır. */
export function haftalik(l: Sesli[], kac = 6, bugun = gunu()) {
  const r: { id: string; takilma: number }[] = []
  for (let i = kac - 1; i >= 0; i--) {
    const id = pazar(gunEkle(bugun, -7 * i))
    const o = ortalama(l.filter((s) => pazar(s.tarih) === id))
    if (o) r.push({ id, takilma: o.takilma })
  }
  return r
}
/** Aynı kelime en az üç kez takılma olduysa adıyla çıkar. */
export function sikKelimeler(l: Sesli[], enAz = 3) {
  const m = new Map<string, { ad: string; n: number }>()
  for (const s of l) {
    if (!s.isaret.length) continue
    const k = kelimelere(s.metin)
    for (const x of s.isaret) {
      if (x.soru || x.tur === 'atlama' || x.tur === 'ekleme' || !k[x.k]) continue
      const a = k[x.k].okunus.join(' ')
      const e = m.get(a)
      if (e) e.n++
      else m.set(a, { ad: s.metin.slice(k[x.k].bas, k[x.k].son), n: 1 })
    }
  }
  return [...m].filter(([, e]) => e.n >= enAz).map(([a, e]) => ({ ad: e.n > 1 ? a : e.ad, n: e.n })).sort((x, y) => y.n - x.n || x.ad.localeCompare(y.ad, 'tr')).slice(0, 12)
}

/** Saklanması henüz istenmemiş kayıt; sonuç ekranı kapanınca silinir. */
let bekleyen: { id: string; veri: ArrayBuffer; sure: number } | null = null
export const bekleyenSes = (id: string) => (bekleyen?.id === id ? bekleyen : null)
export const bekleyenYaz = (b: typeof bekleyen) => { bekleyen = b }
