// Ses paketi: konuşmayı yazıya çeviren model ve onu çalıştıran program. Bir kez iner, telefonda kalır.
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

const DEPO = 'satirbasi-ses'
const K = import.meta.env.BASE_URL + 'ses/'
export const PAKET = { model: K + 'kulak.onnx?1', sozluk: K + 'kulak.txt?1', wasm }
const BOY = { model: 38_052_884, sozluk: 10_138, wasm: 14_848_852 }
export const PAKET_MB = Math.round((BOY.model + BOY.sozluk + BOY.wasm) / 1e6)
const DOSYALAR = Object.keys(PAKET) as (keyof typeof PAKET)[]

export async function paketVar() {
  if (!('caches' in globalThis)) return false
  const d = await caches.open(DEPO)
  return (await Promise.all(DOSYALAR.map((x) => d.match(PAKET[x])))).every(Boolean)
}
/** Eksik dosyaları indirir; ilerleme 0–1. */
export async function paketIndir(ilerle: (oran: number) => void, dur?: AbortSignal) {
  const d = await caches.open(DEPO)
  const inen: Record<string, number> = {}
  const top = DOSYALAR.reduce((t, x) => t + BOY[x], 0)
  const bildir = () => ilerle(Math.min(1, Object.values(inen).reduce((a, b) => a + b, 0) / top))
  await Promise.all(DOSYALAR.map(async (ad) => {
    if (await d.match(PAKET[ad])) { inen[ad] = BOY[ad]; bildir(); return }
    const c = await fetch(PAKET[ad], { signal: dur })
    if (!c.ok || !c.body) throw new Error('indirilemedi')
    const parca: Uint8Array<ArrayBuffer>[] = []
    const o = c.body.getReader()
    let n = 0
    for (;;) {
      const { done, value } = await o.read()
      if (done) break
      parca.push(value as Uint8Array<ArrayBuffer>)
      inen[ad] = n += value.length
      bildir()
    }
    // yarım inen dosya kaydedilmesin
    if (n !== BOY[ad]) throw new Error('eksik indi')
    await d.put(PAKET[ad], new Response(new Blob(parca), { headers: { 'Content-Type': ad === 'wasm' ? 'application/wasm' : 'application/octet-stream' } }))
  }))
  // eski sürümden kalanlar
  const gerekli = new Set(DOSYALAR.map((x) => new URL(PAKET[x], location.href).href))
  for (const r of await d.keys()) if (!gerekli.has(r.url)) await d.delete(r)
}
export const paketSil = () => caches.delete(DEPO)
/** İşçide kullanılır: depodan okur. */
export async function paketOku(adres: string) {
  const r = await (await caches.open(DEPO)).match(adres)
  if (!r) throw new Error('paket yok')
  return r
}
