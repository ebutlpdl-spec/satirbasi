// iPhone'da ana ekrandan açılınca görünen ilk resim (her ekran boyu için ayrı PNG gerekir).
// Çalıştırma: node araclar/acilis.mjs → public/acilis/*.png ve index.html'e eklenecek satırlar
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const EKRAN = [[375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [420, 912, 3], [440, 956, 3]]
const logo = 'data:image/svg+xml;base64,' + readFileSync('public/favicon.svg').toString('base64')
mkdirSync('public/acilis', { recursive: true })
const b = await chromium.launch(), satir = []
for (const [w, h, s] of EKRAN) for (const [ad, renk] of [['acik', '#faf5e9'], ['koyu', '#0f1a17']]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s })
  await p.setContent(`<body style="margin:0;height:100vh;background:${renk};display:flex;align-items:center;justify-content:center"><img src="${logo}" style="width:96px;height:96px;border-radius:22px"></body>`)
  const y = `acilis/${w}x${h}x${s}-${ad}.png`
  await p.screenshot({ path: 'public/' + y })
  await p.close()
  satir.push(`    <link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${s}) and (orientation: portrait)${ad === 'koyu' ? ' and (prefers-color-scheme: dark)' : ''}" href="/${y}" />`)
}
await b.close()
const i = readFileSync('index.html', 'utf8').replace(/( *<!-- açılış resimleri -->\n)[\s\S]*?( *<!-- \/açılış -->)/, (_, a, c) => a + satir.join('\n') + '\n' + c)
writeFileSync('index.html', i)
