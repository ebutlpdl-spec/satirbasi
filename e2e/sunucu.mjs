// Supabase'in küçük taklidi: gerçek schema.sql'i yerel PostgreSQL'de çalıştırır.
// Sadece testler içindir.
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
const havuz = new pg.Pool({ host: '127.0.0.1', user: 'satirbasi_e2e', password: 'e2e', database: process.env.E2E_VT ?? 'satirbasi_e2e', max: 5 })
const kisiler = new Map(), dosyalar = new Map()
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const oturum = (k) => {
  const bitis = Math.floor(Date.now() / 1000) + 30 * 86400
  const user = { id: k.id, email: k.email, aud: 'authenticated', role: 'authenticated', user_metadata: k.veri, app_metadata: {}, created_at: '' }
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: k.id, exp: bitis, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 30 * 86400, expires_at: bitis, refresh_token: k.id, user }
}
async function sorgu(kisi, sql, p) {
  const c = await havuz.connect()
  try {
    await c.query('begin')
    await c.query("select set_config('request.jwt.claim.sub', $1, true)", [kisi ?? ''])
    await c.query('set local role ' + (kisi ? 'authenticated' : 'anon'))
    const r = await c.query(sql, p)
    await c.query('commit')
    return r.rows
  } catch (e) { await c.query('rollback'); throw e } finally { c.release() }
}
export const sunucu = http.createServer(async (q, r) => {
  const parca = []
  for await (const d of q) parca.push(d)
  const govde = Buffer.concat(parca), u = new URL(q.url, 'http://x')
  const ver = (kod, o) => { r.writeHead(kod, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }); r.end(o === undefined ? '' : JSON.stringify(o)) }
  if (q.method === 'OPTIONS') return ver(200, {})
  const j = () => JSON.parse(govde.toString() || '{}')
  let kisi = null
  try { kisi = JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).sub } catch { /* girişsiz */ }
  try {
    const y = u.pathname
    if (y === '/auth/v1/signup') {
      const { email, password, data } = j()
      if (kisiler.has(email)) return ver(422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' })
      const k = { id: randomUUID(), email, password, veri: data ?? {} }
      await havuz.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [k.id, email, k.veri])
      kisiler.set(email, k)
      return ver(200, oturum(k))
    }
    if (y === '/auth/v1/token') {
      const b = j()
      const k = u.searchParams.get('grant_type') === 'password' ? kisiler.get(b.email) : [...kisiler.values()].find((x) => x.id === b.refresh_token)
      if (!k || (b.password !== undefined && k.password !== b.password)) return ver(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      return ver(200, oturum(k))
    }
    if (y === '/auth/v1/user') return ver(200, oturum([...kisiler.values()].find((x) => x.id === kisi)).user)
    if (y.startsWith('/auth/v1/')) return ver(200, {})
    if (y === '/rest/v1/kayitlar' && q.method === 'POST') {
      for (const s of j()) await sorgu(kisi, 'insert into kayitlar (user_id, tablo, id, veri, guncellendi, silindi) values ($1,$2,$3,$4,$5,$6) on conflict (user_id, tablo, id) do update set veri = excluded.veri, guncellendi = excluded.guncellendi, silindi = excluded.silindi', [s.user_id, s.tablo, s.id, s.veri, s.guncellendi, s.silindi])
      return ver(201)
    }
    if (y === '/rest/v1/kayitlar') return ver(200, (await sorgu(kisi, 'select tablo, id, veri, guncellendi, silindi, to_json(sunucu_zamani) sunucu_zamani from kayitlar where sunucu_zamani > $1 order by kayitlar.sunucu_zamani limit $2', [u.searchParams.get('sunucu_zamani').slice(3), u.searchParams.get('limit')])).map((x) => ({ ...x, guncellendi: Number(x.guncellendi) })))
    if (y.startsWith('/rest/v1/rpc/')) {
      const b = j(), ad = y.slice(13)
      if (!/^\w+$/.test(ad)) return ver(400, {})
      const k = Object.keys(b)
      return ver(200, (await sorgu(kisi, `select public.${ad}(${k.map((x, i) => `${x} => $${i + 1}`)}) s`, Object.values(b)))[0].s || null)
    }
    if (y.startsWith('/storage/v1/object/list/')) return ver(200, [...dosyalar.keys()].filter((d) => d.startsWith(j().prefix)).map((d) => ({ name: d.split('/')[1] })))
    if (y.startsWith('/storage/v1/object/')) {
      if (q.method === 'DELETE') { const p = j().prefixes; p.forEach((d) => dosyalar.delete(d)); return ver(200, p.map((name) => ({ name }))) }
      const d = y.split('/').slice(-2).join('/')
      if (d.split('/')[0] !== kisi) return ver(400, { message: 'yetki' })
      if (q.method === 'GET') { const f = dosyalar.get(d); if (!f) return ver(404, { message: 'yok' }); r.writeHead(200, { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*' }); return r.end(f) }
      // Kütüphane fotoğrafı form olarak gönderir.
      const tip = q.headers['content-type'] ?? ''
      const form = tip.startsWith('multipart') ? [...(await new Response(govde, { headers: { 'content-type': tip } }).formData()).values()].find((x) => typeof x !== 'string') : null
      dosyalar.set(d, form ? Buffer.from(await form.arrayBuffer()) : govde); return ver(200, { Key: d })
    }
    ver(404, {})
  } catch (e) { console.error('sunucu:', q.method, q.url, e.message); ver(400, { message: e.message, code: e.code }) }
})
export { havuz, dosyalar }
