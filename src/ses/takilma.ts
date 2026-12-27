// Eşleşme yolunu ve sesin kendisini birlikte okuyup takılmaları çıkarır.
import { ipuclari, OZELLIK, seslisi, type Aralik, type Olcu } from './aday.ts'
import type { Adim, Sozluk } from './hizala.ts'
import { kelimelere, type Durak } from './metin.ts'
import { solukUygun } from './soluk.ts'
import type { Tart } from './tart.ts'

export type TakilmaTuru = 'durma' | 'uzatma' | 'tekrar' | 'farkli' | 'atlama' | 'ekleme'
export interface Takilma {
  tur: TakilmaTuru
  /** okunan kelimelerin sırası (Metin.kel içinde) */
  kel: number
  t0: number
  t1: number
  /** durma ve uzatmada saniye, tekrarda kaç kez, atlamada kaç kelime */
  olcu: number
  /** farklı okunduysa duyulan */
  duyulan?: string
  /** ne kadar emin (logit: 0 → %50); kuralla bulunanlarda yok */
  guven?: number
}
/** Kişinin cevaplarından öğrenilen kayma (logit). Artı: daha kolay işaretle. bkz. ogren.ts */
export type Kisi = Partial<Record<'tekrar' | 'uzatma' | 'durma', number>>
/** Bu güvenin üstü doğrudan sayılır; altındakiler (soru sınırına kadar) kullanıcıya sorulur. */
export const KESIN = { tekrar: 0.5, uzatma: 0.5, durma: 0.2 }
export const SORU = { tekrar: -1.3, uzatma: -1.3, durma: -1.2 }

export const ESIK = {
  icSus: 0.3, // kelimenin içinde susma (sn)
  araSus: 0.7, // iki kelime arasında, noktalama yokken
  solukSus: 1, // iki kelime arasında, soluk alınabilecek yerde
  virgulSus: 1.2,
  noktaSus: 2.5,
  paragrafSus: 4,
  uzat: 0.24, // sesin hiç değişmeden sürdüğü süre
  durgun: 1.05, // "değişmeden" ölçüsü (gerçek uzatmalar biraz titrer)
  uzatFazla: 0.12, // uzatma sayılması için sesin olağandan ne kadar uzun sürdüğü
  fazla: 0.3, // açıklanamayan konuşma (sn)
  ada: 0.06, // iki kelime arasında tek başına duran ses
  kanit: 3.2, // modelin 'burada kelimenin başını duydum' payı (−logp)
  kanitZayif: 4,
  bosluk: 0.04, // yarım kalan sesten sonraki en kısa boşluk
  harf: 0.065, // bir harfin olağan süresi
  fark: 0.25, // duyulan ile yazılan arasındaki harf farkı oranı
}
export type Esik = typeof ESIK

export interface Metin {
  kel: string[]
  durak: Durak[]
  /** bu kelimeden sonra soluk alınabilir */
  soluk: boolean[]
  serbest: boolean[]
  /** her okunuşun kitaptaki kelime sırası */
  asil: number[]
}
export function metinHazirla(metin: string): Metin {
  const l = kelimelere(metin)
  const m: Metin = { kel: [], durak: [], soluk: [], serbest: [], asil: [] }
  l.forEach((k, j) =>
    k.okunus.forEach((o, i) => {
      const son = i === k.okunus.length - 1
      m.kel.push(o)
      m.durak.push(son ? k.durak : 0)
      m.soluk.push(son && solukUygun(k, l[j + 1]) > 0)
      m.serbest.push(!!k.serbest)
      m.asil.push(j)
    }),
  )
  return m
}

/** 10 ms'lik karelerin özeti; uzun kayıtta parça parça üretilip birleştirilir */
export interface SesOzeti {
  db: Float32Array
  alcak: Float32Array
  degisim: Float32Array
  /** sesin tınısı: kare başına KEP sayı; iki sesin aynı hece olup olmadığı bununla karşılaştırılır */
  kep: Int8Array
}
export const KEP = 12
export interface Akustik {
  T: number
  konusma: Uint8Array
  /** zayıf sesler de (s, f gibi) */
  zayif: Uint8Array
  /** gırtlaktan gelen ses: soluk ve hışırtı buraya girmez */
  sesli: Uint8Array
  degisim: Float32Array
  kep: Int8Array
  db: Float32Array
  /** konuşma ile ortam sesi arasındaki fark (dB) */
  fark: number
}

const DCT = Array.from({ length: KEP }, (_, k) => Float32Array.from({ length: 80 }, (_, b) => Math.cos((Math.PI * (k + 1) * (b + 0.5)) / 80) / 40))
/** kazanc: ses düzeyi eşitlenirken uygulanan çarpan (dB); gerçek düzeye geri dönmek için */
export function sesOzeti(mel: Float32Array, kazanc = 0): SesOzeti {
  const T = mel.length / 80
  const db = new Float32Array(T)
  const alcak = new Float32Array(T)
  const f = new Float32Array(mel.length)
  const kep = new Int8Array(T * KEP)
  for (let t = 0; t < T; t++) {
    let q = 0
    let o = 0
    let a = 0
    for (let b = 0; b < 80; b++) {
      const g = Math.exp(mel[t * 80 + b])
      q += g
      if (b < 24) a += g
      o += mel[t * 80 + b]
    }
    db[t] = 10 * Math.log10(q + 1e-9) - kazanc
    alcak[t] = 10 * Math.log10(a + 1e-9) - kazanc
    for (let b = 0; b < 80; b++) f[t * 80 + b] = mel[t * 80 + b] - o / 80
    for (let k = 0; k < KEP; k++) {
      let c = 0
      for (let b = 0; b < 80; b++) c += mel[t * 80 + b] * DCT[k][b]
      kep[t * KEP + k] = Math.max(-127, Math.min(127, Math.round(c * 30)))
    }
  }
  const degisim = new Float32Array(T).fill(9)
  for (let t = 4; t < T - 4; t++) {
    let q = 0
    for (let b = 0; b < 80; b++) {
      const g = (k: number) => f[(t + k) * 80 + b]
      q += Math.abs(g(-4) + g(-3) + g(-2) - g(4) - g(3) - g(2)) / 3
    }
    degisim[t] = q / 80
  }
  return { db, alcak, degisim, kep }
}

/** Konuşma var mı, ses sürüyor mu? Eşikler ortama göre 20 sn'lik dilimlerde bulunur. */
export function akustik({ db, alcak, degisim, kep }: SesOzeti): Akustik {
  const T = db.length
  const sirali = db.slice().sort()
  const fark = T ? sirali[Math.floor(T * 0.92)] - sirali[Math.floor(T * 0.08)] : 0
  // tek karelik oynamaları yumuşat
  const yum = (d: Float32Array) => d.map((v, t) => (t && t < T - 1 ? (d[t - 1] + v + d[t + 1]) / 3 : v))
  db = yum(db)
  alcak = yum(alcak)
  const konusma = new Uint8Array(T)
  const zayif = new Uint8Array(T)
  const sesli = new Uint8Array(T)
  const PEN = 2000
  for (let b = 0; b < T; b += PEN) {
    const a = Math.max(0, Math.min(b - 500, T - PEN))
    const z = Math.min(T, Math.max(b + PEN + 500, a + PEN))
    const uclar = (d: Float32Array) => {
      const s = d.slice(a, z).sort()
      return [s[Math.floor(s.length * 0.08)], s[Math.floor(s.length * 0.92)]]
    }
    const [taban, tepe] = uclar(db)
    const [at, au] = uclar(alcak)
    const esik = taban + Math.max(6, 0.3 * (tepe - taban))
    const alt = taban + Math.max(4.5, 0.17 * (tepe - taban))
    const se = at + Math.max(8, 0.5 * (au - at))
    const sz = at + Math.max(5, 0.25 * (au - at))
    for (let t = b; t < Math.min(T, b + PEN); t++) {
      sesli[t] = alcak[t] > se ? 1 : 0
      // gürültülü yerde bütün bant bastırılır, gırtlak sesi alçak bantta yine seçilir
      konusma[t] = db[t] > esik || alcak[t] > se - 2 ? 1 : 0
      zayif[t] = db[t] > alt || alcak[t] > sz ? 1 : 0
    }
  }
  return { T, konusma, zayif, sesli, degisim, kep, db, fark }
}

function olc(a: Akustik, t0: number, t1: number, durgun: number): Olcu {
  const o: Olcu = { konusma: 0, sus: 0, susBas: t0, duragan: 0, durBas: t0, parca: [] }
  let sus = 0
  let dur = 0
  let ara = 0
  for (let t = Math.max(0, t0); t < Math.min(a.T, t1); t++) {
    if (a.konusma[t] && a.degisim[t] < durgun) {
      dur++
      ara = 0
      if (dur > o.duragan) {
        o.duragan = dur
        o.durBas = t - dur + 1
      }
    } else if (++ara > 3) dur = 0
    if (a.konusma[t]) o.konusma++
    if (a.zayif[t]) {
      const s = o.parca[o.parca.length - 1]
      if (s && sus < 3) s[1] = t + 1
      else o.parca.push([t, t + 1])
      sus = 0
    } else if (++sus > o.sus) {
      o.sus = sus
      o.susBas = t - sus + 1
    }
  }
  o.parca = o.parca.filter(([x, y]) => y - x >= 3)
  return o
}
/** Model bu aralıkta kelimenin başını duymuş mu? En iyi −logp; harf tutup parça tutmuyorsa cezalı. */
function kanitBul(e: Uint8Array, s: Sozluk, kelime: string, k0: number, k1: number): number {
  let en = 99
  for (let t = Math.max(0, k0); t < k1; t++)
    for (const p of s.ilk.get(kelime[0]) ?? []) {
      if (!p.bosluk) continue
      const v = e[t * 1025 + p.no] / 10
      const c = v + (kelime.startsWith(p.yazi) || p.yazi.startsWith(kelime) ? 0 : 1)
      if (c < en) en = c
    }
  return en
}

export function harfFarki(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let sol = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const ust = d[j]
      d[j] = Math.min(ust + 1, d[j - 1] + 1, sol + (a[i - 1] === b[j - 1] ? 0 : 1))
      sol = ust
    }
  }
  return d[b.length]
}

export interface Sonuc {
  takilma: Takilma[]
  /** her kelimenin son okunuşunun başı/sonu (sn); okunmadıysa undefined */
  zaman: ([number, number] | undefined)[]
  ilk: number
  son: number
  /** ayrintili istenirse: her aralık ve ipuçları (OZELLIK'er sayı) */
  aralik?: Aralik[]
  /** birleştirilmeden önceki işaretler */
  ham?: Takilma[]
  /** soru sınırının altında kalanlar: [kelime, kişi ayarı katılmamış güven] */
  zayif?: [number, number][]
  ipucu?: Float32Array
}

export function takilmaBul(e: Uint8Array, adim: Adim[], a: Akustik, metin: Metin, s: Sozluk, esik: Esik = ESIK, tart?: Tart, kisi: Kisi = {}, ayrintili = !!tart): Sonuc {
  const { kel, durak, soluk, serbest } = metin
  const W = kel.length
  const ses = adim.filter((d) => d.tur === 'cop' || s.parca[d.no].yazi)
  // baştaki ve sondaki metin dışı sesler sayılmaz
  const i0 = ses.findIndex((d) => d.tur === 'parca')
  let i1 = ses.length - 1
  while (i1 >= 0 && ses[i1].tur === 'cop') i1--
  const p = i0 < 0 ? [] : ses.slice(i0, i1 + 1)
  const zaman: ([number, number] | undefined)[] = []
  const bul: Takilma[] = []
  if (!p.length) return { takilma: [], zaman, ilk: 0, son: -1 }

  const boy = (d: Adim) => (d.tur === 'cop' ? Math.max(1, s.parca[d.no]?.yazi.length ?? 2) : s.parca[d.no].yazi.length)
  // parçanın sesi, işaretlendiği kareden sonra başlamış olabilir (susma öncesi erken işaret)
  const yer = p.map((d, sira) => {
    let t = d.t * 8
    const sonrasi = p[sira + 1] ? p[sira + 1].t * 8 : a.T
    let k = 0
    let sus = 0
    // önceki parçanın sesi bittikten sonrasına bak
    const once = sira ? p[sira - 1].t * 8 + boy(p[sira - 1]) * 6 : 0
    let i = Math.max(0, d.tur === 'parca' && d.bas === 0 ? t - 6 : Math.min(t - 6, Math.max(once, t - 24)))
    for (; i < Math.min(a.T, t + 60) && sus < 15; i++) {
      if (d.bas ? a.zayif[i] : a.konusma[i]) (k++, (sus = 0))
      else sus++
    }
    if (k < (d.bas ? 5 : 7) && sus >= 15) {
      while (i < a.T && !a.konusma[i]) i++
      // susmadan sonraki konuşma bu parçaya yer bırakmıyorsa sonraki parçaya aittir
      const pay = d.tur === 'parca' && d.bas > 0 ? boy(d) * 6 + 12 : -5
      if (i <= t + 14 || (i + pay < sonrasi && i < a.T - 5)) t = Math.max(t, Math.min(i, sonrasi))
      else {
        // geç işaret: ses çoktan bitmiş, parça ondan önceki konuşmaya ait
        let j = Math.max(0, t - 6)
        while (j > 0 && !a.zayif[j]) j--
        const onceki = sira ? p[sira - 1].t * 8 : 0
        t = Math.max(onceki + 2, Math.min(t, j - 6))
      }
    }
    return t
  })
  const ardisik = (o: Adim, x: Adim) => o.tur === 'parca' && x.kel === o.vKel && x.bas === o.vBas

  // kişinin kendi hızı: bir harfe düşen süre (ortanca)
  const hizlar: number[] = []
  for (let i = 0; i + 1 < p.length; i++) if (p[i + 1].tur === 'parca' && p[i + 1].bas > 0 && ardisik(p[i], p[i + 1])) hizlar.push((yer[i + 1] - yer[i]) / 100 / boy(p[i]))
  hizlar.sort((x, y) => x - y)
  const harf = hizlar.length > 20 ? Math.min(0.13, Math.max(0.05, hizlar[hizlar.length >> 1] * 0.95)) : esik.harf
  const oran = harf / esik.harf

  for (let i = 0; i < p.length; i++) {
    const x = p[i]
    if (x.tur !== 'parca') continue
    const t0 = yer[i] / 100
    const t1 = t0 + boy(x) * harf
    const z = zaman[x.kel]
    zaman[x.kel] = z && x.bas > 0 ? [z[0], t1] : [t0, t1]
    if (x.vKel > x.kel && x.vBas > 0) zaman[x.vKel] = [t1 - x.vBas * harf, t1]
  }

  // --- yolun kırıldığı yerler ---
  let ust = p[0].kel
  for (let i = 1; i < p.length; i++) {
    const o = p[i - 1]
    const x = p[i]
    if (x.tur === 'parca' && o.tur === 'parca') {
      if (!ardisik(o, x)) {
        const sn = yer[i] / 100
        const onSn = yer[i - 1] / 100
        const vardigi = o.vBas > 0 ? o.vKel : o.vKel - 1 // en son dokunulan kelime
        if (x.kel < o.vKel || (x.kel === o.vKel && x.bas < o.vBas)) bul.push({ tur: 'tekrar', kel: x.kel, t0: Math.min(onSn, zaman[vardigi]?.[0] ?? onSn), t1: sn, olcu: 1 })
        else {
          const yarida = o.vBas > 0
          const atlanan = x.kel - vardigi - 1
          if (atlanan > 0) {
            if (x.kel > ust && !serbest[vardigi + 1]) bul.push({ tur: 'atlama', kel: vardigi + 1, t0: onSn, t1: sn, olcu: atlanan })
          } else if (yarida) farkEkle(vardigi, i - 1, i)
        }
      }
    } else if (x.tur === 'cop' && (o.tur === 'parca' || o.kel !== x.kel)) {
      // metinde olmayan sesler: arka arkaya gelenler tek olay
      let j = i
      while (j + 1 < p.length && p[j + 1].tur === 'cop') j++
      const sonra = p[j + 1]
      const yazi = p.slice(i, j + 1).map((d) => s.parca[d.no]?.yazi ?? '').join('')
      const t0 = yer[i] / 100
      const t1 = yer[j + 1] / 100
      const yarida = o.tur === 'parca' && o.vBas > 0
      const vardigi = o.tur === 'parca' ? (yarida ? o.vKel : o.vKel - 1) : x.kel
      const atlanan = sonra.kel - vardigi - 1
      if (olc(a, yer[i] - 4, yer[j + 1], 9).konusma >= 6 && yazi) {
        if (yarida && (sonra.kel > o.vKel || sonra.bas > 0)) farkEkle(vardigi, i - 1, j + 1)
        else if (atlanan > 0) {
          const yerine = kel.slice(vardigi + 1, sonra.kel).join('')
          if (!serbest[vardigi + 1] && farkliMi(yazi, yerine)) bul.push({ tur: 'farkli', kel: vardigi + 1, t0, t1, olcu: atlanan, duyulan: yazi })
        } else {
          // fazladan ses: sıradaki kelimenin başına benziyorsa tekrar, değilse ekleme
          const h = kel[sonra.kel]
          const n = Math.min(yazi.length, h.length)
          const benzer = yazi[0] === h[0] && harfFarki(yazi.slice(0, n), h.slice(0, n)) <= n / 2
          if (benzer) bul.push({ tur: 'tekrar', kel: sonra.kel, t0, t1, olcu: 1 })
          else if (yazi.length >= 3 && !serbest[sonra.kel] && !(vardigi >= 0 && serbest[vardigi])) bul.push({ tur: 'ekleme', kel: sonra.kel, t0, t1, olcu: 1, duyulan: yazi })
        }
      }
    }
    if (x.kel > ust) ust = x.kel
  }
  function farkliMi(duyulan: string, yazilan: string) {
    const f = harfFarki(duyulan, yazilan)
    return f > 1 && f / Math.max(duyulan.length, yazilan.length) > esik.fark
  }
  /** yarım kalan ya da ortası farklı söylenen kelime: duyulanın tamamını yazılanla karşılaştırır */
  function farkEkle(w: number, i: number, j: number) {
    if (serbest[w]) return
    let b = i
    while (b > 0 && p[b - 1].kel === w && p[b].bas > 0) b--
    let c = j
    while (c < p.length && p[c].kel === w && p[c].bas > 0) c++
    const duyulan = p.slice(b, c).map((d) => s.parca[d.no]?.yazi ?? '').join('')
    if (farkliMi(duyulan, kel[w])) bul.push({ tur: 'farkli', kel: w, t0: yer[b] / 100, t1: (yer[c] ?? yer[c - 1] + 10) / 100, olcu: 1, duyulan })
  }

  // --- sesin kendisi: susma, uzatma, modelin yazmadığı yarım sesler ---
  const aralik: Aralik[] = []
  const yolda = bul.slice()
  for (let i = 1; i < p.length; i++) {
    const o = p[i - 1]
    const x = p[i]
    if (i === 1 && x.kel === o.kel) continue // kayıt başında ilk ses erken işaretlenebiliyor
    const icinde = ardisik(o, x) && x.bas > 0
    let d: Durak = 0
    let sol = false
    for (let w = o.kel; w < x.kel; w++) {
      d = Math.max(d, durak[w]) as Durak
      sol ||= soluk[w]
    }
    const m = olc(a, yer[i - 1], yer[i], esik.durgun)
    const sus = m.sus / 100
    const sinir = icinde ? esik.icSus : d === 0 ? (sol ? esik.solukSus : esik.araSus) : d === 1 ? esik.virgulSus : d === 2 ? esik.noktaSus : esik.paragrafSus
    const n = boy(o)
    const olagan = n * harf + (icinde ? 0 : 0.05) + (d ? 0.06 : 0)
    // kelimeden önce yarım kalmış ses var mı? "ge... gelen"
    let yarim = false
    let kanit = 99
    let ada = 0
    let adaSes = 0
    let kuyruk = 0
    if (x.tur === 'parca' && (ardisik(o, x) || (o.tur === 'parca' && x.bas === 0 && x.kel === o.vKel + 1))) {
      const z = yer[i]
      const par = m.parca
      const sonu = par.length && z - par[par.length - 1][1] < 4 ? par.length - 1 : par.length
      const bosluk = sonu >= 1 && (sonu < par.length ? par[sonu][0] : z) - par[sonu - 1][1] >= esik.bosluk * 100
      if (bosluk) {
        ada = par.slice(1, sonu).reduce((t, [b, c]) => t + c - b, 0) / 100
        adaSes = par.slice(1, sonu).reduce((t, [b, c]) => t + seslisi(a, b, c), 0) / 100
        kuyruk = (par[0][1] - yer[i - 1]) / 100 - olagan
        kanit = kanitBul(e, s, icinde ? kel[x.kel].slice(x.bas) : kel[x.kel], o.t + 1, Math.min(x.t, Math.ceil(par[sonu - 1][1] / 8) + 1))
        const sert = !icinde && /[pçtk]$/.test(kel[o.kel])
        yarim =
          sonu >= 4 || // art arda kopuk sesler: "k… k… k…"
          (adaSes >= esik.ada + (sert ? 0.04 : 0) && (d === 0 || kanit < esik.kanitZayif)) ||
          (ada >= esik.ada && kanit < esik.kanitZayif) ||
          (kuyruk > esik.fazla * oran * 0.7 && (d === 0 || kanit < esik.kanitZayif)) ||
          (kanit < esik.kanit && ada + Math.max(0, kuyruk) > 0.02)
      }
      if (!yarim && m.konusma / 100 - olagan > esik.fazla * oran && (d === 0 || kanit < esik.kanitZayif)) yarim = true
    }
    const uzadi = m.duragan / 100 > esik.uzat * Math.sqrt(oran) && Math.max(m.konusma, m.duragan) / 100 - olagan > esik.uzatFazla * oran
    if (ayrintili) {
      const yol = yolda.find((q) => q.t0 < yer[i] / 100 && q.t1 > yer[i - 1] / 100)?.tur
      const kb = zaman[x.kel]?.[0]
      aralik.push({
        o, x, a: yer[i - 1], b: Math.max(yer[i - 1] + 1, yer[i]), icinde, d, soluk: sol, m, n, olagan, harf,
        kelBas: icinde && kb !== undefined ? Math.round(kb * 100) : -1, kelime: kel[x.kel], onceki: kel[x.kel - 1] ?? '', ada, adaSes, kuyruk,
        kanit: kanit < 99 ? kanit : kanitBul(e, s, icinde ? kel[x.kel].slice(x.bas) : kel[x.kel], o.t + 1, x.t),
        kanitBas: icinde ? kanitBul(e, s, kel[x.kel], o.t + 1, x.t) : 12,
        kural: uzadi ? 2 : yarim || yol === 'tekrar' ? 1 : sus > sinir ? 3 : yol === 'atlama' ? 5 : yol ? 4 : 0,
      })
    }
    if (uzadi) {
      // uzatma sonraki parçanın sesine mi ait, öncekine mi?
      const sonraki = !icinde && m.durBas - yer[i - 1] > n * harf * 80
      bul.push({ tur: 'uzatma', kel: sonraki ? x.kel : o.kel, t0: m.durBas / 100, t1: (m.durBas + m.duragan) / 100, olcu: m.duragan / 100 })
    } else if (yarim) bul.push({ tur: 'tekrar', kel: x.kel, t0: yer[i - 1] / 100 + n * harf, t1: yer[i] / 100, olcu: 1 })
    // Durmada güven, sürenin sınıra oranıdır: sınırda 0, bir buçuk katında 2, dörtte üçünde −1,4.
    const durdu = Math.log(Math.max(0.01, sus) / sinir) / 0.2 + (kisi.durma ?? 0)
    if (tart ? durdu > SORU.durma && !icinde : sus > sinir) bul.push({ tur: 'durma', kel: x.kel, t0: m.susBas / 100, t1: (m.susBas + m.sus) / 100, olcu: sus, guven: durdu })
  }
  const sonuc: Sonuc = { takilma: birlestir(bul.filter((x) => x.kel < W)), zaman, ilk: p[0].kel, son: ust }
  if (!ayrintili) return sonuc
  const ipucu = new Float32Array(aralik.length * OZELLIK)
  const fazla = (q?: Aralik) => (q ? Math.max(-1, Math.min(3, (q.b - q.a) / 100 - q.olagan)) : 0)
  aralik.forEach((q, i) => ipuclari(q, a, e, s, [fazla(aralik[i - 1]), fazla(aralik[i + 1])], ipucu, i * OZELLIK))
  if (!tart) return { ...sonuc, aralik, ipucu }
  // Tekrar, uzatma ve kelime içinde donmaya model karar verir; metinle uyuşmayan sözler ve uzun durmalar kuralla kalır.
  const l = bul.filter((x) => x.tur !== 'tekrar' && x.tur !== 'uzatma')
  const zayif: [number, number][] = []
  aralik.forEach((q, i) => {
    const { m } = q
    const uzun = m.duragan / 100
    const tur: 'tekrar' | 'uzatma' | 'durma' = q.kural === 2 || (q.kural !== 1 && uzun > 0.2 && uzun > m.sus / 100) ? 'uzatma' : q.icinde && q.kural !== 1 && m.sus / 100 > 0.25 ? 'durma' : 'tekrar'
    const ham = tart(ipucu, i)
    const guven = ham + (kisi[tur] ?? 0)
    if (guven <= SORU[tur]) {
      if (ham > -6) zayif.push([q.x.kel, ham])
      return
    }
    if (tur === 'uzatma') l.push({ tur, kel: !q.icinde && m.durBas - q.a > q.n * harf * 80 ? q.x.kel : q.o.kel, t0: m.durBas / 100, t1: (m.durBas + m.duragan) / 100, olcu: uzun, guven })
    else if (tur === 'durma') l.push({ tur, kel: q.x.kel, t0: m.susBas / 100, t1: (m.susBas + m.sus) / 100, olcu: m.sus / 100, guven })
    else l.push({ tur, kel: q.x.kel, t0: Math.min(q.b / 100 - 0.05, q.a / 100 + q.n * harf), t1: q.b / 100, olcu: 1, guven })
  })
  const ham = l.filter((x) => x.kel < W)
  return { ...sonuc, takilma: birlestir(ham), aralik, ipucu, ham, zayif }
}

const ONCELIK: Record<TakilmaTuru, number> = { tekrar: 6, uzatma: 5, farkli: 4, atlama: 3, ekleme: 2, durma: 1 }
/** Doğrudan sayılacak kadar emin mi? */
export const kesinMi = (x: Takilma) => x.guven === undefined || x.guven >= (KESIN[x.tur as keyof typeof KESIN] ?? 0)
/** Aynı yerdeki işaretler tek takılmadır: "b… b… ben" üç değil bir. Emin olunan bir işaretin yanındaki soru düşer. */
export function birlestir(l: Takilma[]): Takilma[] {
  const kesin = grupla(l.filter(kesinMi))
  const soru = grupla(l.filter((x) => !kesinMi(x))).filter((x) => !kesin.some((k) => x.t0 - k.t1 < 0.35 && k.t0 - x.t1 < 0.35 && Math.abs(x.kel - k.kel) <= 1 + (k.tur === 'atlama' ? k.olcu : 0)))
  return [...kesin, ...soru].sort((a, b) => a.t0 - b.t0 || a.kel - b.kel)
}
function grupla(l: Takilma[]): Takilma[] {
  const r: Takilma[] = []
  for (const x of [...l].sort((a, b) => a.t0 - b.t0 || a.kel - b.kel)) {
    const o = r[r.length - 1]
    if (o && x.t0 - o.t1 < 0.35 && Math.abs(x.kel - o.kel) <= 1) {
      const us = ONCELIK[x.tur] > ONCELIK[o.tur] ? x : o
      const topla = x.tur === o.tur && (x.tur === 'tekrar' || x.tur === 'atlama')
      const guven = us.guven === undefined ? undefined : Math.max(us.guven, x.guven ?? -9, o.guven ?? -9)
      r[r.length - 1] = { ...us, ...(guven !== undefined && { guven }), t0: Math.min(o.t0, x.t0), t1: Math.max(o.t1, x.t1), olcu: topla ? o.olcu + x.olcu : x.tur === o.tur ? Math.max(o.olcu, x.olcu) : us.olcu }
    } else r.push({ ...x })
  }
  return r
}
