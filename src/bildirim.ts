// Akşam hatırlatması: izin, bu cihazın bildirim adresi ve sunucuya yazılması. Bildirimin yazısı public/bildirim.js'te.
import { useEffect, useSyncExternalStore } from 'react'
import { metaAl, metaYaz, vt } from './veri/db'
import { oturumAl, sb, supabaseAdresi } from './veri/supabase'

/** yok: kullanılamıyor, satır gizlenir · ekle: iPhone'da önce ana ekrana eklenmeli · engelli: izin kapalı */
export type BildirimDurumu = 'yok' | 'ekle' | 'kapali' | 'acik' | 'engelli'
interface Kayit { adres: string; vapid: string; url: string; anahtar: string; zaman: number }

const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const destek = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
let durum: BildirimDurumu = 'yok', vapid: string | null = null
const dinleyen = new Set<() => void>()
const yaz = (d: BildirimDurumu) => { if (d !== durum) { durum = d; dinleyen.forEach((f) => f()) } }

async function bak() {
  if (!sb || !oturumAl()) return yaz('yok')
  if (!destek()) return yaz(ios && !matchMedia('(display-mode: standalone)').matches ? 'ekle' : 'yok')
  // Sunucuda bildirim kurulu değilse anahtar gelmez ve satır görünmez.
  if (!vapid) { vapid = (await sb.rpc('bildirim_anahtari')).data ?? (await metaAl<Kayit>('bildirim'))?.vapid ?? null }
  if (!vapid) return yaz('yok')
  if (Notification.permission === 'denied') return yaz('engelli')
  yaz(Notification.permission === 'granted' && (await metaAl('bildirim')) ? 'acik' : 'kapali')
}
export function useBildirim() {
  useEffect(() => {
    void bak()
    const f = () => { if (!document.hidden) void bak() } // izin telefonun ayarlarından değişmiş olabilir
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  return useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => durum)
}

const bekle = <T,>(s: Promise<T>, ms: number) => Promise.race([s, new Promise<never>((_, r) => setTimeout(r, ms, new Error('süre doldu')))])
const baytlar = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const ayni = (a: ArrayBuffer | null | undefined, b: Uint8Array) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i])

/** Cihazın adresini alır (yoksa oluşturur) ve hesaba yazar. */
async function kaydol(anahtar: string) {
  const pm = (await bekle(navigator.serviceWorker.ready, 8000)).pushManager, k = baytlar(anahtar)
  let a = await pm.getSubscription()
  if (a && !ayni(a.options.applicationServerKey, k)) { await a.unsubscribe(); a = null }
  a ??= await pm.subscribe({ userVisibleOnly: true, applicationServerKey: k })
  const { data, error } = await sb!.rpc('bildirim_ac', { adres: a.endpoint })
  if (error || !data?.tamam) throw error ?? new Error(data?.hata)
  await metaYaz('bildirim', { adres: a.endpoint, vapid: anahtar, ...supabaseAdresi, zaman: Date.now() } satisfies Kayit)
  return a.endpoint
}
/** Dokunuşun içinde çağrılmalı: izin penceresi başka türlü açılmaz. Sonuç kullanıcıya gösterilecek yazıdır. */
export async function bildirimAc(): Promise<string> {
  const izin = await Notification.requestPermission()
  if (izin !== 'granted') { await bak(); return 'Bildirim izni verilmedi' }
  try {
    const adres = await kaydol(vapid!)
    yaz('acik')
    await metaYaz('bildirim_dene', Date.now())
    const { data } = await sb!.rpc('bildirim_dene', { adres })
    return data?.hata === 'bekle' || (data?.kod >= 200 && data.kod < 300) ? 'Akşam hatırlatması açıldı' : `Açıldı, ama deneme bildirimi gönderilemedi (${[data?.kod ?? 'cevap yok', data?.neden].filter(Boolean).join(' ')})`
  } catch (e) {
    console.warn('Bildirim açılamadı', e)
    return 'Bildirim açılamadı. İnternetini kontrol edip tekrar dene.'
  }
}
/** Cihazın bildirim adresini siler. Sunucudaki kayıt da silinir; silinemezse ilk gönderimde kendiliğinden düşer. */
export async function bildirimKapat() {
  const k = await metaAl<Kayit>('bildirim')
  if (k && sb && oturumAl()) await bekle(Promise.resolve(sb.rpc('bildirim_kapat', { adres: k.adres })), 5000).catch(() => {})
  await aboneligiBirak()
  await bak()
}
export async function aboneligiBirak() {
  await vt.meta.delete('bildirim')
  if (!destek()) return
  const r = await navigator.serviceWorker.getRegistration().catch(() => undefined)
  await (await r?.pushManager.getSubscription().catch(() => null))?.unsubscribe().catch(() => {})
}
/** Günde bir: adres değiştiyse ya da sunucudan düştüyse yeniden yazılır. */
export async function bildirimTazele() {
  const k = await metaAl<Kayit>('bildirim')
  if (!k || !sb || !oturumAl() || !destek() || !navigator.onLine) return
  if (Notification.permission !== 'granted') return bildirimKapat()
  if (Date.now() - k.zaman < 20 * 3_600_000) return
  const { data } = await sb.rpc('bildirim_anahtari')
  if (data) await kaydol(data).catch((e) => console.warn('Bildirim tazelenemedi', e))
}
