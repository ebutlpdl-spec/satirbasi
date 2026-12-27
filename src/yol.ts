// Küçük sayfa yönlendirici: adresin # sonrasını kullanır (GitHub Pages için).
import { useSyncExternalStore } from 'react'
const oku = () => location.hash.replace(/^#/, '') || '/'
// Uygulama içinde kaç sayfa ilerlendiği geçmişin kendisinde durur; kaydırarak geri gelince de doğru kalır.
const derinlik = () => (history.state as { d?: number } | null)?.d ?? 0
const kaydirma = new Map<string, number>()
let yol = oku(), sonDerinlik = derinlik(), dugmeyleGeri = false
const dinleyen = new Set<() => void>()

/** Ekran değişirken geçiş efektine verilen bilgi. sessiz: hareketi zaten telefon gösterdi (kenardan kaydırma). */
export interface YolDegisimi { onceki: string; yeni: string; yon: 'ileri' | 'geri' | 'yerine'; sessiz: boolean }
let gecisOncesi: ((d: YolDegisimi) => void) | null = null
/** Eski ekran hâlâ görünürken çağrılır; görüntüsü bu sırada alınır. */
export const gecisDinle = (f: (d: YolDegisimi) => void) => { gecisOncesi = f; return () => { if (gecisOncesi === f) gecisOncesi = null } }

function degisti(sessiz = false) {
  const yeni = oku(), d = derinlik(), onceki = yol
  if (yeni === onceki) { sonDerinlik = d; return }
  const yon = d > sonDerinlik ? 'ileri' : d < sonDerinlik ? 'geri' : 'yerine'
  sonDerinlik = d
  gecisOncesi?.({ onceki, yeni, yon, sessiz })
  yol = yeni
  dinleyen.forEach((f) => f())
}
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
window.addEventListener('hashchange', () => degisti())
window.addEventListener('popstate', (e) => {
  const bizden = dugmeyleGeri
  dugmeyleGeri = false
  degisti(!bizden && (ios || !!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition))
})
export const kaydirmaYaz = (y: string, v: number) => kaydirma.set(y, v)
export const kaydirmaAl = (y: string) => kaydirma.get(y) ?? 0

export function git(hedef: string, yerine = false) {
  if (hedef === oku()) return
  if (yerine) history.replaceState({ d: derinlik() }, '', '#' + hedef)
  else { kaydirma.delete(hedef); history.pushState({ d: derinlik() + 1 }, '', '#' + hedef) }
  degisti()
}
/** Bir önceki sayfa; uygulama doğrudan bu sayfada açıldıysa verilen sayfa. */
export function geri(yoksa = '/') {
  if (derinlik() > 0) { dugmeyleGeri = true; history.back() } else git(yoksa, true)
}
export const useYol = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => yol)
