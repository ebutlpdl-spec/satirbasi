// Mikrofon kaydı: sesi parça parça işçiye verir. Ses cihazdan çıkmaz.
import type { Rapor } from './degerlendir.ts'
import type { IscidenGelen, IsciyeGiden } from './isci.ts'

/** Ses kartından gelen örnekleri 2048'lik parçalar hâlinde ana programa yollar. */
const TOPLA = `registerProcessor('topla', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0 }
  process(g) {
    const k = g[0] && g[0][0]
    if (k) { this.b.set(k, this.n); this.n += k.length; if (this.n >= 2048) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(2048); this.n = 0 } }
    return true
  }
})`
export const EN_UZUN_KAYIT = 30 * 60 // sn
export class KayitHatasi extends Error {}
const hataAdi = (e: unknown) => {
  const ad = (e as Error)?.name
  if (ad === 'NotAllowedError' || ad === 'SecurityError') return 'Mikrofon izni verilmedi. Tekrar dokununca çıkan soruda “İzin Ver”i seç. Soru çıkmıyorsa uygulamayı kapatıp yeniden aç.'
  if (ad === 'NotFoundError' || ad === 'OverconstrainedError') return 'Bu cihazda mikrofon bulunamadı.'
  if (ad === 'NotReadableError' || ad === 'AbortError') return 'Mikrofonu başka bir uygulama kullanıyor. Onu kapatıp tekrar dene.'
  return 'Mikrofon açılamadı. Uygulamayı kapatıp yeniden aç.'
}
type SesOturumu = { audioSession?: { type: string } }

export class Kayit {
  /** kaydedilen süre (sn) */
  sn = 0
  /** son ses seviyeleri, 0–1; dalga çizimi için */
  seviye: number[] = []
  duruyor = true
  /** duraklatılan yerler (kayıttaki sn): birleşme yerindeki sesler takılma sayılmaz */
  duraklar: number[] = []
  private ctx: AudioContext
  private isci: Worker
  private ses: MediaStream | null = null
  private kaynak: MediaStreamAudioSourceNode | null = null
  private dugum: AudioWorkletNode | null = null
  private bitti = false
  private tepe = 0.02
  private cevap: { ok: (r: { rapor: Rapor; ses: ArrayBuffer }) => void; hata: (e: Error) => void; ilerle: (o: number) => void } | null = null
  private bozuk = ''
  private bildir: () => void
  private koptu: (neden: string) => void
  /** Dokunma anında çağrılmalı: iPhone sesi ancak o zaman açar. */
  constructor(bildir: () => void, koptu: (neden: string) => void) {
    this.bildir = bildir
    this.koptu = koptu
    const n = navigator as SesOturumu
    if (n.audioSession) try { n.audioSession.type = 'play-and-record' } catch { /* eski sürüm */ }
    this.ctx = new AudioContext()
    void this.ctx.resume()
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

  async baslat() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
      const adres = URL.createObjectURL(new Blob([TOPLA], { type: 'text/javascript' }))
      const [ses] = await Promise.all([this.mikrofon(), this.ctx.audioWorklet.addModule(adres)])
      URL.revokeObjectURL(adres)
      if (this.bitti) { ses.getTracks().forEach((t) => t.stop()); return }
      const d = (this.dugum = new AudioWorkletNode(this.ctx, 'topla', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }))
      d.port.onmessage = (o: MessageEvent<Float32Array<ArrayBuffer>>) => this.geldi(o.data)
      // Bazı tarayıcılar sadece hoparlöre bağlı parçaları çalıştırır; sesi sıfırlanmış olarak bağlanır.
      const sus = this.ctx.createGain()
      sus.gain.value = 0
      d.connect(sus).connect(this.ctx.destination)
      this.bagla(ses)
      this.ctx.onstatechange = () => { if (!this.duruyor && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.koptu('') }
      await this.uyandir()
      // Telefon sesi dokunmadan açtırmadıysa kayıt duraklatılmış başlar, "Sürdür"e dokununca açılır.
      this.duruyor = this.ctx.state !== 'running'
      this.bildir()
    } catch (e) {
      this.iptal()
      throw e instanceof KayitHatasi ? e : new KayitHatasi(hataAdi(e))
    }
  }
  /** resume() iPhone'da hiç yanıt vermeyebilir; en çok 1,5 sn beklenir. */
  private uyandir = async () => { if (this.ctx.state !== 'running') await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 1500))]) }
  /** Tarayıcının ses düzeltmeleri kapatılır: gürültü silici, uzatılan ve tekrar edilen sesleri de siler. */
  private mikrofon = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } })
  private bagla(ses: MediaStream) {
    this.kaynak?.disconnect()
    this.ses?.getTracks().forEach((t) => t.stop())
    this.ses = ses
    this.kaynak = this.ctx.createMediaStreamSource(ses)
    this.kaynak.connect(this.dugum!)
    ses.getAudioTracks()[0].onended = () => { if (!this.duruyor) this.koptu('') }
  }
  private geldi(x: Float32Array<ArrayBuffer>) {
    if (this.duruyor || this.bitti) return
    let k = 0
    for (let i = 0; i < x.length; i++) k += x[i] * x[i]
    const s = Math.sqrt(k / x.length)
    this.tepe = Math.max(this.tepe * 0.9985, s, 0.004)
    this.seviye = [...this.seviye.slice(-27), Math.min(1, Math.max(0, 1 + Math.log10(Math.max(1e-6, s / this.tepe)) / 1.7))]
    this.sn += x.length / this.ctx.sampleRate
    this.gonder({ tur: 'ses', x, hz: this.ctx.sampleRate }, [x.buffer])
    this.bildir()
    if (this.sn >= EN_UZUN_KAYIT) this.koptu('Bir kayıt en fazla 30 dakika olabiliyor. “Bitir”e basınca sonucu görürsün.')
  }
  /** Mikrofondan hiç ses gelmiyor mu? */
  get sessiz() { return this.sn > 4 && this.tepe <= 0.004 && this.seviye.every((x) => x === 0) }
  duraklat() {
    if (this.duruyor) return
    this.duruyor = true
    this.duraklar.push(this.sn)
    this.ses?.getAudioTracks().forEach((t) => { t.enabled = false })
    this.bildir()
  }
  async surdur() {
    if (!this.duruyor || this.bitti || this.sn >= EN_UZUN_KAYIT) return
    try {
      await this.uyandir()
      // Telefon araması ya da başka uygulama mikrofonu almış olabilir.
      if (this.ses?.getAudioTracks()[0]?.readyState !== 'live') this.bagla(await this.mikrofon())
      this.ses!.getAudioTracks().forEach((t) => { t.enabled = true })
      this.duruyor = false
      this.bildir()
    } catch (e) { throw new KayitHatasi(hataAdi(e)) }
  }
  private kapat() {
    this.bitti = true
    this.duruyor = true
    if (this.dugum) this.dugum.port.onmessage = null
    this.ses?.getTracks().forEach((t) => t.stop())
    if (this.ctx.state !== 'closed') void this.ctx.close().catch(() => {})
    const n = navigator as SesOturumu
    if (n.audioSession) try { n.audioSession.type = 'auto' } catch { /* eski sürüm */ }
  }
  /** Mikrofonu hemen kapatır, sonra metinle karşılaştırır. */
  async bitir(metin: () => Promise<string>, ilerle: (oran: number) => void) {
    this.kapat()
    try {
      const m = await metin()
      if (this.bozuk) throw new KayitHatasi('Ses ölçülemedi. Uygulamayı kapatıp yeniden aç.')
      return await new Promise<{ rapor: Rapor; ses: ArrayBuffer }>((ok, hata) => { this.cevap = { ok, hata, ilerle }; this.gonder({ tur: 'bitir', metin: m }) })
    } finally { this.isci.terminate() }
  }
  iptal() { this.kapat(); this.isci.terminate() }
}
