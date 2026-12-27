// Okuma ekranının görünümü. Cihaza özeldir (telefon ve bilgisayar farklı olabilir), hesapla eşitlenmez.
import { useSyncExternalStore } from 'react'
export type Renk = 'kagit' | 'beyaz' | 'gece'
export interface Gorunum { yazi: number; aralik: number; renk: Renk | null; soluk: boolean; pdf: 'sayfa' | 'metin' }
export const YAZI = { enAz: 15, enCok: 32 }, ARALIK = { enAz: 1.4, enCok: 2.2 }
/** Üst çubuğun (telefonun saatinin arkası) rengi okuma zeminiyle aynı olur. */
export const ZEMIN: Record<Renk, string> = { kagit: '#faf5e9', beyaz: '#ffffff', gece: '#101513' }
const ANAHTAR = 'satirbasi-okuma-gorunum'
const ILK: Gorunum = { yazi: 20, aralik: 1.7, renk: null, soluk: true, pdf: 'sayfa' }
let g: Gorunum = (() => { try { return { ...ILK, ...JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') } } catch { return ILK } })()
const dinleyen = new Set<() => void>()
export function gorunumYaz(y: Partial<Gorunum>) { g = { ...g, ...y }; localStorage.setItem(ANAHTAR, JSON.stringify(g)); dinleyen.forEach((f) => f()) }
export const useGorunum = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => g)
/** Seçilmediyse uygulamanın açık/koyu ayarına uyar. */
export const renkAl = (r: Renk | null): Renk => r ?? (document.documentElement.dataset.tema ? 'gece' : 'kagit')
