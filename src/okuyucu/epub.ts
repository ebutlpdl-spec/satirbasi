// EPUB okuyucu: zip'i açar, kitabın sırasını ve içindekileri çözer, metni paragraflara ayırır.
import { unzipSync, strFromU8 } from 'fflate'
import { uzunBol, type Bolum, type Paragraf } from './konum.ts'

export class DosyaHatasi extends Error {}
export interface EpubKitap { ad: string; yazar: string; kapak: Blob | null; bolumler: Bolum[] }

const ac = (veri: Uint8Array, istenen: (ad: string) => boolean) => unzipSync(veri, { filter: (f) => istenen(f.name) && f.originalSize < 60_000_000 })
const xml = (s: string, tur: DOMParserSupportedType = 'application/xml') => new DOMParser().parseFromString(s, tur)
/** Ad alanı ön ekine bakmadan etiket arar. */
const bul = (e: Document | Element, ad: string) => [...e.getElementsByTagName('*')].filter((x) => x.localName.toLowerCase() === ad)
const coz = (b?: Uint8Array) => {
  if (!b) return ''
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return new TextDecoder(b[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(b)
  const kod = /encoding=["']([\w-]+)["']/i.exec(strFromU8(b.subarray(0, 200), true))?.[1]
  try { return new TextDecoder(kod ?? 'utf-8').decode(b) } catch { return new TextDecoder().decode(b) }
}
/** Göreli yolu dosyanın bulunduğu klasöre göre çözer. */
export function yolCoz(kaynak: string, hedef: string) {
  const [h] = hedef.split('#')
  const parca = h.startsWith('/') ? [] : kaynak.split('/').slice(0, -1)
  for (const x of h.split('/')) { if (x === '..') parca.pop(); else if (x && x !== '.') parca.push(x) }
  const y = parca.join('/')
  try { return decodeURIComponent(y) } catch { return y }
}

const BLOK = new Set(['p', 'div', 'section', 'article', 'main', 'body', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ul', 'ol', 'dl', 'dt', 'dd', 'blockquote', 'table', 'tbody', 'thead', 'tr', 'td', 'th', 'figure', 'figcaption', 'header', 'footer', 'aside', 'pre', 'hr', 'center', 'address'])
const ATLA = new Set(['script', 'style', 'head', 'template', 'rt', 'rp', 'math', 'audio', 'video', 'iframe', 'nav'])

/** Bir XHTML sayfasını paragraflara çevirir. isaret: içindekilerde adı geçen kimlikler → o anki paragraf sırası. */
export function paragraflar(kok: Element, dosya: string, kimlik: Set<string>) {
  const p: Paragraf[] = [], isaret = new Map<string, number>()
  let t = '', baslik = 0
  const bitir = () => {
    const s = t.replace(/\u00ad/g, '').replace(/[\s\u00a0]+/g, ' ').trim()
    t = ''
    if (!s) return
    if (/^[*•·.\-–—~=_#\s⁂❦❧]+$/.test(s)) { if (p.length && p[p.length - 1].tur !== 'a') p.push({ t: '* * *', tur: 'a' }) }
    else p.push(baslik ? { t: s, tur: 'b' } : { t: s })
  }
  const gez = (n: Node) => {
    if (n.nodeType === 3 || n.nodeType === 4) { t += n.nodeValue ?? ''; return }
    if (n.nodeType !== 1) return
    const e = n as Element, ad = e.localName.toLowerCase()
    const id = e.getAttribute('id') ?? (ad === 'a' ? e.getAttribute('name') : null)
    if (ATLA.has(ad)) return
    const blok = BLOK.has(ad)
    if (blok) bitir()
    if (id && kimlik.has(id) && !isaret.has(id)) { bitir(); isaret.set(id, p.length) }
    if (ad === 'br') { t += '\n'; if (/\n\s*\n\s*$/.test(t)) bitir(); return }
    if (ad === 'hr') { if (p.length) p.push({ t: '* * *', tur: 'a' }); return }
    if (ad === 'img' || ad === 'image') {
      const src = e.getAttribute('src') ?? e.getAttribute('href') ?? e.getAttributeNS('http://www.w3.org/1999/xlink', 'href')
      if (src && !src.startsWith('data:') && !/^https?:/.test(src)) { const y = t; bitir(); if (!y.trim()) t = ''; p.push({ t: yolCoz(dosya, src), tur: 'r' }) }
      return
    }
    // dipnot numarası: okunacak metnin parçası değil
    if ((ad === 'sup' || ad === 'a') && /^\s*[[(]?(\d{1,3}|\*{1,3})[\])]?\s*$/.test(e.textContent ?? '') && (ad === 'sup' || /noteref/.test(e.getAttribute('epub:type') ?? e.getAttribute('role') ?? ''))) return
    const h = /^h[1-6]$/.test(ad)
    if (h) baslik++
    e.childNodes.forEach(gez)
    if (blok) bitir()
    if (h) baslik--
  }
  gez(kok); bitir()
  while (p.length && p[p.length - 1].tur === 'a') p.pop()
  return { p, isaret }
}

function icindekiler(oku: (y: string) => string, nav: string | null, ncx: string | null) {
  const r: { ad: string; dosya: string; kimlik: string }[] = []
  const ekle = (kaynak: string, href: string | null, ad: string) => {
    const a = ad.replace(/\s+/g, ' ').trim()
    if (!href || !a) return
    let k = href.split('#')[1] ?? ''
    try { k = decodeURIComponent(k) } catch { /* olduğu gibi kalsın */ }
    r.push({ ad: a.slice(0, 120), dosya: yolCoz(kaynak, href), kimlik: k })
  }
  if (nav) {
    const d = xml(oku(nav), 'text/html'), l = [...d.querySelectorAll('nav')]
    const n = l.find((x) => /\btoc\b/.test(x.getAttribute('epub:type') ?? '')) ?? l[0]
    n?.querySelectorAll('a').forEach((a) => ekle(nav, a.getAttribute('href'), a.textContent ?? ''))
  }
  if (!r.length && ncx) for (const n of bul(xml(oku(ncx)), 'navpoint')) {
    const e = [...n.children]
    ekle(ncx, e.find((x) => x.localName === 'content')?.getAttribute('src') ?? null, e.find((x) => x.localName === 'navLabel')?.textContent ?? '')
  }
  return r
}

export function epubAc(veri: Uint8Array): EpubKitap {
  let z: Record<string, Uint8Array>
  try { z = ac(veri, (a) => /\.(opf|ncx|x?html?|xml)$/i.test(a) || a === 'mimetype') } catch { throw new DosyaHatasi('Bu EPUB dosyası açılamadı. Dosya bozuk ya da yarım inmiş olabilir.') }
  const kucuk = new Map(Object.keys(z).map((k) => [k.toLowerCase(), k]))
  const oku = (y: string) => coz(z[y] ?? z[kucuk.get(y.toLowerCase()) ?? ''])

  // Kilitli kitap: yazı tipi gizleme dışında şifreleme varsa ya da hak dosyası varsa.
  const sifre = oku('META-INF/encryption.xml')
  const kilit = 'Bu kitap kilitli: sadece satın aldığın yerin kendi uygulamasında açılıyor. Kilitsiz bir EPUB ya da PDF gerekiyor.'
  if (oku('META-INF/rights.xml') || oku('META-INF/sinf.xml')) throw new DosyaHatasi(kilit)
  if (sifre && bul(xml(sifre), 'encryptionmethod').some((e) => !/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/.test(e.getAttribute('Algorithm') ?? '')
    && e.parentElement?.localName === 'EncryptedData')) throw new DosyaHatasi(kilit)

  const kap = oku('META-INF/container.xml')
  const opf = (kap && bul(xml(kap), 'rootfile')[0]?.getAttribute('full-path')) || Object.keys(z).find((k) => /\.opf$/i.test(k))
  if (!opf || !oku(opf)) throw new DosyaHatasi('Bu dosya bir EPUB kitabına benzemiyor.')
  const d = xml(oku(opf))
  const meta = (ad: string) => bul(d, ad).map((e) => e.textContent?.replace(/\s+/g, ' ').trim() ?? '').filter(Boolean)
  const parca = new Map<string, { yol: string; tur: string; oz: string }>()
  for (const e of bul(d, 'item')) {
    const id = e.getAttribute('id'), h = e.getAttribute('href')
    if (id && h) parca.set(id, { yol: yolCoz(opf, h), tur: e.getAttribute('media-type') ?? '', oz: e.getAttribute('properties') ?? '' })
  }
  const nav = [...parca.values()].find((x) => /\bnav\b/.test(x.oz))?.yol ?? null
  const ncx = [...parca.values()].find((x) => /dtbncx/.test(x.tur))?.yol ?? null
  const ic = icindekiler(oku, nav, ncx)
  const sira = bul(d, 'itemref').filter((e) => e.getAttribute('linear') !== 'no').map((e) => parca.get(e.getAttribute('idref') ?? '')).filter((x) => x && x.yol !== nav)

  const bolumler: Bolum[] = []
  for (const x of sira) {
    const s = x && oku(x.yol)
    if (!x || !s) continue
    let b = xml(s, 'application/xhtml+xml')
    if (b.getElementsByTagName('parsererror').length) b = xml(s, 'text/html')
    const kok = bul(b, 'body')[0]
    if (!kok) continue
    const buradakiler = ic.filter((i) => i.dosya.toLowerCase() === x.yol.toLowerCase())
    const { p, isaret } = paragraflar(kok, x.yol, new Set(buradakiler.map((i) => i.kimlik).filter(Boolean)))
    if (!p.length) continue
    // içindekilerdeki her başlık yeni bölüm açar
    const kes = new Map<number, string>()
    for (const i of buradakiler) { const n = i.kimlik ? isaret.get(i.kimlik) : 0; if (n !== undefined && n < p.length && !kes.has(n)) kes.set(n, i.ad) }
    const yer = [...kes.keys()].sort((a, c) => a - c)
    const ekle = (ad: string, l: Paragraf[]) => {
      if (!l.length) return
      const son = bolumler[bolumler.length - 1]
      // içindekilerde adı olmayan devam sayfası önceki bölüme eklenir
      if (!ad && son && ic.length && !(l[0].tur === 'b')) { son.p.push(...l); return }
      bolumler.push({ ad: ad || (l[0].tur === 'b' ? l[0].t.slice(0, 120) : ''), p: l })
    }
    if (yer[0] !== 0) ekle('', p.slice(0, yer[0] ?? p.length))
    yer.forEach((n, i) => ekle(kes.get(n)!, p.slice(n, yer[i + 1] ?? p.length)))
  }
  if (!bolumler.some((b) => b.p.some((p) => p.tur !== 'r'))) throw new DosyaHatasi('Bu EPUB dosyasında okunacak metin bulunamadı.')

  const kimlik = bul(d, 'meta').find((e) => e.getAttribute('name') === 'cover')?.getAttribute('content') ?? ''
  const kapakYol = [...parca.values()].find((x) => /cover-image/.test(x.oz))?.yol ?? parca.get(kimlik)?.yol ?? [...parca.values()].find((x) => /^image\//.test(x.tur) && /cover|kapak/i.test(x.yol))?.yol
  return { ad: meta('title')[0] ?? '', yazar: meta('creator').join(', '), kapak: kapakYol ? epubResim(veri, kapakYol) : null, bolumler: uzunBol(bolumler) }
}

const TUR: Record<string, string> = { svg: 'image/svg+xml', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }
export function epubResim(veri: Uint8Array, yol: string): Blob | null {
  try {
    const k = yol.toLowerCase(), b = Object.values(ac(veri, (a) => a.toLowerCase() === k))[0]
    return b ? new Blob([b as Uint8Array<ArrayBuffer>], { type: TUR[k.split('.').pop()!] ?? 'image/jpeg' }) : null
  } catch { return null }
}
