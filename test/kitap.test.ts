import { describe, expect, it } from 'vitest'
import { bolumHarf, oranAl, paragrafBul, paragrafHarf, sanalSayfa, sayfaAl, uzunBol, yerBul, type Paragraf } from '../src/okuyucu/konum.ts'
import { harfDuzelt, kenarKalip, kenarSil, metinVar, paragraflara, satirlar, type Parca, type Satir } from '../src/okuyucu/pdfmetin.ts'

const s = (y: number, m: string, x = 50, x2 = 400, h = 12): Satir => ({ s: m, x, x2, y, h })

describe('kitaptaki yer', () => {
  const p = (n: number): Paragraf[] => Array.from({ length: n }, () => ({ t: 'a'.repeat(99) }))
  const b = [{ ad: 'Bir', harf: bolumHarf(p(30)) }, { ad: 'İki', harf: bolumHarf(p(15)) }]
  it('sayfa sayısı ve ilk/son sayfa', () => {
    expect(sanalSayfa(b)).toBe(3)
    expect(sayfaAl(0, 3)).toBe(1)
    expect(sayfaAl(1, 3)).toBe(3)
  })
  it('sayfa → yer → sayfa aynı kalır', () => {
    for (let n = 1; n <= 210; n++) {
      const y = yerBul(b, (n - 1) / 210), m = p(y.b ? 15 : 30), i = paragrafBul(m, y.harf)
      const once = m.slice(0, i).reduce((t, x) => t + paragrafHarf(x), 0)
      expect(Math.abs(sayfaAl(oranAl(b, { b: y.b, p: i }, once), 210) - n)).toBeLessThanOrEqual(5) // bir paragraf = 4,7 sayfa
    }
  })
  it('PDF: her sayfa kendi numarasını alır', () => {
    for (const N of [1, 7, 113, 420, 999]) {
      const l = Array.from({ length: N }, () => ({ ad: '', harf: 1 }))
      for (let i = 0; i < N; i++) {
        expect(sayfaAl(oranAl(l, { b: i, p: 0 }, 0), N)).toBe(i + 1)
        expect(yerBul(l, i / N + 1e-9).b).toBe(i)
      }
    }
  })
  it('uzun bölüm bölünür, metin kaybolmaz', () => {
    const u = uzunBol([{ ad: 'Uzun', p: p(1200) }, { ad: 'Kısa', p: p(3) }])
    expect(u.map((x) => x.ad)).toEqual(['Uzun', 'Uzun (2)', 'Uzun (3)', 'Kısa'])
    expect(u.reduce((t, x) => t + x.p.length, 0)).toBe(1203)
  })
})

describe('PDF metni', () => {
  it('parçalardan satır kurar, dipnot numarasını atar', () => {
    const k = (m: string, x: number, y: number, en: number, h = 12): Parca => ({ s: m, x, y, en, h })
    expect(satirlar([k('Ahırın', 50, 100, 30), k(' ', 80, 100, 3), k('avlusunda', 83, 100, 50), k('2', 133, 96, 4, 7), k('oynarken', 140, 100, 40), k('gümüş', 50, 116, 40)]).map((x) => x.s))
      .toEqual(['Ahırın avlusunda oynarken', 'gümüş'])
  })
  it('girinti, kısa satır ve boşluk yeni paragraf açar; bölünmüş kelime birleşir', () => {
    const p = paragraflara([
      s(40, 'BİRİNCİ BÖLÜM', 150, 300, 18),
      s(80, 'Ahırın avlusunda oynarken aşağıda, gümüş söğüt-', 65), s(96, 'ler altında görünmeyen derenin hazin şırıltısını işi-'), s(112, 'tirdik.', 50, 90),
      s(128, 'Evimiz iç çitin büyük kestane ağaçları arkasında', 50), s(144, 'kaybolmuş gibiydi. Annem İstanbul’a gittiği için'), s(160, 'benden bir yaş küçük kardeşimle kalmıştım', 50),
      s(210, 'Hasan korkar, yalnız binemezdi ve onu önüne alırdı', 50),
    ])
    expect(p.map((x) => [x.tur, x.t.slice(0, 40)])).toEqual([['b', 'BİRİNCİ BÖLÜM'], [undefined, 'Ahırın avlusunda oynarken aşağıda, gümüş'], [undefined, 'Evimiz iç çitin büyük kestane ağaçları a'], [undefined, 'Hasan korkar, yalnız binemezdi ve onu ön']])
    expect(p[1].t).toContain('söğütler altında')
    expect(p[1].t).toContain('işitirdik.')
  })
  it('sayfa numarası ve tekrar eden üst yazı silinir, metin kalır', () => {
    const say = (n: number, m: string) => [s(20, `ÖMER SEYFETTİN  ${n}`), s(60, m), s(76, 'ikinci satır ' + m), s(92, 'üçüncü satır'), s(108, 'dördüncü satır ' + m), s(400, String(n))]
    expect(kenarSil(say(14, 'bir'), [say(12, 'x'), say(13, 'y'), say(15, 'z')].flatMap(kenarKalip)).map((x) => x.s)).toEqual(['bir', 'ikinci satır bir', 'üçüncü satır', 'dördüncü satır bir'])
  })
  it('bozuk Türkçe harfleri düzeltir, sağlam metne dokunmaz', () => {
    expect(harfDuzelt('Kaþaðý kýrýldý')).toBe('Kaşağı kırıldı')
    expect(harfDuzelt('Kaşağı ý')).toBe('Kaşağı ý')
  })
  it('taranmış sayfayı tanır', () => {
    expect(metinVar([])).toBe(false)
    expect(metinVar([s(1, '14')])).toBe(false)
    expect(metinVar([s(1, '\uf041\uf042\uf043\uf044 \uf041\uf042\uf043\uf044\uf041\uf042\uf043\uf044\uf041\uf042\uf043\uf044\uf041\uf042')])).toBe(false)
    expect(metinVar([s(1, 'Ahırın avlusunda oynarken aşağıda')])).toBe(true)
  })
})
