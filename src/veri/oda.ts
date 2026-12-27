// Oda bilgisi tek yerden, sunucudaki odalarim() fonksiyonundan gelir.
import { useCallback, useEffect, useState } from 'react'
import { metaAl, metaYaz, ortakSorgu, vt } from './db'
import { sb, useOturum } from './supabase'

export interface Uye {
  id: string; ad: string; hedef_dk: number; bugun_sn: number; seri: number
  hafta_sn: number[]; hafta_tamam: boolean[]
  kitap?: { ad: string; yazar: string | null; sayfa: number; suanki: number; renk: string | null }
  okuyor_sn?: number; biten_yil?: number
  nefes?: { sn: number; hedef: number; seri: number } // kişi kendisi açtıysa
}
export interface Oda { id: string; ad: string; kod: string; kuran: string; ben: string; uyeler: Uye[]; alindi: number }
/** tek: veritabanı henüz birden fazla odayı bilmiyor (1.2 kurulumu) */
interface Odalar { liste: Oda[]; tek: boolean }
export const EN_COK_ODA = 5

let tekti = 0 // yeni fonksiyonun bulunamadığı an; iki dakikada bir yeniden bakılır
async function odalariAl(): Promise<Odalar | null> {
  const alindi = Date.now()
  if (Date.now() - tekti > 120_000) {
    const { data, error } = await sb!.rpc('odalarim')
    if (!error) {
      const kisi = new Map<string, Uye>((data?.kisiler ?? []).map((u: Uye) => [u.id, u]))
      return { tek: false, liste: (data?.odalar ?? []).map((o: Oda & { uyeler: unknown }) => ({ ...o, ben: data.ben, alindi, uyeler: (o.uyeler as unknown as string[]).flatMap((id) => kisi.get(id) ?? []) })) }
    }
    if (error.code !== 'PGRST202' && error.code !== '42883') return null
    tekti = Date.now()
  }
  const { data, error } = await sb!.rpc('odam')
  return error ? null : { tek: true, liste: data ? [{ ...data, id: 'tek', alindi }] : [] }
}
export async function odaYenile() {
  const o = sb && (await odalariAl())
  if (!o) return false
  await metaYaz('odalar', o); await vt.meta.delete('oda') // 'oda': 1.2'deki kayıt
  return true
}
/** Ana sayfada ve oda ekranında gösterilen oda. */
export const odaSec = (id: string) => metaYaz('oda_secili', id)
const odaSorgu = ortakSorgu(async () => ({ v: await metaAl<Odalar>('odalar'), secili: await metaAl<string>('oda_secili') }))
/** oda: undefined = bilinmiyor, null = odası yok. Son hâli saklandığı için internetsiz de görünür. */
export function useOda(sure = 60_000) {
  const oturum = useOturum(), kisi = oturum?.user.id
  const s = odaSorgu.kullan(), odalar = kisi ? s?.v?.liste : undefined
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
  return { oda: odalar && (odalar.find((o) => o.id === s?.secili) ?? odalar[0] ?? null), odalar: odalar ?? [], tek: !!s?.v?.tek, hata, yenile }
}
/** Kaydedilen süre + şu an okuduğu süre. */
export const canliSn = (u: Uye, alindi: number) => (u.okuyor_sn === undefined ? 0 : u.okuyor_sn + Math.max(0, Math.floor((Date.now() - alindi) / 1000)))
export const bugunSn = (u: Uye, alindi: number) => u.bugun_sn + canliSn(u, alindi)
export const haftaSn = (u: Uye) => u.hafta_sn.reduce((a, b) => a + b, 0)

const HATALAR: Record<string, string> = {
  kod: 'Bu kodla bir oda bulunamadı.', dolu: 'Bu oda dolu (20 kişi).', zaten: 'Bu odaya zaten katıldın.', cok_oda: `En fazla ${EN_COK_ODA} odada olabilirsin.`,
  cok_deneme: 'Çok fazla yanlış deneme oldu. Bir saat sonra tekrar dene.', ad: 'Odaya bir ad yaz.',
  giris: 'Önce giriş yap.', yetki: 'Bunu sadece odayı kuran yapabilir.', yok: 'Bu kişi odada değil.',
}
type Islem = 'oda_kur' | 'odaya_katil' | 'oda_ayril' | 'oda_uyesini_cikar'
/** Oda işlemi yapar; hata varsa mesajını, yoksa null döndürür. Girilen oda seçili olur. */
export async function odaIslemi(ad: Islem, p: Record<string, string> = {}) {
  const { oda, ...kalan } = p
  const { data, error } = await (oda === 'tek' ? sb!.rpc(ad === 'oda_ayril' ? 'odadan_ayril' : 'odadan_cikar', kalan) : sb!.rpc(ad, p))
  if (error) return navigator.onLine ? 'Bir sorun oldu. Tekrar dene.' : 'İnternete bağlanılamadı.'
  if (data?.hata) return HATALAR[data.hata] ?? 'Bir sorun oldu.'
  if (data?.id) await odaSec(data.id)
  await odaYenile()
  return null
}
