import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { deserialize } from 'node:v8'
import { sozlukKur } from '../../src/ses/hizala.ts'
import { sesOzeti } from '../../src/ses/takilma.ts'
export const K = process.env.SES_KLASOR + '/'
export const s = sozlukKur(readFileSync(K + 'm/kulak_tokens.txt', 'utf8').split('\n').filter(Boolean).map((l) => l.slice(0, l.lastIndexOf(' '))))
/** kümenin kayıtları tek tek: {e, ozet, ham, olay, sn, ad} */
export function* kayitlar(V, pi = 0, pn = 1) {
  const y = K + 'veri/' + V + '/'
  if (existsSync(y + 'liste.json')) {
    const l = JSON.parse(readFileSync(y + 'liste.json'))
    for (let n = 0; n < l.length; n++) if (n % pn === pi) {
      const k = l[n], mb = readFileSync(y + k.wav + '.m')
      yield { n, ad: k.wav, ham: k.ham, olay: k.olay, sn: k.sn, e: new Uint8Array(readFileSync(y + k.wav + '.e')), ozet: sesOzeti(new Float32Array(mb.buffer.slice(mb.byteOffset, mb.byteOffset + mb.length))) }
    }
  } else for (const d of readdirSync(y).filter((d) => d.startsWith('oturum'))) { const n = +d.slice(6, -4); if (n % pn === pi) yield { n, ad: d, ...deserialize(readFileSync(y + d)) } }
}
