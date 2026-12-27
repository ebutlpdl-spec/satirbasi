// Mikrofon sorunlu olduğunda kayıt kendini kurtarıyor mu? Çalıştırma: node e2e/mikrofon.mjs
// iPhone'da ses motoru "çalışıyor" deyip hiç ses vermeyebiliyor; burada bu durumlar taklit edilir.
import { execSync, spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { bozMikrofon } from './boz.mjs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')
const CIKTI = process.env.CIKTI ?? 'test-results', D = process.env.DERLEME ?? '/tmp/satirbasi-e2e-4', KAPI = process.env.KAPI ?? '4996'
mkdirSync(CIKTI, { recursive: true })
if (!process.env.DERLEME || !existsSync(D)) execSync(`npx vite build --outDir ${D} --emptyOutDir`, { stdio: 'pipe' })
const web = spawn('npx', ['vite', 'preview', '--outDir', D, '--port', KAPI, '--strictPort'], { stdio: 'pipe', detached: true })
await new Promise((r) => web.stdout.on('data', (d) => String(d).includes(KAPI) && r()))
const A = `http://localhost:${KAPI}/satirbasi/`, { defaultBrowserType: _, ...ip } = devices['iPhone 13']
const t = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
async function dene(ad, boz, { sure = 3, yol, bek, sonra }) {
  const b = await t.newContext({ ...ip, locale: 'tr-TR', reducedMotion: 'reduce' }), s = await b.newPage(), hata = []
  s.setDefaultTimeout(25000); s.on('pageerror', (e) => hata.push(e.message))
  await s.addInitScript(bozMikrofon, boz)
  const dokun = (n) => s.getByRole('button', { name: n, exact: true }).first().click(), sn = () => s.locator('.sesli-saat').innerText()
  try {
    await s.goto(A); await dokun('Hesapsız devam et'); await s.getByText('Günlük hedef').waitFor()
    await s.evaluate(() => localStorage.setItem('satirbasi-sesli', '1')); await s.goto(A + '#/ayarlar'); await s.getByRole('button', { name: /^Ses paketi/ }).click(); await dokun('İndir'); await s.getByText(/İndirildi/).waitFor()
    await s.goto(A + '#/sesli/deneme'); const z = Date.now(); await dokun('Başla'); await s.getByText('Mikrofon açılıyor').waitFor()
    if (bek) { await s.getByText(bek).waitFor(); await s.waitForTimeout(150); await s.screenshot({ path: `${CIKTI}/mik-${boz}.png` }); console.log('✓', ad); return }
    await s.getByRole('button', { name: 'Bitir' }).waitFor(); const acilma = Date.now() - z
    await s.waitForTimeout(sure * 1000); await s.screenshot({ path: `${CIKTI}/mik-${boz}.png` })
    if (sonra) await sonra(s, sn, dokun)
    assert.notEqual(await sn(), '0.00', 'süre işlemeli'); const hatirla = await s.evaluate(() => localStorage.getItem('satirbasi-mikrofon'))
    await dokun('Bitir'); await s.getByText('Sonuç çıkmadı').waitFor(); const a = await s.locator('.ayrinti').innerText(); await s.screenshot({ path: `${CIKTI}/mik-${boz}-son.png` })
    assert.match(a, yol); assert.match(a, /en yüksek ses -?\d+ dB|en yüksek ses −?\d+ dB/); assert.deepEqual(hata, [])
    console.log('✓', ad.padEnd(44), (acilma / 1000).toFixed(1) + ' sn’de açıldı ·', a, '·', hatirla)
  } catch (e) { console.log('✗', ad, e.message.slice(0, 300), hata); await s.screenshot({ path: `${CIKTI}/mik-hata-${boz}.png` }); process.exitCode = 1 } finally { await b.close() }
}
const duraklat = async (s, sn, dokun) => { await dokun('Duraklat'); const once = await sn(); await s.waitForTimeout(1200); assert.equal(await sn(), once); await dokun('Sürdür'); await s.getByRole('button', { name: 'Duraklat' }).waitFor(); await s.waitForTimeout(2200); assert.notEqual(await sn(), once, 'sürdürünce süre işlemeli') }
const hepsi = [
  () => dene('sağlam mikrofon, duraklat ve sürdür', 'yok', { yol: /canlı 1/, sonra: duraklat }),
  () => dene('ilk ses motoru donuk', 'ilk', { yol: /canlı 3/ }),
  () => dene('ses motorları hiç çalışmıyor, duraklat ve sürdür', 'motor', { yol: /kaydedici 5/, sonra: duraklat }),
  () => dene('okurken ses kesiliyor', 'ortada', { sure: 9, yol: /canlı 3/ }),
  () => dene('ses bomboş geliyor', 'sifir', { sure: 5, yol: /kaydedici 5/, sonra: async (s) => { await s.getByText('Mikrofon yeniden açılıyor').waitFor(); await s.getByRole('button', { name: 'Bitir' }).waitFor(); await s.waitForTimeout(2000) } }),
  () => dene('hiçbir yol çalışmıyor', 'hepsi', { bek: 'Kayıt başlamadı' }),
]
await Promise.all([0, 1].map(async (k) => { for (let i = k; i < hepsi.length; i += 2) await hepsi[i]() }))
await t.close(); try { process.kill(-web.pid) } catch { /* kapandı */ }
if (!process.exitCode) console.log('Hepsi geçti.')
