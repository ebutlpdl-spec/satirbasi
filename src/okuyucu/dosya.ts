// Kitap dosyası: seçilen dosyayı açar, cihaza kaydeder, bölüm metnini verir.
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Kitap, Konum } from '../core/turler'
import { kaydet, kimlik, vt, type Dosya, type Metin } from '../veri/db'
import { DosyaHatasi, epubAc, epubResim } from './epub'
import { bolumHarf, paragrafBul, paragrafHarf, oranAl, sanalSayfa, sayfaAl, uzunBol, yerBul, type Bolum, type BolumOzeti } from './konum'
import { kenarKalip, kenarSil, metinKalip, metinVar, paragraflara, type Satir } from './pdfmetin'
import LISTE from './hazirliste.json'

export { DosyaHatasi }
export interface HazirKitap { id: string; ad: string; yazar: string; tur: string; harf: number }
export const HAZIR: HazirKitap[] = LISTE

/** Seçilmiş ama henüz kitaplığa kaydedilmemiş dosya. */
export interface AcilanDosya {
  dosyaAdi: string; ad: string; yazar: string; kapak: Blob | null; sayfa: number
  tur: Dosya['tur']; boyut: number; bolumler: Bolum[] | null; icindekiler: Dosya['icindekiler']; veri: ArrayBuffer | null
}
const EN_BUYUK = 250_000_000

/** "Sabahattin Ali - Kuyucaklı Yusuf.pdf" → yazar ve ad */
export function addanBul(dosyaAdi: string) {
  const s = dosyaAdi.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_+]+/g, ' ').replace(/\s*\((z-?lib[^)]*|\d+|[^)]*\.(?:com|org|net)[^)]*)\)/gi, '').replace(/\s+/g, ' ').trim()
  const [a, b] = s.split(/\s+[-–—]\s+/)
  return b ? { yazar: a, ad: b } : { yazar: '', ad: s }
}
const yarida = () => new Promise((r) => setTimeout(r)) // ekran "açılıyor" yazısını çizebilsin

export async function dosyaAc(f: File): Promise<AcilanDosya> {
  if (f.size > EN_BUYUK) throw new DosyaHatasi('Bu dosya çok büyük (en fazla 250 MB).')
  const veri = await f.arrayBuffer().catch(() => { throw new DosyaHatasi('Dosya okunamadı. iCloud’daysa önce cihaza inmesini bekleyip tekrar dene.') })
  const bas = new TextDecoder('latin1').decode(new Uint8Array(veri, 0, Math.min(1024, veri.byteLength)))
  const isim = addanBul(f.name)
  await yarida()
  if (/^\s*<\?xml[\s\S]*fulfillmentToken|<fulfillmentToken/.test(bas) || /\.acsm$/i.test(f.name)) throw new DosyaHatasi('Bu dosya kitabın kendisi değil, indirme izni (ACSM). Kitap sadece satıcının uygulamasında açılıyor.')
  if (/^BOOKMOBI|^TPZ|^CONT/.test(bas.slice(60, 68)) || /\.(mobi|azw3?|kfx|prc)$/i.test(f.name)) throw new DosyaHatasi('Bu bir Kindle dosyası. Satırbaşı EPUB ve PDF açabiliyor.')
  if (bas.startsWith('PK')) {
    const k = epubAc(new Uint8Array(veri))
    const oz = k.bolumler.map((b) => ({ ad: b.ad, harf: bolumHarf(b.p) }))
    return { dosyaAdi: f.name, ad: k.ad || isim.ad, yazar: k.yazar || isim.yazar, kapak: k.kapak, sayfa: sanalSayfa(oz), tur: 'epub', boyut: f.size, bolumler: k.bolumler, icindekiler: [], veri: k.bolumler.some((b) => b.p.some((p) => p.tur === 'r')) ? veri : null }
  }
  if (bas.includes('%PDF-')) {
    const { pdfAc, pdfBilgi, pdfIcindekiler, pdfKapat, sayfaCiz } = await import('./pdf')
    const b = await pdfAc(veri.slice(0))
    try {
      const bilgi = await pdfBilgi(b), icindekiler = await pdfIcindekiler(b)
      const c = document.createElement('canvas')
      const kapak = await b.getPage(1).then((s) => sayfaCiz(s, 500, c)).then(() => new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.8)), () => null)
      return { dosyaAdi: f.name, ad: bilgi.ad || isim.ad, yazar: bilgi.yazar || isim.yazar, kapak, sayfa: b.numPages, tur: 'pdf', boyut: f.size, bolumler: null, icindekiler, veri }
    } finally { pdfKapat(b) }
  }
  throw new DosyaHatasi('Bu dosya açılamıyor. EPUB ya da PDF seç.')
}

const metinId = (kitap: string, no: number) => `${kitap}/${no}`
export async function dosyaBagla(kitapId: string, d: AcilanDosya) {
  await vt.transaction('rw', vt.dosyalar, vt.dosyaVeri, vt.metinler, async () => {
    await vt.metinler.where('kitap_id').equals(kitapId).delete()
    await vt.dosyaVeri.delete(kitapId)
    await vt.dosyalar.put({ id: kitapId, ad: d.dosyaAdi, tur: d.tur, boyut: d.boyut, sayfa: d.sayfa, icindekiler: d.icindekiler, eklendi: Date.now(),
      bolumler: d.bolumler ? d.bolumler.map((b) => ({ ad: b.ad, harf: bolumHarf(b.p) })) : Array.from({ length: d.sayfa }, () => ({ ad: '', harf: 1 })) })
    if (d.bolumler) await vt.metinler.bulkPut(d.bolumler.map((b, no) => ({ id: metinId(kitapId, no), kitap_id: kitapId, no, p: b.p })))
    if (d.veri) await vt.dosyaVeri.put({ id: kitapId, veri: d.veri })
  })
  // Telefon yer açmak için dosyaları kendiliğinden silmesin.
  void navigator.storage?.persist?.().catch(() => {})
}
export async function dosyaSil(kitapId: string) {
  await vt.transaction('rw', vt.dosyalar, vt.dosyaVeri, vt.metinler, async () => {
    await vt.metinler.where('kitap_id').equals(kitapId).delete()
    await vt.dosyaVeri.delete(kitapId); await vt.dosyalar.delete(kitapId)
  })
}
/** Başka cihazda silinen kitapların buradaki dosyalarını temizler. */
export async function sahipsizleriSil() {
  for (const id of await vt.dosyalar.toCollection().primaryKeys()) {
    const k = await vt.kitaplar.get(id)
    if (k?.silindi) await dosyaSil(id)
  }
}
/** Var olan kitaba dosya ekler. PDF'in sayfa sayısı kesindir; kalınan yer orantılı taşınır. */
export async function dosyaEkle(k: Kitap, d: AcilanDosya) {
  await dosyaBagla(k.id, d)
  const y: Partial<Kitap> = { dosya: d.tur, konum: null }
  if (d.tur === 'pdf' && k.sayfa !== d.sayfa) Object.assign(y, { sayfa: d.sayfa, suanki: k.durum === 'bitti' ? d.sayfa : Math.round((k.suanki / k.sayfa) * d.sayfa) })
  await kaydet(vt.kitaplar, k.id, y)
}

export async function hazirAc(h: HazirKitap): Promise<AcilanDosya> {
  const c = await fetch(`${import.meta.env.BASE_URL}kitaplar/${h.id}.json`).catch(() => null)
  if (!c?.ok) throw new DosyaHatasi(navigator.onLine ? 'Kitap indirilemedi. Biraz sonra tekrar dene.' : 'Kitabı indirmek için internet gerekiyor.')
  const j = (await c.json()) as { ad: string; yazar: string; bolumler: { ad?: string; p: string[] }[] }
  const bolumler = uzunBol(j.bolumler.map((b) => ({ ad: b.ad ?? '', p: b.p.map((t) => (t === '* * *' ? { t, tur: 'a' as const } : { t })) })))
  return { dosyaAdi: h.ad, ad: j.ad, yazar: j.yazar, kapak: null, tur: 'hazir', boyut: 0, bolumler, icindekiler: [], veri: null, sayfa: sanalSayfa(bolumler.map((b) => ({ ad: b.ad, harf: bolumHarf(b.p) }))) }
}
export async function hazirEkle(h: HazirKitap, renk: string) {
  const d = await hazirAc(h), id = kimlik()
  await dosyaBagla(id, d)
  await kaydet(vt.kitaplar, id, { ad: h.ad, yazar: h.yazar, sayfa: d.sayfa, suanki: 0, durum: 'okunacak', renk, foto: null, eklendi: Date.now(), bitis: null, puan: 0, favori: null, dosya: 'hazir', hazir: h.id })
  return id
}
/** Hazır kitap başka cihazda eklendiyse metnini buraya da indirir. */
export async function hazirGetir(k: Kitap) {
  const h = HAZIR.find((x) => x.id === k.hazir)
  if (!h) throw new DosyaHatasi('Bu kitap artık hazır kitaplarda yok.')
  await dosyaBagla(k.id, await hazirAc(h))
}

// ---- metin ----
export const metinAl = (kitapId: string, no: number) => vt.metinler.get(metinId(kitapId, no))
/** Kitaptaki kaçıncı sayfa: konumdan hesaplanır. */
export function konumSayfa(b: BolumOzeti[], k: Konum, m: Metin | undefined, sayfa: number) {
  const once = m && b[k.b]?.harf > 1 ? m.p.slice(0, k.p).reduce((t, x) => t + paragrafHarf(x), 0) : 0
  return sayfaAl(oranAl(b, k, once), sayfa)
}
/** Kitap açılınca nereden devam edilecek. Basılı kitaptan ya da başka yerden ilerlendiyse sayfa numarasına uyar. */
export async function devamYeri(k: Kitap, d: Dosya): Promise<Konum> {
  if (k.konum && k.konum.b < d.bolumler.length) {
    if (k.durum === 'bitti') return k.konum
    const m = d.tur === 'pdf' ? undefined : await metinAl(k.id, k.konum.b)
    if (konumSayfa(d.bolumler, k.konum, m, k.sayfa) === k.suanki) return k.konum
  }
  if (k.durum === 'bitti' || k.suanki <= 1) return { b: 0, p: 0 }
  return sayfadanKonum(k, d, k.suanki)
}
export async function sayfadanKonum(k: Kitap, d: Dosya, sayfa: number): Promise<Konum> {
  const y = yerBul(d.bolumler, (sayfa - 1) / k.sayfa)
  if (d.tur === 'pdf') return { b: y.b, p: 0 }
  const m = await metinAl(k.id, y.b)
  return { b: y.b, p: m ? paragrafBul(m.p, y.harf) : 0 }
}

// ---- açık PDF ----
let acik: { id: string; belge: Promise<PDFDocumentProxy> } | null = null
export function pdfBelge(id: string) {
  if (acik?.id !== id) {
    pdfBirak()
    const belge = (async () => {
      const v = await vt.dosyaVeri.get(id)
      if (!v) throw new DosyaHatasi('Kitabın dosyası bu cihazda yok.')
      return (await import('./pdf')).pdfAc(v.veri)
    })()
    acik = { id, belge }
    belge.catch(() => { if (acik?.belge === belge) acik = null })
  }
  return acik!.belge
}
/** Kitap kapanınca belleği boşaltır. */
export function pdfBirak() {
  const a = acik
  acik = null
  a?.belge.then(async (b) => (await import('./pdf')).pdfKapat(b), () => {})
  satirBellek.clear(); surenOkuma.clear()
  void import('./ocr').then((o) => o.ocrKapat())
}
const satirBellek = new Map<number, Promise<Satir[]>>()
async function pdfSatir(id: string, no: number, sayi: number): Promise<Satir[]> {
  if (no < 0 || no >= sayi) return []
  let r = satirBellek.get(no)
  if (!r) {
    r = (async () => (await import('./pdf')).sayfaSatirlari(await (await pdfBelge(id)).getPage(no + 1)))()
    satirBellek.set(no, r)
    if (satirBellek.size > 24) satirBellek.delete(satirBellek.keys().next().value!)
  }
  return r
}
const surenOkuma = new Map<number, Promise<Metin>>()
/** PDF sayfasının metni; ilk seferde çıkarılır, sonra cihazdan gelir. Taranmış sayfa resimden okunur. */
export async function pdfMetin(id: string, no: number, taraniyor?: () => void): Promise<Metin> {
  const eski = await metinAl(id, no)
  if (eski) return eski
  const s = surenOkuma.get(no)
  if (s) { taraniyor?.(); return s }
  const is = (async () => {
    const belge = await pdfBelge(id)
    let l = await pdfSatir(id, no, belge.numPages), kenar: string[] | undefined
    if (metinVar(l)) l = kenarSil(l, (await Promise.all([-2, -1, 1, 2].map((d) => pdfSatir(id, no + d, belge.numPages)))).flatMap(kenarKalip))
    else {
      const { sayfaCiz } = await import('./pdf'), { resimOku } = await import('./ocr')
      const c = document.createElement('canvas')
      taraniyor?.()
      await sayfaCiz(await belge.getPage(no + 1), 1800, c)
      l = await resimOku(c)
      c.width = c.height = 0
      kenar = kenarKalip(l)
      const komsu = (await vt.metinler.bulkGet([-2, -1, 1, 2].map((d) => metinId(id, no + d)))).filter((x) => x?.kenar)
      l = kenarSil(l, komsu.flatMap((x) => x!.kenar!))
      // ilk okunan sayfada tekrar eden üst yazı bilinemezdi; şimdi oradan da silinir
      for (const x of komsu) if (x!.p.length > 1 && kenar.includes(metinKalip(x!.p[0].t))) await vt.metinler.put({ ...x!, p: x!.p.slice(1) })
    }
    const m: Metin = { id: metinId(id, no), kitap_id: id, no, p: paragraflara(l), ...(kenar && { kenar }) }
    if (await vt.dosyalar.get(id)) await vt.metinler.put(m)
    return m
  })()
  surenOkuma.set(no, is)
  is.finally(() => surenOkuma.delete(no)).catch(() => {})
  return is
}
export const resimAl = async (id: string, yol: string) => { const v = await vt.dosyaVeri.get(id); return v ? epubResim(new Uint8Array(v.veri), yol) : null }
