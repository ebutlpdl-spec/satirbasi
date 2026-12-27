// Kayıt türleri. Her kaydın ortak alanları Satir'dadır; geri kalanı sunucuda "veri" olur.
export interface Satir { id: string; guncellendi: number; silindi: 0 | 1; kirli: 0 | 1 }
export type Durum = 'okunuyor' | 'okunacak' | 'bitti'
export interface Kitap extends Satir {
  ad: string; yazar: string; sayfa: number; suanki: number; durum: Durum; renk: string
  foto: string | null; eklendi: number; bitis: string | null; puan: number; favori: string | null
  /** Uygulamada okunan kitap: dosyanın türü, hazır kitabın kimliği, kaldığın yer. Dosyanın kendisi cihazda durur. */
  dosya?: DosyaTuru | null; hazir?: string | null; konum?: Konum | null
}
export type DosyaTuru = 'epub' | 'pdf' | 'hazir'
/** b: bölüm (PDF'te sayfa) sırası, p: paragraf sırası */
export interface Konum { b: number; p: number }
export interface Okuma extends Satir {
  kitap_id: string; tarih: string; zaman: number; sure: number; sayfa_bas: number; sayfa_bit: number
  olculdu: boolean // false: elle eklendi; hedefe, seriye ve odaya sayılmaz
  hedef: number // o günkü hedef (dk): sonradan hedef değişince geçmiş günler bozulmasın
}
export interface Alinti extends Satir {
  kitap_id: string; metin: string; not: string; sayfa: number | null; foto: string | null; yildiz: boolean; eklendi: number
}
export interface Nefes extends Satir {
  tarih: string; zaman: number; tur: string; sure: number
  hedef?: number // o günkü egzersiz hedefi (dk); hedef gelmeden önceki kayıtlarda yok
  dondu?: true // egzersiz değil, serinin dondurulduğu gün
}
/** id = haftanın pazar günü; puan null ise "Şimdi değil" denmiş */
export interface Hafta extends Satir { puan: number | null; not: string }
export interface Ayar extends Satir {
  ad: string; hedef_dk: number; nefes_dk: number; nefes_hedef: number; nefes_ses: boolean; ozel: [number, number, number, number]
  goster_kitap: boolean; goster_suan: boolean; goster_biten: boolean; goster_nefes: boolean
}
export interface OkumaDurumu extends Satir { kitap_id: string | null; baslangic: number | null }
export const AYAR0: Omit<Ayar, keyof Satir> = {
  ad: '', hedef_dk: 30, nefes_dk: 1, nefes_hedef: 3, nefes_ses: true, ozel: [4, 2, 6, 0],
  goster_kitap: true, goster_suan: true, goster_biten: true, goster_nefes: false,
}
