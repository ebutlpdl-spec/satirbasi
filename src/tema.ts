// Görünüm (açık/koyu/sistem) telefona özeldir, hesapla eşitlenmez.
export type Tema = 'acik' | 'koyu' | 'sistem'
const sistem = matchMedia('(prefers-color-scheme: dark)')
export const temaAl = () => (localStorage.getItem('satirbasi-tema') as Tema) || 'sistem'
export function temaUygula(t: Tema = temaAl()) {
  localStorage.setItem('satirbasi-tema', t)
  const koyu = t === 'koyu' || (t === 'sistem' && sistem.matches)
  if (koyu) document.documentElement.dataset.tema = 'koyu'; else delete document.documentElement.dataset.tema
  ustRenk()
}
let ust: string | undefined
const perdeler: number[] = []
/** iOS 26'dan beri iPhone saatin olduğu şeridi theme-color ile değil, sayfanın kök zemin rengiyle boyar
 *  (WebKit: LocalFrameView::documentBackgroundColor). İkisi de yazılır; ekranların kendi zemini #root'tadır. */
const ustYaz = () => {
  const r = ust ?? (document.documentElement.dataset.tema ? '#0f1a17' : '#faf5e9')
  const koyult = (h: string) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - Math.max(...perdeler))).toString(16).padStart(2, '0')).join('')
  const renk = perdeler.length && /^#[0-9a-f]{6}$/i.test(r) ? koyult(r) : r
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', renk)
  document.documentElement.style.backgroundColor = document.body.style.backgroundColor = renk
}
/** Durum çubuğunun rengi; yeşil tam ekranlarda yeşil olur. */
export function ustRenk(renk?: string) { ust = renk; ustYaz() }
/** Pencere açıkken arka plan kararır; telefonun üst çubuğu da onunla aynı oranda kararır. Dönen işlev geri alır. */
export function perdeAc(oran: number) { perdeler.push(oran); ustYaz(); return () => { perdeler.splice(perdeler.indexOf(oran), 1); ustYaz() } }
sistem.addEventListener('change', () => temaUygula())
