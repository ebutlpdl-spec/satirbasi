// Akşam hatırlatması: ayar, izin, sunucu kaydı, bildirimin yazısı, çıkış. Çalıştırma: node e2e/bildirim.mjs
// Tarayıcının bildirim servisi burada yoktur: adres taklit edilir, "uyan" isteği geliştirici araçlarından verilir.
import { execSync, spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const { chromium, devices } = createRequire(import.meta.url)('playwright')
const CIKTI = process.env.CIKTI ?? 'test-results', D = '/tmp/satirbasi-e2e-6', KOK = 'http://localhost:4996', A = KOK + '/satirbasi/'
mkdirSync(CIKTI, { recursive: true })
process.env.E2E_VT ??= 'satirbasi_e2e_bildirim'
execSync('bash e2e/kur.sh', { stdio: 'inherit' })
const { sunucu, havuz } = await import('./sunucu.mjs')
await new Promise((r) => sunucu.listen(54996, r))
execSync(`npx vite build --outDir ${D} --emptyOutDir`, { stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'http://localhost:54996', VITE_SUPABASE_ANAHTAR: 'deneme' } })
const web = spawn('npx', ['vite', 'preview', '--outDir', D, '--port', '4996', '--strictPort'], { stdio: 'pipe', detached: true })
await new Promise((r) => web.stdout.on('data', (d) => /4996/.test(String(d)) && r()))
// Bildirim izni sadece tam Chromium'da çalışır.
const t = await chromium.launch({ channel: 'chromium' }), hata = [], bir = async (q, p) => (await havuz.query(q, p)).rows[0]
async function cihaz({ izin = true, push = true } = {}) {
  const { defaultBrowserType: _, ...ip } = devices['iPhone 13'], b = await t.newContext({ ...ip, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', reducedMotion: 'reduce' })
  if (izin) await b.grantPermissions(['notifications'], { origin: KOK })
  await b.addInitScript(([push]) => {
    if (!push) { delete window.PushManager; return }
    const al = () => JSON.parse(localStorage.getItem('taklit') ?? 'null')
    const yap = (k) => k && { endpoint: k.adres, options: { applicationServerKey: Uint8Array.from(k.anahtar).buffer }, unsubscribe: async () => { localStorage.removeItem('taklit'); return true } }
    PushManager.prototype.getSubscription = async () => yap(al())
    PushManager.prototype.subscribe = async (o) => { localStorage.setItem('taklit', JSON.stringify({ adres: 'https://web.push.apple.com/' + crypto.randomUUID() + '-kod' + (localStorage.getItem('kod') ?? 201), anahtar: [...o.applicationServerKey] })); return yap(al()) }
  }, [push])
  const s = await b.newPage()
  s.on('pageerror', (e) => hata.push(e.message)); s.on('console', (m) => m.type() === 'error' && hata.push(m.text())); s.setDefaultTimeout(6000)
  s.dokun = async (ad) => { await s.waitForTimeout(80); const p = s.locator('dialog[open]'), v = await p.count(); await (v ? p : s).getByRole('button', { name: ad, exact: typeof ad === 'string' && !!v }).first().click() }
  s.gor = (m) => s.getByText(m).first().waitFor()
  await s.goto(A); await s.evaluate(async () => { await navigator.serviceWorker.ready })
  return s
}
const kayit = async (s, e) => { await s.dokun('Hesap oluştur'); await s.getByLabel('Adın').fill('Elif'); await s.getByLabel('E-posta').fill(e); await s.getByLabel('Şifre').fill('gizli-sifre-1'); await s.dokun('Hesap oluştur'); await s.gor('Günlük hedef') }
const anahtar = (s) => s.getByRole('switch', { name: 'Akşam hatırlatması' })
/** Servis çalışanına içeriksiz istek verir, gösterilen bildirimi döndürür. */
async function uyandir(s) {
  s.cdp ??= await (async () => { const c = await s.context().newCDPSession(s), k = new Promise((r) => c.on('ServiceWorker.workerRegistrationUpdated', (o) => o.registrations[0] && r(o.registrations[0].registrationId))); await c.send('ServiceWorker.enable'); return { c, id: await k } })()
  await s.evaluate(async () => { for (const n of await (await navigator.serviceWorker.ready).getNotifications()) n.close() })
  await s.cdp.c.send('ServiceWorker.deliverPushMessage', { origin: KOK, registrationId: s.cdp.id, data: '' })
  for (let i = 0; i < 100; i++) {
    const y = await s.evaluate(async () => { const [n] = await (await navigator.serviceWorker.ready).getNotifications(); return n && { baslik: n.title, metin: n.body, yol: n.data.yol } })
    if (y) return y
    await s.waitForTimeout(100)
  }
  throw new Error('bildirim gösterilmedi')
}
const yerel = (s, tablo, k) => s.evaluate(([tablo, k]) => new Promise((t, r) => { const i = indexedDB.open('satirbasi'); i.onsuccess = () => { const h = i.result.transaction(tablo, 'readwrite'); h.objectStore(tablo).put(k); h.oncomplete = () => { i.result.close(); t() }; h.onerror = r } }), [tablo, k])
const adim = async (ad, f) => { try { await f(); console.log('✓', ad) } catch (e) { console.log('✗', ad); throw e } }
const BUGUN = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), GOVDE = (sn) => JSON.stringify({ tarih: BUGUN, sure: sn, olculdu: true })
let s
try {
  s = await cihaz()
  await adim('hesapsızken satır görünmez', async () => { await s.dokun('Hesapsız devam et'); await s.goto(A + '#/ayarlar'); await s.gor('Görünüm'); await s.waitForTimeout(300); assert.equal(await anahtar(s).count(), 0); await s.goto(A + '#/giris') })
  await kayit(s, 'elif@ornek.test')
  await adim('açılır, sunucuya yazılır, deneme bildirimi gider', async () => {
    await s.goto(A + '#/ayarlar'); assert.equal(await anahtar(s).getAttribute('aria-checked'), 'false'); await s.screenshot({ path: CIKTI + '/bildirim-ayar.png' })
    await anahtar(s).click(); await s.gor('Akşam hatırlatması açıldı'); assert.equal(await anahtar(s).getAttribute('aria-checked'), 'true')
    assert.equal((await bir('select count(*)::int n from bildirim_cihazlari where durum = 201')).n, 1); assert.equal((await bir('select count(*)::int n from extensions.istekler')).n, 1)
    assert.deepEqual(await uyandir(s), { baslik: 'Akşam hatırlatması açık', metin: 'Hedefin kalırsa 21.00’de buradan haber gelir.', yol: '/' })
  })
  await adim('servis reddederse nedeni yazar', async () => {
    await anahtar(s).click(); await s.waitForFunction(() => !localStorage.getItem('taklit')); await s.evaluate(() => localStorage.setItem('kod', '400'))
    await anahtar(s).click(); await s.gor('Açıldı, ama deneme bildirimi gönderilemedi (400 BadWebPushTopic)'); await s.evaluate(() => localStorage.removeItem('kod'))
    await anahtar(s).click(); await s.waitForFunction(() => !localStorage.getItem('taklit')); await anahtar(s).click(); await s.waitForFunction(() => !!localStorage.getItem('taklit')); await s.gor('Akşam hatırlatması açıldı')
  })
  await adim('yazı kalan süreyi gösterir', async () => {
    await yerel(s, 'meta', { k: 'bildirim_dene', v: 0 }); assert.equal((await uyandir(s)).metin, '30 dakika okursan tamamlanır.')
    await yerel(s, 'okumalar', { id: 'o1', kirli: 0, silindi: 0, guncellendi: 1, kitap_id: 'x', tarih: BUGUN, zaman: 1, sure: 1080, olculdu: true, hedef: 30 })
    assert.deepEqual(await uyandir(s), { baslik: 'Günün son satırları hâlâ boş', metin: '12 dakika okursan tamamlanır.', yol: '/' })
  })
  await adim('başka cihazda okunan da sayılır', async () => {
    const { user_id: kisi } = await bir('select user_id from bildirim_cihazlari')
    await havuz.query("insert into kayitlar (user_id, tablo, id, veri) values ($1, 'okumalar', 'baska', $2)", [kisi, GOVDE(1500)]); assert.equal((await uyandir(s)).metin, '5 dakika okursan tamamlanır.')
    await havuz.query("insert into kayitlar (user_id, tablo, id, veri) values ($1, 'nefesler', 'n', $2)", [kisi, GOVDE(60)]); assert.equal((await uyandir(s)).metin, '5 dakika okuma, 2 dakika nefes kaldı.')
    await havuz.query("insert into kayitlar (user_id, tablo, id, veri) values ($1, 'okumalar', 'baska2', $2)", [kisi, GOVDE(900)]); assert.deepEqual(await uyandir(s), { baslik: 'Günün son satırları hâlâ boş', metin: 'Okuman tamam, 2 dakika nefes kaldı.', yol: '/nefes' })
  })
  await adim('internet yokken cihazdaki kayıtla yazar', async () => { sunucu.closeAllConnections(); await new Promise((r) => sunucu.close(r)); assert.equal((await uyandir(s)).metin, '12 dakika okursan tamamlanır.'); await new Promise((r) => sunucu.listen(54996, r)); hata.length = 0 })
  await adim('yeniden açılınca ayar durur, kapatınca sunucudan silinir', async () => {
    await s.reload(); await s.gor('Akşam hatırlatması'); await s.waitForFunction(() => document.querySelector('[aria-label="Akşam hatırlatması"]')?.getAttribute('aria-checked') === 'true')
    await anahtar(s).click(); await s.waitForFunction(() => document.querySelector('[aria-label="Akşam hatırlatması"]')?.getAttribute('aria-checked') === 'false')
    assert.equal((await bir('select count(*)::int n from bildirim_cihazlari')).n, 0); assert.equal(await s.evaluate(() => localStorage.getItem('taklit')), null)
  })
  await adim('çıkış yapınca bildirim de kapanır', async () => {
    await anahtar(s).click(); await s.gor(/Akşam hatırlatması açıldı/); assert.equal((await bir('select count(*)::int n from bildirim_cihazlari')).n, 1)
    await s.dokun('Çıkış yap'); await s.dokun('Çıkış yap'); await s.gor('Bir nefes al'); assert.equal((await bir('select count(*)::int n from bildirim_cihazlari')).n, 0); assert.equal(await s.evaluate(() => localStorage.getItem('taklit')), null)
  })
  await adim('Safari sekmesinde ana ekrana ekleme yazısı', async () => { s = await cihaz({ push: false }); await kayit(s, 'b@ornek.test'); await s.goto(A + '#/ayarlar'); await s.gor('Ana ekrana eklediğin uygulamada açılır'); assert.equal(await anahtar(s).count(), 0) })
  await adim('izin kapalıysa yazısı', async () => { s = await cihaz({ izin: false }); await kayit(s, 'c@ornek.test'); await s.evaluate(() => Object.defineProperty(Notification, 'permission', { get: () => 'denied' })); await s.goto(A + '#/ayarlar'); await s.gor(/Bildirim izni kapalı/); await s.screenshot({ path: CIKTI + '/bildirim-engelli.png' }) })
  await adim('sunucuda bildirim kurulu değilse satır görünmez', async () => { await havuz.query('drop function cron.schedule'); s = await cihaz(); await kayit(s, 'd@ornek.test'); await s.goto(A + '#/ayarlar'); await s.gor('Görünüm'); await s.waitForTimeout(500); assert.equal(await s.getByText('Akşam hatırlatması').count(), 0) })
  assert.deepEqual(hata, [], 'tarayıcı hatası olmamalı'); console.log('Hepsi geçti.')
} catch (e) { console.error(e.message.slice(0, 900), hata); process.exitCode = 1; await s?.screenshot({ path: CIKTI + '/bildirim-hata.png' }).catch(() => {}) }
finally { await t.close(); process.kill(-web.pid); sunucu.closeAllConnections(); sunucu.close(); await havuz.end() }
