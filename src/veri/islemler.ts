// Ekranların ortak işlemleri: okumayı kaydet, sil, kitap sil…
import { gunu } from '../core/tarih'
import type { Kitap, Okuma } from '../core/turler'
import { ayarAl, kaydet, kimlik, metaAl, metaYaz, sil, vt } from './db'
import { fotoSil } from './foto'
import { dosyaSil } from '../okuyucu/dosya'

export async function okumaKaydet(k: Kitap, v: { sure: number; sayfaBit: number; sayfaBas: number; olculdu: boolean; zaman?: number }) {
  const zaman = v.zaman ?? Date.now()
  await kaydet(vt.okumalar, kimlik(), {
    kitap_id: k.id, tarih: gunu(zaman), zaman, sure: Math.round(v.sure), sayfa_bas: v.sayfaBas, sayfa_bit: v.sayfaBit,
    olculdu: v.olculdu, hedef: (await ayarAl()).hedef_dk,
  })
  await kaydet(vt.kitaplar, k.id, { suanki: v.sayfaBit, durum: k.durum === 'okunacak' ? 'okunuyor' : k.durum })
}
/** Yanlış girilen okumayı siler; en son okumaysa kitabın sayfası da geri alınır. */
export async function okumaSil(o: Okuma) {
  const k = await vt.kitaplar.get(o.kitap_id)
  await sil(vt.okumalar, o.id)
  if (k && !k.silindi && k.suanki === o.sayfa_bit) await kaydet(vt.kitaplar, k.id, { suanki: o.sayfa_bas })
}
export async function kitapSil(k: Kitap) {
  for (const a of await vt.alintilar.where('kitap_id').equals(k.id).toArray()) { await fotoSil(a.foto); await sil(vt.alintilar, a.id) }
  await fotoSil(k.foto)
  await dosyaSil(k.id)
  // Okuma süreleri kalır: istatistik ve seri bozulmaz.
  await sil(vt.kitaplar, k.id)
}
export const durumYaz = (kitap_id: string | null, baslangic: number | null) => kaydet(vt.durum, 'durum', { kitap_id, baslangic })
/** Uygulamanın ilk kullanıldığı gün (pazar sorusu bundan önceki haftayı sormaz). */
export async function ilkGunuYaz() { if (!(await metaAl('ilk_gun'))) await metaYaz('ilk_gun', gunu()) }
