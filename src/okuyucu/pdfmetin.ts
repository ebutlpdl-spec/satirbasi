// PDF sayfasındaki dağınık yazı parçalarından satırları ve paragrafları kurar. (Saf hesap; testi var.)
import type { Paragraf } from './konum.ts'

/** Sayfadaki bir satır. y yukarıdan aşağı artar; h yazının boyu. */
export interface Satir { s: string; x: number; x2: number; y: number; h: number }
export interface Parca { s: string; x: number; y: number; en: number; h: number }

export function satirlar(parca: Parca[]): Satir[] {
  const r: Satir[] = []
  let son: Satir | null = null
  for (const p of parca) {
    const dolu = p.s.trim() !== ''
    const ayni: boolean = !!son && Math.abs(p.y - son.y) < Math.max(son.h, p.h) * 0.45 && p.x > son.x2 - Math.max(son.h, p.h) * 1.5
    // satırın üstüne yazılmış küçük dipnot numarası
    if (son && dolu && /^\s*[\d*]{1,3}\s*$/.test(p.s) && p.h < son.h * 0.78 && Math.abs(p.y - son.y) < son.h && p.x > son.x) continue
    if (!dolu) { if (son && ayni) { if (!/\s$/.test(son.s)) son.s += ' ' } continue }
    if (son && ayni) {
      if (p.x - son.x2 > Math.max(son.h, p.h) * 0.2 && !/\s$/.test(son.s) && !/^\s/.test(p.s)) son.s += ' '
      son.s += p.s; son.x2 = Math.max(son.x2, p.x + p.en); son.h = Math.max(son.h, p.h)
    } else r.push(son = { s: p.s, x: p.x, x2: p.x + p.en, y: p.y, h: p.h || 10 })
  }
  return r.map((l) => ({ ...l, s: l.s.replace(/[\s\u00a0]+/g, ' ').trim() })).filter((l) => l.s)
}

const kalip = (s: string) => s.toLocaleLowerCase('tr').replace(/\d+/g, '#').replace(/[^\p{L}#]+/gu, ' ').trim()
const SAYFA_NO = /^[\s\-–—|·•.[\](]*(\d{1,4}|[ivxlc]{1,7})[\s\-–—|·•.[\])]*$/i
/** Karşılaştırma için sayfanın üst ve alt satırlarının kalıbı ("Kaşağı 14" → "kaşağı #"). */
export const kenarKalip = (l: Satir[]) => kenar(l).map((x) => kalip(x.s)).filter((x) => x.length > 2 && x !== '#')
export const metinKalip = kalip
const kenar = (l: Satir[]) => (l.length < 5 ? l.slice() : [...l.slice(0, 2), ...l.slice(-2)])

/** Sayfa numarasını ve her sayfada tekrar eden üst/alt yazıyı çıkarır. */
export function kenarSil(l: Satir[], komsuKalip: string[]): Satir[] {
  const tekrar = new Set(komsuKalip)
  const k = new Set(kenar(l))
  return l.filter((x) => !(k.has(x) && (SAYFA_NO.test(x.s) || tekrar.has(kalip(x.s)))))
}

const enCok = (l: number[], adim: number) => {
  const m = new Map<number, number>()
  let en = 0, v = 0
  for (const x of l) { const a = Math.round(x / adim), n = (m.get(a) ?? 0) + 1; m.set(a, n); if (n > en) { en = n; v = a } }
  return v * adim
}
const orta = (l: number[]) => l.slice().sort((a, b) => a - b)[l.length >> 1] ?? 0
const KONUSMA = /^[—–-]\s?(?=[\p{L}“"…])/u
const CUMLE_SONU = /[.!?…:;”"»’)]$/

export function paragraflara(l: Satir[]): Paragraf[] {
  if (!l.length) return []
  const boy = enCok(l.flatMap((x) => Array(Math.max(1, Math.round(x.s.length / 10))).fill(x.h)), 0.5) || l[0].h
  const govde = l.filter((x) => Math.abs(x.h - boy) < boy * 0.15)
  const sol = enCok(govde.map((x) => x.x), boy * 0.4)
  const sag = govde.map((x) => x.x2).sort((a, b) => a - b)[Math.floor(govde.length * 0.85)] ?? 0
  const adim = orta(govde.slice(1).map((x, i) => x.y - govde[i].y).filter((d) => d > 0)) || boy * 1.3
  const r: Paragraf[] = []
  let once: Satir | null = null, tur: Paragraf['tur'], t = ''
  const bitir = () => { if (t) r.push(tur ? { t, tur } : { t }); t = '' }
  for (const x of l) {
    const baslik: boolean = x.h > boy * 1.18 && x.s.length < 110
    const buyukHarf: boolean = !!once && t.length === 1 && /^\p{Lu}$/u.test(t) && /^\p{Ll}/u.test(x.s) // süslü baş harf
    const yeni: boolean = !buyukHarf && (!once || KONUSMA.test(x.s) || x.y - once.y > adim * 1.55 || x.y < once.y - boy || baslik !== (tur === 'b')
      || (!baslik && x.x - sol > boy * 0.7) || (CUMLE_SONU.test(once.s) && once.x2 < sag - boy * 2.2))
    if (yeni) {
      bitir()
      tur = /^[*•·.\-–—~_\s⁂]+$/.test(x.s) ? 'a' : baslik ? 'b' : undefined
      t = tur === 'a' ? '* * *' : x.s
    } else if (/[-\u00ad¬]$/.test(t) && /^\p{Ll}/u.test(x.s)) t = t.replace(/[-\u00ad¬]$/, '') + x.s // satır sonunda bölünmüş kelime
    else t += (buyukHarf ? '' : ' ') + x.s
    if (buyukHarf) tur = undefined
    once = x
  }
  bitir()
  return r.map((p) => ({ ...p, t: p.t.replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim() })).filter((p) => p.t)
}

/** Eski Türkçe yazı tiplerinde "şğı" yerine çıkan "þðý" harflerini düzeltir. */
export function harfDuzelt(s: string) {
  return /[ýþðÝÞÐ]/.test(s) && !/[ışğİŞĞ]/.test(s) ? s.replace(/[ýþðÝÞÐ]/g, (c) => ({ ý: 'ı', þ: 'ş', ð: 'ğ', Ý: 'İ', Þ: 'Ş', Ð: 'Ğ' })[c]!) : s
}
/** Sayfadaki yazı gerçek metin mi? Yazı yoksa ya da okunmaz işaretlerse sayfa resim sayılır. */
export function metinVar(l: Satir[]) {
  const s = l.map((x) => x.s).join('')
  if (s.length < 25) return false
  return (s.match(/[\p{Script=Latin}\d\s.,;:!?'"’“”()…\-–—]/gu)?.length ?? 0) / s.length > 0.8
}
