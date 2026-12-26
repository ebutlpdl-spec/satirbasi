// Sesten sayısal özellik çıkarır. Model 80 bantlı log-mel ister (NeMo ayarları);
// aynı çerçeveler suskunluk ve uzatma ölçümünde de kullanılır.
export const HZ = 16000
export const ADIM = 160 // 10 ms
const N = 512
const BANT = 80

const pencere = (() => {
  const p = new Float64Array(N)
  for (let i = 0; i < 400; i++) p[56 + i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 399)
  return p
})()

const melTablo = (() => {
  const f = (m: number) => (m < 15 ? (m * 200) / 3 : 1000 * Math.exp((Math.log(6.4) / 27) * (m - 15)))
  const ust = 15 + Math.log(8) / (Math.log(6.4) / 27)
  const uc = Array.from({ length: BANT + 2 }, (_, i) => f((ust * i) / (BANT + 1)))
  return Array.from({ length: BANT }, (_, b) => {
    const [a, o, c] = [uc[b], uc[b + 1], uc[b + 2]]
    const satir: [number, number][] = []
    for (let k = 0; k <= N / 2; k++) {
      const h = (k * HZ) / N
      const v = Math.min((h - a) / (o - a), (c - h) / (c - o))
      if (v > 0) satir.push([k, (v * 2) / (c - a)])
    }
    return satir
  })
})()

const cos = new Float64Array(N / 2)
const sin = new Float64Array(N / 2)
const ters = new Uint16Array(N)
for (let i = 0; i < N / 2; i++) {
  cos[i] = Math.cos((2 * Math.PI * i) / N)
  sin[i] = -Math.sin((2 * Math.PI * i) / N)
}
for (let i = 0; i < N; i++) {
  let r = 0
  for (let b = 0; b < 9; b++) if (i & (1 << b)) r |= 1 << (8 - b)
  ters[i] = r
}

function fft(re: Float64Array, im: Float64Array) {
  for (let i = 0; i < N; i++) {
    const j = ters[i]
    if (j > i) {
      const a = re[i]
      re[i] = re[j]
      re[j] = a
      const b = im[i]
      im[i] = im[j]
      im[j] = b
    }
  }
  for (let boy = 2; boy <= N; boy <<= 1) {
    const yari = boy >> 1
    const adim = N / boy
    for (let i = 0; i < N; i += boy)
      for (let j = 0, k = 0; j < yari; j++, k += adim) {
        const a = i + j
        const b = a + yari
        const x = re[b] * cos[k] - im[b] * sin[k]
        const y = re[b] * sin[k] + im[b] * cos[k]
        re[b] = re[a] - x
        im[b] = im[a] - y
        re[a] += x
        im[a] += y
      }
  }
}

/** Ses düzeyini eşitler: konuşulan yerler hep aynı yükseklikte olsun. */
export function duzle(x: Float32Array): Float32Array {
  return kazancla(x, kazancBul(x))
}
export function kazancla(x: Float32Array, c: number): Float32Array {
  const y = new Float32Array(x.length)
  for (let i = 0; i < x.length; i++) y[i] = Math.max(-1, Math.min(1, x[i] * c))
  return y
}
export function kazancBul(x: Float32Array): number {
  const n = Math.floor(x.length / 320)
  if (!n) return 1
  const e = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0
    for (let j = i * 320; j < (i + 1) * 320; j++) s += x[j] * x[j]
    e[i] = s / 320
  }
  const esik = Float64Array.from(e).sort()[Math.floor(n * 0.6)]
  let t = 0
  let k = 0
  for (const v of e) if (v >= esik) (t += v), k++
  return Math.min(200, 0.07 / Math.sqrt(t / k + 1e-12))
}

/** log-mel: çerçeve başına 80 değer, ardışık dizilir (T x 80). */
export function logMel(x: Float32Array): Float32Array {
  const T = Math.floor(x.length / ADIM)
  const cik = new Float32Array(T * BANT)
  const re = new Float64Array(N)
  const im = new Float64Array(N)
  const guc = new Float64Array(N / 2 + 1)
  for (let t = 0; t < T; t++) {
    const bas = t * ADIM - N / 2
    for (let i = 0; i < N; i++) {
      const p = bas + i
      re[i] = p >= 0 && p < x.length ? (x[p] - (p ? 0.97 * x[p - 1] : 0)) * pencere[i] : 0
      im[i] = 0
    }
    fft(re, im)
    for (let k = 0; k <= N / 2; k++) guc[k] = re[k] * re[k] + im[k] * im[k]
    for (let b = 0; b < BANT; b++) {
      let s = 0
      for (const [k, a] of melTablo[b]) s += guc[k] * a
      cik[t * BANT + b] = Math.log(s + 2 ** -24)
    }
  }
  return cik
}

/** Modelin girdisi: bant bant ortalama 0, sapma 1 (80 x T). */
export function modelGirdisi(mel: Float32Array): Float32Array {
  const T = mel.length / BANT
  const g = new Float32Array(mel.length)
  for (let b = 0; b < BANT; b++) {
    let o = 0
    for (let t = 0; t < T; t++) o += mel[t * BANT + b]
    o /= T
    let s = 0
    for (let t = 0; t < T; t++) s += (mel[t * BANT + b] - o) ** 2
    s = Math.sqrt(s / Math.max(1, T - 1)) + 1e-5
    for (let t = 0; t < T; t++) g[b * T + t] = (mel[t * BANT + b] - o) / s
  }
  return g
}
