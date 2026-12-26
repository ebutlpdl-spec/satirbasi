// Soluk yerleri: metinde rahatça nefes alınabilecek noktalar. Noktalama zaten bir duraktır;
// burada noktalama olmadan uzayan bölümlerde sözcük öbeği sınırları bulunur.
import type { Kelime } from './metin.ts'

const ONCE = new Set(['ve', 'ama', 'fakat', 'ancak', 'çünkü', 'veya', 'yahut', 'yoksa', 'hem', 'ne', 'ya', 'lakin', 'oysa', 'halbuki', 'eğer', 'sonra', 'kadar', 'gibi', 'için', 'diye', 'ile', 'ki', 'de', 'da'])
const SONRA = new Set(['ki', 'diye', 'için', 'kadar', 'gibi', 'sonra', 'önce', 'rağmen', 'göre', 'ile', 'beri', 'dolayı', 'halde', 'zaman', 'ise', 'de', 'da', 'bile'])
const EK = /(ıp|ip|up|üp|arak|erek|ınca|ince|unca|ünce|ken|dıkça|dikçe|dukça|dükçe|tıkça|tikçe|madan|meden|ırken|[dt][ıiuü]ğ[ıiuü]n[dt][ae]|[dt][ıiuü]ğ[ıiuü]|[ae]cağı|[ae]ceği|ması|mesi|ları|leri|lar|ler|ında|inde|unda|ünde|dan|den|tan|ten|yla|yle|sa|se|sı|si|nın|nin|nun|nün)$/

/** Bu kelimeden sonra soluk alınabilir mi? 2: rahatça, 1: olabilir, 0: hayır */
export function solukUygun(k: Kelime, sonraki?: Kelime): 0 | 1 | 2 {
  if (!sonraki) return 0
  const a = k.okunus[k.okunus.length - 1]
  const b = sonraki.okunus[0]
  if (['de', 'da', 'ki', 'ise', 'bile', 'mı', 'mi', 'mu', 'mü', 'ile', 'için', 'gibi', 'kadar', 'diye', 'göre', 'sonra', 'önce', 'rağmen'].includes(b)) return 0
  if (SONRA.has(a) || ['ve', 'ama', 'fakat', 'ancak', 'çünkü', 'veya', 'lakin', 'oysa'].includes(b)) return 2
  if (/(ıp|ip|up|üp|arak|erek|ınca|ince|unca|ünce|ken|madan|meden|[dt][ıiuü]ğ[ıiuü]n[dt][ae])$/.test(a) && a.length > 3) return 2
  if (a.length > 4 && EK.test(a) && !ONCE.has(b)) return 1
  return 0
}

/** Noktalamasız uzayan yerlerde soluk noktası konacak kelimelerin sırası. */
export function solukYerleri(k: Kelime[], enAz = 6): Set<number> {
  const r = new Set<number>()
  let bas = 0
  const isle = (a: number, b: number) => {
    // [a,b] arasında duraksız öbek: uzunsa ortaya yakın en uygun yerden böl
    if (b - a + 1 < enAz * 2 - 2) return
    let en = -1
    let puan = -1
    for (let i = a + 3; i <= b - 3; i++) {
      const u = solukUygun(k[i], k[i + 1])
      if (!u) continue
      const orta = 1 - Math.abs(i - (a + b) / 2) / (b - a + 1)
      const p = u + orta * 1.6
      if (p > puan) (puan = p), (en = i)
    }
    if (en < 0) return
    r.add(en)
    isle(a, en)
    isle(en + 1, b)
  }
  k.forEach((x, i) => {
    if (x.durak || i === k.length - 1) {
      isle(bas, i)
      bas = i + 1
    }
  })
  return r
}
