// Ses kaydını küçültür (IMA ADPCM, örnek başına 4 bit): dakikası yarım MB. Tarayıcının kayıt biçimlerine
// bağlı kalınmaz; ölçümdeki zamanlar kayıttakiyle birebir aynıdır.
import { HZ } from './oznitelik.ts'

const ADIMLAR = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767]
const KAY = [-1, -1, -1, -1, 2, 4, 6, 8]
const kenet = (n: number, a: number, b: number) => (n < a ? a : n > b ? b : n)
/** Kodlayan ve çözen aynı adımı atar. */
class Durum {
  v = 0
  i = 0
  coz(k: number) {
    const a = ADIMLAR[this.i]
    let f = a >> 3
    if (k & 4) f += a
    if (k & 2) f += a >> 1
    if (k & 1) f += a >> 2
    this.v = kenet(this.v + (k & 8 ? -f : f), -32768, 32767)
    this.i = kenet(this.i + KAY[k & 7], 0, 88)
    return this.v
  }
}
export class Sikistir {
  private d = new Durum()
  private parca: Uint8Array[] = []
  private yarim = -1
  ekle(x: Float32Array) {
    const y = new Uint8Array((x.length + (this.yarim >= 0 ? 1 : 0)) >> 1)
    let n = 0
    for (let j = 0; j < x.length; j++) {
      const s = kenet(Math.round(x[j] * 32767), -32768, 32767)
      const a = ADIMLAR[this.d.i]
      let f = s - this.d.v
      let k = 0
      if (f < 0) (k = 8), (f = -f)
      if (f >= a) (k |= 4), (f -= a)
      if (f >= a >> 1) (k |= 2), (f -= a >> 1)
      if (f >= a >> 2) k |= 1
      this.d.coz(k)
      if (this.yarim < 0) this.yarim = k
      else (y[n++] = this.yarim | (k << 4)), (this.yarim = -1)
    }
    this.parca.push(y)
  }
  bitir(): ArrayBuffer {
    const y = new Uint8Array(this.parca.reduce((t, p) => t + p.length, 0))
    let i = 0
    for (const p of this.parca) (y.set(p, i), (i += p.length))
    return y.buffer
  }
}
export function ac(b: ArrayBuffer): Int16Array<ArrayBuffer> {
  const u = new Uint8Array(b)
  const d = new Durum()
  const y = new Int16Array(u.length * 2)
  for (let i = 0; i < u.length; i++) (y[2 * i] = d.coz(u[i] & 15)), (y[2 * i + 1] = d.coz(u[i] >> 4))
  return y
}
/** Dinlenebilir dosya. Kısık kayıt duyulur seviyeye çıkarılır. */
export function wavYap(b: ArrayBuffer): Blob {
  const x = ac(b)
  // en yüksek tek sese değil, sesin genel tepesine bakılır (kapı çarpması sesi kısmasın)
  const tepe: number[] = []
  for (let i = 0; i < x.length; i += 800) {
    let m = 0
    for (let j = i; j < Math.min(x.length, i + 800); j += 2) m = Math.max(m, Math.abs(x[j]))
    tepe.push(m)
  }
  tepe.sort((p, q) => p - q)
  const c = kenet(22000 / Math.max(1, tepe[Math.floor(tepe.length * 0.97)] ?? 1), 1, 12)
  if (c > 1.05) for (let i = 0; i < x.length; i++) x[i] = kenet(x[i] * c, -32768, 32767)
  const h = new DataView(new ArrayBuffer(44))
  const yaz = (i: number, s: string) => [...s].forEach((k, j) => h.setUint8(i + j, k.charCodeAt(0)))
  yaz(0, 'RIFF'); h.setUint32(4, 36 + x.byteLength, true); yaz(8, 'WAVEfmt ')
  h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, HZ, true); h.setUint32(28, HZ * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true)
  yaz(36, 'data'); h.setUint32(40, x.byteLength, true)
  return new Blob([h.buffer, x], { type: 'audio/wav' })
}
