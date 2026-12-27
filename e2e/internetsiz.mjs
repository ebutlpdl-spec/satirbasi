// Sunucu bağlı değilken açılış, internetsiz açılış ve dar ekran kontrolü.
import { execSync, spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)('playwright')
const CIKTI = process.env.CIKTI ?? 'test-results'
mkdirSync(CIKTI, { recursive: true })
execSync('npx vite build --outDir /tmp/satirbasi-e2e-2 --emptyOutDir', { stdio: 'pipe' })
const web = spawn('npx', ['vite', 'preview', '--outDir', '/tmp/satirbasi-e2e-2', '--port', '4998', '--strictPort'], { stdio: 'pipe', detached: true })
await new Promise((r) => web.stdout.on('data', (d) => /4998/.test(String(d)) && r()))
const t = await chromium.launch(), b = await t.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, locale: 'tr-TR', reducedMotion: 'reduce' })
try {
  const s = await b.newPage(), A = 'http://localhost:4998/satirbasi/', hata = []
  s.setDefaultTimeout(6000); s.on('pageerror', (e) => hata.push(e.message))
  await s.goto(A)
  await s.getByText(/Hesapsız devam et|Günlük hedef/).first().waitFor()
  if (await s.getByText('Hesapsız devam et').count()) await s.getByText('Hesapsız devam et').click()
  await s.getByText('Günlük hedef').waitFor()
  await s.evaluate(async () => { await navigator.serviceWorker.ready })
  await s.waitForFunction(async () => (await caches.keys()).length > 0 && (await (await caches.open((await caches.keys())[0])).keys()).length > 15)
  await b.setOffline(true); web.kill(); process.kill(-web.pid)
  await s.reload(); await s.getByText('Günlük hedef').waitFor(); console.log('✓ internetsiz açıldı')
  await s.goto(A + '#/kitap-ekle')
  await s.getByLabel('Kitabın adı').fill('Afyonkarahisarlılaştıramadıklarımızdan Mısınız Romanı'); await s.getByLabel('Yazar').fill('Uzun İsimli Bir Yazar Soyadıoğulları'); await s.getByLabel('Sayfa sayısı').fill('1250')
  await s.getByRole('button', { name: 'Kaydet' }).click(); await s.getByText('Son okumalar').waitFor()
  const id = s.url().split('/').pop(); let i = 0
  for (const y of ['/', '/kitaplik', '/kitap/' + id, '/kitap-ekle', `/kitap/${id}/kart`, `/kitap/${id}/elle`, '/alinti-ekle', '/alintilar', '/nefes', '/nefes/ozel-ayar', '/nefes/kutu', '/pazar/2026-12-20', '/istatistik', '/ayarlar', '/hazir', '/dosyadan', '/sesli']) {
    await s.goto(A + '#' + y); await s.waitForTimeout(350)
    const d = await s.evaluate(() => { const p = document.querySelector('.sayfa'); return { tasma: p.scrollWidth - p.clientWidth, kucuk: [...document.querySelectorAll('button')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.height < 43 || r.width < 43) }).map((x) => x.getAttribute('aria-label') || x.textContent) } })
    if (d.tasma || d.kucuk.length) console.log('!', y, JSON.stringify(d))
    assert.equal(d.tasma, 0, y)
    await s.screenshot({ path: `${CIKTI}/dar-${String(++i).padStart(2, '0')}.png` })
  }
  assert.deepEqual(hata, []); console.log('✓ dar ekranda taşma yok')
  await s.goto(A + '#/ayarlar'); await s.waitForTimeout(400)
  await s.evaluate(() => { document.querySelector('.sayfa').scrollTop = 200 }); await s.waitForTimeout(300)
  assert.equal(await s.evaluate(() => document.querySelector('.baslik').getBoundingClientRect().top), 0, 'başlık tepeye yapışmalı'); console.log('✓ kaydırınca başlık ekranın tepesinde')
} catch (e) { console.error(e.message.slice(0, 600)); process.exitCode = 1 } finally { await t.close(); try { process.kill(-web.pid) } catch { /* zaten kapandı */ } }
