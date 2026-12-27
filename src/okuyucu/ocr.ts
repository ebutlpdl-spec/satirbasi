// Taranmış sayfa: resmi telefonda yazıya çevirir (Tesseract). Resim hiçbir yere gönderilmez.
import type { Worker } from 'tesseract.js'
import { ARAC } from './arac.ts'
import type { Satir } from './pdfmetin.ts'

let isci: Promise<Worker> | undefined
export const ocrKapat = () => { const i = isci; isci = undefined; void i?.then((w) => w.terminate(), () => {}) }
const kok = (y: string) => new URL(y, location.href).href

export async function resimOku(tuval: HTMLCanvasElement): Promise<Satir[]> {
  isci ??= (async () => {
    const { createWorker, OEM } = await import('tesseract.js')
    const y = kok(ARAC.ocr)
    return createWorker('tur', OEM.LSTM_ONLY, { workerPath: y + 'worker.min.js', corePath: y + 'tesseract-core-simd-lstm.wasm.js', langPath: y.replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', gzip: true })
  })()
  let w: Worker
  try { w = await isci } catch (e) { isci = undefined; throw e }
  const { data } = await w.recognize(tuval, {}, { blocks: true, text: false })
  const r: Satir[] = []
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) {
    // gölge ve leke "yazı" sanılmasın
    const s = l.words.filter((k) => k.confidence > 25 || /^[\p{L}]{4,}$/u.test(k.text)).map((k) => k.text).join(' ').trim()
    if (!s || l.confidence < 30) continue
    r.push({ s: s.replace(/[|¦]/g, '').replace(/^[‘'`]+(?=\p{L})/u, ''), x: l.bbox.x0, x2: l.bbox.x1, y: l.bbox.y1, h: satirBoyu(l) })
  }
  return r.filter((x) => x.s)
}
/** Harf boyu: satır kutusu kuyruklu harflere göre oynar, yazı satırının tahmini boyu daha sabittir. */
const satirBoyu = (l: { bbox: { y0: number; y1: number }; rowAttributes?: { rowHeight?: number } }) => l.rowAttributes?.rowHeight || l.bbox.y1 - l.bbox.y0
