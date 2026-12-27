import { describe, expect, it } from 'vitest'
import agaclar from '../src/ses/agaclar.json'
import { OZELLIK } from '../src/ses/aday.ts'
import type { Isaret, Rapor } from '../src/ses/degerlendir.ts'
import { kelimelere } from '../src/ses/metin.ts'
import { cevapla, cevaplar, kacan, kisiAyari, kisiKur, type Cevap } from '../src/ses/ogren.ts'
import { EN_COK_SORU, sikKelimeler, sonucKur, takilmaSay } from '../src/ses/sonuc.ts'
import { birlestir, KESIN, kesinMi, SORU, type Takilma } from '../src/ses/takilma.ts'
import { olasilik, tartKur } from '../src/ses/tart.ts'
import type { Sesli } from '../src/veri/db.ts'

const isaret = (k: number, ek: Partial<Isaret> = {}): Isaret => ({ tur: 'tekrar', k, t0: k, t1: k + 0.5, olcu: 1, guven: 1, ...ek })
const okuma = (isaretler: Isaret[], cevap?: Cevap[], zaman = 1): Sesli => ({ id: 'a' + zaman, kitap_id: 'k', ad: 'K', zaman, tarih: '2026-12-27', sure: 60, okuma: 60, kelime: 100, fark: 40, silinen: 0, metin: 'bir iki üç dört beş altı yedi sekiz', isaret: isaretler, anlar: [], cevap })
const tekrarla = (n: number, c: Cevap) => Array.from({ length: n }, () => c)

describe('emin olunmayan yerler', () => {
  it('onaylanmadan hiçbir sayıya girmez, onaylanınca girer', () => {
    const s = okuma([isaret(0), isaret(2, { soru: true, guven: -1 }), isaret(2, { soru: true, guven: -1 }), isaret(2, { soru: true, guven: -1 })])
    expect(takilmaSay(s)).toBe(1)
    expect(sikKelimeler([s])).toEqual([])
    expect(takilmaSay(okuma(s.isaret.map(({ soru: _, ...x }) => ({ ...x, onay: true }))))).toBe(4)
  })
  it('en kuşkulu yerler sorulur, gerisi atılır; kesin işaretler hep kalır', () => {
    const metin = Array.from({ length: 60 }, (_, i) => 'kelime' + 'abcdef'[i % 6]).join(' ')
    const l = Array.from({ length: 20 }, (_, i) => isaret(i * 2, { soru: true, guven: -1.4 + i / 100 }))
    const r: Rapor = { isaret: [...l, isaret(50)], zaman: kelimelere(metin).map((_, i) => i), sure: 60, okuma: 60, kelime: 60, uyum: 1, fark: 40, aday: [[5, -3]] }
    const s = sonucKur(metin, r)
    expect(s.isaret.filter((x) => x.soru)).toHaveLength(EN_COK_SORU)
    expect(Math.min(...s.isaret.filter((x) => x.soru).map((x) => x.guven!))).toBeCloseTo(-1.3)
    expect(s.isaret.filter((x) => !x.soru)).toHaveLength(1)
    expect(s.aday).toEqual([[5, -3]])
  })
  it('kesin bir işaretin yanındaki soru düşer, uzaktaki kalır', () => {
    const t = (kel: number, t0: number, guven?: number): Takilma => ({ tur: 'tekrar', kel, t0, t1: t0 + 0.3, olcu: 1, guven })
    const l = birlestir([t(3, 1, KESIN.tekrar + 1), t(4, 1.4, SORU.tekrar + 0.1), t(9, 6, SORU.tekrar + 0.1)])
    expect(l.map((x) => [x.kel, kesinMi(x)])).toEqual([[3, true], [9, false]])
  })
})

describe('kişiye göre ayar', () => {
  it('cevap yoksa ölçüm değişmez', () => {
    expect(kisiKur([])).toEqual({})
    expect(kisiAyari([okuma([isaret(1), isaret(2)])])).toEqual({})
  })
  it('birkaç cevap ayarı az, çok cevap daha çok oynatır; sınırı aşmaz', () => {
    const c: Cevap = { tur: 'tekrar', guven: -1, dogru: true }
    const az = kisiKur(tekrarla(2, c)).tekrar!, cok = kisiKur(tekrarla(30, c)).tekrar!
    expect(az).toBeGreaterThan(0.1); expect(az).toBeLessThan(0.8)
    expect(cok).toBeGreaterThan(az); expect(kisiKur(tekrarla(900, c)).tekrar!).toBeLessThanOrEqual(1.5)
    expect(kisiKur(tekrarla(30, { ...c, dogru: false })).tekrar!).toBeLessThan(-0.2)
  })
  it('bir türdeki cevap en çok o türü etkiler', () => {
    const k = kisiKur(tekrarla(12, { tur: 'uzatma', guven: 1, dogru: false }))
    expect(k.uzatma!).toBeLessThan(k.tekrar!); expect(k.tekrar!).toBeLessThan(0)
  })
  it('ölçümle uyumlu cevaplar ayarı yerinde bırakır', () => {
    const l = [-2, -1, 0, 1, 2].flatMap((g) => Array.from({ length: 20 }, (_, i): Cevap => ({ tur: 'tekrar', guven: g, dogru: i < Math.round(20 * olasilik(g)) })))
    expect(Math.abs(kisiKur(l).tekrar!)).toBeLessThan(0.1)
  })
  it('düzeltme yapılan okumada dokunulmayan işaretler zayıf bir evet sayılır', () => {
    const s = okuma([isaret(1), isaret(3, { onay: true }), isaret(4, { tur: 'farkli' }), isaret(5, { soru: true })], cevapla(isaret(3), true))
    expect(cevaplar(s).map((c) => c.agirlik ?? 1)).toEqual([1, 0.3])
  })
  it('kaçırılan yer, ölçümün o kelimedeki kuşkusuyla öğrenilir', () => {
    expect(kacan({ aday: [[4, -2.2]] }, 4)).toEqual([{ tur: 'tekrar', guven: -2.2, dogru: true, k: 4 }])
    expect(kacan({ aday: [[4, -2.2]] }, 5)).toEqual([])
    expect(cevapla({ tur: 'farkli', k: 1 }, false)).toEqual([])
  })
})

describe('karar ağaçları', () => {
  it('dosya bozulmamış: her ağaç yaprakta biter, sonuç sayıdır', () => {
    const tart = tartKur(agaclar), x = new Float32Array(OZELLIK * 3).map((_, i) => ((i * 7919) % 100) / 10 - 3)
    for (const k of [0, 1, 2]) expect(Math.abs(tart(x, k))).toBeLessThan(30)
    expect(agaclar.boy.length).toBeGreaterThan(50)
  })
})
