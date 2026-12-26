// Okuma sayacı. Süre zaman damgasından hesaplanır; ekran kilitlense ya da
// uygulama kapansa bile doğru kalır. Durum telefonda (localStorage) saklanır.
import { useEffect, useState, useSyncExternalStore } from 'react'
export interface Sayac { kitapId: string; sayfaBas: number; ilk: number; birikmis: number; devam: number | null }
const ANAHTAR = 'satirbasi-sayac'
const oku = (): Sayac | null => { try { return JSON.parse(localStorage.getItem(ANAHTAR) ?? 'null') } catch { return null } }
let durum: Sayac | null | undefined
const dinleyen = new Set<() => void>()
export const sayacAl = () => (durum === undefined ? (durum = oku()) : durum)
export function sayacYaz(s: Sayac | null) {
  durum = s
  if (s) localStorage.setItem(ANAHTAR, JSON.stringify(s)); else localStorage.removeItem(ANAHTAR)
  dinleyen.forEach((f) => f())
}
export const gecenSn = (s: Sayac, simdi = Date.now()) => Math.max(0, Math.floor((s.birikmis + (s.devam ? simdi - s.devam : 0)) / 1000))
export const baslat = (kitapId: string, sayfaBas: number, t = Date.now()): Sayac => ({ kitapId, sayfaBas, ilk: t, birikmis: 0, devam: t })
export const duraklat = (s: Sayac, t = Date.now()): Sayac => (s.devam ? { ...s, birikmis: s.birikmis + t - s.devam, devam: null } : s)
export const surdur = (s: Sayac, t = Date.now()): Sayac => (s.devam ? s : { ...s, devam: t })

export const useSayac = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, sayacAl)
/** Her saniye yenilenen geçen süre. */
export function useGecen(s: Sayac | null) {
  const [, yenile] = useState(0)
  useEffect(() => {
    if (!s?.devam) return
    const t = setInterval(() => yenile((n) => n + 1), 500)
    return () => clearInterval(t)
  }, [s])
  return s ? gecenSn(s) : 0
}
