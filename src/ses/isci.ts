// Arka planda çalışan ses işçisi: kayıt sürerken sesi modele verir, bitince takılmaları bulur.
import * as ort from 'onnxruntime-web/wasm'
import { Akis } from './akis.ts'
import { degerlendir, type Rapor } from './degerlendir.ts'
import { sozlukKur, type Sozluk } from './hizala.ts'
import { Ornekle } from './ornekle.ts'
import { PAKET, paketOku } from './paket.ts'

export type IsciyeGiden = { tur: 'ses'; x: Float32Array; hz: number } | { tur: 'bitir'; metin: string }
export type IscidenGelen = { tur: 'hazir' } | { tur: 'sonuc'; rapor: Rapor } | { tur: 'hata'; hata: string }

const gonder = (m: IscidenGelen) => (self as unknown as Worker).postMessage(m)
const hazir: Promise<{ oturum: ort.InferenceSession; sozluk: Sozluk }> = (async () => {
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = await (await paketOku(PAKET.wasm)).arrayBuffer()
  const sozluk = sozlukKur((await (await paketOku(PAKET.sozluk)).text()).trimEnd().split('\n').map((s) => s.split(' ')[0]))
  const oturum = await ort.InferenceSession.create(new Uint8Array(await (await paketOku(PAKET.model)).arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
  return { oturum, sozluk }
})()
hazir.then(() => gonder({ tur: 'hazir' }), (e) => gonder({ tur: 'hata', hata: String(e) }))

const akis = new Akis(async (girdi, T) => {
  const { oturum } = await hazir
  const r = await oturum.run({ audio_signal: new ort.Tensor('float32', girdi, [1, 80, T]), length: new ort.Tensor('int64', BigInt64Array.from([BigInt(T)]), [1]) })
  const c = r.logprobs.data as Float32Array
  const y = c.slice()
  r.logprobs.dispose()
  return y
})
let indir: Ornekle | undefined

self.onmessage = async (o: MessageEvent<IsciyeGiden>) => {
  try {
    if (o.data.tur === 'ses') {
      indir ??= new Ornekle(o.data.hz)
      akis.ekle(indir.ver(o.data.x))
    } else {
      const { e, ozet, sure } = await akis.bitir()
      gonder({ tur: 'sonuc', rapor: degerlendir(e, ozet, sure, o.data.metin, (await hazir).sozluk) })
    }
  } catch (e) {
    gonder({ tur: 'hata', hata: String(e) })
  }
}
