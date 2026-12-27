import { describe, expect, it } from 'vitest'
import { acilistaSorulacakHafta, gunOzetleri, gununAlintisi, hiz, kalanGun, nefesDurumu, sade, seri } from '../src/core/kurallar'
import { nefesAni, RITIMLER, ritimYaz, turSayisi, type Fazlar } from '../src/core/nefes'
import { baslat, duraklat, gecenSn, surdur } from '../src/core/sayac'
import { gunEkle, gunu, haftaGunu, pazar, saatYaz, sureYaz, tarihYaz } from '../src/core/tarih'
import type { Alinti, Hafta, Nefes, Okuma } from '../src/core/turler'

const ortak = { guncellendi: 0, silindi: 0, kirli: 0 } as const
const o = (tarih: string, dk: number, e: Partial<Okuma> = {}): Okuma => ({ ...ortak, id: tarih + dk, kitap_id: 'k', tarih, zaman: 1, sure: dk * 60, sayfa_bas: 0, sayfa_bit: 0, olculdu: true, hedef: 30, ...e })
const B = '2026-12-26'

describe('tarih', () => {
  it('gün Türkiye saatiyle gece 00.00’da değişir', () => {
    expect(gunu(Date.parse('2026-12-26T20:59:59Z'))).toBe('2026-12-26')
    expect(gunu(Date.parse('2026-12-26T21:00:00Z'))).toBe('2026-12-27')
  })
  it('hafta ve ay geçişleri', () => {
    expect(haftaGunu(B)).toBe(5)
    expect(pazar(B)).toBe('2026-12-27')
    expect(pazar('2026-12-27')).toBe('2026-12-27')
    expect(gunEkle('2026-12-31', 1)).toBe('2027-01-01')
    expect(tarihYaz(B)).toBe('26 Aralık 2026')
  })
  it('süre yazımı', () => {
    expect(sureYaz(13680)).toBe('3 sa 48 dk'); expect(sureYaz(3600)).toBe('1 sa'); expect(sureYaz(59)).toBe('0 dk')
    expect(saatYaz(1104)).toBe('18.24'); expect(saatYaz(3729)).toBe('1.02.09')
  })
})
describe('seri', () => {
  it('bugün eksikse dünden sayar, tamamsa bugünü ekler', () => {
    const g = [o('2026-12-25', 30), o('2026-12-24', 31), o('2026-12-22', 60)]
    expect(seri(gunOzetleri(g), B, 30)).toBe(2)
    expect(seri(gunOzetleri([...g, o(B, 12), o(B, 18)]), B, 30)).toBe(3)
  })
  it('elle eklenen süre seriye sayılmaz ama toplamda görünür', () => {
    const m = gunOzetleri([o('2026-12-25', 90, { olculdu: false })])
    expect(seri(m, B, 30)).toBe(0)
    expect(m.get('2026-12-25')!.toplam).toBe(5400)
  })
  it('hedef artınca geçmiş günler bozulmaz', () => {
    expect(seri(gunOzetleri([o('2026-12-25', 30), o(B, 30)]), B, 45)).toBe(1)
  })
})
describe('hız ve bitiş', () => {
  it('taslaktaki örnek: 91 sayfa 3 sa 48 dk → 24 sayfa/saat, 69 sayfa 6 gün', () => {
    const h = hiz([o(B, 228, { sayfa_bas: 0, sayfa_bit: 91 })])
    expect(Math.round(h!)).toBe(24)
    expect(kalanGun(69, h, 30)).toBe(6)
  })
  it('az veride tahmin yok', () => {
    expect(hiz([o(B, 4, { sayfa_bit: 5 })])).toBeNull()
    expect(kalanGun(10, null, 30)).toBeNull()
  })
})
describe('pazar sorusu', () => {
  const h = (id: string): Hafta => ({ ...ortak, id, puan: 7, not: '' })
  it('pazar cevapsız kaldıysa sonraki açılışta bir kez sorulur', () => {
    expect(acilistaSorulacakHafta('2026-12-28', [], '2026-12-20')).toBe('2026-12-27')
    expect(acilistaSorulacakHafta('2026-12-28', [h('2026-12-27')], '2026-12-20')).toBeNull()
  })
  it('pazar günü açılışta ve ilk haftada sorulmaz', () => {
    expect(acilistaSorulacakHafta('2026-12-27', [], '2026-12-01')).toBeNull()
    expect(acilistaSorulacakHafta('2026-12-28', [], '2026-12-28')).toBeNull()
    expect(acilistaSorulacakHafta('2026-12-28', [], null)).toBeNull()
  })
})
describe('alıntı', () => {
  const a = (id: string, metin: string, yildiz = false): Alinti => ({ ...ortak, id, metin, yildiz, kitap_id: 'k', not: '', sayfa: 1, foto: null, eklendi: 0 })
  it('gün boyunca aynı, metinsiz olan çıkmaz', () => {
    const l = [a('1', 'bir'), a('2', ''), a('3', 'üç', true)]
    expect(gununAlintisi(l, B)).toBe(gununAlintisi([...l].reverse(), B))
    expect(gununAlintisi([a('2', ' ')], B)).toBeNull()
    for (let i = 0; i < 40; i++) expect(gununAlintisi(l, gunEkle(B, i))!.id).not.toBe('2')
  })
  it('Türkçe arama', () => expect(sade('IŞIK İnce')).toBe('ışık ince'))
})
describe('nefes', () => {
  const kutu = RITIMLER[0].fazlar
  it('fazlar sırayla ilerler', () => {
    expect(turSayisi(kutu, 1)).toBe(4)
    expect(nefesAni(kutu, 4, 0)).toMatchObject({ tur: 1, faz: 0, kalan: 4, buyukluk: 0 })
    expect(nefesAni(kutu, 4, 5)).toMatchObject({ faz: 1, buyukluk: 1, kalan: 3 })
    expect(nefesAni(kutu, 4, 16.5)).toMatchObject({ tur: 2, faz: 0 })
    expect(nefesAni(kutu, 4, 64).bitti).toBe(true)
  })
  it('tutmasız ritimde sıfır saniyelik fazlar atlanır', () => {
    const f: Fazlar = [4, 0, 6, 0]
    expect(nefesAni(f, 2, 4).faz).toBe(2)
    expect(nefesAni(f, 2, 10)).toMatchObject({ tur: 2, faz: 0 })
    expect(ritimYaz(f)).toBe('4-6'); expect(ritimYaz([4, 7, 8, 0])).toBe('4-7-8')
  })
})
describe('sayaç', () => {
  it('duraklatılan süre sayılmaz', () => {
    let s = baslat('k', 84, 1000)
    s = duraklat(s, 61_000)
    expect(gecenSn(s, 999_000)).toBe(60)
    s = surdur(s, 1_000_000)
    expect(gecenSn(s, 1_030_000)).toBe(90)
  })
})
describe('egzersiz serisi ve dondurma', () => {
  const n = (tarih: string, dk: number, e: Partial<Nefes> = {}): Nefes => ({ ...ortak, id: tarih + dk, tarih, zaman: 1, tur: 'kutu', sure: dk * 60, hedef: 3, ...e })
  const d = (tarih: string): Nefes => n(tarih, 0, { tur: 'dondur', dondu: true })
  const A = '2026-12-'
  it('günün egzersizleri toplanır, hedefe ulaşılan günler sayılır', () => {
    const l = [n(A + 24, 3), n(A + 25, 1), n(A + 25, 2, { id: 'x', zaman: 2 })]
    expect(nefesDurumu(l, B, 3)).toEqual({ sn: 0, seri: 2, hak: 2, kurtar: null })
    expect(nefesDurumu([...l, n(B, 1)], B, 3)).toMatchObject({ sn: 60, seri: 2 })
    expect(nefesDurumu([...l, n(B, 1)], B, 1).seri).toBe(3)
  })
  it('hedef gelmeden önceki egzersizler sayılır', () => {
    expect(nefesDurumu([n(A + 25, 0.95, { hedef: undefined }), n(A + 24, 1, { hedef: undefined })], B, 5).seri).toBe(2)
  })
  it('eksik gün kendiliğinden dondurulmaz, önerilir', () => {
    const l = [n(A + 22, 3), n(A + 23, 3), n(A + 24, 3)]
    expect(nefesDurumu(l, B, 3)).toMatchObject({ seri: 0, hak: 2, kurtar: { gunler: [A + 25], seri: 3 } })
    expect(nefesDurumu([...l, n(B, 3)], B, 3)).toMatchObject({ seri: 1, kurtar: { gunler: [A + 25], seri: 4 } })
    expect(nefesDurumu([...l, d(A + 25)], B, 3)).toEqual({ sn: 0, seri: 3, hak: 1, kurtar: null })
  })
  it('ayda iki hak; yetmeyince önerilmez', () => {
    const l = [n(A + 23, 3)]
    expect(nefesDurumu(l, B, 3).kurtar).toEqual({ gunler: [A + 24, A + 25], seri: 1 })
    expect(nefesDurumu([...l, d(A + '03')], B, 3)).toMatchObject({ hak: 1, kurtar: null })
    expect(nefesDurumu([n(A + 22, 3)], B, 3).kurtar).toBeNull()
    expect(nefesDurumu([d(A + '01'), d(A + '02'), n(A + 24, 3), d(A + 25)], B, 3)).toMatchObject({ seri: 0, hak: 0, kurtar: null })
  })
  it('hak eksik günün ayından düşer, eski günler önerilmez', () => {
    const l = [n(A + 30, 3), d(A + '05')]
    expect(nefesDurumu(l, '2027-01-02', 3)).toMatchObject({ hak: 2, kurtar: { gunler: [A + 31, '2027-01-01'], seri: 1 } })
    expect(nefesDurumu([...l, d(A + '06')], '2027-01-02', 3).kurtar).toBeNull()
    const u = [n(A + 16, 3), ...[18, 19, 20, 21, 22, 23, 24, 25].map((g) => n(A + g, 3))]
    expect(nefesDurumu(u, B, 3)).toMatchObject({ seri: 8, kurtar: null })
  })
  it('hiç egzersiz yoksa öneri yok', () => expect(nefesDurumu([], B, 3)).toEqual({ sn: 0, seri: 0, hak: 2, kurtar: null }))
})
