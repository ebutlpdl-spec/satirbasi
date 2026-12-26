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
/** Durum çubuğunun rengi; yeşil tam ekranlarda yeşil olur. */
export function ustRenk(renk?: string) {
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', renk ?? (document.documentElement.dataset.tema ? '#0f1a17' : '#faf5e9'))
}
sistem.addEventListener('change', () => temaUygula())
