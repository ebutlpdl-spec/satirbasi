// Bildirim yazısı: servis çalışanında çalışan public/bildirim.js'in hesap kısmı.
import { expect, test } from 'vitest'
import kod from '../public/bildirim.js?raw'
const self: any = { addEventListener() {} }
new Function('self', kod)(self)
const { yazi, kalan, birlestir } = self.satirbasiBildirim
const AKSAM = Date.parse('2026-12-27T18:00:00Z'), ayar = { hedef_dk: 30, nefes_hedef: 3 }
const o = (tarih: string, dk: number, ek = {}) => ({ tarih, sure: dk * 60, olculdu: true, silindi: 0, ...ek }), n = (tarih: string, sn: number, ek = {}) => ({ tarih, sure: sn, silindi: 0, ...ek })
const k = (okumalar: any[], nefesler: any[] = []) => ({ ...kalan({ ayar, okumalar, nefesler }, AKSAM) })

test('kalan süre', () => {
  expect(k([])).toEqual({ okuma: 1800, nefes: null })
  expect(k([o('2026-12-27', 18), o('2026-12-26', 60), o('2026-12-27', 50, { olculdu: false }), o('2026-12-27', 9, { silindi: 1 })])).toEqual({ okuma: 720, nefes: null })
  expect(k([o('2026-12-27', 45)], [n('2026-12-25', 180)])).toEqual({ okuma: 0, nefes: 180 })
  expect(k([], [n('2026-12-19', 180), n('2026-12-26', 0, { dondu: true })]).nefes).toBe(null)
  expect(k([], [n('2026-12-27', 100)]).nefes).toBe(80)
})
test('ayar yoksa varsayılan hedef; gün Türkiye saatiyle biter', () => {
  expect({ ...kalan({ ayar: undefined, okumalar: [], nefesler: [] }, AKSAM) }).toEqual({ okuma: 1800, nefes: null })
  expect(kalan({ ayar, okumalar: [o('2026-12-28', 30)], nefesler: [] }, Date.parse('2026-12-27T21:05:00Z')).okuma).toBe(0)
})
test('yazılar', () => {
  expect(yazi({ okuma: 720, nefes: 0 })).toMatchObject({ baslik: 'Günün son satırları hâlâ boş', metin: '12 dakika okursan tamamlanır.', yol: '/' })
  expect(yazi({ okuma: 661, nefes: 180 }).metin).toBe('12 dakika okuma, 3 dakika nefes kaldı.')
  expect(yazi({ okuma: 0, nefes: 80 })).toMatchObject({ metin: 'Okuman tamam, 2 dakika nefes kaldı.', yol: '/nefes' })
  expect(yazi({ okuma: 0, nefes: 0 })).toMatchObject({ baslik: 'Bugünkü hedefin tamam', sessiz: true })
})
test('başka cihazda ya da internetsizken okunan da sayılır', () => {
  expect({ ...birlestir({ okuma: 1800, nefes: null }, { okuma: 600, nefes: 180 }) }).toEqual({ okuma: 600, nefes: 180 })
  expect({ ...birlestir({ okuma: 0, nefes: 60 }, { okuma: 1800, nefes: 180 }) }).toEqual({ okuma: 0, nefes: 60 })
  expect({ ...birlestir({ okuma: 300, nefes: null }, null) }).toEqual({ okuma: 300, nefes: 0 })
  expect({ ...birlestir(null, { okuma: 300, nefes: 0 }) }).toEqual({ okuma: 300, nefes: 0 })
  expect(birlestir(null, null).okuma).toBe(null)
})
