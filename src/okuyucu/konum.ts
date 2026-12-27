// Uygulamada okunan kitabın ortak parçaları: paragraf, bölüm, konum ↔ sayfa hesabı.
import type { Konum } from '../core/turler.ts'

/** tur: b = başlık, a = ayraç (* * *), r = resim (t: resmin dosyadaki yolu) */
export interface Paragraf { t: string; tur?: 'b' | 'a' | 'r' }
export interface Bolum { ad: string; p: Paragraf[] }
/** Dosyadaki bölümün özeti; metni "metinler" tablosunda ayrı durur. */
export interface BolumOzeti { ad: string; harf: number }

/** Bir "sayfa" bu kadar harf sayılır (EPUB ve hazır kitaplarda gerçek sayfa yoktur). */
export const SAYFA_HARF = 1500
const EN_UZUN_BOLUM = 45_000

export const paragrafHarf = (p: Paragraf) => (p.tur === 'r' ? 400 : p.tur === 'a' ? 20 : p.t.length + 1)
export const bolumHarf = (p: Paragraf[]) => p.reduce((t, x) => t + paragrafHarf(x), 0)

/** Çok uzun bölümler ekranı yavaşlatmasın diye paragraf sınırından bölünür. */
export function uzunBol(b: Bolum[]): Bolum[] {
  return b.flatMap((x) => {
    const top = bolumHarf(x.p)
    if (top <= EN_UZUN_BOLUM) return [x]
    const kac = Math.ceil(top / EN_UZUN_BOLUM), r: Bolum[] = []
    let p: Paragraf[] = [], n = 0
    for (const y of x.p) {
      if (n >= top / kac && y.tur !== 'a') { r.push({ ad: x.ad, p }); p = []; n = 0 }
      p.push(y); n += paragrafHarf(y)
    }
    if (p.length) r.push({ ad: x.ad, p })
    return r.map((y, i) => (i ? { ...y, ad: x.ad ? `${x.ad} (${i + 1})` : '' } : y))
  })
}

export const toplamHarf = (b: BolumOzeti[]) => Math.max(1, b.reduce((t, x) => t + x.harf, 0))
export const sanalSayfa = (b: BolumOzeti[]) => Math.max(1, Math.ceil(toplamHarf(b) / SAYFA_HARF))

/** Kitabın başından bu yere kadar olan kısmın oranı, 0–1. */
export function oranAl(b: BolumOzeti[], k: Konum, bolumdeOnce: number) {
  let n = bolumdeOnce
  for (let i = 0; i < k.b && i < b.length; i++) n += b[i].harf
  return Math.min(1, n / toplamHarf(b))
}
/** Orandan 1'den başlayan sayfa numarası. */
export const sayfaAl = (oran: number, sayfa: number) => Math.min(sayfa, Math.floor(oran * sayfa + 1e-6) + 1)
/** Oranın düştüğü bölüm ve o bölümün içindeki harf uzaklığı. */
export function yerBul(b: BolumOzeti[], oran: number) {
  let n = Math.max(0, Math.min(1, oran)) * toplamHarf(b)
  for (let i = 0; i < b.length; i++) {
    if (n < b[i].harf || i === b.length - 1) return { b: i, harf: Math.min(n, b[i].harf) }
    n -= b[i].harf
  }
  return { b: 0, harf: 0 }
}
/** Bölümün içinde verilen harfin düştüğü paragraf. */
export function paragrafBul(p: Paragraf[], harf: number) {
  let n = 0
  for (let i = 0; i < p.length; i++) { n += paragrafHarf(p[i]); if (n > harf + 0.5) return i }
  return Math.max(0, p.length - 1)
}
