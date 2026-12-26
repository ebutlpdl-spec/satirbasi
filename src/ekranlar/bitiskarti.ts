// Kitap sonu kartını paylaşılacak resme çizer (1080 x 1350).
import type { Kitap } from '../core/turler'

function satirlar(c: CanvasRenderingContext2D, metin: string, en: number, enCok: number) {
  const s: string[] = []
  let a = ''
  for (const k of metin.replace(/\s+/g, ' ').trim().split(' ')) {
    const d = a ? a + ' ' + k : k
    if (a && c.measureText(d).width > en) { s.push(a); a = k } else a = d
  }
  if (a) s.push(a)
  if (s.length <= enCok) return s
  const son = s.slice(0, enCok)
  son[enCok - 1] = son[enCok - 1].replace(/[\s.,;:]*$/, '') + '…'
  return son
}
export async function bitisKarti(v: { k: Kitap; foto: Blob | null; gun: number; sure: string | null; alinti?: string }) {
  await Promise.all(['600 60px Lora', '500 40px Lora', '400 34px Inter', '700 50px Inter'].map((f) => document.fonts.load(f, 'ığüşöçİ a')))
  const E = 1080, B = 1350, t = document.createElement('canvas')
  t.width = E; t.height = B
  const c = t.getContext('2d')!
  const z = c.createLinearGradient(0, 0, 0, B)
  z.addColorStop(0, '#1e6153'); z.addColorStop(1, '#0a322d')
  c.fillStyle = z; c.fillRect(0, 0, E, B)
  c.textAlign = 'center'
  const yaz = (m: string, y: number, font: string, renk = '#fff6e2') => { c.font = font; c.fillStyle = renk; c.fillText(m, E / 2, y) }

  // Kapak
  const ke = 280, kb = 420, kx = (E - ke) / 2, ky = 84
  c.save()
  c.shadowColor = '#0008'; c.shadowBlur = 40; c.shadowOffsetY = 14
  c.fillStyle = v.k.renk
  c.beginPath(); c.roundRect(kx, ky, ke, kb, [10, 20, 20, 10]); c.fill()
  c.restore(); c.save()
  c.beginPath(); c.roundRect(kx, ky, ke, kb, [10, 20, 20, 10]); c.clip()
  if (v.foto) {
    const u = URL.createObjectURL(v.foto), img = new Image()
    img.src = u
    try {
      await img.decode()
      const o = Math.max(ke / img.width, kb / img.height)
      c.drawImage(img, kx + (ke - img.width * o) / 2, ky + (kb - img.height * o) / 2, img.width * o, img.height * o)
    } catch { /* fotoğraf açılamazsa renkli kapak kalır */ }
    URL.revokeObjectURL(u)
  } else {
    c.fillStyle = '#0003'; c.fillRect(kx, ky, 16, kb)
    c.textAlign = 'left'; c.fillStyle = '#fff3dc'; c.font = '600 38px Lora'
    satirlar(c, v.k.ad, ke - 60, 6).forEach((s, i) => c.fillText(s, kx + 34, ky + 70 + i * 46))
    c.font = '500 27px Lora'
    const y = satirlar(c, v.k.yazar, ke - 60, 2)
    y.forEach((s, i) => c.fillText(s, kx + 34, ky + kb - 30 - (y.length - 1 - i) * 34))
    c.textAlign = 'center'
  }
  c.restore()

  let y = ky + kb + 92
  c.font = '600 58px Lora'
  for (const s of satirlar(c, v.k.ad, 900, 2)) { yaz(s, y, '600 58px Lora'); y += 68 }
  if (v.k.yazar) { yaz(v.k.yazar, y - 8, '400 34px Inter', '#cfdccf'); y += 44 }
  if (v.k.puan) {
    c.fillStyle = c.strokeStyle = '#f1c56b'; c.lineWidth = 4
    for (let i = 0; i < 5; i++) {
      const mx = E / 2 + (i - 2) * 62, my = y + 14
      c.beginPath()
      for (let j = 0; j < 10; j++) { const r = j % 2 ? 10 : 24, a = (j * Math.PI) / 5 - Math.PI / 2; c.lineTo(mx + r * Math.cos(a), my + r * Math.sin(a)) }
      c.closePath()
      if (i < v.k.puan) c.fill(); else c.stroke()
    }
    y += 74
  }
  y += 48
  const kutular: [string, string][] = [[String(v.gun), 'günde'], [String(v.k.sayfa), 'sayfa']]
  if (v.sure) kutular.push([v.sure, 'okuma'])
  kutular.forEach(([a, b], i) => {
    const x = E / 2 + (i - (kutular.length - 1) / 2) * 300
    c.fillStyle = '#fff6e2'; c.font = '700 46px Inter'; c.fillText(a, x, y)
    c.fillStyle = '#cfdccf'; c.font = '400 30px Inter'; c.fillText(b, x, y + 42)
  })
  y += 122
  if (v.alinti) {
    c.font = '500 38px Lora'
    const sigan = Math.max(1, Math.floor((B - 120 - y) / 54))
    satirlar(c, `“${v.alinti}”`, 880, Math.min(5, sigan)).forEach((s, i) => yaz(s, y + i * 54, '500 38px Lora'))
  }
  yaz('Satırbaşı', B - 52, '600 36px Lora', '#f1ddb2')
  const b = await new Promise<Blob | null>((r) => t.toBlob(r, 'image/png'))
  return b && new File([b], 'satirbasi-kitap.png', { type: 'image/png' })
}
