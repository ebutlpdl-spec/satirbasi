// İş kuralları: gün toplamı, seri, okuma hızı, tahmini bitiş, pazar sorusu.
import type { Alinti, Hafta, Nefes, Okuma } from './turler'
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

/** Egzersiz serisinde her ay dondurulabilecek gün sayısı. */
export const DONDURMA_HAKKI = 2
export interface NefesDurumu {
  sn: number; seri: number
  hak: number // bu ay kalan dondurma hakkı
  kurtar: { gunler: string[]; seri: number } | null // dondurulursa serinin süreceği eksik günler ve o zamanki seri
}
/**
 * Egzersizin bugünkü süresi ve serisi. Dondurulan gün seriyi bozmaz ama gün de eklemez.
 * Dondurma kendiliğinden olmaz; son bir haftadaki eksik günler haklar yetiyorsa önerilir.
 */
export function nefesDurumu(l: Nefes[], bugun: string, hedefDk: number): NefesDurumu {
  const gun = new Map<string, { sn: number; hedef: number; z: number }>(), don = new Set<string>(), kullanilan = new Map<string, number>()
  for (const n of l) if (!n.dondu) {
    const g = gun.get(n.tarih) ?? { sn: 0, hedef: 0, z: -1 }
    g.sn += n.sure
    if (n.zaman > g.z) { g.z = n.zaman; g.hedef = n.hedef ?? 0 }
    gun.set(n.tarih, g)
  }
  const kalan = (ay: string) => DONDURMA_HAKKI - (kullanilan.get(ay) ?? 0)
  // İki cihazda ayrı ayrı dondurulduysa ayın ilk iki günü geçerlidir.
  for (const t of [...new Set(l.filter((n) => n.dondu).map((n) => n.tarih))].sort()) {
    const ay = t.slice(0, 7)
    if (kalan(ay) > 0) { don.add(t); kullanilan.set(ay, (kullanilan.get(ay) ?? 0) + 1) }
  }
  const tamam = (t: string, h?: number) => { const g = gun.get(t); return !!g && g.sn > 0 && g.sn >= (h ?? g.hedef) * 60 }
  const say = (t: string) => { let n = 0; for (; tamam(t) || don.has(t); t = gunEkle(t, -1)) if (tamam(t)) n++; return [n, t] as const }
  const [n, eksik] = say(gunEkle(bugun, -1)), seri = n + (tamam(bugun, hedefDk) ? 1 : 0)
  const gunler: string[] = []
  let t = eksik
  if (t >= gunEkle(bugun, -7)) for (; !tamam(t) && !don.has(t) && gunler.length <= 2 * DONDURMA_HAKKI; t = gunEkle(t, -1)) gunler.unshift(t)
  const [eski] = say(t), yeter = gunler.every((g) => gunler.filter((x) => x.slice(0, 7) === g.slice(0, 7)).length <= kalan(g.slice(0, 7)))
  return { sn: gun.get(bugun)?.sn ?? 0, seri, hak: kalan(bugun.slice(0, 7)), kurtar: gunler.length && eski && yeter ? { gunler, seri: seri + eski } : null }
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
