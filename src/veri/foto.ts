// Fotoğraflar: yüklemeden önce küçültülür (uzun kenar 1280 piksel, JPEG).
import { useEffect, useState } from 'react'
import { kimlik, vt } from './db'
import { sb, useOturum } from './supabase'

export async function fotoEkle(dosya: Blob, enUzun = 1280) {
  const url = URL.createObjectURL(dosya)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const o = Math.min(1, enUzun / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * o)); c.height = Math.max(1, Math.round(img.naturalHeight * o))
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.7))
    if (!b) throw new Error('foto')
    const id = kimlik()
    await vt.fotolar.put({ id, veri: await b.arrayBuffer(), yuklendi: 0, silinecek: 0 })
    return id
  } finally { URL.revokeObjectURL(url) }
}
export async function fotoSil(id: string | null | undefined) {
  if (!id) return
  const f = await vt.fotolar.get(id)
  // Bu telefona hiç inmemiş olsa bile sunucudan silinsin diye işaret bırakılır.
  if (f && !f.yuklendi) await vt.fotolar.delete(id)
  else await vt.fotolar.put({ id, veri: new ArrayBuffer(0), yuklendi: 1, silinecek: 1 })
}
export async function fotoAl(id: string): Promise<Blob | null> {
  const f = await vt.fotolar.get(id)
  if (f) return f.silinecek ? null : new Blob([f.veri], { type: 'image/jpeg' })
  const kisi = (await sb?.auth.getSession())?.data.session?.user.id
  if (!sb || !kisi) return null
  const { data } = await sb.storage.from('fotolar').download(`${kisi}/${id}.jpg`)
  if (data) await vt.fotolar.put({ id, veri: await data.arrayBuffer(), yuklendi: 1, silinecek: 0 })
  return data
}
/** Fotoğrafın adresi; yoksa null, yüklenirken undefined. */
export function useFoto(id: string | null | undefined) {
  const [url, setUrl] = useState<string | null | undefined>(id ? undefined : null)
  const oturum = useOturum()
  useEffect(() => {
    if (!id) { setUrl(null); return }
    let iptal = false, u = ''
    fotoAl(id).catch(() => null).then((b) => {
      if (iptal) return
      setUrl(b ? (u = URL.createObjectURL(b)) : null)
    })
    return () => { iptal = true; if (u) URL.revokeObjectURL(u) }
  }, [id, oturum?.user.id])
  return url
}
