// Yedek: tüm kayıtlar ve fotoğraflar tek JSON dosyasında.
import type { Table } from 'dexie'
import type { Satir } from '../core/turler'
import { TABLOLAR, vt } from './db'
import { fotoAl } from './foto'
import { gunu } from '../core/tarih'

const b64 = (b: ArrayBuffer) => {
  const u = new Uint8Array(b)
  let s = ''
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192))
  return btoa(s)
}
export async function yedekAl() {
  const veri: Record<string, unknown[]> = {}
  for (const t of TABLOLAR) if (t !== 'durum') veri[t] = await vt.table(t).filter((x) => !x.silindi).toArray()
  veri.sesli = await vt.sesli.toArray() // ses kayıtları ve kitap dosyaları büyük olduğu için girmez
  const kimlikler = [...(veri.kitaplar as any[]), ...(veri.alintilar as any[])].map((x) => x.foto).filter(Boolean)
  const fotolar = []
  for (const id of kimlikler) {
    const b = await fotoAl(id).catch(() => null)
    if (b) fotolar.push({ id, veri: b64(await b.arrayBuffer()) })
  }
  return new File([JSON.stringify({ uygulama: 'satirbasi', surum: 1, tarih: new Date().toISOString(), veri, fotolar })],
    `satirbasi-yedek-${gunu()}.json`, { type: 'application/json' })
}
/** Yedekteki kayıtları geri koyar. Telefonda daha yeni hâli olan kayda dokunmaz. Eklenen sayısını döndürür. */
export async function yedekYukle(metin: string) {
  const y = JSON.parse(metin)
  if (y?.uygulama !== 'satirbasi' || !y.veri) throw new Error('Bu dosya bir Satırbaşı yedeği değil.')
  let n = 0
  await vt.transaction('rw', vt.tables, async () => {
    for (const t of TABLOLAR) {
      const tablo = vt.table(t) as Table<Satir, string>
      for (const s of (y.veri[t] ?? []) as Satir[]) {
        if (typeof s?.id !== 'string' || typeof s.guncellendi !== 'number') continue
        const eski = await tablo.get(s.id)
        if (eski && !eski.silindi && eski.guncellendi >= s.guncellendi) continue
        // Silinmiş kaydı geri getirebilmek için zaman damgası yenilenir.
        await tablo.put({ ...s, guncellendi: eski ? Math.max(Date.now(), eski.guncellendi + 1) : s.guncellendi, silindi: 0, kirli: 1 })
        n++
      }
    }
    for (const s of y.veri.sesli ?? []) if (typeof s?.id === 'string' && Array.isArray(s.isaret) && typeof s.metin === 'string' && !(await vt.sesli.get(s.id))) { await vt.sesli.put(s); n++ }
    for (const f of y.fotolar ?? []) {
      const eski = await vt.fotolar.get(f.id)
      if (eski && !eski.silinecek) continue
      await vt.fotolar.put({ id: f.id, veri: Uint8Array.from(atob(f.veri), (c) => c.charCodeAt(0)).buffer, yuklendi: 0, silinecek: 0 })
    }
  })
  return n
}
/** Paylaş menüsünü açar; yoksa dosyayı indirir. */
export async function dosyaVer(dosya: File) {
  if (navigator.canShare?.({ files: [dosya] })) {
    try { await navigator.share({ files: [dosya] }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(dosya)
  a.download = dosya.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
