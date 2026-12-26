// Kitap metnini okunuşuna çevirir: "1923'te" → "bin dokuz yüz yirmi üçte". Her kelime metindeki yerini saklar.
const BIR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz']
const ON = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan']
const BUYUK = ['', 'bin', 'milyon', 'milyar', 'trilyon']
const SIRA: Record<string, string> = {
  sıfır: 'sıfırıncı', bir: 'birinci', iki: 'ikinci', üç: 'üçüncü', dört: 'dördüncü', beş: 'beşinci', altı: 'altıncı',
  yedi: 'yedinci', sekiz: 'sekizinci', dokuz: 'dokuzuncu', on: 'onuncu', yirmi: 'yirminci', otuz: 'otuzuncu',
  kırk: 'kırkıncı', elli: 'ellinci', altmış: 'altmışıncı', yetmiş: 'yetmişinci', seksen: 'sekseninci',
  doksan: 'doksanıncı', yüz: 'yüzüncü', bin: 'bininci', milyon: 'milyonuncu', milyar: 'milyarıncı', trilyon: 'trilyonuncu',
}

export function sayiOku(s: string): string[] {
  s = s.replace(/^0+(?=\d)/, '')
  if (s === '0') return ['sıfır']
  if (s.length > 15) return [...s].flatMap((c) => sayiOku(c))
  const r: string[] = []
  const grup = s.padStart(Math.ceil(s.length / 3) * 3, '0').match(/\d{3}/g)!
  grup.forEach((g, i) => {
    const [y, o, b] = [...g].map(Number)
    const ad = BUYUK[grup.length - 1 - i]
    if (y) r.push(...(y > 1 ? [BIR[y]] : []), 'yüz')
    if (o) r.push(ON[o])
    if (b && !(ad === 'bin' && !y && !o && b === 1)) r.push(BIR[b])
    if (ad && +g) r.push(ad)
  })
  return r
}

const KISA: Record<string, string> = {
  dr: 'doktor', prof: 'profesör', doç: 'doçent', av: 'avukat', vb: 've benzeri', vs: 'vesaire', vd: 've diğerleri',
  örn: 'örneğin', bkz: 'bakınız', yy: 'yüzyıl', mö: 'milattan önce', ms: 'milattan sonra', hz: 'hazreti', alb: 'albay',
  yzb: 'yüzbaşı', bnb: 'binbaşı', gen: 'general', mah: 'mahallesi', cad: 'caddesi', sok: 'sokak', no: 'numara', sf: 'sayfa',
}
const HARF_ADI: Record<string, string> = {
  a: 'a', b: 'be', c: 'ce', ç: 'çe', d: 'de', e: 'e', f: 'fe', g: 'ge', ğ: 'ğe', h: 'he', ı: 'ı', i: 'i', j: 'je', k: 'ke', l: 'le', m: 'me',
  n: 'ne', o: 'o', ö: 'ö', p: 'pe', r: 're', s: 'se', ş: 'şe', t: 'te', u: 'u', ü: 'ü', v: 've', y: 'ye', z: 'ze', w: 'dabılyu', x: 'iks', q: 'kü',
}
const HARF_HARF = new Set(['ABD', 'AB', 'BBC', 'CIA', 'FBI', 'TÜİK', 'OHAL'])

const ROMEN = /^(?=[IVXLC]+$)(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/
const romen = (s: string) => {
  const d: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 }
  return [...s].reduce((t, c, i) => t + (d[s[i + 1]] > d[c] ? -d[c] : d[c]), 0)
}

export const harfler = (s: string) =>
  s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .normalize('NFC')
    .replace(/i̇/g, 'i')
    .replace(/[âàáãä]/g, 'a')
    .replace(/[îíìï]/g, 'i')
    .replace(/[ûúù]/g, 'u')
    .replace(/[êéèë]/g, 'e')
    .replace(/[ôóò]/g, 'o')
    .replace(/ñ/g, 'n')
    .replace(/[^a-zçğıöşü]/g, '')

/** 0: yok, 1: virgül gibi kısa soluk, 2: cümle sonu, 3: paragraf sonu */
export type Durak = 0 | 1 | 2 | 3
export interface Kelime {
  /** metindeki başı ve sonu */
  bas: number
  son: number
  /** okunuşu: çoğu zaman tek kelime, sayılarda birkaç */
  okunus: string[]
  durak: Durak
  /** sayı ya da kısaltma: birkaç türlü okunabilir, farklı okundu diye işaretlenmez */
  serbest?: boolean
}

export function kelimelere(metin: string): Kelime[] {
  const r: Kelime[] = []
  for (const m of metin.matchAll(/\S+/g)) {
    const ham = m[0]
    const bas = m.index
    // "gitti—geldi", "ve/veya" gibi bitişik yazımlar ayrı kelimedir
    for (const p of ham.matchAll(/[^—–/…]+[—–/…]*/g)) {
      const parca = p[0]
      const g = parca.replace(/^[^\p{L}\d%]+|[^\p{L}\d%]+$/gu, '')
      if (!g) continue
      const i = bas + p.index + parca.indexOf(g)
      let okunus: string[]
      let siraMi = false
      let serbest = false
      const sayi = /^(%?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(.*)$/.exec(g)
      const rm = /^([IVXLC]+)(['’].*)?$/.exec(g)
      if (sayi) {
        serbest = true
        const [, yuzde, tam, kesir, ek] = sayi
        okunus = [...(yuzde ? ['yüzde'] : []), ...sayiOku(tam.replace(/\./g, '')), ...(kesir ? ['virgül', ...sayiOku(kesir)] : [])]
        const e = ek.replace(/\d+/g, (x) => ' ' + sayiOku(x).join(' ') + (/^['’]/.test(ek.slice(ek.indexOf(x) + x.length)) ? '' : ' ')).split(/[\s:x*.+-]+/).map(harfler).filter(Boolean)
        const sonra = parca.slice(parca.indexOf(g) + g.length)
        if (!e.length && /^\.$/.test(sonra) && tam.length < 3 && /^\s+[\p{Ll}\p{Lu}]/u.test(metin.slice(bas + ham.length)) && p.index + parca.length === ham.length)
          (siraMi = true), (okunus[okunus.length - 1] = SIRA[okunus[okunus.length - 1]] ?? okunus[okunus.length - 1])
        else if (e.length) {
          // ek sayıya bitişir (1923'te → üçte); yeni sayı ayrı kelimedir (14:30 → on dört otuz)
          if (/^\p{L}|^['’]/u.test(ek)) {
            const k = e.shift()!
            const t = okunus.length - 1
            okunus[t] = (/^[aeıioöuü]/.test(k) ? okunus[t].replace(/dört$/, 'dörd') : okunus[t]) + k
          }
          okunus.push(...e)
        }
      } else if (rm && rm[1].length > 1 && ROMEN.test(rm[1])) {
        serbest = true
        okunus = sayiOku(String(romen(rm[1])))
        const s = okunus[okunus.length - 1]
        okunus[okunus.length - 1] = rm[2] ? s + harfler(rm[2]) : (SIRA[s] ?? s)
      } else if (g === '%') okunus = ['yüzde']
      else if (KISA[g.toLowerCase().replace(/\./g, '')] && (/^\./.test(parca.slice(parca.indexOf(g) + g.length)) || /^[A-ZÇĞİÖŞÜ]+$/.test(g))) (siraMi = serbest = true), (okunus = KISA[g.toLowerCase().replace(/\./g, '')].split(' '))
      else if (/^[A-ZÇĞİÖŞÜ]{2,5}(['’].*)?$/.test(g) && (!/[AEIİOÖUÜ]/.test(g.split(/['’]/)[0]) || HARF_HARF.has(g.split(/['’]/)[0]))) {
        const [kis, ek] = g.split(/['’]/)
        serbest = true
        okunus = [...kis].map((c) => HARF_ADI[harfler(c)] ?? harfler(c))
        if (ek) okunus[okunus.length - 1] += harfler(ek)
      } else okunus = g.split('-').map(harfler).filter(Boolean)
      if (!okunus.length) continue
      const sonra = metin.slice(i + g.length, bas + ham.length)
      const satir = /^\s*\n/.test(metin.slice(bas + ham.length)) || bas + ham.length >= metin.trimEnd().length
      const durak: Durak = satir && p.index + parca.length === ham.length ? 3 : /[.!?…:]/.test(sonra) ? 2 : /[,;—–)"”’»]/.test(sonra) ? 1 : 0
      r.push({ bas: i, son: i + g.length, okunus, durak: durak === 2 && siraMi ? 0 : durak, ...(serbest && { serbest }) })
    }
  }
  return r
}
