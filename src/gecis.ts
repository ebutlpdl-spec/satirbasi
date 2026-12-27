// Ekran geçişleri. Eski ekranın hareketsiz bir kopyası alınır, yeni ekranla birlikte kaydırılır.
// Sadece transform ve opacity oynatılır: ekran kartında çalışır, takılmaz.
import type { YolDegisimi } from './yol'

const YAY = 'cubic-bezier(.32,.72,0,1)' // iPhone'daki geçişlere yakın: hızlı başlar, yumuşak oturur
const azHareket = matchMedia('(prefers-reduced-motion: reduce)'), genis = matchMedia('(min-width: 900px)')
export const hareketAz = () => azHareket.matches

export const SEKME_YOLLARI = ['/', '/kitaplik', '/nefes', '/alintilar', '/istatistik']
type Tur = 'sekme' | 'sayfa' | 'alt' | 'tam'
/** alt: aşağıdan açılan formlar, tam: bütün ekranı kaplayanlar, sayfa: yandan gelenler */
export function ekranTuru(yol: string): Tur {
  const y = yol.split('?')[0]
  if (SEKME_YOLLARI.includes(y)) return 'sekme'
  if (/^\/(oku|nefes\/(?!ozel-ayar)[^/]+|kitap\/[^/]+\/oku)$/.test(y)) return 'tam'
  if (/^\/(kitap-ekle|dosyadan|alinti-ekle|pazar\/|ayarlar\/oda|oda\/(katil|davet)|sesli\/deneme|(kitap|alinti)\/[^/]+\/(duzenle|elle|kart))/.test(y)) return 'alt'
  return 'sayfa'
}
export function gecisSec(d: YolDegisimi): { tur: Tur; yon: 1 | -1 } {
  const a = ekranTuru(d.onceki), b = ekranTuru(d.yeni)
  if (a === 'sekme' && b === 'sekme') return { tur: 'sekme', yon: SEKME_YOLLARI.indexOf(d.yeni) > SEKME_YOLLARI.indexOf(d.onceki) ? 1 : -1 }
  const ust = { sekme: 0, sayfa: 1, alt: 2, tam: 3 }
  const ileri = d.yon === 'ileri' || (d.yon === 'yerine' && ust[b] > ust[a])
  return { tur: ileri ? (b === 'sekme' ? 'sayfa' : b) : a === 'sekme' ? 'sayfa' : a, yon: ileri ? 1 : -1 }
}

/** Elemanın kopyası. Kitap bölümü binlerce satır olabilir; onun sadece ekranda görünen kısmı kopyalanır. */
function kopyaAl(e: HTMLElement): HTMLElement {
  const yazi = e.querySelector<HTMLElement>('.okur-metin'), kay = yazi?.parentElement
  if (!yazi || !kay || yazi.childElementCount < 30) return e.cloneNode(true) as HTMLElement
  const zincir = (n: Element): Node => {
    const y = n.cloneNode(false) as HTMLElement
    if (n !== yazi) { for (const c of n.childNodes) y.append(c.contains(yazi) ? zincir(c as Element) : c.cloneNode(true)); return y }
    const ust = kay.scrollTop - 40, alt = kay.scrollTop + kay.clientHeight + 40
    const gorunen = ([...yazi.children] as HTMLElement[]).filter((c) => c.offsetTop < alt && c.offsetTop + c.offsetHeight > ust)
    const boy = yazi.offsetHeight, ilk = gorunen[0]
    if (ilk) y.style.paddingTop = Math.max(0, ilk.offsetTop - yazi.offsetTop - (parseFloat(getComputedStyle(ilk).marginTop) || 0)) + 'px'
    y.style.height = boy + 'px'
    y.append(...gorunen.map((c) => c.cloneNode(true)))
    return y
  }
  return zincir(e) as HTMLElement
}

export interface Kopya { katman: HTMLElement; kaydir: [Element, number][]; sekmeli: boolean }
/** Görünen ekranın kopyası (menü görünüyorsa onunla birlikte). */
export function kopyala(kap: HTMLElement): Kopya | null {
  const ana = kap.querySelector<HTMLElement>(':scope > main')
  if (!ana) return null
  const k = kap.getBoundingClientRect(), katman = document.createElement('div'), kaydir: [Element, number][] = []
  const sekmeli = kap.classList.contains('sekmeli')
  katman.className = 'gecis-katman' + (sekmeli ? ' sekmeli' : '')
  katman.inert = true
  katman.setAttribute('aria-hidden', 'true')
  const ekle = (e: HTMLElement) => {
    const r = e.getBoundingClientRect(), y = kopyaAl(e)
    y.style.cssText += `;position:absolute;margin:0;left:${r.left - k.left}px;top:${r.top - k.top}px;width:${r.width}px;height:${r.height}px;display:${getComputedStyle(e).display}`
    const asil = [e, ...e.querySelectorAll<HTMLElement>('.kayar')], kopya = [y, ...y.querySelectorAll<HTMLElement>('.kayar')]
    asil.forEach((x, i) => { if (x.scrollTop || x.scrollLeft) kaydir.push([kopya[i], x.scrollTop]) })
    // Tuvalin içi ve yazılmış metin kopyayla gelmez.
    const t = y.querySelectorAll('canvas')
    e.querySelectorAll('canvas').forEach((c, i) => { if (c.width && c.height) t[i].getContext('2d')?.drawImage(c, 0, 0) })
    const g = y.querySelectorAll<HTMLInputElement>('input,textarea,select')
    e.querySelectorAll<HTMLInputElement>('input,textarea,select').forEach((x, i) => { if (x.type !== 'file') g[i].value = x.value })
    katman.append(y)
  }
  ekle(ana)
  const menu = kap.querySelector<HTMLElement>(':scope > .sekmeler')
  if (menu && sekmeli && !genis.matches) ekle(menu)
  return { katman, kaydir, sekmeli }
}

let bitir: (() => void) | null = null
export function gecisOynat(kap: HTMLElement, kopya: Kopya, d: YolDegisimi) {
  bitir?.()
  const ana = kap.querySelector<HTMLElement>(':scope > main')
  if (!ana) return
  const { tur, yon } = gecisSec(d), menu = kap.querySelector<HTMLElement>(':scope > .sekmeler'), { katman } = kopya
  const is: Animation[] = []
  const oyna = (e: Element | null, k: Keyframe[], sure: number, easing = YAY) => { if (e) is.push(e.animate(k, { duration: sure, easing, fill: 'both' })) }
  if (tur === 'sekme' && katman.children[1]) katman.children[1].remove() // menü yerinde durur
  kap.append(katman)
  for (const [e, y] of kopya.kaydir) e.scrollTop = y
  kap.dataset.gecis = tur
  const ustte = (e: HTMLElement) => { e.style.zIndex = '3'; e.classList.add('gecis-ust') }

  if (genis.matches) {
    // Bilgisayarda bütün pencereyi kaydırmak göz yorar: kısa ve yumuşak.
    const [x, y] = tur === 'sekme' ? [0, 10 * yon] : tur === 'sayfa' ? [18 * yon, 0] : [0, 18 * yon]
    oyna(ana, [{ opacity: 0, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], 260)
    oyna(katman, [{ opacity: 1 }, { opacity: 0 }], 120, 'ease-out')
  } else if (tur === 'sekme') {
    oyna(ana, [{ opacity: 0, transform: `translateX(${yon * 26}%)` }, { opacity: 1, transform: 'none' }], 340)
    oyna(katman, [{ opacity: 1, transform: 'none' }, { opacity: 0, offset: 0.6 }, { opacity: 0, transform: `translateX(${-yon * 26}%)` }], 340)
  } else {
    const uc = tur === 'sayfa' ? 'translateX(100%)' : 'translateY(100%)', arka = tur === 'sayfa' ? 'translateX(-28%)' : 'scale(.95)'
    const giren = [{ transform: uc }, { transform: 'none' }], alttaki = [{ opacity: 1, transform: 'none' }, { opacity: 0.55, transform: arka }]
    if (yon > 0) { ustte(ana); oyna(ana, giren, 400); oyna(katman, alttaki, 400) }
    else {
      ustte(katman); oyna(katman, giren.slice().reverse(), 340)
      oyna(ana, alttaki.slice().reverse(), 340)
      if (menu && !kopya.sekmeli) oyna(menu, alttaki.slice().reverse(), 340)
    }
  }
  const temizle = () => {
    if (bitir !== temizle) return
    bitir = null
    clearTimeout(sure)
    is.forEach((a) => a.cancel())
    katman.remove()
    ana.style.zIndex = ''; ana.classList.remove('gecis-ust')
    delete kap.dataset.gecis
  }
  bitir = temizle
  const sure = setTimeout(temizle, 700) // sekme arka plana giderse olay hiç gelmeyebilir
  Promise.all(is.map((a) => a.finished)).then(temizle, () => {})
}

/** Açılış resmi, uygulama hazır olunca yumuşakça kaybolur. */
export function acilisiKapat() {
  const a = document.getElementById('acilis-ust')
  if (!a) return
  if (hareketAz()) return a.remove()
  a.firstElementChild?.animate([{ transform: 'none' }, { transform: 'scale(1.12)' }], { duration: 260, easing: YAY, fill: 'both' })
  a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'both' }).finished.finally(() => a.remove())
  setTimeout(() => a.remove(), 600)
}
