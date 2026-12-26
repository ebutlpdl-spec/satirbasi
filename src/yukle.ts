// Chrome ve Edge'de (bilgisayar, Android) "uygulama olarak yükle" düğmesi. Safari bunu desteklemez, orada düğme görünmez.
import { useSyncExternalStore } from 'react'
interface YuklemeOlayi extends Event { prompt(): Promise<unknown> }
let olay: YuklemeOlayi | null = null
const dinleyen = new Set<() => void>()
const yaz = (o: YuklemeOlayi | null) => { olay = o; dinleyen.forEach((f) => f()) }
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); yaz(e as YuklemeOlayi) })
window.addEventListener('appinstalled', () => yaz(null))
export const useYuklenebilir = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => !!olay)
// Tarayıcı bu olayı bir kez kullandırır.
export const uygulamayiYukle = () => { const o = olay; yaz(null); void o?.prompt() }
