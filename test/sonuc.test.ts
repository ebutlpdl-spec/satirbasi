import { describe, expect, it } from 'vitest'
import { ac, Sikistir, wavYap } from '../src/ses/adpcm.ts'
import type { Isaret, Rapor } from '../src/ses/degerlendir.ts'
import { kelimelere } from '../src/ses/metin.ts'
import { gecersiz, haftalik, ortalama, sayilan, sikKelimeler, sonGunler, sonucKur, takilmaSay, yanlisSay } from '../src/ses/sonuc.ts'
import type { Sesli } from '../src/veri/db.ts'

const isaret = (tur: Isaret['tur'], k: number, t0 = k, olcu = 1): Isaret => ({ tur, k, t0, t1: t0 + 0.5, olcu })
const rapor = (metin: string, isaretler: Isaret[], ilk = 0, son = Infinity): Rapor => {
  const zaman = kelimelere(metin).map((_, i) => (i >= ilk && i <= son ? i : null))
  return { isaret: isaretler, zaman, sure: 60, okuma: 50, kelime: zaman.filter((z) => z !== null).length, uyum: 1, fark: 40 }
}

describe('ses kaydı', () => {
  it('sıkıştırılıp açılınca ses aynı kalır, boyutu dörtte bire iner', async () => {
    const n = 16000 * 3 + 7, x = Float32Array.from({ length: n }, (_, i) => 0.4 * Math.sin(i / 9) * Math.sin(i / 4000))
    const s = new Sikistir()
    for (let i = 0; i < n; i += 683) s.ekle(x.subarray(i, i + 683))
    const b = s.bitir(), y = ac(b)
    expect(Math.abs(y.length - n)).toBeLessThan(2)
    expect(b.byteLength).toBeLessThan(n / 2 + 64)
    let hata = 0, guc = 0
    for (let i = 0; i < n - 1; i++) { hata += (y[i] / 32768 - x[i]) ** 2; guc += x[i] ** 2 }
    expect(10 * Math.log10(guc / hata)).toBeGreaterThan(25)
    const w = new DataView(await wavYap(b).arrayBuffer())
    expect(String.fromCharCode(w.getUint8(0), w.getUint8(1), w.getUint8(2), w.getUint8(3))).toBe('RIFF')
    expect(w.getUint32(24, true)).toBe(16000)
    expect(w.byteLength).toBe(44 + y.length * 2)
  })
})

describe('sesli okuma sonucu', () => {
  const M = 'Okunmadan geçilen paragraf.\nBir varmış bir yokmuş.\nEvvel zaman içinde kalbur saman içinde.\nBuraya gelinmedi.'
  it('metin okunan paragraflara indirilir, işaretler yerini bulur', () => {
    const s = sonucKur(M, rapor(M, [isaret('tekrar', 5)], 3, 12))
    expect(s.metin).toBe('Bir varmış bir yokmuş.\nEvvel zaman içinde kalbur saman içinde.')
    expect(s.isaret).toHaveLength(1)
    const k = kelimelere(s.metin)[s.isaret[0].k]
    expect(s.metin.slice(k.bas, k.son)).toBe('bir')
    expect(s.anlar).toHaveLength(10)
    expect(s.anlar[0]).toBe(3)
  })
  it('bütün paragrafı geçmek hata sayılmaz, cümle ortasında atlamak sayılır', () => {
    expect(sonucKur(M, rapor(M, [isaret('atlama', 3, 3, 4)])).isaret).toHaveLength(0)
    expect(sonucKur(M, rapor(M, [isaret('atlama', 8, 8, 2)])).isaret).toHaveLength(1)
  })
  it('duraklatılan yerin çevresindeki tekrar sayılmaz', () => {
    expect(sonucKur(M, rapor(M, [isaret('tekrar', 5, 20), isaret('tekrar', 9, 40)]), [19]).isaret.map((x) => x.k)).toEqual([9])
  })
  it('kısa ya da metne uymayan okumadan sonuç çıkmaz', () => {
    const r = { ...rapor(M, []), kelime: 100, okuma: 60 }
    expect(gecersiz(r)).toBeNull()
    expect(gecersiz({ ...r, uyum: 0.4 })).toMatch(/eşleşmedi/)
    expect(gecersiz({ ...r, okuma: 12 })).toMatch(/20 saniye/)
    expect(gecersiz({ ...r, kelime: 0, okuma: 0 })).toMatch(/eşleşmedi/)
  })
})

describe('sesli okuma istatistiği', () => {
  const okuma = (tarih: string, okuma: number, turler: Isaret['tur'][], kitap_id: string | null = 'k', metin = 'Büyük kestane ağaçları arasında'): Sesli => ({ id: tarih + turler.length, kitap_id, ad: 'K', zaman: Date.parse(tarih), tarih, sure: okuma, okuma, kelime: 100, fark: 40, silinen: 0, metin, isaret: turler.map((t, i) => isaret(t, i % 2)), anlar: [] })
  it('takılma ve farklı okuma ayrı sayılır', () => {
    const s = okuma('2026-12-20', 60, ['durma', 'uzatma', 'tekrar', 'elle', 'farkli', 'atlama', 'ekleme'])
    expect([takilmaSay(s), yanlisSay(s)]).toEqual([4, 3])
  })
  it('ortalama süreye göre ağırlıklıdır, deneme sayılmaz', () => {
    const l = [okuma('2026-12-20', 60, ['durma', 'durma', 'durma']), okuma('2026-12-21', 180, ['durma']), okuma('2026-12-21', 60, ['durma', 'durma'], null)]
    expect(ortalama(sayilan(l))!.takilma).toBeCloseTo(1)
    expect(ortalama([])).toBeNull()
    expect(sonGunler(l, '2027-01-17', 28).map((s) => s.tarih)).toEqual(['2026-12-21', '2026-12-21'])
  })
  it('haftalar pazarla biter, boş hafta atlanır', () => {
    const l = [okuma('2026-12-07', 60, ['durma']), okuma('2026-12-13', 60, ['durma', 'durma', 'durma']), okuma('2026-12-21', 60, ['durma'])]
    expect(haftalik(l, 6, '2026-12-27')).toEqual([{ id: '2026-12-13', takilma: 2 }, { id: '2026-12-27', takilma: 1 }])
  })
  it('kelime ancak en az 3 kez takılınca adıyla çıkar', () => {
    const l = [okuma('2026-12-20', 60, ['durma', 'durma']), okuma('2026-12-21', 60, ['tekrar', 'farkli']), okuma('2026-12-22', 60, ['tekrar'])]
    expect(sikKelimeler(l)).toEqual([{ ad: 'büyük', n: 3 }])
  })
})
