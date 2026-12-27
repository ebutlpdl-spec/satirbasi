// Kayıt sürerken sesi ~20 sn'lik parçalarda modele verir; sonuçları uç uca ekler.
// Böylece "Bitir"e basınca beklenmez ve uzun kayıt belleği doldurmaz.
import { CIKTI } from './hizala.ts'
import { HZ, kazancBul, kazancla, logMel, modelGirdisi } from './oznitelik.ts'
import { KEP, sesOzeti, type SesOzeti } from './takilma.ts'

/** girdi: 80 x T. Çıktı: her 80 ms için 1025 log-olasılık. */
export type Model = (girdi: Float32Array, T: number) => Promise<Float32Array>

const KARE = 1280 // 80 ms
const PARCA = 20 * HZ
const ARAMA = 6 * HZ
const PAY = 20 * KARE // komşu parçadan 1,6 sn: model kenarda bağlamsız kalmasın

export class Akis {
  private tampon: Float32Array[] = []
  private boy = 0
  /** tamponun başının kayıttaki yeri (örnek) */
  private bas = 0
  /** işlenmiş son nokta (örnek) */
  private kesim = 0
  private e: Uint8Array[] = []
  private o: SesOzeti[] = []
  private is: Promise<void> = Promise.resolve()
  private model: Model
  /** modelden geçen kısmın sonu (sn); bekleme çubuğu için */
  islenen = 0
  private islendi: () => void
  constructor(model: Model, islendi = () => {}) {
    this.model = model
    this.islendi = islendi
  }
  get sure() {
    return (this.bas + this.boy) / HZ
  }
  ekle(x: Float32Array) {
    this.tampon.push(x)
    this.boy += x.length
    const son = this.bas + this.boy
    if (son - this.kesim >= PARCA + ARAMA + PAY) {
      const x = this.birlestir()
      this.sirala(this.sessizYer(x), false)
    }
  }
  private birlestir() {
    if (this.tampon.length > 1) {
      const y = new Float32Array(this.boy)
      let i = 0
      for (const p of this.tampon) (y.set(p, i), (i += p.length))
      this.tampon = [y]
    }
    return this.tampon[0] ?? new Float32Array(0)
  }
  /** kesimden 20-26 sn sonraki en sessiz yer */
  private sessizYer(x: Float32Array) {
    let en = Infinity
    let yer = this.kesim + PARCA
    for (let k = this.kesim + PARCA; k < this.kesim + PARCA + ARAMA; k += KARE) {
      let q = 0
      for (let i = k - this.bas - KARE; i < k - this.bas + KARE; i++) q += x[i] * x[i]
      if (q < en) (en = q), (yer = k)
    }
    return yer
  }
  private sirala(yeni: number, sonMu: boolean) {
    const x = this.birlestir()
    const a = Math.max(0, this.kesim - PAY)
    const b = sonMu ? this.bas + this.boy : yeni + PAY
    const ses = x.slice(a - this.bas, b - this.bas)
    const on = (this.kesim - a) / KARE
    const kare = Math.ceil((yeni - this.kesim) / KARE)
    this.kesim = yeni
    // artık gerekmeyen sesi bırak
    const at = Math.max(0, yeni - PAY) - this.bas
    if (at > 0) {
      this.tampon = [x.slice(at)]
      this.boy -= at
      this.bas += at
    }
    this.is = this.is.then(() => this.isle(ses, on, kare)).then(() => { this.islenen = yeni / HZ; this.islendi() })
  }
  private async isle(ses: Float32Array, on: number, kare: number) {
    if (ses.length < 3200) return
    const c = kazancBul(ses)
    const mel = logMel(kazancla(ses, c))
    const T = mel.length / 80
    const r = await this.model(modelGirdisi(mel), T)
    const e = new Uint8Array(kare * CIKTI).fill(255)
    for (let t = 0; t < kare; t++) e[t * CIKTI + CIKTI - 1] = 0
    const son = Math.min(kare, r.length / CIKTI - on)
    for (let i = 0; i < son * CIKTI; i++) e[i] = Math.min(255, Math.round(-r[on * CIKTI + i] * 10))
    this.e.push(e)
    const o = sesOzeti(mel, 20 * Math.log10(c))
    const kes = (d: Float32Array, bos: number) => {
      const y = new Float32Array(kare * 8).fill(bos)
      y.set(d.subarray(on * 8, Math.min(d.length, (on + kare) * 8)))
      return y
    }
    const kep = new Int8Array(kare * 8 * KEP)
    kep.set(o.kep.subarray(on * 8 * KEP, Math.min(o.kep.length, (on + kare) * 8 * KEP)))
    this.o.push({ db: kes(o.db, -90), alcak: kes(o.alcak, -90), degisim: kes(o.degisim, 9), kep })
  }
  /** Kalan sesi işler ve bütün kaydın sonucunu verir. */
  async bitir(): Promise<{ e: Uint8Array; ozet: SesOzeti; sure: number }> {
    const sure = this.sure
    const son = this.bas + this.boy
    if (son > this.kesim) this.sirala(son, true)
    await this.is
    const ek = (l: Float32Array[]) => {
      const y = new Float32Array(l.reduce((t, p) => t + p.length, 0))
      let i = 0
      for (const p of l) (y.set(p, i), (i += p.length))
      return y
    }
    const e = new Uint8Array(this.e.reduce((t, p) => t + p.length, 0))
    let i = 0
    for (const p of this.e) (e.set(p, i), (i += p.length))
    const kep = new Int8Array(this.o.reduce((t, x) => t + x.kep.length, 0))
    i = 0
    for (const x of this.o) (kep.set(x.kep, i), (i += x.kep.length))
    return { e, ozet: { kep, db: ek(this.o.map((x) => x.db)), alcak: ek(this.o.map((x) => x.alcak)), degisim: ek(this.o.map((x) => x.degisim)) }, sure }
  }
}
