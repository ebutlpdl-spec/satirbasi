// PDF: sayfayı çizer, metnini çıkarır. Kitaplık (pdf.js) sadece PDF açılınca yüklenir.
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import isciYolu from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { ARAC } from './arac.ts'
import { DosyaHatasi } from './epub.ts'
import { harfDuzelt, satirlar, type Parca, type Satir } from './pdfmetin.ts'

let kitaplik: Promise<typeof import('pdfjs-dist')> | undefined
const pdfjs = () => (kitaplik ??= (import('pdfjs-dist/legacy/build/pdf.min.mjs') as unknown as Promise<typeof import('pdfjs-dist')>).then((p) => { p.GlobalWorkerOptions.workerSrc = isciYolu; return p }).catch((e) => { kitaplik = undefined; throw e }))

/** Verilen bellek pdf.js'e devredilir; çağıran bir daha kullanmaz. */
export async function pdfAc(veri: ArrayBuffer): Promise<PDFDocumentProxy> {
  const p = await pdfjs()
  try {
    return await p.getDocument({ data: new Uint8Array(veri), wasmUrl: ARAC.pdf + 'wasm/', cMapUrl: ARAC.pdf + 'cmaps/', cMapPacked: true, standardFontDataUrl: ARAC.pdf + 'standard_fonts/', iccUrl: ARAC.pdf + 'iccs/', isEvalSupported: false } as Parameters<typeof p.getDocument>[0]).promise
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new DosyaHatasi('Bu PDF şifreli. Şifresiz kaydedilmiş bir kopyası gerekiyor.')
    throw new DosyaHatasi('Bu PDF açılamadı. Dosya bozuk ya da yarım inmiş olabilir.')
  }
}
/** Belgeyi kapatır, belleği boşaltır. */
export const pdfKapat = (b: PDFDocumentProxy) => { void b.loadingTask.destroy() }

/** iPhone'da çok büyük resim boş çıkar; toplam nokta sayısı sınırlanır. */
const EN_COK_NOKTA = 9_000_000
export async function sayfaCiz(sayfa: PDFPageProxy, genislik: number, tuval: HTMLCanvasElement, iptal?: AbortSignal) {
  const ilk = sayfa.getViewport({ scale: 1 })
  const g = Math.min(genislik, Math.sqrt((EN_COK_NOKTA * ilk.width) / ilk.height))
  const v = sayfa.getViewport({ scale: g / ilk.width })
  tuval.width = Math.floor(v.width); tuval.height = Math.floor(v.height)
  const is = sayfa.render({ canvas: tuval, viewport: v, background: '#ffffff' })
  iptal?.addEventListener('abort', () => is.cancel())
  await is.promise
}

export async function sayfaSatirlari(sayfa: PDFPageProxy): Promise<Satir[]> {
  const v = sayfa.getViewport({ scale: 1 }), t = await sayfa.getTextContent()
  const parca: Parca[] = []
  for (const i of t.items) {
    if (!('str' in i)) continue
    const [x, y] = v.convertToViewportPoint(i.transform[4], i.transform[5])
    parca.push({ s: i.str, x, y, en: i.width, h: i.height || Math.hypot(i.transform[2], i.transform[3]) })
  }
  const l = satirlar(parca), tum = l.map((x) => x.s).join('\n'), duz = harfDuzelt(tum)
  return tum === duz ? l : duz.split('\n').map((s, i) => ({ ...l[i], s }))
}

/** İçindekiler listesi: başlık ve sayfa numarası. */
export async function pdfIcindekiler(b: PDFDocumentProxy) {
  const r: { ad: string; sayfa: number }[] = []
  const gez = async (l: Awaited<ReturnType<PDFDocumentProxy['getOutline']>>, kat: number): Promise<void> => {
    for (const x of l ?? []) {
      if (r.length >= 300) return
      try {
        const d = typeof x.dest === 'string' ? await b.getDestination(x.dest) : x.dest
        if (d?.[0] !== undefined && d[0] !== null) r.push({ ad: harfDuzelt(x.title).trim().slice(0, 120), sayfa: typeof d[0] === 'number' ? d[0] + 1 : (await b.getPageIndex(d[0])) + 1 })
      } catch { /* bozuk bağlantı atlanır */ }
      if (kat < 1) await gez(x.items, kat + 1)
    }
  }
  await gez(await b.getOutline().catch(() => null) as never, 0)
  return r.filter((x) => x.ad)
}
export async function pdfBilgi(b: PDFDocumentProxy) {
  const m = (await b.getMetadata().catch(() => null))?.info as { Title?: string; Author?: string } | undefined
  const duz = (s?: string) => harfDuzelt((s ?? '').replace(/\s+/g, ' ').trim())
  const ad = duz(m?.Title)
  // Çoğu PDF'in içindeki ad, dosyayı yapan programdan kalmadır.
  return { ad: /microsoft|untitled|adsız|\.(docx?|indd|qxd|pdf|rtf|tif|pmd)\b|^\W*\d*\W*$/i.test(ad) || ad.length < 3 ? '' : ad, yazar: duz(m?.Author) }
}
