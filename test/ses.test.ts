import sozlukYazi from '../public/ses/kulak.txt?raw'
import { describe, expect, it } from 'vitest'
import { Akis } from '../src/ses/akis.ts'
import { degerlendir } from '../src/ses/degerlendir.ts'
import { BOS, CIKTI, sozlukKur } from '../src/ses/hizala.ts'
import { kelimelere } from '../src/ses/metin.ts'
import { Ornekle } from '../src/ses/ornekle.ts'
import { solukYerleri } from '../src/ses/soluk.ts'
import agaclar from '../src/ses/agaclar.json'
import { KEP } from '../src/ses/takilma.ts'
import { tartKur } from '../src/ses/tart.ts'

const satirlar = sozlukYazi.trimEnd().split('\n').map((s) => s.split(' ')[0])
const sozluk = sozlukKur(satirlar)
const okunus = (m: string) => kelimelere(m).flatMap((k) => k.okunus).join(' ')

describe('metnin okunuşu', () => {
  it('sayı, tarih, kısaltma ve noktalama', () => {
    expect(okunus('1923’te Ankara’da')).toBe('bin dokuz yüz yirmi üçte ankarada')
    expect(okunus('Saat 14:30’da, %25 indirim')).toBe('saat on dört otuzda yüzde yirmi beş indirim')
    expect(okunus('II. Mahmut ve 3. gün')).toBe('ikinci mahmut ve üçüncü gün')
    expect(okunus('Dr. Ali 4’ü aldı.')).toBe('doktor ali dördü aldı')
    expect(okunus('“IŞIK İyi!” — dedi')).toBe('ışık iyi dedi')
  })
  it('kelimenin metindeki yeri ve durakları', () => {
    const m = 'Geldi, gördü. Yendi\nSonra'
    const k = kelimelere(m)
    expect(k.map((x) => m.slice(x.bas, x.son))).toEqual(['Geldi', 'gördü', 'Yendi', 'Sonra'])
    expect(k.map((x) => x.durak)).toEqual([1, 2, 3, 3])
  })
  it('soluk yerleri sadece uzun, noktalamasız bölümde', () => {
    expect(solukYerleri(kelimelere('Kısa bir cümle bu.')).size).toBe(0)
    const u = kelimelere('Evimiz iç çitin büyük kestane ağaçları arkasında kaybolmuş gibi duran eski bir konağın bahçesine bakıyordu.')
    const s = solukYerleri(u)
    expect(s.size).toBeGreaterThan(0)
    for (const i of s) expect(i).toBeLessThan(u.length - 1)
  })
})

/** Söylenen parçalardan sahte model çıktısı ve ses özeti kurar. Her öğe: [parça | 'sus' | 'uzat', süre sn] */
function soyle(l: [string, number][]) {
  const T = Math.ceil(l.reduce((t, x) => t + x[1], 1) / 0.08)
  const e = new Uint8Array(T * CIKTI).fill(130)
  const n = T * 8
  const db = new Float32Array(n).fill(-60)
  const alcak = new Float32Array(n).fill(-60)
  const degisim = new Float32Array(n).fill(3)
  for (let t = 0; t < T; t++) e[t * CIKTI + BOS] = 0
  let s = 0.4
  for (const [p, sure] of l) {
    if (p !== 'sus') {
      for (let i = Math.round(s * 100); i < (s + sure) * 100; i++) { db[i] = -20; alcak[i] = -20; if (p === 'uzat') degisim[i] = 0.4 }
      const no = satirlar.indexOf(p)
      if (p !== 'uzat') {
        if (no < 0) throw new Error('parça yok: ' + p)
        const t = Math.round(s / 0.08)
        e[t * CIKTI + no] = 0
        e[t * CIKTI + BOS] = 60
      }
    }
    s += sure
  }
  return { e, ozet: { db, alcak, degisim, kep: new Int8Array(db.length * KEP) }, sure: T * 0.08 }
}
/** kelimeyi sözlükteki en uzun parçalara böler */
function parcala(m: string): [string, number][] {
  const r: [string, number][] = []
  for (const k of kelimelere(m).flatMap((x) => x.okunus)) {
    let i = 0
    while (i < k.length) {
      let j = k.length
      while (j > i && !satirlar.includes((i ? '' : '▁') + k.slice(i, j))) j--
      r.push([(i ? '' : '▁') + k.slice(i, j), Math.max(0.12, (j - i) * 0.07)])
      i = j
    }
  }
  return r
}
const METIN = 'Annem o gün benden bir yaş küçük kardeşim ile bahçede oynarken bize seslendi. Sonra eve girdik ve akşam yemeğini birlikte yedik.'
const olc = (l: [string, number][], metin = METIN) => { const s = soyle(l); return degerlendir(s.e, s.ozet, s.sure, metin, sozluk) }
const ara = (bas: string, bit?: string) => { const i = METIN.indexOf(bas); return METIN.slice(i, bit ? METIN.indexOf(bit) : undefined) }
const oz = (r: ReturnType<typeof olc>, metin = METIN) => r.isaret.map((x) => { const k = kelimelere(metin)[x.k]; return x.tur + ':' + metin.slice(k.bas, k.son) })

describe('takılma bulma', () => {
  it('düzgün okumada işaret koymaz', () => {
    const r = olc(parcala(METIN))
    expect(oz(r)).toEqual([])
    expect(r.kelime).toBe(kelimelere(METIN).length)
    expect(r.uyum).toBe(1)
    expect(r.okuma).toBeGreaterThan(5)
  })
  it('kelimeler arasında uzun durma', () => {
    expect(oz(olc([...parcala(ara('Annem', 'küçük')), ['sus', 1.6], ...parcala(ara('küçük'))]))).toEqual(['durma:küçük'])
  })
  it('cümle sonunda soluk almak takılma değildir', () => {
    expect(oz(olc([...parcala(ara('Annem', 'Sonra')), ['sus', 1.6], ...parcala(ara('Sonra'))]))).toEqual([])
  })
  it('kelimeyi ve hecesini tekrar etme', () => {
    expect(oz(olc([...parcala(ara('Annem', 'bir yaş')), ...parcala('bir'), ['sus', 0.1], ...parcala('bir'), ['sus', 0.1], ...parcala(ara('bir yaş'))]))).toEqual(['tekrar:bir'])
    expect(oz(olc([...parcala(ara('Annem', 'küçük')), ['▁k', 0.12], ['sus', 0.12], ['▁k', 0.12], ['sus', 0.12], ...parcala(ara('küçük'))]))).toEqual(['tekrar:küçük'])
  })
  it('sesi uzatma', () => {
    expect(oz(olc([...parcala(ara('Annem', 'eve')), ['uzat', 0.8], ...parcala(ara('eve'))]))).toEqual(['uzatma:eve'])
  })
  it('kelime atlama, farklı okuma, fazla kelime', () => {
    expect(oz(olc([...parcala(ara('Annem', 'küçük')), ...parcala(ara('kardeşim'))]))).toEqual(['atlama:küçük'])
    expect(oz(olc([...parcala(ara('Annem', 'akşam')), ...parcala('sabah'), ...parcala(ara('yemeğini'))]))).toEqual(['farkli:akşam'])
    expect(oz(olc([...parcala(ara('Annem', 'girdik')), ...parcala('yavaşça'), ...parcala(ara('girdik'))]))).toEqual(['ekleme:girdik'])
  })
  it('karar ağaçlarıyla da düzgün okuma temiz çıkar, tekrar bulunur', () => {
    const tart = tartKur(agaclar), bak = (l: [string, number][]) => { const s = soyle(l); return degerlendir(s.e, s.ozet, s.sure, METIN, sozluk, tart).isaret }
    expect(bak(parcala(METIN)).filter((x) => !x.soru)).toEqual([])
    const l = bak([...parcala(ara('Annem', 'küçük')), ['▁k', 0.12], ['sus', 0.12], ['▁k', 0.12], ['sus', 0.12], ...parcala(ara('küçük'))])
    expect(l.every((x) => x.guven !== undefined)).toBe(true)
    expect(l.filter((x) => !x.soru).map((x) => METIN.slice(kelimelere(METIN)[x.k].bas).split(' ')[0])).toEqual(['küçük'])
  })
  it('metnin ortasından başlanır; okunmayan yer hata sayılmaz', () => {
    const on = 'Bu bölüm okunmadı çünkü sayfa buradan başlıyor ve okur daha aşağıdan devam etti. '.repeat(5)
    const r = olc(parcala(METIN), on + METIN)
    expect(r.isaret).toEqual([])
    expect(r.kelime).toBe(kelimelere(METIN).length)
  })
  it('başka bir metin okunduysa uyum düşüktür', () => {
    expect(olc(parcala(METIN), 'Yarın pazara gidip taze meyve alacağız, hava güzel olursa parkta oturup çay içeriz.').uyum).toBeLessThan(0.6)
  })
})

describe('ses akışı', () => {
  it('48000 örnekten 16000 örneğe iner, sesi bozmaz, tiz sesi katlamaz', () => {
    const olc2 = (hz: number, f: number) => {
      const o = new Ornekle(hz)
      const l: number[] = []
      for (let b = 0; b < hz; b += 4096) l.push(...o.ver(Float32Array.from({ length: Math.min(4096, hz - b) }, (_, i) => Math.sin((2 * Math.PI * f * (b + i)) / hz))))
      return { n: l.length, rms: Math.sqrt(l.slice(200, -200).reduce((t, v) => t + v * v, 0) / (l.length - 400)) }
    }
    for (const hz of [48000, 44100]) {
      expect(Math.abs(olc2(hz, 1000).n - 16000)).toBeLessThan(40)
      expect(olc2(hz, 1000).rms).toBeCloseTo(Math.SQRT1_2, 2)
      expect(olc2(hz, 11000).rms).toBeLessThan(0.02)
    }
  })
  it('uzun kayıt parçalara bölünür, süre korunur', async () => {
    let cagri = 0
    const a = new Akis(async (_g, T) => { cagri++; return new Float32Array(Math.ceil(T / 8) * CIKTI).fill(-1) })
    const sn = 63
    for (let i = 0; i < sn * 4; i++) a.ekle(Float32Array.from({ length: 4000 }, (_, k) => Math.sin(k / 5) * 0.2))
    const r = await a.bitir()
    expect(cagri).toBeGreaterThan(2)
    expect(r.sure).toBe(sn)
    expect(Math.abs((r.e.length / CIKTI) * 0.08 - sn)).toBeLessThan(0.3)
    expect(r.ozet.db.length).toBe((r.e.length / CIKTI) * 8)
  })
})
