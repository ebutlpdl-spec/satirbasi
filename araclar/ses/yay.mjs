// Her kayıt için model çıktısını hesaplar: Uint8 (−logp·10) + mel özeti; motor denemeleri bunun üstünde hızlıca döner.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { Worker, isMainThread, workerData } from 'node:worker_threads'
import { duzle, logMel, modelGirdisi } from '../../src/ses/oznitelik.ts'
const K = process.env.SES_KLASOR
const ort = createRequire(K + '/dugum/')('onnxruntime-node')
export const wav = (y) => { const b = readFileSync(y); const i = b.indexOf('data') + 8; const s = new Int16Array(b.buffer.slice(b.byteOffset + i)); return Float32Array.from(s, (v) => v / 32768) }
if (isMainThread) {
  const kls = process.argv[2]
  const l = JSON.parse(readFileSync(kls + '/liste.json')).map((k) => k.wav); const t = Date.now()
  await Promise.all([0, 1, 2, 3].map((n) => new Promise((r, h) => new Worker(new URL(import.meta.url), { workerData: { kls, l: l.filter((_, i) => i % 4 == n) } }).on('exit', r).on('error', h))))
  console.log(l.length, 'kayıt', (Date.now() - t) / 1000, 'sn')
} else {
  const { kls, l } = workerData
  const s = await ort.InferenceSession.create(K + '/m/kulak.onnx', { intraOpNumThreads: 1 })
  for (const w of l) {
    const x = duzle(wav(kls + '/' + w)); const mel = logMel(x); const T = mel.length / 80
    const r = await s.run({ audio_signal: new ort.Tensor('float32', modelGirdisi(mel), [1, 80, T]), length: new ort.Tensor('int64', BigInt64Array.from([BigInt(T)]), [1]) })
    const e = r.logprobs.data
    writeFileSync(kls + '/' + w + '.e', Uint8Array.from(e, (v) => Math.min(255, Math.round(-v * 10))))
    writeFileSync(kls + '/' + w + '.m', new Uint8Array(mel.buffer))
  }
}
