// Yayın sürümünde kitap dosyası, internetsiz okuma ve sesli okuma. Çalıştırma: node e2e/okuma.mjs
// SES=<ad> verilirse mikrofon yerine <ad>.wav çalınır, <ad>.json içindeki metin ve bilinen takılmalarla karşılaştırılır.
import { execSync, spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { strToU8, zipSync } from 'fflate'
import { bozMikrofon } from './boz.mjs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')
const CIKTI = process.env.CIKTI ?? 'test-results', SES = process.env.SES, B = SES ? JSON.parse(readFileSync(SES + '.json', 'utf8')) : null
mkdirSync(CIKTI, { recursive: true })
const D = process.env.DERLEME ?? '/tmp/satirbasi-e2e-3', KAPI = process.env.KAPI ?? '4997'
if (!process.env.DERLEME || !existsSync(D)) execSync(`npx vite build --outDir ${D} --emptyOutDir`, { stdio: 'pipe' })
const web = spawn('npx', ['vite', 'preview', '--outDir', D, '--port', KAPI, '--strictPort'], { stdio: 'pipe', detached: true })
await new Promise((r) => web.stdout.on('data', (d) => String(d).includes(KAPI) && r()))
const x = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const epub = (bolumler) => Buffer.from(zipSync({
  mimetype: strToU8('application/epub+zip'),
  'META-INF/container.xml': strToU8('<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="k.opf"/></rootfiles></container>'),
  'k.opf': strToU8(`<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Işıklı Yol</dc:title><dc:creator>Şule Öz</dc:creator></metadata><manifest>${bolumler.map((_, i) => `<item id="b${i}" href="b${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${bolumler.map((_, i) => `<itemref idref="b${i}"/>`).join('')}</spine></package>`),
  ...Object.fromEntries(bolumler.map(([ad, p], i) => [`b${i}.xhtml`, strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>${ad}</h1>${p.map((t) => `<p>${x(t)}</p>`).join('')}</body></html>`)])),
}))
const UZUN = Array.from({ length: 14 }, (_, i) => `${i + 1}. Rüzgâr ağaçların arasından geçerken yapraklar usulca kıpırdıyor, çocuk elindeki kitabın sayfasını çeviriyordu. Akşam olmadan bitirmek istiyordu.`)
const t = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...(SES ? [`--use-file-for-fake-audio-capture=${SES}.wav%noloop`] : [])] })
const { defaultBrowserType: _, ...ip } = devices['iPhone 13']
const b = await t.newContext({ ...ip, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', reducedMotion: 'reduce' }), s = await b.newPage(), hata = [], BOZ = process.env.BOZ, A = `http://localhost:${KAPI}/satirbasi/`
await s.addInitScript(bozMikrofon, BOZ); s.setDefaultTimeout(8000); s.on('pageerror', (e) => hata.push(e.message)); s.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET|ERR_FAILED/.test(m.text()) && hata.push(m.text()))
const dokun = async (ad) => { await s.waitForTimeout(80); const p = s.locator('dialog[open]'), v = await p.count(); await (v ? p : s).getByRole('button', { name: ad, exact: typeof ad === 'string' }).first().click() }
const gor = (m, ek) => s.getByText(m).first().waitFor(ek)
const cek = (ad) => s.screenshot({ path: `${CIKTI}/${ad}.png` })
const adim = async (ad, f) => { const z = Date.now(); try { await f(); console.log('✓', ad, ((Date.now() - z) / 1000).toFixed(1) + ' sn') } catch (e) { console.log('✗', ad); await cek('okuma-hata'); throw e } }
const dosyadan = async (ad, tur, veri) => { await s.goto(A + '#/kitaplik'); await dokun('Kitap ekle'); await s.locator('dialog[open] input[type=file]').setInputFiles({ name: ad, mimeType: tur, buffer: veri }); await s.getByLabel('Kitabın adı').waitFor() }
try {
  await adim('açılış', async () => { await s.goto(A); await dokun('Hesapsız devam et'); await gor('Günlük hedef'); await s.evaluate(async () => { await navigator.serviceWorker.ready }); await s.waitForFunction(async () => { const k = (await caches.keys()).find((x) => x.includes('precache')); return !!k && (await (await caches.open(k)).keys()).length > 30 }); await s.reload(); await gor('Günlük hedef') })
  await adim('PDF: ekleme, sayfa ve metin', async () => {
    const p = await b.newPage(); await p.setContent(`<html lang="tr"><body style="font:15pt serif">${UZUN.map((u) => `<p>${u}</p>`).join('')}</body></html>`); const pdf = await p.pdf({ format: 'A5', margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' } }); await p.close()
    await dosyadan('yol.pdf', 'application/pdf', pdf); assert.equal(await s.getByLabel('Kitabın adı').inputValue(), 'yol'); await dokun('Kaydet'); await dokun('Uygulamada oku')
    await s.waitForFunction(() => [...document.querySelectorAll('.pdf-ic canvas')].some((c) => c.width > 200)); await s.waitForTimeout(300); await cek('okuma-pdf')
    await dokun('Metin'); await gor(/yapraklar usulca kıpırdıyor/); await dokun('Sonraki sayfa'); await gor(/Sayfa 2 \//); await gor(/Önceki sayfa/); await dokun('Geri'); await gor('Son okumalar')
  })
  let adres
  await adim('EPUB: ekleme', async () => {
    await dosyadan('isikli.epub', 'application/epub+zip', epub([['Birinci Bölüm', UZUN], ['İkinci Bölüm', B ? ['Bu paragraf okunmadan geçiliyor.', ...B.metin, 'Buraya gelinmedi, burada durulmalı.'] : UZUN]]))
    assert.equal(await s.getByLabel('Kitabın adı').inputValue(), 'Işıklı Yol'); assert.equal(await s.getByLabel('Yazar').inputValue(), 'Şule Öz')
    await dokun('Kaydet'); await gor('Uygulamada oku'); adres = s.url()
  })
  await adim('ses paketi iner', async () => {
    await s.goto(A + '#/ayarlar'); await s.getByRole('switch', { name: 'Sesli okuma' }).click(); await dokun(/^Ses paketi/); await dokun('İndir'); await gor(/İndirildi/, { timeout: 30000 })
  })
  await b.setOffline(true); try { process.kill(-web.pid) } catch { /* kapandı */ }
  await adim('internetsiz: kitap açılır, kaldığı yerden sürer', async () => {
    await s.goto('about:blank'); await s.goto(adres); await dokun('Uygulamada oku'); await gor('Birinci Bölüm')
    await s.locator('.okur-kay').evaluate((e) => { e.scrollTop = e.scrollHeight }); await s.waitForTimeout(200); await dokun(/İkinci Bölüm/); await s.waitForFunction(() => document.querySelector('.okur-metin h2')?.textContent === 'İkinci Bölüm'); await s.waitForTimeout(300); await cek('okuma-epub')
    await s.goto('about:blank'); await s.goto(adres); await dokun('Uygulamada oku'); await s.waitForFunction(() => document.querySelector('.okur-metin h2')?.textContent === 'İkinci Bölüm')
  })
  await adim('internetsiz: sesli okuma', async () => {
    await dokun('Sesli oku'); await gor('Bitir', { timeout: 25000 }); await s.waitForTimeout(B ? 6000 : 3000); await cek('okuma-sesli')
    if (B) for (let i = 0; i < 4; i++) { await s.waitForTimeout(((B.sure - 7) * 1000) / 4); await s.locator('.okur-kay').evaluate((e) => e.scrollBy(0, e.clientHeight * 0.5)) }
    if (B) await s.locator('.okur-kay').evaluate((e) => { e.scrollTop = e.scrollHeight })
    await dokun('Bitir')
    if (!B) { await gor('Sonuç çıkmadı', { timeout: 20000 }); await gor(/eşleşmedi/); await dokun('Tamam'); return }
    await gor('Okuma bitti', { timeout: 40000 }); await s.waitForTimeout(300); await cek('okuma-sonuc')
    const r = await s.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('satirbasi'); q.onsuccess = () => r(q.result) }); return new Promise((r) => { const q = d.transaction('sesli').objectStore('sesli').getAll(); q.onsuccess = () => r(q.result.at(-1)) }) })
    const kay = r.anlar.find((z) => z !== null) - B.rapor.zaman.find((z) => z !== null), bul = B.olay.filter((o) => r.isaret.some((z) => z.t0 - kay < o.t1 + 0.5 && z.t1 - kay > o.t0 - 0.5)).length
    console.log(`  bilinen ${B.olay.length} takılmanın ${bul} tanesi bulundu, ${r.isaret.length} işaret; ayrı ölçümde ${B.olay.filter((o) => B.rapor.isaret.some((z) => z.t0 < o.t1 + 0.5 && z.t1 > o.t0 - 0.5)).length} / ${B.rapor.isaret.length}`)
    assert.ok(r.metin.startsWith(B.metin[0].slice(0, 20))); assert.ok(!r.metin.includes('Buraya gelinmedi'))
    await dokun('Tamam'); await gor('İkinci Bölüm')
    assert.equal(await s.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('satirbasi'); q.onsuccess = () => r(q.result) }); return new Promise((r) => { const q = d.transaction('sesKayitlari').objectStore('sesKayitlari').count(); q.onsuccess = () => r(q.result) }) }), 0, 'saklanmayan kayıt silinmeli')
  })
  assert.deepEqual(hata, []); console.log('Hepsi geçti.')
} catch (e) { console.error(e.message.slice(0, 900), hata); process.exitCode = 1 } finally { await t.close(); try { process.kill(-web.pid) } catch { /* kapandı */ } }
