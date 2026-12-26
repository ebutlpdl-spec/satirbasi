// Tarih yardımcıları. Gün, Türkiye saatine göre 00.00'da biter (sabit UTC+3).
// Günler 'YYYY-MM-DD' metni olarak tutulur; metin sıralaması tarih sıralamasıdır.
const GUN_MS = 86_400_000
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']

export const gunu = (ms: number = Date.now()) => new Date(ms + 3 * 3_600_000).toISOString().slice(0, 10)
const utc = (gun: string) => Date.parse(gun + 'T00:00:00Z')
export const gunEkle = (gun: string, n: number) => new Date(utc(gun) + n * GUN_MS).toISOString().slice(0, 10)
export const gunFarki = (a: string, b: string) => Math.round((utc(b) - utc(a)) / GUN_MS)
/** 0 = Pazartesi … 6 = Pazar */
export const haftaGunu = (gun: string) => (new Date(utc(gun)).getUTCDay() + 6) % 7
export const pazartesi = (gun: string) => gunEkle(gun, -haftaGunu(gun))
export const pazar = (gun: string) => gunEkle(pazartesi(gun), 6)
export const aydakiGun = (yil: number, ay: number) => new Date(Date.UTC(yil, ay, 0)).getUTCDate()

export const tarihYaz = (gun: string, yilli = true) => {
  const [y, a, g] = gun.split('-').map(Number)
  return `${g} ${AYLAR[a - 1]}${yilli ? ' ' + y : ''}`
}
export const kisaTarih = (gun: string) => {
  const [, a, g] = gun.split('-').map(Number)
  return `${g} ${AYLAR[a - 1].slice(0, 3)}`
}
export const gunAdi = (gun: string) => GUNLER[haftaGunu(gun)]
export const yakinGun = (gun: string, bugun = gunu()) => {
  const f = gunFarki(gun, bugun)
  return f === 0 ? 'Bugün' : f === 1 ? 'Dün' : tarihYaz(gun, gun.slice(0, 4) !== bugun.slice(0, 4))
}
/** 13680 sn → "3 sa 48 dk" */
export const sureYaz = (sn: number) => {
  const dk = Math.floor(sn / 60), s = Math.floor(dk / 60)
  return s ? (dk % 60 ? `${s} sa ${dk % 60} dk` : `${s} sa`) : `${dk} dk`
}
/** Sayaç gösterimi: 18.24 ya da 1.02.09 */
export const saatYaz = (sn: number) => {
  const i = (n: number) => String(n).padStart(2, '0')
  const s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), k = Math.floor(sn % 60)
  return s ? `${s}.${i(d)}.${i(k)}` : `${d}.${i(k)}`
}
