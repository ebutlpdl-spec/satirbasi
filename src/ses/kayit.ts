// Mikrofon kaydı: sesi parça parça işçiye verir. Ses cihazdan çıkmaz.
import type { Rapor } from './degerlendir.ts'
import type { IscidenGelen, IsciyeGiden } from './isci.ts'
import type { Kisi } from './takilma.ts'

/** Ses kartından gelen örnekleri 2048'lik parçalar hâlinde ana programa yollar. */
const TOPLA = `registerProcessor('topla', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0 }
  process(g) {
    const k = g[0] && g[0][0]
    if (k) { this.b.set(k, this.n); this.n += k.length; if (this.n >= 2048) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(2048); this.n = 0 } }
    return true
  }
})`
/** Telefonun kendi kaydedicisiyle alınan ses sonunda topluca açılır; belleği doldurmasın diye daha kısa tutulur. */
const EN_UZUN = { canli: 30 * 60, dosya: 10 * 60 } // sn
const HZ_MODEL = 16000
export class KayitHatasi extends Error {}
const hataAdi = (e: unknown) => {
  const ad = (e as Error)?.name
  if (ad === 'NotAllowedError' || ad === 'SecurityError') return 'Mikrofon izni verilmedi. Tekrar dokununca çıkan soruda “İzin Ver”i seç. Soru çıkmıyorsa uygulamayı kapatıp yeniden aç.'
  if (ad === 'NotFoundError' || ad === 'OverconstrainedError') return 'Bu cihazda mikrofon bulunamadı.'
  if (ad === 'NotReadableError' || ad === 'AbortError') return 'Mikrofonu başka bir uygulama kullanıyor. Onu kapatıp tekrar dene.'
  return 'Mikrofon açılamadı. Uygulamayı kapatıp yeniden aç.'
}
export const SES_YOK = 'Mikrofon açık ama ses gelmiyor. Uygulamayı tamamen kapatıp yeniden aç. Kulaklık bağlıysa çıkar, telefon görüşmesi varsa bitir.'
const oturum = (tur: string) => { const n = navigator as { audioSession?: { type: string } }; if (n.audioSession) try { n.audioSession.type = tur } catch { /* eski sürüm */ } }
const uyu = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** iPhone'da bazı ses işlemleri hiç yanıt vermeyebilir; sonsuza kadar beklenmez. */
const sinirla = <T>(is: Promise<T>, ms: number) => Promise.race([is, uyu(ms).then(() => { throw new Error('yanıt yok') })])
const ANAHTAR = 'satirbasi-mikrofon'

export class Kayit {
  /** kaydedilen süre (sn) */
  sn = 0
  /** son ses seviyeleri, 0–1; dalga çizimi için */
  seviye: number[] = []
  duruyor = true
  /** mikrofon açılıyor ya da ses kesildi, yeniden açılıyor */
  kuruluyor = true
  /** duraklatılan yerler (kayıttaki sn): birleşme yerindeki sesler takılma sayılmaz */
  duraklar: number[] = []
  /** canli: ses parça parça gelir. dosya: telefonun kendi kaydedicisi yazar, sonunda açılır. */
  yol: 'canli' | 'dosya' = 'canli'
  /** sesin kaçıncı denemede geldiği */
  adim = 0
  /** işe yaramayan denemeler ve nedenleri */
  private iz: string[] = []
  private ctx: AudioContext | null = null
  private isci: Worker
  private ses: MediaStream | null = null
  private dugum: AudioWorkletNode | null = null
  private kaydedici: MediaRecorder | null = null
  /** her mikrofon açılışı ayrı bir dosyadır */
  private dosyalar: Blob[][] = []
  private bitti = false
  private paket = 0
  private sonPaket = 0
  private sesVar = false
  private saat: ReturnType<typeof setInterval> | undefined
  private sonTik = 0
  private tepe = 0.02
  private enYuksek = 0
  private hz = 0
  private cevap: { ok: (r: { rapor: Rapor; ses: ArrayBuffer }) => void; hata: (e: Error) => void; ilerle: (o: number) => void } | null = null
  private bozuk = ''
  private bildir: () => void
  private koptu: (neden: string) => void
  constructor(bildir: () => void, koptu: (neden: string) => void) {
    this.bildir = bildir
    this.koptu = koptu
    this.isci = new Worker(new URL('./isci.ts', import.meta.url), { type: 'module' })
    this.isci.onmessage = (o: MessageEvent<IscidenGelen>) => {
      const m = o.data
      if (m.tur === 'ilerleme') this.cevap?.ilerle(m.oran)
      else if (m.tur === 'sonuc') this.cevap?.ok({ rapor: m.rapor, ses: m.ses })
      else if (m.tur === 'hata') this.boz(m.hata)
    }
    this.isci.onerror = (e) => this.boz(e.message)
  }
  private boz(neden: string) {
    if (this.bozuk) return
    this.bozuk = neden || 'hata'
    console.warn('ses işçisi:', neden)
    if (this.cevap) this.cevap.hata(new KayitHatasi('Ses ölçülemedi. Telefonda yer ya da bellek kalmamış olabilir. Uygulamayı kapatıp yeniden aç.'))
    else if (!this.bitti) this.koptu('Ses ölçücü açılamadı. Uygulamayı kapatıp yeniden aç. Olmazsa Ayarlar’dan ses paketini kaldırıp yeniden indir.')
  }
  private gonder = (m: IsciyeGiden, ver: Transferable[] = []) => this.isci.postMessage(m, ver)
  /** Sorun olursa ekran görüntüsünden nedeni anlaşılsın diye. */
  get ayrinti() {
    if (!this.adim) return this.iz.join(', ') || 'deneme yapılamadı'
    return `${this.yol === 'canli' ? 'canlı' : 'kaydedici'} ${this.adim} · ${this.hz ? (this.hz / 1000).toLocaleString('tr-TR') + ' kHz' : 'hız yok'} · ${Math.round(this.sn)} sn · en yüksek ses ${this.enYuksek ? Math.round(20 * Math.log10(this.enYuksek)) + ' dB' : 'yok'}`
  }

  async baslat() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
      await this.mikrofonAc()
      let ilk = 0
      try { const [s, a] = (localStorage.getItem(ANAHTAR) ?? '').split(' '); if (s === __SURUM__) ilk = Number(a) || 0 } catch { /* kayıt yok */ }
      await this.sesiAc(ilk)
      if (this.bitti) return
      this.kuruluyor = false
      this.duruyor = false
      this.sonTik = this.sonPaket = performance.now()
      this.saat = setInterval(this.tik, 250)
      this.bildir()
    } catch (e) {
      this.iptal()
      throw e instanceof KayitHatasi ? e : new KayitHatasi(hataAdi(e))
    }
  }
  /**
   * iPhone'da ses motoru "çalışıyor" deyip hiç ses vermeyebiliyor. İlk ses gelene kadar sırayla başka yollar denenir;
   * ses gelmeden kayıt başlamaz. Hangi yolun işe yaradığı hatırlanır, sonraki kayıt oradan başlar.
   */
  private async sesiAc(ilk = 0, sesSart = false): Promise<void> {
    const yollar: (() => Promise<unknown>)[] = [
      () => this.motorKur(),
      async () => { const c = this.ctx; if (!c) throw new Error('motor yok'); await sinirla(c.suspend(), 800).catch(() => {}); await sinirla(c.resume(), 1200) },
      () => this.motorKur(),
      async () => { oturum('auto'); await this.mikrofonAc(); await this.motorKur() },
      () => this.dosyaKur(),
      async () => { await this.mikrofonAc(true); await this.motorKur() },
      async () => { await this.mikrofonAc(true); await this.dosyaKur() },
    ]
    this.adim = 0
    this.iz = []
    for (let i = ilk; i < yollar.length; i++) {
      if (this.bitti) return
      const once = this.paket
      if (sesSart) this.sesVar = false
      let neden = ''
      try {
        await sinirla(yollar[i](), 9000)
        if (this.yol === 'dosya' || (await this.bekle(1500, () => this.paket > once && (!sesSart || this.sesVar)))) {
          this.adim = i + 1
          try { localStorage.setItem(ANAHTAR, `${__SURUM__} ${i === 1 ? 0 : i}`) } catch { /* yer yok */ }
          return
        }
        neden = (this.ctx?.state ?? '') + (this.paket > once ? ' boş' : ' sustu')
      } catch (e) { if ((e as Error).name === 'NotAllowedError') throw e; neden = (e as Error).message || (e as Error).name }
      this.iz.push(`${i + 1} ${neden}`)
      console.warn('mikrofon yolu olmadı:', i + 1, neden)
    }
    if (ilk > 0 && !sesSart) return this.sesiAc(0)
    throw new KayitHatasi(SES_YOK)
  }
  private async bekle(ms: number, oldu: () => boolean) {
    for (const son = performance.now() + ms; performance.now() < son && !this.bitti; await uyu(30)) if (oldu()) return true
    return oldu()
  }
  /** Tarayıcının ses düzeltmeleri kapatılır: gürültü silici, uzatılan ve tekrar edilen sesleri de siler. */
  private async mikrofonAc(sade = false) {
    this.ses?.getTracks().forEach((t) => { t.onended = null; t.stop() })
    if (!sade && !this.ses) oturum('play-and-record')
    const ses = await navigator.mediaDevices.getUserMedia({ audio: sade || { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } })
    if (this.bitti) { ses.getTracks().forEach((t) => t.stop()); throw new Error('bitti') }
    this.ses = ses
    ses.getAudioTracks()[0].onended = () => { if (!this.duruyor) this.koptu('') }
  }
  /** Ses motoru mikrofon açıldıktan sonra kurulur: önce kurulan motor, iPhone mikrofona geçerken donabiliyor. */
  private async motorKur() {
    this.motorKapat()
    this.yol = 'canli'
    const ctx = (this.ctx = new AudioContext())
    const adres = URL.createObjectURL(new Blob([TOPLA], { type: 'text/javascript' }))
    try { await sinirla(ctx.audioWorklet.addModule(adres), 3000) } finally { URL.revokeObjectURL(adres) }
    if (ctx !== this.ctx) return
    const d = (this.dugum = new AudioWorkletNode(ctx, 'topla', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }))
    d.port.onmessage = (o: MessageEvent<Float32Array<ArrayBuffer>>) => { if (d === this.dugum) this.geldi(o.data, ctx.sampleRate) }
    // Bazı tarayıcılar sadece hoparlöre bağlı parçaları çalıştırır; sesi sıfırlanmış olarak bağlanır.
    const sus = ctx.createGain()
    sus.gain.value = 0
    ctx.createMediaStreamSource(this.ses!).connect(d).connect(sus).connect(ctx.destination)
    ctx.onstatechange = () => { if (ctx === this.ctx && !this.duruyor && ctx.state !== 'running' && ctx.state !== 'closed') this.koptu('') }
    if (ctx.state !== 'running') await sinirla(ctx.resume(), 1500)
  }
  private motorKapat() {
    if (this.dugum) this.dugum.port.onmessage = null
    this.dugum = null
    const c = this.ctx
    this.ctx = null
    if (c && c.state !== 'closed') void c.close().catch(() => {})
  }
  private kaydediciAc() {
    const parca: Blob[] = [], k = new MediaRecorder(this.ses!, { audioBitsPerSecond: 128000 })
    k.ondataavailable = (o) => { if (o.data.size) parca.push(o.data) }
    k.start(1000)
    return { k, parca }
  }
  private static durdur = (k: MediaRecorder) => new Promise<void>((r) => { if (k.state === 'inactive') return r(); k.onstop = () => r(); setTimeout(r, 3000); k.stop() })
  /** Kaydedilen dosyayı modelin istediği örneklere çevirir. */
  private async coz(parca: Blob[]) {
    const veri = await new Blob(parca, { type: parca[0]?.type }).arrayBuffer()
    if (!veri.byteLength) return new Float32Array(0)
    const s = await new OfflineAudioContext(1, 1, HZ_MODEL).decodeAudioData(veri)
    const x = s.getChannelData(0).slice()
    if (s.numberOfChannels > 1) { const y = s.getChannelData(1); for (let i = 0; i < x.length; i++) x[i] = (x[i] + y[i]) / 2 }
    return x
  }
  /** Ses motoru hiç çalışmazsa telefonun kendi kaydedicisi. Önce kısa bir denemeyle gerçekten ses yazdığına bakılır. */
  private async dosyaKur() {
    if (typeof MediaRecorder === 'undefined') throw new Error('kaydedici yok')
    this.motorKapat()
    const d = this.kaydediciAc()
    await uyu(1600)
    await Kayit.durdur(d.k)
    const x = await sinirla(this.coz(d.parca), 3000)
    let t = 0
    for (const v of x) t = Math.max(t, Math.abs(v))
    if (x.length < HZ_MODEL * 0.4 || t < 1e-5) throw new Error('kaydedici sessiz')
    if (this.bitti) return
    this.yol = 'dosya'
    this.hz = HZ_MODEL
    this.sesVar = true
    this.dosyaBasla()
  }
  private dosyaBasla() {
    const { k, parca } = this.kaydediciAc()
    this.kaydedici = k
    this.dosyalar.push(parca)
  }
  private geldi(x: Float32Array<ArrayBuffer>, hz: number) {
    this.paket++
    this.sonPaket = performance.now()
    let k = 0
    for (let i = 0; i < x.length; i++) k += x[i] * x[i]
    if (k > 0 && this.ses?.getAudioTracks()[0]?.enabled) this.sesVar = true
    if (this.duruyor || this.bitti) return
    const s = Math.sqrt(k / x.length)
    this.hz = hz
    this.enYuksek = Math.max(this.enYuksek, s)
    this.tepe = Math.max(this.tepe * 0.9985, s, 0.004)
    this.seviye = [...this.seviye.slice(-27), Math.min(1, Math.max(0, 1 + Math.log10(Math.max(1e-6, s / this.tepe)) / 1.7))]
    this.sn += x.length / hz
    this.gonder({ tur: 'ses', x, hz }, [x.buffer])
    this.bildir()
    this.sureBak()
  }
  private sureBak() {
    if (this.sn >= EN_UZUN[this.yol]) this.koptu(`Bu kayıt en fazla ${EN_UZUN[this.yol] / 60} dakika olabiliyor. “Bitir”e basınca sonucu görürsün.`)
  }
  private tik = () => {
    const z = performance.now(), gecen = (z - this.sonTik) / 1000
    this.sonTik = z
    if (this.duruyor || this.bitti || document.hidden) return
    if (this.yol === 'dosya') { this.sn += gecen; this.bildir(); return this.sureBak() }
    // Okurken ses kesilirse ya da baştan beri bomboş geliyorsa mikrofon yeniden açılır.
    if (z - this.sonPaket > 2500 && gecen < 2) void this.kurtar(false)
    else if (!this.sesVar && this.sn > 4) void this.kurtar(true)
  }
  private async kurtar(bos: boolean) {
    this.duraklar.push(this.sn)
    this.duruyor = this.kuruluyor = true
    this.bildir()
    try {
      await this.sesiAc(bos ? 2 : 1, bos)
      this.duruyor = this.bitti
      this.sonTik = this.sonPaket = performance.now()
    } catch (e) { if (!this.bitti) this.koptu(e instanceof KayitHatasi ? e.message : hataAdi(e)) } finally { this.kuruluyor = false; if (!this.bitti) this.bildir() }
  }
  /** Mikrofondan hiç ses gelmiyor mu? */
  get sessiz() { return this.yol === 'canli' && this.sn > 4 && this.tepe <= 0.004 && this.seviye.every((x) => x === 0) }
  duraklat() {
    if (this.duruyor) return
    this.duruyor = true
    this.duraklar.push(this.sn)
    if (this.kaydedici?.state === 'recording') this.kaydedici.pause()
    this.ses?.getAudioTracks().forEach((t) => { t.enabled = false })
    this.bildir()
  }
  async surdur() {
    if (!this.duruyor || this.kuruluyor || this.bitti || this.sn >= EN_UZUN[this.yol]) return
    this.kuruluyor = true
    this.bildir()
    try {
      this.ses?.getAudioTracks().forEach((t) => { t.enabled = true })
      // Telefon araması ya da başka uygulama mikrofonu almış olabilir.
      const canli = this.ses?.getAudioTracks()[0]?.readyState === 'live'
      if (this.yol === 'dosya') {
        if (!canli) await this.mikrofonAc()
        if (canli && this.kaydedici?.state === 'paused') this.kaydedici.resume()
        else this.dosyaBasla()
      } else if (!canli) await this.sesiAc(3)
      else {
        const once = this.paket
        if (this.ctx && this.ctx.state !== 'running') await sinirla(this.ctx.resume(), 1500).catch(() => {})
        if (!(await this.bekle(1200, () => this.paket > once))) await this.sesiAc(1)
      }
      if (this.bitti) return
      this.duruyor = false
      this.sonTik = this.sonPaket = performance.now()
    } catch (e) { throw e instanceof KayitHatasi ? e : new KayitHatasi(hataAdi(e)) } finally { this.kuruluyor = false; if (!this.bitti) this.bildir() }
  }
  private kapat() {
    this.bitti = true
    this.duruyor = true
    clearInterval(this.saat)
    this.motorKapat()
    this.ses?.getTracks().forEach((t) => { t.onended = null; t.stop() })
    oturum('auto')
  }
  /** Mikrofonu hemen kapatır, sonra metinle karşılaştırır. */
  async bitir(metin: () => Promise<string>, kisi: Kisi, ilerle: (oran: number) => void) {
    this.duruyor = true
    if (this.kaydedici) await Kayit.durdur(this.kaydedici)
    this.kapat()
    try {
      const m = await metin()
      if (this.bozuk) throw new KayitHatasi('Ses ölçülemedi. Uygulamayı kapatıp yeniden aç.')
      for (const d of this.dosyalar) {
        const x = await this.coz(d).catch(() => { throw new KayitHatasi('Kaydedilen ses açılamadı. Uygulamayı kapatıp yeniden dene.') })
        for (let i = 0; i < x.length; i += HZ_MODEL) {
          const p = x.slice(i, i + HZ_MODEL)
          let k = 0
          for (const v of p) k += v * v
          this.enYuksek = Math.max(this.enYuksek, Math.sqrt(k / p.length))
          this.gonder({ tur: 'ses', x: p, hz: HZ_MODEL }, [p.buffer])
        }
      }
      if (!this.enYuksek) throw new KayitHatasi(SES_YOK)
      return await new Promise<{ rapor: Rapor; ses: ArrayBuffer }>((ok, hata) => { this.cevap = { ok, hata, ilerle }; this.gonder({ tur: 'bitir', metin: m, kisi }) })
    } finally { this.isci.terminate() }
  }
  iptal() {
    this.kapat()
    if (this.kaydedici && this.kaydedici.state !== 'inactive') this.kaydedici.stop()
    this.isci.terminate()
  }
}
