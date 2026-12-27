// Modelin duyduğu + kitabın metni → kullanıcıya gösterilecek sonuç.
import { hizala, type Sozluk } from './hizala.ts'
import { akustik, kesinMi, metinHazirla, takilmaBul, type Kisi, type SesOzeti, type TakilmaTuru } from './takilma.ts'
import type { Tart } from './tart.ts'

/** Metindeki bir işaret. elle: kullanıcının kendi eklediği. k: kelimenin sırası (metin.ts → kelimelere). */
export interface Isaret {
  tur: TakilmaTuru | 'elle'; k: number; t0: number; t1: number; olcu: number; duyulan?: string
  /** ölçümün güveni (logit), kişiye göre ayar katılmadan */
  guven?: number
  /** ölçüm emin değil: kişi onaylamadan hiçbir sayıya girmez */
  soru?: true
  /** kişi onayladı */
  onay?: true
}
export interface Rapor {
  isaret: Isaret[]
  /** işaretlenmeyen kelimelerin güveni [k, logit]; kişi sonradan işaretlerse ölçüm bundan öğrenir */
  aday?: [number, number][]
  /** her kelimenin okunmaya başlandığı an (sn); okunmadıysa null */
  zaman: (number | null)[]
  /** kaydın süresi (sn) */
  sure: number
  /** ilk kelimeden son kelimeye geçen süre (sn) */
  okuma: number
  /** okunan kelime sayısı */
  kelime: number
  /** metinle örtüşen seslerin oranı, 0–1 */
  uyum: number
  /** konuşma ile ortam sesi arasındaki fark (dB) */
  fark: number
}
const hamGuven = (g: number, tur: TakilmaTuru, kisi: Kisi) => Math.round((g - (kisi[tur as keyof Kisi] ?? 0)) * 100) / 100
/** Bundan uzun atlamalar hata değil, bilerek geçilmiş bölümdür. */
const EN_UZUN_ATLAMA = 15

export function degerlendir(e: Uint8Array, ozet: SesOzeti, sure: number, yazi: string, s: Sozluk, tart?: Tart, kisi: Kisi = {}): Rapor {
  const metin = metinHazirla(yazi)
  const { adim } = hizala(e, metin.kel, s)
  const r = takilmaBul(e, adim, akustik(ozet), metin, s, undefined, tart, kisi)
  let uyan = 0
  let uymayan = 0
  for (const a of adim) {
    const n = s.parca[a.no]?.yazi.length ?? 0
    if (a.tur === 'cop') uymayan += n
    else uyan += n
  }
  const zaman: (number | null)[] = Array.from({ length: (metin.asil.at(-1) ?? -1) + 1 }, () => null)
  let bas = Infinity
  let bit = 0
  r.zaman.forEach((z, i) => {
    if (!z) return
    zaman[metin.asil[i]] ??= z[0]
    bas = Math.min(bas, z[0])
    bit = Math.max(bit, z[1])
  })
  const isaret: Isaret[] = []
  for (const { kel, ...t } of r.takilma) if (!(t.tur === 'atlama' && t.olcu > EN_UZUN_ATLAMA)) isaret.push({ ...t, k: metin.asil[kel], ...(t.guven !== undefined && { guven: hamGuven(t.guven, t.tur, kisi) }), ...(!kesinMi({ ...t, kel }) && { soru: true as const }) })
  const d = ozet.db.slice().sort()
  const aday = new Map<number, number>()
  for (const [kel, g] of r.zayif ?? []) if (metin.asil[kel] !== undefined) aday.set(metin.asil[kel], Math.max(g, aday.get(metin.asil[kel]) ?? -99))
  return {
    isaret, aday: [...aday].map(([k, g]) => [k, Math.round(g * 100) / 100]), zaman, sure,
    okuma: bit > bas ? Math.min(sure, bit) - bas : 0,
    kelime: zaman.reduce<number>((n, z) => n + (z === null ? 0 : 1), 0),
    uyum: uyan / Math.max(1, uyan + uymayan),
    fark: d.length ? d[Math.floor(d.length * 0.92)] - d[Math.floor(d.length * 0.08)] : 0,
  }
}
