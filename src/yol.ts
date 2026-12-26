// Küçük sayfa yönlendirici: adresin # sonrasını kullanır (GitHub Pages için).
import { useSyncExternalStore } from 'react'
const oku = () => location.hash.replace(/^#/, '') || '/'
let derinlik = 0
const kaydirma = new Map<string, number>()
let yol = oku()
const dinleyen = new Set<() => void>()
const degisti = () => { yol = oku(); dinleyen.forEach((f) => f()) }
window.addEventListener('hashchange', degisti)
export const kaydirmaYaz = (y: string, v: number) => kaydirma.set(y, v)
export const kaydirmaAl = (y: string) => kaydirma.get(y) ?? 0

export function git(hedef: string, yerine = false) {
  if (hedef === oku()) return
  if (yerine) { history.replaceState(null, '', '#' + hedef); degisti() }
  else { derinlik++; kaydirma.delete(hedef); location.hash = hedef }
}
/** Bir önceki sayfa; uygulama doğrudan bu sayfada açıldıysa verilen sayfa. */
export function geri(yoksa = '/') {
  if (derinlik > 0) { derinlik--; history.back() } else git(yoksa, true)
}
export const useYol = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => yol)
