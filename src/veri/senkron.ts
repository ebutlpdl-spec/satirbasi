// Telefon ile sunucu arasında eşitleme. Önce yereldeki değişiklikler gönderilir,
// sonra sunucudaki yeniler alınır. Aynı kaydın en son değişen hâli kazanır.
import type { Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import type { Table } from 'dexie'
import type { Satir } from '../core/turler'
import { degisiklikDinle, metaAl, metaYaz, TABLOLAR, vt } from './db'
import { oturumAl, sb } from './supabase'
import { ilkGunuYaz } from './islemler'
import { sayacYaz } from '../core/sayac'
import { okumaUnut } from '../okuyucu/sure'
import { aboneligiBirak, bildirimTazele } from '../bildirim'

export type SenkronDurumu = 'bekliyor' | 'calisiyor' | 'tamam' | 'hata'
let durum: SenkronDurumu = 'bekliyor'
const dinleyen = new Set<() => void>()
const yaz = (d: SenkronDurumu) => { durum = d; dinleyen.forEach((f) => f()) }
export const useSenkron = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => durum)

const tablo = (ad: string) => vt.table(ad) as Table<Satir, string>

async function gonder(kisi: string) {
  for (const ad of TABLOLAR) {
    const kirli = await tablo(ad).where('kirli').equals(1).toArray()
    for (let i = 0; i < kirli.length; i += 200) {
      const parca = kirli.slice(i, i + 200)
      const { error } = await sb!.from('kayitlar').upsert(parca.map((s) => {
        const { id, guncellendi, silindi, kirli: _k, ...veri } = s
        return { user_id: kisi, tablo: ad, id, guncellendi, silindi: !!silindi, veri }
      }), { onConflict: 'user_id,tablo,id' })
      if (error) throw error
      // Gönderirken yeniden değişen kayıt kirli kalır, bir sonraki turda gider.
      await vt.transaction('rw', tablo(ad), async () => {
        for (const s of parca) {
          const simdi = await tablo(ad).get(s.id)
          if (simdi?.guncellendi === s.guncellendi) await tablo(ad).update(s.id, { kirli: 0 })
        }
      })
    }
  }
}
async function fotolariGonder(kisi: string) {
  const depo = sb!.storage.from('fotolar')
  for (const f of await vt.fotolar.filter((x) => !x.yuklendi || !!x.silinecek).toArray()) {
    if (f.silinecek) {
      const { error } = await depo.remove([`${kisi}/${f.id}.jpg`])
      if (!error) await vt.fotolar.delete(f.id)
    } else {
      const { error } = await depo.upload(`${kisi}/${f.id}.jpg`, new Blob([f.veri], { type: 'image/jpeg' }), { contentType: 'image/jpeg', upsert: true })
      if (error) throw error
      await vt.fotolar.update(f.id, { yuklendi: 1 })
    }
  }
}
async function al() {
  // Bir dakika geriden okunur: aynı anda yazılan başka cihaz kayıtları kaçmasın.
  const son = await metaAl<string>('imlec')
  let imlec = son ? new Date(Date.parse(son) - 60_000).toISOString() : '1970-01-01T00:00:00Z'
  for (;;) {
    const { data, error } = await sb!.from('kayitlar').select('tablo,id,veri,guncellendi,silindi,sunucu_zamani')
      .gt('sunucu_zamani', imlec).order('sunucu_zamani').limit(500)
    if (error) throw error
    if (!data.length) return
    await vt.transaction('rw', TABLOLAR.map(tablo), async () => {
      for (const s of data) {
        if (!(TABLOLAR as readonly string[]).includes(s.tablo)) continue
        const yerel = await tablo(s.tablo).get(s.id)
        if (!yerel || s.guncellendi > yerel.guncellendi)
          await tablo(s.tablo).put({ ...s.veri, id: s.id, guncellendi: s.guncellendi, silindi: s.silindi ? 1 : 0, kirli: 0 })
      }
    })
    imlec = data[data.length - 1].sunucu_zamani
    await metaYaz('imlec', imlec)
    if (data.length < 500) return
  }
}

let calisan: Promise<boolean> | null = null, tekrar = false
/** Eşitler; başarılıysa true. Aynı anda iki kez çalışmaz. */
export function senkronla(): Promise<boolean> {
  if (calisan) { tekrar = true; return calisan }
  calisan = (async () => {
    try {
      let tamam = false
      do {
        tekrar = false
        const kisi = oturumAl()?.user.id
        if (!sb || !kisi || (await metaAl('sahip')) !== kisi) return false
        if (!navigator.onLine) { yaz('bekliyor'); return false }
        yaz('calisiyor')
        await gonder(kisi)
        await al()
        await fotolariGonder(kisi)
        await metaYaz('son_senkron', Date.now())
        tamam = true
      } while (tekrar)
      yaz('tamam')
      return tamam
    } catch (e) {
      console.warn('Eşitleme olmadı', e)
      yaz('hata')
      return false
    } finally { calisan = null }
  })()
  return calisan
}

let bekleme: ReturnType<typeof setTimeout> | undefined
export function senkronKur() {
  degisiklikDinle(() => { clearTimeout(bekleme); bekleme = setTimeout(senkronla, 1500) })
  window.addEventListener('online', () => void senkronla())
  document.addEventListener('visibilitychange', () => void senkronla())
  setInterval(() => { if (!document.hidden) void senkronla() }, 5 * 60_000)
}

export async function yereliSil() {
  await aboneligiBirak() // hesap değişince eski hesabın bildirimi bu cihaza gelmesin
  await vt.transaction('rw', vt.tables, async () => { for (const t of vt.tables) await t.clear() })
  sayacYaz(null); okumaUnut()
}
export const gonderilmemis = async () => {
  let n = await vt.fotolar.where('yuklendi').equals(0).count()
  for (const ad of TABLOLAR) n += await tablo(ad).where('kirli').equals(1).count()
  return n
}
/** Giriş yapılınca: hesapsız tutulan kayıtlar hesaba eklenir; başka birinin kayıtları karışmaz. */
export async function oturumDegisti(s: Session | null) {
  if (!s) return
  const sahip = await metaAl<string>('sahip')
  if (sahip && sahip !== s.user.id) await yereliSil()
  if (sahip !== s.user.id) {
    for (const ad of TABLOLAR) await tablo(ad).toCollection().modify({ kirli: 1 })
    // Hesapta ayar varsa o geçerli olur: bu telefondaki ayar en eski sayılır.
    await tablo('ayarlar').toCollection().modify({ guncellendi: 1 })
    await metaYaz('sahip', s.user.id)
    await metaYaz('imlec', null)
    await ilkGunuYaz()
  }
  await senkronla()
  await bildirimTazele()
}
