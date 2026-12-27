// İpuçlarını tartıp "burada takılma var" olasılığı veren karar ağaçları. Ağaçlar yapay takılmalı
// okuma kayıtlarıyla eğitildi (agaclar.json); kişinin sesi bu dosyada yoktur.
import { OZELLIK } from './aday.ts'

export interface Agaclar {
  bas: number
  /** ağaçların düğüm sayısı */
  boy: number[]
  /** base64: düğüm başına ipucu no (255: yaprak), sağ dalın uzaklığı, eşik ya da yaprak değeri (float32) */
  ipucu: string
  sag: string
  deger: string
}
const coz = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export type Tart = (ipucu: Float32Array, k: number) => number

/** Dönen işlev logit verir: 0 → %50, 2 → %88. */
export function tartKur(m: Agaclar): Tart {
  const ip = coz(m.ipucu)
  const sag = coz(m.sag)
  const deger = new Float32Array(coz(m.deger).buffer)
  const kok: number[] = []
  let t = 0
  for (const n of m.boy) kok.push(t), (t += n)
  return (x, sira) => {
    const k = sira * OZELLIK
    let y = m.bas
    for (let d of kok) {
      while (ip[d] !== 255) d += x[k + ip[d]] <= deger[d] ? 1 : sag[d]
      y += deger[d]
    }
    return y
  }
}
export const olasilik = (logit: number) => 1 / (1 + Math.exp(-logit))
