// Mikrofonun hızını (44100, 48000…) modelin istediği 16000 örneğe indirir. Parça parça çalışır.
import { HZ } from './oznitelik.ts'

const YARI = 16 // çıkış örneği başına süzgecin yarı genişliği
const ADIM = 64 // iki örnek arası kaç ara noktada hesaplansın

export class Ornekle {
  private oran: number
  private cekirdek: Float32Array
  private yari: number
  private kalan = new Float32Array(0)
  /** kalan dizisinin başının girişteki yeri */
  private bas = 0
  private cikis = 0
  constructor(kaynakHz: number) {
    this.oran = kaynakHz / HZ
    const o = Math.max(1, this.oran)
    this.yari = Math.ceil(YARI * o)
    // pencereli sinc: 8 kHz üstünü keser
    this.cekirdek = new Float32Array(this.yari * ADIM + 2)
    for (let i = 0; i < this.cekirdek.length; i++) {
      const x = i / ADIM
      const u = x / this.yari
      const y = (Math.PI * x * 0.94) / o
      this.cekirdek[i] = u >= 1 ? 0 : ((x ? Math.sin(y) / y : 1) * 0.94 * (0.42 + 0.5 * Math.cos(Math.PI * u) + 0.08 * Math.cos(2 * Math.PI * u))) / o
    }
  }
  ver(x: Float32Array): Float32Array {
    if (this.oran === 1) return x
    const y = new Float32Array(this.kalan.length + x.length)
    y.set(this.kalan)
    y.set(x, this.kalan.length)
    const son = this.bas + y.length
    const r: number[] = []
    for (;;) {
      const p = this.cikis * this.oran
      if (p + this.yari + 1 >= son) break
      let t = 0
      const a = Math.max(this.bas, Math.ceil(p - this.yari))
      const b = Math.floor(p + this.yari)
      for (let i = a; i <= b; i++) t += y[i - this.bas] * this.cekirdek[Math.round(Math.abs(i - p) * ADIM)]
      r.push(t)
      this.cikis++
    }
    const at = Math.max(0, Math.min(y.length, Math.floor(this.cikis * this.oran) - this.yari - 1 - this.bas))
    this.kalan = y.slice(at)
    this.bas += at
    return Float32Array.from(r)
  }
}
