// Oda bilgisi tek yerden, sunucudaki odam() fonksiyonundan gelir.
import { useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { metaAl, metaYaz } from './db'
import { sb, useOturum } from './supabase'

export interface Uye {
  id: string; ad: string; hedef_dk: number; bugun_sn: number; seri: number
  hafta_sn: number[]; hafta_tamam: boolean[]
  kitap?: { ad: string; yazar: string | null; sayfa: number; suanki: number; renk: string | null }
  okuyor_sn?: number; biten_yil?: number
}
export interface Oda { ad: string; kod: string; kuran: string; ben: string; uyeler: Uye[]; alindi: number }

export async function odaYenile() {
  if (!sb) return false
  const { data, error } = await sb.rpc('odam')
  if (error) return false
  await metaYaz('oda', data ? { ...data, alindi: Date.now() } : null)
  return true
}
/** undefined = bilinmiyor, null = odası yok. Son hâli saklandığı için internetsiz de görünür. */
export function useOda(sure = 60_000) {
  const oturum = useOturum(), kisi = oturum?.user.id
  const oda = useLiveQuery(async () => ({ v: await metaAl<Oda | null>('oda') }))
  const [hata, setHata] = useState(false)
  const yenile = useCallback(async () => { setHata(!(await odaYenile())) }, [])
  useEffect(() => {
    if (!kisi) return
    const f = () => { if (!document.hidden) void yenile() }
    f()
    const t = setInterval(f, sure)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
  }, [kisi, sure, yenile])
  return { oda: kisi ? oda?.v : undefined, hata, yenile }
}
/** Kaydedilen süre + şu an okuduğu süre. */
export const canliSn = (u: Uye, alindi: number) => (u.okuyor_sn === undefined ? 0 : u.okuyor_sn + Math.max(0, Math.floor((Date.now() - alindi) / 1000)))
export const bugunSn = (u: Uye, alindi: number) => u.bugun_sn + canliSn(u, alindi)
export const haftaSn = (u: Uye) => u.hafta_sn.reduce((a, b) => a + b, 0)

const HATALAR: Record<string, string> = {
  kod: 'Bu kodla bir oda bulunamadı.', dolu: 'Bu oda dolu (20 kişi).', zaten: 'Zaten bir odadasın.',
  cok_deneme: 'Çok fazla yanlış deneme oldu. Bir saat sonra tekrar dene.', ad: 'Odaya bir ad yaz.',
  giris: 'Önce giriş yap.', yetki: 'Bunu sadece odayı kuran yapabilir.', yok: 'Bu kişi odada değil.',
}
/** Oda işlemi yapar; hata varsa mesajını, yoksa null döndürür. */
export async function odaIslemi(ad: 'oda_kur' | 'odaya_katil' | 'odadan_ayril' | 'odadan_cikar', p: Record<string, string> = {}) {
  const { data, error } = await sb!.rpc(ad, p)
  if (error) return navigator.onLine ? 'Bir sorun oldu. Tekrar dene.' : 'İnternete bağlanılamadı.'
  if (data?.hata) return HATALAR[data.hata] ?? 'Bir sorun oldu.'
  await odaYenile()
  return null
}
