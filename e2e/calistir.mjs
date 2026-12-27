// Uçtan uca tarayıcı testi: iki kullanıcı, iki cihaz. Çalıştırma: node e2e/calistir.mjs
import { execSync, spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')
const CIKTI = process.env.CIKTI ?? 'test-results'
mkdirSync(CIKTI, { recursive: true })
execSync('bash e2e/kur.sh', { stdio: 'inherit' })
const { sunucu, havuz, dosyalar } = await import('./sunucu.mjs')
await new Promise((r) => sunucu.listen(54999, r))
execSync('npx vite build --outDir /tmp/satirbasi-e2e --emptyOutDir', { stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'http://localhost:54999', VITE_SUPABASE_ANAHTAR: 'deneme' } })
const web = spawn('npx', ['vite', 'preview', '--outDir', '/tmp/satirbasi-e2e', '--port', '4999', '--strictPort'], { stdio: 'pipe', detached: true })
await new Promise((r) => web.stdout.on('data', (d) => /4999/.test(String(d)) && r()))
const ADRES = 'http://localhost:4999/satirbasi/', t = await chromium.launch()
const hatalar = []
async function cihaz(zaman, secenek = {}) {
  const { defaultBrowserType: _, ...ip } = devices['iPhone 13']
  const b = await t.newContext({ ...ip, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', reducedMotion: 'reduce', ...secenek })
  const s = await b.newPage()
  s.on('pageerror', (e) => hatalar.push(e.message)); s.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()))
  s.setDefaultTimeout(6000)
  await s.clock.install({ time: new Date(zaman) })
  await s.goto(ADRES)
  s.dokun = async (ad) => {
    await s.waitForTimeout(60)
    const p = s.locator('dialog[open]')
    await ((await p.count()) ? p : s).getByRole('button', { name: ad, ...(typeof ad === 'string' && (await p.count()) ? { exact: true } : {}) }).first().click()
  }
  s.gor = (m) => s.getByText(m).first().waitFor()
  s.cek = async (ad) => {
    await s.screenshot({ path: `${CIKTI}/${ad}.png` })
    const tasma = await s.evaluate(() => { const p = document.querySelector('.sayfa'); return p ? p.scrollWidth - p.clientWidth : 0 })
    if (tasma > 0) hatalar.push(`${ad}: yana taşma ${tasma}`)
  }
  return s
}
const adim = async (ad, f) => { try { await f(); console.log('✓', ad) } catch (e) { console.log('✗', ad); throw e } }
const kayit = async (s, ad, eposta) => {
  await s.dokun('Hesap oluştur'); await s.getByLabel('Adın').fill(ad); await s.getByLabel('E-posta').fill(eposta); await s.getByLabel('Şifre').fill('gizli-sifre-1')
  await s.dokun('Hesap oluştur'); await s.gor('Günlük hedef')
}
const kitapEkle = async (s, ad, yazar, sayfa, kaldi) => {
  await s.getByLabel('Kitabın adı').fill(ad); await s.getByLabel('Yazar').fill(yazar); await s.getByLabel('Sayfa sayısı').fill(String(sayfa))
  if (kaldi) await s.getByLabel('Kaldığın sayfa').fill(String(kaldi))
  await s.dokun('Kaydet'); await s.gor('Son okumalar')
}
const oku = async (s, dk, sayfa) => {
  await s.dokun(/Okumaya başla/); await s.gor('Okuyorsun')
  await s.clock.fastForward(dk * 60_000); await s.clock.runFor(1200)
  await s.dokun('Bitir'); await s.getByLabel('Kaldığın sayfa').fill(String(sayfa))
}
const FOTO = Buffer.from(await (async () => { const p = await t.newPage(); const d = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1800; c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#eadbb9'; g.fillRect(0, 0, 1800, 1200); g.fillStyle = '#554'; for (let i = 0; i < 14; i++) g.fillRect(120, 90 + i * 76, 1500 - (i % 4) * 90, 22); return c.toDataURL('image/png').split(',')[1] }); await p.close(); return d })(), 'base64')

let A, B, A2
try {
  const C = '2026-12-26T18:30:00Z' // Cumartesi 21.30
  await havuz.query('insert into public.saat values ($1)', ['2026-12-26T20:05:00Z'])
  A = await cihaz(C)
  await adim('giriş ekranı ve hatalı giriş', async () => {
    await A.gor('Bir nefes al'); await A.cek('01-giris')
    await A.getByLabel('E-posta').fill('yok@ornek.test'); await A.getByLabel('Şifre').fill('yanlis-sifre'); await A.dokun('Giriş yap')
    await A.gor('E-posta ya da şifre yanlış.'); hatalar.length = 0
  })
  await adim('kayıt', async () => { await kayit(A, 'Elif', 'elif@ornek.test'); await A.gor('Henüz kitap yok'); await A.cek('02-bos') })
  await adim('kitap ekleme', async () => {
    await A.dokun('Kitap ekle'); await A.dokun(/Elimdeki basılı/); await A.dokun('Kaydet'); await A.gor('Kitabın adını yaz.'); await A.cek('03-kitap-ekle')
    await kitapEkle(A, 'Kürk Mantolu Madonna', 'Sabahattin Ali', 160, 72)
  })
  await adim('okuma: hedefin altında', async () => {
    await oku(A, 12, 79); await A.cek('04-bitir')
    await A.getByLabel('Kaldığın sayfa').fill('50'); await A.gor(/küçük olamaz/)
    await A.getByLabel('Kaldığın sayfa').fill('900'); await A.gor('Bu kitap 160 sayfa.')
    await A.getByLabel('Kaldığın sayfa').fill('79'); await A.dokun(/^Kaydet$/); await A.gor('18 dakika kaldı')
  })
  await adim('sayaç: duraklat, kapat-aç, küçült', async () => {
    await A.dokun(/Okumaya başla/); await A.clock.fastForward(10 * 60_000); await A.dokun('Duraklat'); await A.clock.fastForward(60 * 60_000)
    await A.reload(); await A.gor('Duraklatıldı'); await A.gor(/10\.0\d/)
    await A.dokun('Sürdür'); await A.clock.fastForward(8 * 60_000); await A.clock.runFor(1000); await A.gor('hedefe ulaştın'); await A.cek('05-sayac')
    await A.dokun('Alıntı ekle'); await A.getByLabel('Cümle').fill('Deneme alıntısı: IŞIK ince bir çizgiydi.'); await A.getByLabel('Sayfa', { exact: true }).fill('81'); await A.dokun('Kaydet'); await A.gor('Okuyorsun')
    await A.dokun('Küçült'); await A.gor(/Okuyorsun · 18/); await A.dokun(/Okuyorsun/)
    await A.dokun('Bitir'); await A.getByLabel('Kaldığın sayfa').fill('91'); await A.gor('Günlük hedef tamam'); await A.gor('Seri 1 gün'); await A.dokun(/^Kaydet$/)
    await A.gor('Tamamlandı'); await A.gor('1 günlük seri'); await A.gor('GÜNÜN ALINTISI')
  })
  await adim('fotoğraflı alıntı, arama, yıldız', async () => {
    await A.dokun('Alıntılar'); await A.dokun('Alıntı ekle')
    await A.getByLabel('Sayfanın fotoğrafını ekle').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: FOTO })
    await A.getByAltText('Sayfanın fotoğrafı').waitFor(); await A.getByLabel('Notun').fill('Fotoğraflı not'); await A.dokun('Kaydet')
    await A.gor('Fotoğraflı not'); await A.waitForTimeout(300); await A.cek('06-alintilar')
    await A.getByPlaceholder('Alıntılarda ara').fill('ışık İNCE'); await A.gor(/Deneme alıntısı/); assert.equal(await A.getByText('Fotoğraflı not').count(), 0)
    await A.dokun('Yıldızla'); await A.getByPlaceholder('Alıntılarda ara').fill('')
  })
  await adim('kitap sayfası ve elle süre', async () => {
    await A.dokun('Kitaplık'); await A.cek('07-kitaplik'); await A.dokun(/Kürk Mantolu/); await A.gor('30 dk'); await A.cek('08-kitap')
    await A.dokun('Elle süre ekle'); await A.getByLabel('Kaç dakika okudun?').fill('40'); await A.getByLabel('Gün').fill('2026-12-25'); await A.dokun('Ekle')
    await A.gor('1 sa 10 dk'); await A.gor(/elle/)
  })
  await adim('senkron: kayıtlar ve fotoğraf sunucuda', async () => {
    await A.clock.runFor(3000); await A.waitForTimeout(500)
    const n = await havuz.query("select tablo, count(*)::int n from kayitlar group by 1"), m = Object.fromEntries(n.rows.map((x) => [x.tablo, x.n]))
    assert.equal(m.okumalar, 3); assert.equal(m.alintilar, 2); assert.equal(m.kitaplar, 1); assert.equal(dosyalar.size, 1)
    assert.ok([...dosyalar.values()][0].length < 300_000)
  })
  await adim('ikinci cihaz aynı kayıtları görür', async () => {
    A2 = await cihaz(C.replace('18:30', '20:00'), { colorScheme: 'dark' })
    await A2.getByLabel('E-posta').fill('elif@ornek.test'); await A2.getByLabel('Şifre').fill('gizli-sifre-1'); await A2.dokun('Giriş yap')
    await A2.gor('Kürk Mantolu Madonna'); await A2.gor('Tamamlandı'); await A2.waitForTimeout(300); await A2.cek('09-koyu-ana')
    await A2.dokun('Alıntılar'); await A2.waitForFunction(() => document.querySelector('.alinti-foto')?.naturalWidth > 100); await A2.cek('10-koyu-alinti')
    await A2.getByText('Fotoğraflı not').click(); await A2.dokun('Alıntıyı sil'); await A2.dokun('Sil'); await A2.gor('Alıntı silindi')
    await A2.clock.runFor(3000); await A2.waitForTimeout(400); assert.equal(dosyalar.size, 0)
  })
  await adim('hazır kitap: uygulamada okuma, süre, kaldığın yer ve ikinci cihaz', async () => {
    await A.goto(ADRES + '#/hazir'); await A.dokun(/^Kaşağı/); await A.gor('Eklendi'); await A.dokun(/^Kaşağı, kitaplığında/); await A.gor('Uygulamada oku'); await A.dokun('Uygulamada oku')
    await A.gor(/Ahırın avlusunda/); await A.waitForTimeout(400); await A.cek('10a-okuma')
    await A.locator('.okur-kay').evaluate((e) => e.scrollBy(0, e.scrollHeight / 2)); await A.waitForTimeout(200); await A.clock.runFor(130_000); await A.waitForTimeout(200); await A.cek('10b-okuma')
    const yer = await A.evaluate(() => { const e = document.querySelector('.okur-kay'), u = e.scrollTop + parseFloat(getComputedStyle(e).paddingTop) + 6; return [...e.querySelectorAll('[data-p]')].find((x) => x.offsetTop + x.offsetHeight > u).dataset.p })
    await A.dokun('Geri'); await A.gor('Son okumalar'); await A.clock.runFor(3000); await A.waitForTimeout(500)
    const { rows: [o] } = await havuz.query("select veri from kayitlar where tablo = 'okumalar' and (veri->>'sure')::int between 125 and 135"); assert.equal(o?.veri.olculdu, true)
    const { rows: [k] } = await havuz.query("select veri from kayitlar where tablo = 'kitaplar' and veri->>'dosya' = 'hazir'"); assert.equal(String(k.veri.konum.p), yer); assert.ok(k.veri.suanki > 1)
    await A2.goto(ADRES); await A2.clock.runFor(3000); await A2.dokun('Kitaplık'); await A2.gor('Kaşağı'); await A2.dokun(/^Kaşağı/); await A2.dokun('Uygulamada oku')
    await A2.locator(`[data-p="${yer}"]`).waitFor(); await A2.waitForTimeout(500); await A2.cek('10c-koyu-okuma')
    assert.ok(await A2.evaluate((p) => { const e = document.querySelector('.okur-kay'), x = e.querySelector(`[data-p="${p}"]`), y = x.getBoundingClientRect().top; return y > -5 && y < 300 }, yer), 'ikinci cihaz kalınan yerden açılmalı')
    await A2.dokun('Geri'); await A2.gor('Son okumalar')
    // sonraki adımlar tek kitapla sürsün
    await A.goto(ADRES + '#/kitap/' + (await havuz.query("select id from kayitlar where veri->>'dosya' = 'hazir'")).rows[0].id + '/duzenle'); await A.dokun('Kitabı sil'); await A.dokun('Sil'); await A.gor('Kitap silindi'); await A.clock.runFor(3000); await A.waitForTimeout(300)
    assert.equal(await A.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('satirbasi'); q.onsuccess = () => r(q.result) }); return new Promise((r) => { const q = d.transaction('dosyalar').objectStore('dosyalar').count(); q.onsuccess = () => r(q.result) }) }), 0)
  })
  await adim('oda kurma ve davet', async () => {
    await A.goto(ADRES); await A.dokun(/Arkadaşlarınla oku/); await A.cek('11-oda-katil'); await A.dokun('Oda kur'); await A.gor('Okuma odası davet kodu'); await A.cek('12-davet')
  })
  const kod = (await havuz.query('select kod from odalar')).rows[0].kod
  await adim('hesapsız başlayıp hesap açınca kayıtlar taşınır', async () => {
    B = await cihaz(C)
    await B.dokun('Hesapsız devam et'); await B.dokun('Kitap ekle'); await B.dokun(/Elimdeki basılı/); await kitapEkle(B, 'Kaşağı', 'Ömer Seyfettin', 120)
    await B.goto(ADRES); await B.dokun(/Arkadaşlarınla oku/); await kayit(B, 'Mert', 'mert@ornek.test'); await B.gor('Kaşağı')
  })
  await adim('odaya katılma ve canlı okuma', async () => {
    await B.dokun(/Arkadaşlarınla oku/); await B.getByLabel('Davet kodu').fill('zzzzzz'); await B.dokun('Odaya katıl'); await B.gor('Bu kodla bir oda bulunamadı.')
    await B.getByLabel('Davet kodu').fill(kod.toLowerCase()); await B.dokun('Odaya katıl'); await B.gor('2 kişi'); await B.gor(/1 \/ 2 kişi/); await B.cek('13-oda')
    await B.clock.setSystemTime(new Date('2026-12-26T20:00:00Z')); await B.dokun('Geri'); await B.dokun(/Okumaya başla/); await B.clock.runFor(3000); await B.waitForTimeout(400)
    await A.goto(ADRES + '#/oda'); await A.gor(/Kaşağı okuyor/); await A.cek('14-oda-canli')
    await A.getByRole('button', { name: /Mert/ }).click(); await A.gor('Şu an okuyor'); await A.cek('15-uye')
    await A.dokun('Geri'); await A.dokun('Bu hafta'); await A.gor(/Birlikte/); await A.cek('16-oda-hafta')
  })
  await adim('odada gizleme', async () => {
    await B.goto(ADRES + '#/ayarlar/oda'); await B.getByRole('switch', { name: 'Okuduğun kitap' }).click(); await B.getByRole('switch', { name: 'Şu an okuyor' }).click(); await B.cek('17-gorunenler')
    await B.clock.runFor(3000); await B.waitForTimeout(400)
    await A.goto(ADRES); await A.gor(/HEDEFE ULAŞTI/); await A.waitForTimeout(300); await A.cek('18-ana'); await A.goto(ADRES + '#/oda'); await A.dokun('Bugün'); await A.waitForTimeout(300)
    assert.equal(await A.getByText('Kaşağı').count(), 0)
  })
  await adim('nefes: kutu, tam süre', async () => {
    await A.goto(ADRES + '#/nefes'); await A.gor('4-7-8'); await A.cek('19-nefes'); await A.dokun(/Kutu nefesi/); await A.gor('Hazırlan')
    await A.clock.runFor(6000); await A.gor('Nefes al'); await A.cek('20-egzersiz'); await A.clock.runFor(2500); await A.gor('Tut')
    await A.clock.runFor(62_000); await A.gor('Egzersiz bitti'); await A.gor('1 dk 4 sn'); await A.gor('Bugünkü hedefine 2 dakika kaldı'); await A.cek('21-egzersiz-bitti'); await A.dokun('Tamam')
  })
  await adim('egzersiz: elle süre ve günlük hedef', async () => {
    await A.gor('2 dakika kaldı'); await A.dokun('Elle'); await A.getByLabel('Kaç dakika?').fill('75'); await A.waitForTimeout(300); await A.cek('21a-sure'); assert.equal(await A.getByLabel('Kaç dakika?').inputValue(), '60')
    await A.getByLabel('Kaç dakika?').fill('10'); await A.dokun('Kaydet'); await A.getByRole('button', { name: '10 dk', pressed: true }).waitFor()
    await A.dokun(/Günlük egzersiz/); await A.gor('Seri dondurma'); await A.waitForTimeout(300); await A.cek('21b-gunluk'); await A.dokun('Hedefi azalt'); await A.dokun('Hedefi azalt'); await A.gor('1 dk'); await A.dokun('Tamam')
    await A.gor('Tamamlandı'); await A.gor('1 günlük seri'); await A.waitForTimeout(300); await A.cek('21c-nefes'); await A.dokun(/^1 dk$/); await A.getByRole('button', { name: 'Elle' }).waitFor()
  })
  await adim('seri dondurma: kendiliğinden olmaz, düğmeyle olur', async () => {
    const D = await cihaz('2026-12-23T10:00:00Z'); await D.dokun('Hesapsız devam et'); await D.gor('Henüz kitap yok')
    const nefes = async () => { await D.goto(ADRES + '#/nefes'); await D.dokun(/Uzun veriş/); await D.gor('Hazırlan'); await D.clock.runFor(64_000); await D.gor('Egzersiz bitti'); await D.dokun('Tamam') }
    await D.goto(ADRES + '#/nefes'); await D.dokun(/Günlük egzersiz/); await D.dokun('Hedefi azalt'); await D.dokun('Hedefi azalt'); await D.dokun('Tamam')
    await nefes(); await D.clock.setSystemTime(new Date('2026-12-24T10:00:00Z')); await D.reload(); await nefes(); await D.gor('2 günlük seri')
    await D.clock.setSystemTime(new Date('2026-12-26T10:00:00Z')); await D.reload(); await D.gor('Serini dondurabilirsin'); await D.waitForTimeout(300); await D.cek('21d-dondur-oneri')
    await D.dokun(/Günlük egzersiz/); await D.gor(/Dün hedefin eksik kaldı/); await D.gor('Bu ay 2 hakkın kaldı.'); await D.waitForTimeout(300); await D.cek('21e-dondur')
    await D.dokun('Seriyi dondur'); await D.gor('Bu ay 1 hakkın kaldı.'); await D.dokun('Tamam'); await D.gor('2 günlük seri'); await D.context().close()
  })
  await adim('egzersiz odada: kişi açınca görünür', async () => {
    await B.goto(ADRES); await B.goto(ADRES + '#/oda'); await B.dokun('Bugün'); await B.getByRole('button', { name: /Elif/ }).click(); await B.gor('seri'); assert.equal(await B.getByText('Nefes egzersizi').count(), 0)
    await A.goto(ADRES + '#/ayarlar/oda'); assert.equal(await A.getByRole('switch', { name: 'Nefes egzersizin' }).getAttribute('aria-checked'), 'false'); await A.getByRole('switch', { name: 'Nefes egzersizin' }).click(); await A.waitForTimeout(200)
    for (let i = 0; i < 20 && !(await havuz.query("select 1 from kayitlar where veri->'goster_nefes' = 'true'")).rowCount; i++) { await A.clock.runFor(1000); await A.waitForTimeout(200) }
    await B.goto(ADRES); await B.goto(ADRES + '#/oda'); await B.getByLabel('Nefes egzersizi 1 dakika').waitFor(); await B.cek('21f-oda-nefes'); await B.getByRole('button', { name: /Elif/ }).click(); await B.gor('1 / 1 dk · 1 gün seri'); await B.cek('21g-uye-nefes')
    await A.goto(ADRES + '#/nefes')
  })
  await adim('birden fazla oda', async () => {
    await B.goto(ADRES + '#/oda'); await B.dokun(/odalarım/); await B.dokun('Oda kur ya da katıl'); await B.getByLabel('Odanın adı').fill('Kuzenlerle okuma'); await B.dokun('Oda kur'); await B.gor('Kuzenlerle okuma davet kodu')
    await B.dokun('Kapat'); await B.gor('1 kişi'); await B.dokun(/odalarım/); await B.gor('Odaların'); await B.waitForTimeout(400); await B.cek('21h-odalar'); await B.dokun(/^Okuma odası/); await B.gor('2 kişi')
    await B.goto(ADRES); await B.gor(/OKUMA ODASI · /); await B.waitForTimeout(300); await B.cek('21i-ana-oda'); await B.dokun(/OKUMA ODASI/); await B.dokun(/odalarım/); await B.dokun(/^Kuzenlerle/); await B.gor('1 kişi')
    await B.dokun('Odadan ayrıl'); await B.dokun('Ayrıl'); await B.gor('2 kişi'); assert.equal((await havuz.query('select 1 from odalar')).rowCount, 1)
  })
  await adim('pazar günü nefesten sonra 1-10 sorusu', async () => {
    await A.clock.setSystemTime(new Date('2026-12-27T17:00:00Z')); await A.dokun(/Uzun veriş/); await A.gor('Hazırlan'); await A.clock.runFor(14_500); await A.dokun('Bitir')
    await A.gor('Bu hafta nasıldın?'); await A.getByRole('button', { name: '7', exact: true }).click(); await A.cek('22-pazar'); await A.dokun('Kaydet')
    await A.gor('4-7-8'); await A.dokun('İstatistik'); await A.gor('27 Ara'); await A.cek('23-istatistik')
  })
  await adim('kitap bitirme ve kart', async () => {
    await A.dokun('Ana sayfa'); await oku(A, 31, 160); await A.dokun('Kaydet, kitap bitti'); await A.gor('Kitap bitti'); await A.dokun('4 yıldız')
    await A.getByLabel('Karttaki alıntı').selectOption({ index: 1 }); await A.waitForTimeout(700); await A.cek('24-kart')
    const [d] = await Promise.all([A.waitForEvent('download'), A.dokun('Resim olarak paylaş')]); await d.saveAs(CIKTI + '/25-kart-resmi.png')
    await A.dokun('Kapat'); await A.gor('Günlük hedef')
  })
  await adim('pazartesi: cevapsız pazar bir kez sorulur', async () => {
    const D = await cihaz('2026-12-26T10:00:00Z'); await D.dokun('Hesapsız devam et'); await D.gor('Henüz kitap yok')
    await D.clock.setSystemTime(new Date('2026-12-28T10:00:00Z')); await D.reload(); await D.gor('Günlük hedef'); await D.clock.runFor(2000); await D.gor('O hafta nasıldın?'); await D.dokun('Şimdi değil')
    await D.gor('Günlük hedef'); await D.reload(); await D.clock.runFor(2000); await D.gor('Günlük hedef'); assert.equal(await D.getByText('O hafta nasıldın?').count(), 0)
    await D.context().close()
  })
  await adim('ayarlar, yedek al ve geri yükle', async () => {
    await A.goto(ADRES + '#/ayarlar'); await A.gor(/Son eşitleme/); await A.cek('26-ayarlar'); await A.dokun('Hedefi artır'); await A.gor('35 dk')
    await A.dokun('Yedek al'); const [d] = await Promise.all([A.waitForEvent('download'), A.dokun('Kaydet ya da paylaş')]); await d.saveAs(CIKTI + '/yedek.json')
    const D = await cihaz(C); await D.dokun('Hesapsız devam et'); await D.dokun('Ayarlar'); await D.getByLabel('Yedekten geri yükle').setInputFiles(CIKTI + '/yedek.json'); await D.gor(/kayıt geri yüklendi/)
    await D.goto(ADRES); await D.dokun('Kitaplık'); await D.dokun('Bitti'); await D.gor('Kürk Mantolu Madonna'); await D.context().close()
  })
  await adim('internetsiz kayıt, bağlanınca eşitleme', async () => {
    await A.goto(ADRES); await A.dokun('Kitaplık'); await A.context().setOffline(true); await A.dokun('Kitap ekle'); await A.dokun(/Elimdeki basılı/); await kitapEkle(A, 'İnternetsiz Kitap', '', 200)
    await A.clock.runFor(3000); assert.equal((await havuz.query("select 1 from kayitlar where veri->>'ad' = 'İnternetsiz Kitap'")).rowCount, 0)
    await A.context().setOffline(false); await A.waitForTimeout(700); assert.equal((await havuz.query("select 1 from kayitlar where veri->>'ad' = 'İnternetsiz Kitap'")).rowCount, 1)
  })
  await adim('üye çıkarma, hesap silme, çıkış', async () => {
    await A.goto(ADRES + '#/oda'); await A.getByRole('button', { name: /Mert/ }).click(); await A.dokun('Odadan çıkar'); await A.dokun('Çıkar'); await A.gor('1 kişi')
    assert.notEqual((await havuz.query('select kod from odalar')).rows[0].kod, kod)
    await B.goto(ADRES + '#/ayarlar'); await B.dokun('Hesabımı sil'); await B.dokun('Devam et'); await B.locator('dialog').getByRole('button', { name: 'Hesabımı sil' }).click(); await B.gor('Bir nefes al')
    assert.equal((await havuz.query("select 1 from auth.users where email = 'mert@ornek.test'")).rowCount, 0)
    await A.goto(ADRES + '#/ayarlar'); await A.dokun('Çıkış yap'); await A.locator('dialog').getByRole('button', { name: 'Çıkış yap' }).click(); await A.gor('Bir nefes al')
    assert.equal(await A.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('satirbasi'); q.onsuccess = () => r(q.result) }); return new Promise((r) => { const q = d.transaction('kitaplar').objectStore('kitaplar').count(); q.onsuccess = () => r(q.result) }) }), 0)
  })
  const gercek = hatalar.filter((h) => !/ERR_INTERNET_DISCONNECTED|WebSocket/.test(h))
  assert.deepEqual(gercek, [], 'tarayıcı hatası olmamalı')
  console.log('Hepsi geçti.')
} catch (e) {
  console.error(e.message.slice(0, 1500)); console.error('tarayıcı hataları:', hatalar)
  for (const [i, s] of [A, B, A2].entries()) await s?.screenshot({ path: `${CIKTI}/hata-${i}.png` }).catch(() => {})
  process.exitCode = 1
} finally {
  await t.close(); process.kill(-web.pid); sunucu.closeAllConnections(); sunucu.close(); await havuz.end()
}
