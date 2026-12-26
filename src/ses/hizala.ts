// Söylenenle kitaptaki metni eşler. Model her 80 ms için 1025 hece parçasının olasılığını verir;
// burada metin boyunca en olası yol aranır. Yol geri dönebilir (tekrar), fazladan ses yutabilir
// (metinde olmayan ses), kelime atlayabilir. Takılmalar bu yolun kırıldığı yerlerdir.
export const BOS = 1024
export const CIKTI = 1025
export const KARE = 0.08 // sn

export interface Sozluk {
  /** ilk harf → parçalar */
  ilk: Map<string, { no: number; yazi: string; bosluk: boolean }[]>
  noktalama: number[]
  kesme: number[]
  parca: { yazi: string; bosluk: boolean }[]
}
export function sozlukKur(satirlar: string[]): Sozluk {
  const s: Sozluk = { ilk: new Map(), noktalama: [], kesme: [], parca: [] }
  satirlar.forEach((ham, no) => {
    const bosluk = ham.startsWith('▁')
    const yazi = ham.replace('▁', '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
    s.parca[no] = { yazi: '', bosluk }
    if (no === BOS || ham === '<unk>' || ham === '<pad>') return
    if (/^[a-zçğıöşü]+$/.test(yazi)) {
      s.parca[no].yazi = yazi
      const l = s.ilk.get(yazi[0]) ?? []
      l.push({ no, yazi, bosluk })
      s.ilk.set(yazi[0], l)
    } else (/['’]/.test(yazi) ? s.kesme : s.noktalama).push(no)
  })
  return s
}

export const CEZA = {
  bitisik: 1.2, // kelime arası konmamış
  ayrik: 1.2, // kelimenin içine boşluk konmuş
  tekrar: 3, // kelimenin başına dönme
  geri: 5, // önceki kelimelere dönme
  atla: 4.5, // kelimeyi atlama
  yarim: 5.5, // kelimenin kalanını bırakma
  coklu: 16, // birkaç kelime ya da satır atlama
  uzak: 14, // paragraf ya da sayfa atlama (üç kelime üst üste tutunca)
  copGir: 1.5, // metinde olmayan sese girme
  cop: 2.6, // metinde olmayan her parça
}
export type Ceza = typeof CEZA
const EKSI = -1e9
const GERI = 6

export type Adim =
  /** kel/bas: parçanın başladığı yer, vKel/vBas: bittiği yer (kelime sonu = sonraki kelimenin başı) */
  | { tur: 'parca'; t: number; kel: number; bas: number; vKel: number; vBas: number; no: number }
  | { tur: 'cop'; t: number; kel: number; bas: number; no: number }

interface Dugumler {
  kok: Int32Array // kelimenin ilk durumu
  hBas: Int32Array // kelimenin ilk düğümü
  dKel: Int32Array
  dHarf: Int32Array
  okKay: Int32Array
  okVar: Int32Array
  okNo: Int32Array
  okCez: Float32Array
  okIlk: Int32Array // kelimenin ilk oku
}

function agKur(kel: string[], s: Sozluk, c: Ceza): Dugumler {
  const W = kel.length
  const hBas = new Int32Array(W + 2)
  for (let w = 0; w < W; w++) hBas[w + 1] = hBas[w] + kel[w].length
  hBas[W + 1] = hBas[W] + 1
  const D = hBas[W] + 1
  const dKel = new Int32Array(D)
  const dHarf = new Int32Array(D)
  const kay: number[] = []
  const varis: number[] = []
  const no: number[] = []
  const cez: number[] = []
  const okIlk = new Int32Array(W + 2)
  const ok = (a: number, b: number, n: number, z: number) => (kay.push(a), varis.push(b), no.push(n), cez.push(z))
  for (let w = 0; w <= W; w++) {
    okIlk[w] = kay.length
    const y = kel[w] ?? ''
    for (let i = 0; i < Math.max(1, y.length); i++) {
      const u = hBas[w] + i
      dKel[u] = w
      dHarf[u] = i
      if (i === 0) for (const n of s.noktalama) ok(u, u, n, 0)
      for (const n of s.kesme) ok(u, u, n, i ? 0 : 0.5)
      for (const p of s.ilk.get(y[i]) ?? [])
        if (i + p.yazi.length > y.length) {
          // iki kelime bitişik yazılmış olabilir: "raporlar da" → "raporlarda"
          const z = kel[w + 1]
          const kalan = p.yazi.length - (y.length - i)
          if (z && z.length > kalan && p.yazi === y.slice(i) + z.slice(0, kalan)) ok(u, hBas[w + 1] + kalan, p.no, c.bitisik)
          else if (z && z.length === kalan && p.yazi === y.slice(i) + z) ok(u, hBas[w + 2], p.no, c.bitisik)
        } else if (y.startsWith(p.yazi, i)) ok(u, u + p.yazi.length, p.no, i === 0 ? (p.bosluk || w === 0 ? 0 : c.bitisik) : p.bosluk ? c.ayrik : 0)
    }
  }
  okIlk[W + 1] = kay.length
  const kok = new Int32Array(W + 2)
  for (let w = 0; w <= W + 1; w++) kok[w] = 2 * hBas[Math.min(w, W + 1)] + okIlk[w]
  return { kok, hBas, dKel, dHarf, okKay: Int32Array.from(kay), okVar: Int32Array.from(varis), okNo: Int32Array.from(no), okCez: Float32Array.from(cez), okIlk }
}

/** Modelin serbestçe yazdığı art arda üç kelime metinde tek bir yerde geçiyorsa orası çapadır. */
function capaBul(e: Uint8Array, enBuyuk: Int16Array, kel: string[], s: Sozluk): Map<number, number> {
  const yer = new Map<string, number>()
  for (let i = 0; i + 2 < kel.length; i++) {
    const a = kel[i] + ' ' + kel[i + 1] + ' ' + kel[i + 2]
    yer.set(a, yer.has(a) ? -1 : i + 3)
  }
  const r = new Map<number, number>()
  const son: string[] = []
  let k = ''
  let once = -1
  for (let t = 0; t < enBuyuk.length; t++) {
    const n = enBuyuk[t]
    if (e[t * CIKTI + BOS] < e[t * CIKTI + n]) {
      once = -1
      continue
    }
    if (once === n) continue
    once = n
    const p = s.parca[n]
    if (p.bosluk || !p.yazi) {
      if (k) son.push(k)
      k = ''
      if (son.length >= 3) {
        const u = son.slice(-3)
        const y = yer.get(u.join(' '))
        if (y !== undefined && y > 0 && u.join('').length >= 12) r.set(t - 1, y)
      }
    }
    k += p.yazi
  }
  return r
}

/** e: T x 1025, −logp·10 (Uint8). kel: okunacak kelimeler (küçük harf). Söylenenin adımlarını döndürür. */
export function hizala(e: Uint8Array, kel: string[], s: Sozluk, c: Ceza = CEZA): { adim: Adim[]; sonKel: number; skor: number } {
  const T = e.length / CIKTI
  const W = kel.length
  const g = agKur(kel, s, c)
  const D = g.hBas[W] + 1
  const A = g.okKay.length
  // durum numaraları: [0,D) boş, [D,2D) çöp, [2D,2D+A) ok
  let onc = new Float32Array(2 * D + A).fill(EKSI)
  let sim = new Float32Array(2 * D + A).fill(EKSI)
  const iyi = new Float32Array(D).fill(EKSI) // düğüme varan en iyi
  const iyiS = new Int32Array(D)
  const iyiP = new Int32Array(D)
  const iki = new Float32Array(D).fill(EKSI) // başka parçayla biten ikinci en iyi
  const ikiS = new Int32Array(D)
  let lo = 0
  let hi = Math.min(W, 60)
  let tut = 0
  const izler: { lo: number; d0: number; dn: number; a0: number; iz: Int32Array }[] = []
  const adim: Adim[] = []
  const enBuyuk = new Int16Array(T)
  let kapT = 0
  for (let t = 0; t < T; t++) {
    let m = 0
    for (let v = 1; v < BOS; v++) if (e[t * CIKTI + v] < e[t * CIKTI + m]) m = v
    enBuyuk[t] = m
  }
  const sun = (d: number, puan: number, durum: number, p: number) => {
    if (puan > iyi[d]) {
      if (iyiP[d] !== p) {
        iki[d] = iyi[d]
        ikiS[d] = iyiS[d]
      }
      iyi[d] = puan
      iyiS[d] = durum
      iyiP[d] = p
    } else if (p !== iyiP[d] && puan > iki[d]) {
      iki[d] = puan
      ikiS[d] = durum
    }
  }
  const topla = (l: number, h: number, dizi: Float32Array, t: number) => {
    const d0 = g.hBas[l]
    const d1 = h >= W ? D : g.hBas[h + 1]
    iyi.fill(EKSI, d0, d1)
    iki.fill(EKSI, d0, d1)
    for (let d = d0; d < d1; d++) {
      iyiP[d] = -1
      if (dizi[d] > EKSI) sun(d, dizi[d], d, -1)
      if (dizi[D + d] > EKSI) sun(d, dizi[D + d], D + d, enBuyuk[t])
    }
    for (let a = g.okIlk[l], a1 = g.okIlk[Math.min(h, W) + 1]; a < a1; a++) {
      const v = g.okVar[a]
      if (v < d1 && dizi[2 * D + a] > EKSI) sun(v, dizi[2 * D + a], 2 * D + a, g.okNo[a])
    }
    // atlamalar: önce ileri, sonra geri
    const sonW = Math.min(h, W)
    const top: [number, number, number][] = []
    for (let w = l; w <= sonW; w++) {
      const b = g.hBas[w]
      const n = w < W ? kel[w].length : 1
      let en = iyi[b]
      let es = iyiS[b]
      let ep = iyiP[b]
      let k = c.atla
      for (let i = 1; i < n; i++)
        if (iyi[b + i] - c.yarim > en - c.atla && iyi[b + i] > EKSI) {
          if (iyi[b + i] - c.yarim > en - k) {
            en = iyi[b + i]
            es = iyiS[b + i]
            ep = iyiP[b + i]
            k = c.yarim
          }
        }
      top.push([en, es, ep])
      if (w < sonW && en > EKSI) sun(g.hBas[w + 1], en - k, es, ep)
    }
    // çoklu atlama
    let cEn = EKSI
    let cS = 0
    let cP = -1
    for (let w = l; w <= sonW; w++) {
      const b = g.hBas[w]
      if (cEn - c.coklu > iyi[b]) sun(b, cEn - c.coklu, cS, cP)
      if (iyi[b] > cEn) {
        cEn = iyi[b]
        cS = iyiS[b]
        cP = iyiP[b]
      }
    }
    // geri dönüşler
    for (let w = l; w <= sonW; w++) {
      const b = g.hBas[w]
      const n = w < W ? kel[w].length : 0
      let en = EKSI
      let es = 0
      let ep = -1
      for (let i = 1; i <= n && b + i < d1; i++)
        if (iyi[b + i] > en) {
          en = iyi[b + i]
          es = iyiS[b + i]
          ep = iyiP[b + i]
        }
      if (en > EKSI) {
        sun(b, en - c.tekrar, es, ep)
        for (let k = 1; k <= GERI && w - k >= l; k++) sun(g.hBas[w - k], en - c.geri, es, ep)
      }
    }
  }
  const geriIz = (sonDurum: number, sonT: number, dur: number) => {
    // sonT karesindeki durumdan başlayıp izler boyunca geri gider
    const y: Int32Array = new Int32Array(sonT - kapT + 1)
    let q = sonDurum
    for (let t = sonT; t >= kapT; t--) {
      y[t - kapT] = q
      const z = izler[t - kapT]
      const i = q < D ? q - z.d0 : q < 2 * D ? z.dn + (q - D - z.d0) : 2 * z.dn + (q - 2 * D - z.a0)
      q = z.iz[i]
    }
    return y.subarray(0, dur - kapT)
  }
  const yaz = (y: Int32Array, t0: number) => {
    for (let i = 0; i < y.length; i++) {
      const q = y[i]
      const t = t0 + i
      if (q < D) continue
      const oncQ = i ? y[i - 1] : sonYazilan
      if (q < 2 * D) {
        if (oncQ === q && t > 0 && enBuyuk[t] === enBuyuk[t - 1]) continue
        const d = q - D
        adim.push({ tur: 'cop', t, kel: g.dKel[d], bas: g.dHarf[d], no: enBuyuk[t] })
      } else {
        if (oncQ === q) continue
        const a = q - 2 * D
        const d = g.okKay[a]
        const v = g.okVar[a]
        adim.push({ tur: 'parca', t, kel: g.dKel[d], bas: g.dHarf[d], vKel: g.dKel[v], vBas: g.dHarf[v], no: g.okNo[a] })
      }
    }
    if (y.length) sonYazilan = y[y.length - 1]
  }
  let sonYazilan = -1
  let enIyi = EKSI
  let enS = 0
  const capa = capaBul(e, enBuyuk, kel, s)
  // okumaya metnin ilerisinden başlanmışsa pencere oraya kurulur
  for (const [t, q] of capa) {
    if (t < 250 && q > 45) {
      lo = Math.max(0, q - 40)
      hi = Math.min(W, q + 40)
    }
    break
  }
  const temizle = (a: number, b: number) => {
    // a..b kelimelerinin önceki kareden kalan değerlerini siler
    if (b < a) return
    const d0 = g.hBas[a]
    const d1 = b >= W ? D : g.hBas[b + 1]
    onc.fill(EKSI, d0, d1)
    onc.fill(EKSI, D + d0, D + d1)
    onc.fill(EKSI, 2 * D + g.okIlk[a], 2 * D + g.okIlk[b + 1])
    iyi.fill(EKSI, d0, d1)
    iki.fill(EKSI, d0, d1)
    iyiP.fill(-1, d0, d1)
  }
  for (let t = 0; t < T; t++) {
    const b = t * CIKTI
    const bos = -e[b + BOS] / 10
    const cop = -e[b + enBuyuk[t]] / 10
    let pl = lo
    let ph = hi
    if (t === 0) {
      // herhangi bir yerden başlanabilir: ilk kelimeler bedava, sonrası az ceza
      iyi.fill(EKSI)
      iki.fill(EKSI)
      for (let w = lo; w <= hi; w++) (iyi[g.hBas[w]] = w ? -4 - (w - lo) * 0.1 : 0), (iyiS[g.hBas[w]] = -1), (iyiP[g.hBas[w]] = -1)
    } else {
      topla(lo, hi, onc, t - 1)
      // pencere en iyi yolun çevresinde
      const w = enS < 0 ? 0 : g.dKel[enS < D ? enS : enS < 2 * D ? enS - D : g.okKay[enS - 2 * D]]
      pl = Math.max(0, w - 25)
      ph = Math.min(W, w + 60)
      // yol başka yere atlamışsa (paragraf ya da sayfa atlama) model üç kelimeyi üst üste orada duymuştur
      const q = capa.get(t - 1)
      if (q !== undefined && (q > w + 12 || q < w - 8) && Math.abs(q - w) < 3000) {
        pl = Math.min(pl, Math.max(0, q - 5))
        ph = Math.max(ph, Math.min(W, q + 60))
        tut = t + 40
      } else if (t < tut) {
        pl = Math.min(pl, lo)
        ph = Math.max(ph, hi)
      }
      temizle(pl, Math.min(ph, lo - 1))
      temizle(Math.max(pl, hi + 1), ph)
      if (q !== undefined && q >= pl && q <= ph && (q > w + 12 || q < w - 8)) sun(g.hBas[q], enIyi - c.uzak, enS, enBuyuk[t - 1])
    }
    const d0 = g.hBas[pl]
    const d1 = ph >= W ? D : g.hBas[ph + 1]
    const a0 = g.okIlk[pl]
    const a1 = g.okIlk[ph + 1]
    const dn = d1 - d0
    const iz = new Int32Array(2 * dn + a1 - a0).fill(-1)
    enIyi = EKSI
    for (let d = d0; d < d1; d++) {
      const v = iyi[d]
      // boş
      let p = v + bos
      if (p < EKSI) p = EKSI
      sim[d] = p
      iz[d - d0] = v > EKSI ? iyiS[d] : -1
      if (p > enIyi) (enIyi = p), (enS = d)
      // çöp
      const giris = v - c.copGir - c.cop
      const surer = t ? onc[D + d] - (enBuyuk[t] === enBuyuk[t - 1] ? 0 : c.cop) : EKSI
      let k = Math.max(giris, surer) + cop
      if (k < EKSI) k = EKSI
      sim[D + d] = k
      iz[dn + d - d0] = surer >= giris ? D + d : iyiS[d]
      if (k > enIyi) (enIyi = k), (enS = D + d)
    }
    for (let a = a0; a < a1; a++) {
      const u = g.okKay[a]
      const n = g.okNo[a]
      const giris = iyiP[u] !== n ? iyi[u] : iki[u]
      const surer = t ? onc[2 * D + a] : EKSI
      const gg = giris - g.okCez[a]
      let k = Math.max(gg, surer) - e[b + n] / 10
      if (k < EKSI) k = EKSI
      sim[2 * D + a] = k
      iz[2 * dn + a - a0] = surer >= gg ? 2 * D + a : iyiP[u] !== n ? iyiS[u] : ikiS[u]
      if (k > enIyi) (enIyi = k), (enS = 2 * D + a)
    }
    izler.push({ lo: pl, d0, dn, a0, iz })
    lo = pl
    hi = ph
    ;[onc, sim] = [sim, onc]
    // belleği küçük tut: 60 sn'de bir, son 20 sn dışındaki yol kesinleşir
    if (t - kapT >= 750) {
      const son = t - 250
      yaz(geriIz(enS, t, son), kapT)
      izler.splice(0, son - kapT)
      kapT = son
    }
  }
  if (T) yaz(geriIz(enS, T - 1, T), kapT)
  const sonKel = adim.length ? adim[adim.length - 1].kel : 0
  return { adim, sonKel, skor: enIyi / Math.max(1, T) }
}
