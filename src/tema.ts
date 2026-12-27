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
let ust: string | undefined, perde = 0
const ustYaz = () => {
  const r = ust ?? (document.documentElement.dataset.tema ? '#0f1a17' : '#faf5e9')
  const koyult = (h: string) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.43).toString(16).padStart(2, '0')).join('')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', perde && /^#[0-9a-f]{6}$/i.test(r) ? koyult(r) : r)
}
/** Durum çubuğunun rengi; yeşil tam ekranlarda yeşil olur. */
export function ustRenk(renk?: string) { ust = renk; ustYaz() }
/** Pencere açıkken arka plan kararır; telefonun üst çubuğu da onunla kararır. Dönen işlev geri alır. */
export function perdeAc() { perde++; ustYaz(); return () => { perde--; ustYaz() } }
sistem.addEventListener('change', () => temaUygula())
