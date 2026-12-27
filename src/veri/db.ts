// Telefondaki veritabanı. Her değişiklik önce buraya yazılır, ekran anında güncellenir.
import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { AYAR0, type Alinti, type Ayar, type DosyaTuru, type Hafta, type Kitap, type Nefes, type Okuma, type OkumaDurumu, type Satir } from '../core/turler'

import type { Isaret } from '../ses/degerlendir'
import type { BolumOzeti, Paragraf } from '../okuyucu/konum'

export interface Foto { id: string; veri: ArrayBuffer; yuklendi: 0 | 1; silinecek: 0 | 1 }
// ---- Sadece bu cihazda duranlar (sunucuya gitmez) ----
/** Kitabın dosyası. id = kitabın kimliği. PDF'in metni sayfa açıldıkça "metinler"e yazılır. */
export interface Dosya { id: string; ad: string; tur: DosyaTuru; boyut: number; sayfa: number; bolumler: BolumOzeti[]; icindekiler: { ad: string; sayfa: number }[]; eklendi: number }
export interface DosyaVeri { id: string; veri: ArrayBuffer }
/** id = kitap/bölüm sırası. kenar: resimden okunan sayfanın üst ve alt yazıları (tekrar edenleri silmek için) */
export interface Metin { id: string; kitap_id: string; no: number; p: Paragraf[]; kenar?: string[] }
/** Bir sesli okumanın ölçümü. */
export interface Sesli {
  id: string; kitap_id: string | null; ad: string; zaman: number; tarih: string
  sure: number; okuma: number; kelime: number; fark: number
  metin: string; isaret: Isaret[]
  /** kelimenin kayıttaki yeri (sn); dinlemek için */
  anlar: (number | null)[]
}
export interface SesKaydi { id: string; mime: string; veri: ArrayBuffer; sure: number }
/** Sunucuyla eşitlenenler. */
export const TABLOLAR = ['kitaplar', 'okumalar', 'alintilar', 'nefesler', 'haftalar', 'ayarlar', 'durum'] as const
export type TabloAdi = (typeof TABLOLAR)[number]

class Vt extends Dexie {
  kitaplar!: Table<Kitap, string>; okumalar!: Table<Okuma, string>; alintilar!: Table<Alinti, string>
  nefesler!: Table<Nefes, string>; haftalar!: Table<Hafta, string>; ayarlar!: Table<Ayar, string>
  durum!: Table<OkumaDurumu, string>; fotolar!: Table<Foto, string>; meta!: Table<{ k: string; v: any }, string>
  dosyalar!: Table<Dosya, string>; dosyaVeri!: Table<DosyaVeri, string>; metinler!: Table<Metin, string>
  sesli!: Table<Sesli, string>; sesKayitlari!: Table<SesKaydi, string>
  constructor() {
    super('satirbasi')
    this.version(1).stores({
      kitaplar: 'id, kirli', okumalar: 'id, kirli, kitap_id, tarih', alintilar: 'id, kirli, kitap_id',
      nefesler: 'id, kirli', haftalar: 'id, kirli', ayarlar: 'id, kirli', durum: 'id, kirli',
      fotolar: 'id, yuklendi', meta: 'k',
    })
    this.version(2).stores({ dosyalar: 'id', dosyaVeri: 'id', metinler: 'id, kitap_id', sesli: 'id, zaman', sesKayitlari: 'id' })
  }
}
export const vt = new Vt()

export const kimlik = () => crypto.randomUUID()
let degisince = () => {}
export const degisiklikDinle = (f: () => void) => { degisince = f }

type Icerik<T> = Omit<T, 'id' | 'guncellendi' | 'silindi' | 'kirli'>
/** Yeni kayıt ekler ya da var olanın verilen alanlarını değiştirir. */
export async function kaydet<T extends Satir>(tablo: Table<T, string>, id: string, alanlar: Partial<Icerik<T>>) {
  await vt.transaction('rw', tablo, async () => {
    const eski = await tablo.get(id)
    await tablo.put({ ...eski, ...alanlar, id, guncellendi: Math.max(Date.now(), (eski?.guncellendi ?? 0) + 1), silindi: 0, kirli: 1 } as unknown as T)
  })
  degisince()
}
export async function sil<T extends Satir>(tablo: Table<T, string>, id: string) {
  await vt.transaction('rw', tablo, async () => {
    const eski = await tablo.get(id)
    if (eski) await tablo.put({ ...eski, guncellendi: Math.max(Date.now(), eski.guncellendi + 1), silindi: 1, kirli: 1 })
  })
  degisince()
}
export const metaAl = async <T,>(k: string) => (await vt.meta.get(k))?.v as T | undefined
export const metaYaz = (k: string, v: unknown) => vt.meta.put({ k, v })

export const ayarKaydet = async (a: Partial<Icerik<Ayar>>) => kaydet(vt.ayarlar, 'ayar', { ...AYAR0, ...(await vt.ayarlar.get('ayar')), ...a })
export const ayarAl = async () => ({ ...AYAR0, ...(await vt.ayarlar.get('ayar')) })

// ---- ekranların kullandığı canlı sorgular (undefined = henüz yüklenmedi) ----
const canli = <T extends Satir>(t: Table<T, string>) => () => t.filter((x) => !x.silindi).toArray()
export const useKitaplar = () => useLiveQuery(canli(vt.kitaplar))
export const useOkumalar = () => useLiveQuery(canli(vt.okumalar))
export const useAlintilar = () => useLiveQuery(canli(vt.alintilar))
export const useHaftalar = () => useLiveQuery(canli(vt.haftalar))
export const useAyar = () => useLiveQuery(ayarAl)
export const useDosya = (id: string) => useLiveQuery(async () => (await vt.dosyalar.get(id)) ?? null, [id])
