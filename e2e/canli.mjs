// Gerçek Supabase'e karşı kısa deneme: iki geçici hesap açar, dener ve uygulamanın kendi düğmesiyle siler.
// Çalıştırma: ADRES=https://…/satirbasi/ node e2e/canli.mjs
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium, devices } = createRequire(import.meta.url)('playwright')
const ADRES = process.env.ADRES ?? 'http://localhost:4999/satirbasi/', CIKTI = process.env.CIKTI ?? 'test-results'
mkdirSync(CIKTI, { recursive: true })
const t = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {})
const hatalar = [], ek = Date.now(), sifre = `Deneme-${Math.random().toString(36).slice(2)}`, acik = []
async function cihaz(ofset = 0) {
  const { defaultBrowserType: _, ...ip } = devices['iPhone 13']
  const s = await (await t.newContext({ ...ip, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', reducedMotion: 'reduce' })).newPage()
  s.on('pageerror', (e) => hatalar.push(e.message)); s.on('console', (m) => m.type() === 'error' && !/status of 404/.test(m.text()) && hatalar.push(m.text())) // 404: veritabanı henüz 1.3 değilse
  s.setDefaultTimeout(12000); await s.clock.install({ time: new Date(Date.now() + ofset) }); await s.goto(ADRES)
  s.dokun = async (ad) => { await s.waitForTimeout(150); const p = s.locator('dialog[open]'), var_ = await p.count(); await (var_ ? p : s).getByRole('button', { name: ad, ...(typeof ad === 'string' && var_ ? { exact: true } : {}) }).first().click() }
  s.gor = (m) => s.getByText(m).first().waitFor()
  acik.push(s); return s
}
const kayit = async (s, ad, e) => { await s.dokun('Hesap oluştur'); await s.getByLabel('Adın').fill(ad); await s.getByLabel('E-posta').fill(e); await s.getByLabel('Şifre').fill(sifre); await s.dokun('Hesap oluştur'); await s.gor('Günlük hedef'); s.hesap = true }
const kitap = async (s, ad) => { await s.dokun('Kitap ekle'); await s.dokun(/Elimdeki basılı/); await s.getByLabel('Kitabın adı').fill(ad); await s.getByLabel('Sayfa sayısı').fill('100'); await s.dokun('Kaydet'); await s.gor('Son okumalar') }
const sil = async (s) => { await s.goto(ADRES + '#/ayarlar'); await s.dokun('Hesabımı sil'); await s.dokun('Devam et'); await s.locator('dialog').getByRole('button', { name: 'Hesabımı sil' }).click(); await s.gor('Bir nefes al'); s.hesap = false }
const adim = async (ad, f) => { try { await f(); console.log('✓', ad) } catch (e) { console.log('✗', ad); throw e } }
const ea = `deneme-a-${ek}@example.com`, eb = `deneme-b-${ek}@example.com`
let A, B, A2, kod
try {
  await Promise.all([
    (async () => {
      A = await cihaz(-10 * 60_000)
      await adim('A: hesap açma', () => kayit(A, 'Deneme A', ea))
      await adim('A: kitap ve 7 dakikalık okuma', async () => {
        await kitap(A, 'Deneme Kitabı'); await A.dokun(/Okumaya başla/); await A.gor('Okuyorsun'); await A.clock.fastForward(7 * 60_000); await A.clock.runFor(1200)
        await A.dokun('Bitir'); await A.getByLabel('Kaldığın sayfa').fill('12'); await A.dokun(/^Kaydet$/); await A.gor('Günlük hedef')
      })
      await adim('A: fotoğraflı alıntı', async () => {
        await A.goto(ADRES + '#/alintilar'); await A.dokun('Alıntı ekle')
        await A.getByLabel('Sayfanın fotoğrafını ekle').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await A.screenshot() })
        await A.getByAltText('Sayfanın fotoğrafı').waitFor(); await A.getByLabel('Notun').fill('Deneme notu'); await A.dokun('Kaydet'); await A.gor('Deneme notu')
        await A.clock.runFor(3000); await A.waitForTimeout(2500)
      })
      await adim('A: oda kurma', async () => { await A.goto(ADRES); await A.dokun(/Arkadaşlarınla oku/); await A.dokun('Oda kur'); await A.gor(/davet kodu/); kod = (await A.locator('body').innerText()).match(/\b[A-Z0-9]{6}\b/)[0] })
    })(),
    (async () => { B = await cihaz(); await adim('B: hesapsız kitap, sonra hesap açma', async () => {
      await B.dokun('Hesapsız devam et'); await kitap(B, 'B Kitabı'); await B.goto(ADRES); await B.dokun(/Arkadaşlarınla oku/); await kayit(B, 'Deneme B', eb); await B.gor('B Kitabı') }) })(),
  ])
  await adim('ikinci cihazda kitap ve fotoğraf görünür', async () => {
    A2 = await cihaz(); await A2.getByLabel('E-posta').fill(ea); await A2.getByLabel('Şifre').fill(sifre); await A2.dokun('Giriş yap'); await A2.gor('Deneme Kitabı')
    await A2.dokun('Alıntılar'); await A2.waitForFunction(() => document.querySelector('.alinti-foto')?.naturalWidth > 100)
  })
  await adim('B odaya katılır, okurken A görür', async () => {
    await B.dokun(/Arkadaşlarınla oku/); await B.getByLabel('Davet kodu').fill(kod.toLowerCase()); await B.dokun('Odaya katıl'); await B.gor('2 kişi')
    await B.goto(ADRES); await B.dokun(/Okumaya başla/); await B.clock.runFor(3000); await B.waitForTimeout(2000)
    await A.clock.setSystemTime(new Date()); await A.goto(ADRES); await A.goto(ADRES + '#/oda'); await A.gor(/B Kitabı okuyor/); await A.waitForTimeout(400); await A.screenshot({ path: CIKTI + '/canli-oda.png' })
  })
  await adim('egzersiz odada: kapalı gelir, kişi açınca görünür', async () => {
    await A.goto(ADRES + '#/nefes'); await A.dokun(/Uzun veriş/); await A.gor('Hazırlan'); await A.clock.runFor(75_000); await A.waitForTimeout(500) // 1 dakikalık egzersiz kendiliğinden biter
    await A.goto(ADRES); await A.clock.runFor(3000); await A.waitForTimeout(1500)
    await B.goto(ADRES); await B.goto(ADRES + '#/oda'); await B.gor('2 kişi'); await B.waitForTimeout(1500); assert.equal(await B.getByLabel(/^Nefes egzersizi/).count(), 0)
    await A.goto(ADRES + '#/ayarlar/oda'); await A.getByRole('switch', { name: 'Nefes egzersizin' }).click(); await A.clock.runFor(3000); await A.waitForTimeout(2500)
    await B.goto(ADRES); await B.goto(ADRES + '#/oda'); await B.getByLabel(/^Nefes egzersizi/).waitFor(); await B.waitForTimeout(400); await B.screenshot({ path: CIKTI + '/canli-egzersiz.png' })
  })
  await adim('ikinci oda: kurma, geçiş, ayrılma', async () => {
    await B.dokun(/odalarım/); await B.dokun('Oda kur ya da katıl'); await B.getByLabel('Odanın adı').fill('Deneme iki'); await B.dokun('Oda kur'); await B.gor('Deneme iki davet kodu')
    await B.dokun('Kapat'); await B.gor('1 kişi'); await B.dokun(/odalarım/); await B.gor('Odaların'); await B.waitForTimeout(400); await B.screenshot({ path: CIKTI + '/canli-odalar.png' })
    await B.locator('dialog[open]').getByRole('button', { name: /2 kişi/ }).click(); await B.gor('2 kişi')
    await B.dokun(/odalarım/); await B.dokun(/^Deneme iki/); await B.gor('1 kişi'); await B.dokun('Odadan ayrıl'); await B.dokun('Ayrıl'); await B.gor('2 kişi')
  })
  await adim('fotoğraf silinir', async () => {
    await A2.getByText('Deneme notu').click(); await A2.dokun('Alıntıyı sil'); await A2.dokun('Sil'); await A2.gor('Alıntı silindi'); await A2.clock.runFor(3000); await A2.waitForTimeout(2000)
  })
  assert.deepEqual(hatalar, [], 'tarayıcı hatası olmamalı')
} catch (e) {
  console.error(e.message.slice(0, 900)); console.error('tarayıcı hataları:', hatalar); process.exitCode = 1
  for (const [i, s] of acik.entries()) await s.screenshot({ path: `${CIKTI}/canli-hata-${i}.png` }).catch(() => {})
} finally {
  for (const s of [A, B]) if (s?.hesap) await adim('geçici hesap silindi', () => sil(s)).catch((e) => { console.error(e.message.slice(0, 300)); process.exitCode = 1 })
  await t.close()
}
