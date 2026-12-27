// imza.sql'in ürettiği imzaları Node'un kendi kütüphanesiyle doğrular.
import assert from 'node:assert/strict'
import { createECDH, createPublicKey, verify } from 'node:crypto'
let girdi = ''; for await (const p of process.stdin) girdi += p
const l = girdi.trim().split('\n').map((s) => JSON.parse(s)), b = (s) => Buffer.from(s, 'base64url')
const bak = (x, y, metin, imza) => verify('sha256', Buffer.from(metin), { key: createPublicKey({ key: { kty: 'EC', crv: 'P-256', x, y }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, b(imza))
let n = 0, j = 0
for (const s of l) {
  if (s.jeton) {
    const [h, g, i] = s.jeton.split('.'), v = JSON.parse(b(g)), k = b(s.acik)
    assert.deepEqual(JSON.parse(b(h)), { typ: 'JWT', alg: 'ES256' }); assert.equal(v.aud, s.kaynak); assert.match(v.sub, /^https:/)
    assert(v.exp > Date.now() / 1000 && v.exp < Date.now() / 1000 + 86400, 'süre 24 saatten kısa'); assert.equal(k.length, 65)
    assert(bak(k.subarray(1, 33).toString('base64url'), k.subarray(33).toString('base64url'), `${h}.${g}`, i), 'jeton imzası'); j++
  } else {
    const e = createECDH('prime256v1'); e.setPrivateKey(b(s.d))
    assert.equal(e.getPublicKey('hex'), '04' + b(s.x).toString('hex') + b(s.y).toString('hex'), 'açık anahtar'); assert(bak(s.x, s.y, s.metin, s.imza), 'imza'); assert(!bak(s.x, s.y, s.metin + '.', s.imza)); n++
  }
}
assert(n >= 60 && j === 2); console.log(`tamam: ${n} anahtar ve imza, ${j} bildirim jetonu Node ile doğrulandı`)
