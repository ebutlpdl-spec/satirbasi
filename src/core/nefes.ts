// Nefes ritimleri: [al, tut, ver, tut] saniye.
export type Fazlar = [number, number, number, number]
export interface Ritim { id: string; ad: string; aciklama: string; fazlar: Fazlar }
export const RITIMLER: Ritim[] = [
  { id: 'kutu', ad: 'Kutu nefesi', aciklama: 'Odaklanmadan önce', fazlar: [4, 4, 4, 4] },
  { id: '478', ad: '4-7-8', aciklama: 'Uykudan önce', fazlar: [4, 7, 8, 0] },
  { id: 'uzun', ad: 'Uzun veriş', aciklama: 'Sakinleşmek için, tutma yok', fazlar: [4, 0, 6, 0] },
]
export const FAZ_ADI = ['Nefes al', 'Tut', 'Nefes ver', 'Bekle']
export const turSuresi = (f: Fazlar) => f.reduce((a, b) => a + b, 0)
export const turSayisi = (f: Fazlar, dk: number) => Math.max(1, Math.round((dk * 60) / turSuresi(f)))
export const ritimYaz = (f: Fazlar) => (f[3] ? f : f[1] ? f.slice(0, 3) : [f[0], f[2]]).join('-')

const yumusak = (x: number) => (1 - Math.cos(Math.PI * x)) / 2
/** Egzersizin t. saniyesinde: hangi tur, hangi faz, kaç saniye kaldı, daire ne kadar büyük (0–1). */
export function nefesAni(f: Fazlar, turlar: number, t: number) {
  const uzunluk = turSuresi(f)
  if (t >= uzunluk * turlar) return { bitti: true, tur: turlar, faz: 3, kalan: 0, buyukluk: 0 }
  const tur = Math.floor(t / uzunluk)
  let k = t - tur * uzunluk, faz = 0
  while (k >= f[faz]) k -= f[faz++]
  const x = k / f[faz]
  return { bitti: false, tur: tur + 1, faz, kalan: Math.ceil(f[faz] - k), buyukluk: [yumusak(x), 1, 1 - yumusak(x), 0][faz] }
}
