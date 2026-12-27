// Okumadaki her küçük aralık için "burada takılma var mı?" sorusunun ipuçlarını çıkarır.
// İpuçlarını tartan model: tart.ts. Aralık: art arda duyulan iki hece parçasının arası.
import type { Adim, Sozluk } from './hizala.ts'
import { KEP, type Akustik } from './takilma.ts'

export interface Olcu {
  konusma: number
  sus: number
  susBas: number
  duragan: number
  durBas: number
  /** kesintisiz konuşma parçaları (10 ms) */
  parca: [number, number][]
}
/** Aralığın kurallarla ölçülmüş hâli (takilma.ts doldurur) */
export interface Aralik {
  o: Adim
  x: Adim
  /** 10 ms'lik kare olarak başı ve sonu */
  a: number
  b: number
  icinde: boolean
  /** noktalama: 0 yok … 3 paragraf */
  d: number
  soluk: boolean
  m: Olcu
  /** önceki parçanın harf sayısı ve olağan süresi (sn) */
  n: number
  olagan: number
  harf: number
  /** okunan kelimenin başladığı kare */
  kelBas: number
  kelime: string
  onceki: string
  ada: number
  adaSes: number
  kuyruk: number
  kanit: number
  kanitBas: number
  /** kuralların buraya koyduğu işaret: 0 yok, 1 tekrar, 2 uzatma, 3 durma, 4 farklı/fazladan, 5 atlama */
  kural: number
}

export const OZELLIK = 48

/** İki sesin tınısı ne kadar farklı? L kare boyunca, hız farkına izin vererek (DTW). Küçükse aynı hece. */
const sat = [new Float32Array(32), new Float32Array(32)]
function tiniFarki(k: Int8Array, u: number, z: number, L: number, enFazla: number): number {
  let once = sat[0].fill(1e9)
  let sim = sat[1]
  const B = 5
  for (let i = 0; i < L; i++) {
    sim.fill(1e9)
    let en = 1e9
    for (let j = Math.max(0, i - B); j < Math.min(L, i + B + 1); j++) {
      let q = 0
      for (let c = 0; c < KEP; c++) {
        const f = k[(u + i) * KEP + c] - k[(z + j) * KEP + c]
        q += f * f
      }
      const y = Math.min(i || j ? 1e9 : 0, once[j], j ? sim[j - 1] : 1e9, j ? once[j - 1] : 1e9)
      sim[j] = y + Math.sqrt(q)
      if (sim[j] < en) en = sim[j]
    }
    if (en > enFazla * L) return 1e3
    ;[once, sim] = [sim, once]
  }
  // hedefin sonu biraz erken ya da geç bitebilir
  return Math.min(once[L - 1], once[L - 2], once[L - 3]) / L
}
/** z'de başlayan sesin benzeri [u0, u1) içinde nerede? [en iyi fark, ortanca fark, uzaklık (kare)] */
function benzer(a: Akustik, u0: number, u1: number, z: number, L: number): [number, number, number] {
  if (z + L >= a.T || u1 <= u0) return [120, 120, 0]
  const l: number[] = []
  let en = 120
  let yer = 0
  for (let u = Math.max(0, u0); u < u1; u += 2) {
    if (u + L >= a.T || !a.zayif[u + (L >> 1)]) continue
    const f = Math.min(120, tiniFarki(a.kep, u, z, L, 120))
    l.push(f)
    if (f < en) (en = f), (yer = u)
  }
  if (!l.length) return [120, 120, 0]
  l.sort((x, y) => x - y)
  return [en, l[l.length >> 1], Math.abs(z - yer)]
}

/** Aralığın ipuçları; komsu: önceki ve sonraki aralığın olağandan ne kadar uzun sürdüğü (sn) */
export function ipuclari(r: Aralik, a: Akustik, e: Uint8Array, s: Sozluk, komsu: [number, number], cik: Float32Array, k: number) {
  const { o, x, m } = r
  const sure = (r.b - r.a) / 100
  let i = k
  const yaz = (v: number) => { cik[i++] = v }
  // metindeki yer
  yaz(r.icinde ? 1 : 0); yaz(r.d); yaz(r.soluk ? 1 : 0); yaz(o.tur === 'cop' ? 1 : 0); yaz(x.tur === 'cop' ? 1 : 0)
  yaz(r.n); yaz(x.bas); yaz(r.kelime.length)
  const oSon = o.tur === 'parca' ? (o.vBas > 0 ? o.vKel : o.vKel - 1) : o.kel
  yaz(x.kel - oSon); yaz(o.tur === 'parca' && x.kel === o.vKel ? x.bas - o.vBas : x.kel < oSon ? -9 : 9)
  // süreler
  yaz(sure); yaz(sure - r.olagan); yaz(m.konusma / 100 - r.olagan); yaz(m.konusma / 100 / r.olagan)
  yaz(m.sus / 100); yaz((m.susBas - r.a) / 100); yaz(m.duragan / 100); yaz((m.durBas - r.a) / 100)
  yaz(m.parca.length); yaz(r.ada); yaz(r.adaSes); yaz(r.kuyruk); yaz(r.harf)
  yaz(komsu[0]); yaz(komsu[1])
  // model ne duymuş: yazmadığı ama kuşkulandığı sesler
  yaz(Math.min(12, r.kanit)); yaz(Math.min(12, r.kanitBas))
  let kutle = 0
  let enGuc = 0
  let cesit = 0
  let sonP = -1
  for (let t = o.t + 2; t < x.t; t++) {
    const g = 1 - Math.exp(-e[t * 1025 + 1024] / 10)
    kutle += g
    if (g > enGuc) enGuc = g
    let c = 0
    for (let v = 1; v < 1024; v++) if (e[t * 1025 + v] < e[t * 1025 + c]) c = v
    if (e[t * 1025 + c] < 45 && c !== sonP && s.parca[c]?.yazi) cesit++, (sonP = c)
  }
  yaz(kutle); yaz(enGuc); yaz(cesit)
  yaz(e[o.t * 1025 + o.no] / 10); yaz(e[x.t * 1025 + x.no] / 10)
  // aynı hece iki kez mi söylenmiş?
  let z = r.b
  while (z > r.a + 2 && a.zayif[z - 1] && r.b - z < 12) z--
  while (z < r.b + 12 && z < a.T - 1 && !a.zayif[z]) z++
  const geri = Math.max(r.a - 4, z - 170)
  const kisa = benzer(a, geri, z - 6, z, 9)
  const uzun = benzer(a, geri, z - 12, z, 18)
  yaz(kisa[0]); yaz(kisa[0] / (kisa[1] + 1)); yaz(kisa[2]); yaz(uzun[0]); yaz(uzun[0] / (uzun[1] + 1)); yaz(uzun[2])
  // kelimenin başı, aralığın içinde yeniden mi söylenmiş?
  const w0 = r.kelBas
  if (r.icinde && w0 >= 0) {
    const y = benzer(a, Math.max(w0 + 7, r.a - 6), Math.min(r.b + 2, w0 + 200), w0, 11)
    yaz(y[0]); yaz(y[0] / (y[1] + 1)); yaz(y[2])
  } else { yaz(130); yaz(1.2); yaz(0) }
  // ses düzeyi: aralıktaki parçaların sonraki heceye göre gücü
  const guc = (b: number, c: number) => { let q = 0; let n = 0; for (let t = Math.max(0, b); t < Math.min(a.T, c); t++) if (a.zayif[t]) (q += a.db[t]), n++; return n ? q / n : -80 }
  const ileri = guc(z, z + 12)
  const ic = m.parca.length > 1 ? guc(m.parca[m.parca.length - 2][0], m.parca[m.parca.length - 2][1]) : guc(r.a, r.b)
  yaz(ic - ileri); yaz(a.fark)
  let dg = 0
  let dn = 0
  for (let t = r.a; t < r.b; t++) if (a.konusma[t]) (dg += Math.min(6, a.degisim[t])), dn++
  yaz(dn ? dg / dn : 3); yaz(seslisi(a, r.a, r.b) / 100)
  // metnin kendisi tekrar içeriyor mu ("var var", "baba")
  yaz(r.onceki.slice(0, 2) === r.kelime.slice(0, 2) ? 1 : 0)
  yaz(/[pçtkbcdg]/.test(r.kelime[x.bas] ?? '') ? 1 : 0)
  yaz(r.kural)
  if (i - k !== OZELLIK) throw new Error('ipucu sayısı ' + (i - k))
}
export const seslisi = (a: Akustik, b: number, c: number) => {
  let n = 0
  for (let t = b; t < c; t++) n += a.sesli[t]
  return n
}
