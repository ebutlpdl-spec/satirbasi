// Logodan uygulama simgelerini üretir: node araclar/simgeler.cjs
const fs = require('fs'), path = require('path'), { chromium } = require('playwright')
const kok = path.join(__dirname, '..'), svg = fs.readFileSync(kok + '/logo/satirbasi.svg', 'utf8')
;(async () => {
  const t = await chromium.launch()
  for (const [ad, b, olcek] of [['simge-192', 192, 1], ['simge-512', 512, 1], ['apple-touch-icon', 180, 1], ['simge-maske-512', 512, 0.9]]) {
    const s = await t.newPage({ viewport: { width: b, height: b } })
    // Maskeli simgede şekil biraz küçülür ki yuvarlak maskede kesilmesin.
    const i = svg.replace('<g clip-path', `<g transform="translate(256 256) scale(${olcek}) translate(-256 -256)"><g clip-path`).replace('</svg>', '</g></svg>')
      .replace(/width="512" height="512">/, `width="${b}" height="${b}">`)
    await s.setContent(`<body style="margin:0">${i}`)
    await s.screenshot({ path: `${kok}/public/${ad}.png` })
  }
  await t.close()
})()
