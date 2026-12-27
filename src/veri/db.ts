// Telefondaki veritabanı. Her değişiklik önce buraya yazılır, ekran anında güncellenir.
import Dexie, { liveQuery, type Table } from 'dexie'
import { useSyncExternalStore } from 'react'
import { AYAR0, type Alinti, type Ayar, type DosyaTuru, type Hafta, type Kitap, type Nefes, type Okuma, type OkumaDurumu, type Satir } from '../core/turler'
import type { Cevap } from '../ses/ogren'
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
  /** kullanıcının "burada takılmadım" dediği işaret sayısı */
  silinen: number
  /** kişinin işaretlere verdiği cevaplar; ölçüm bunlarla onun sesine göre ayarlanır (ses/ogren.ts) */
  cevap?: Cevap[]
  /** işaretlenmeyen kelimelerin güveni [k, logit] */
  aday?: [number, number][]
  /** deneme okumasında: sesin nasıl alındığı */
  bilgi?: string
  /** taranmış sayfa: metnin kendisinde okuma hatası olabilir */
  taranmis?: boolean
  /** kelimenin kayıttaki yeri (sn); dinlemek için */
  anlar: (number | null)[]
}
/** veri: sıkıştırılmış ses (ses/adpcm.ts) */
export interface SesKaydi { id: string; veri: ArrayBuffer; sure: number }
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
/**
 * Sonuç bellekte durur: ekran değişince veri beklenmez, boş ekran görünmez.
 * Sorgu bir kez başlar, uygulama açık kaldıkça kendini günceller.
 */
export function ortakSorgu<T>(f: () => Promise<T>) {
  let son: T | undefined, acik = false
  const dinleyen = new Set<() => void>()
  const basla = () => {
    if (acik) return
    acik = true
    liveQuery(f).subscribe({
      next: (v) => { son = v; dinleyen.forEach((x) => x()) },
      // iPhone arka plandaki uygulamanın veritabanı bağlantısını koparabilir; yeniden bağlanılır.
      error: () => { acik = false; setTimeout(basla, 800) },
    })
  }
  const dinle = (x: () => void) => { basla(); dinleyen.add(x); return () => { dinleyen.delete(x) } }
  return { kullan: () => useSyncExternalStore(dinle, () => son), al: () => son, basla, dinle }
}
const canli = <T extends Satir>(t: Table<T, string>) => ortakSorgu(() => t.filter((x) => !x.silindi).toArray())
const S = { kitaplar: canli(vt.kitaplar), okumalar: canli(vt.okumalar), alintilar: canli(vt.alintilar), haftalar: canli(vt.haftalar), nefesler: canli(vt.nefesler), ayar: ortakSorgu(ayarAl), dosyalar: ortakSorgu(() => vt.dosyalar.toArray()), sesli: ortakSorgu(() => vt.sesli.orderBy('zaman').toArray()) }
export const useKitaplar = S.kitaplar.kullan, useOkumalar = S.okumalar.kullan, useAlintilar = S.alintilar.kullan
export const useHaftalar = S.haftalar.kullan, useNefesler = S.nefesler.kullan, useAyar = S.ayar.kullan, useDosyalar = S.dosyalar.kullan, useSesli = S.sesli.kullan
const hepsiHazir = () => Object.values(S).every((x) => x.al() !== undefined)
/** Bütün kayıtlar belleğe alındı mı? Açılış resmi bunu bekler. */
export const useVeriHazir = () => useSyncExternalStore((f) => { const c = Object.values(S).map((x) => x.dinle(f)); return () => c.forEach((x) => x()) }, hepsiHazir)
