// Hesap bağlantısı. Adres ve herkese açık anahtar supabase.ayar.json dosyasında;
// boşsa hesap ve oda gizlenir, uygulama telefonda tek başına çalışır.
import { createClient, type Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import ayar from '../../supabase.ayar.json'

const url = import.meta.env.VITE_SUPABASE_URL || ayar.url, anahtar = import.meta.env.VITE_SUPABASE_ANAHTAR || ayar.anahtar
/** Şifre yenileme e-postasındaki bağlantıyla mı açıldı? (Kütüphane adresi temizlemeden önce bakılır.) */
export const sifreBaglantisi = /type=recovery/.test(location.hash)
export const baglantiHatasi = /error_code=/.test(location.hash)
/** Cevap gelmezse istek kesilir; yoksa yarım kalan bir bağlantı eşitlemeyi kilitler. */
const istek: typeof fetch = (a, b) => {
  const k = new AbortController(), t = setTimeout(() => k.abort(), 45_000)
  b?.signal?.addEventListener('abort', () => k.abort())
  return fetch(a, { ...b, signal: k.signal }).finally(() => clearTimeout(t))
}
/** Bildirimi hazırlayan parça uygulamanın dışında çalışır; sunucunun adresini buradan alır. */
export const supabaseAdresi = { url, anahtar }
export const sb = url && anahtar
  ? createClient(url, anahtar, { auth: { storageKey: 'satirbasi-oturum', flowType: 'implicit' }, global: { fetch: istek } })
  : null

// undefined = henüz bilinmiyor, null = giriş yok
let oturum: Session | null | undefined = sb ? undefined : null
const dinleyen = new Set<() => void>()
const yaz = (s: Session | null) => { oturum = s; dinleyen.forEach((f) => f()) }
export function oturumBaslat(degisti: (s: Session | null) => void) {
  if (!sb) return
  sb.auth.onAuthStateChange((_olay, s) => {
    yaz(s)
    // Kütüphane bu geri çağrı sırasında kilitli; iş hemen sonrasına bırakılır.
    setTimeout(() => degisti(s), 0)
  })
}
export const oturumAl = () => oturum
export const useOturum = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, oturumAl)

export function hataYaz(e: { message?: string; code?: string; status?: number } | null) {
  const k = `${e?.code ?? ''} ${e?.message ?? ''}`
  if (/invalid_credentials|Invalid login/i.test(k)) return 'E-posta ya da şifre yanlış.'
  if (/already|user_exists|email_exists/i.test(k)) return 'Bu e-postayla bir hesap var. Giriş yapmayı dene.'
  if (/email_not_confirmed|not confirmed/i.test(k)) return 'E-postana gelen onay bağlantısına dokun, sonra giriş yap.'
  if (/weak_password|at least/i.test(k)) return 'Şifre en az 8 karakter olmalı.'
  if (/same_password/i.test(k)) return 'Yeni şifre eskisiyle aynı olamaz.'
  if (/email_address_not_authorized/i.test(k)) return 'Şifre yenileme e-postası bu adrese gönderilemiyor.'
  if (/invalid.*email|email.*invalid|validate email/i.test(k)) return 'E-posta adresini kontrol et.'
  if (/rate|too many/i.test(k) || e?.status === 429) return 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.'
  if (/fetch|network|load failed|abort/i.test(k)) return 'İnternete bağlanılamadı.'
  return 'Bir sorun oldu. Biraz sonra tekrar dene.'
}
