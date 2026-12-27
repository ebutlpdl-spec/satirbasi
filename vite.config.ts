import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import paket from './package.json' with { type: 'json' }
import { VitePWA } from 'vite-plugin-pwa'
import { readdirSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

// İlk kullanımda inen büyük parçalar node_modules'tan arac/ altına konur (depoya girmez).
const surum = (ad: string) => JSON.parse(readFileSync(`node_modules/${ad}/package.json`, 'utf8')).version as string
const PDFJS = surum('pdfjs-dist'), OCR = surum('tesseract.js')
const ARACLAR: Record<string, string> = {
  ...Object.fromEntries(['wasm', 'cmaps', 'standard_fonts', 'iccs'].flatMap((k) => readdirSync(`node_modules/pdfjs-dist/${k}`).filter((f) => !f.startsWith('quickjs')).map((f) => [`arac/pdf-${PDFJS}/${k}/${f}`, `node_modules/pdfjs-dist/${k}/${f}`]))),
  [`arac/ocr-${OCR}/worker.min.js`]: 'node_modules/tesseract.js/dist/worker.min.js',
  [`arac/ocr-${OCR}/tesseract-core-simd-lstm.wasm.js`]: 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  [`arac/ocr-${OCR}/tur.traineddata.gz`]: 'node_modules/@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz',
}
const araclar = (): Plugin => ({
  name: 'araclar',
  configureServer(s) {
    s.middlewares.use((i, c, sonra) => {
      const d = ARACLAR[decodeURIComponent((i.url ?? '').split('?')[0]).replace('/satirbasi/', '')]
      if (!d) return sonra()
      c.setHeader('Content-Type', d.endsWith('.js') ? 'text/javascript' : d.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream')
      c.end(readFileSync(d))
    })
  },
  generateBundle() { for (const [fileName, d] of Object.entries(ARACLAR)) this.emitFile({ type: 'asset', fileName, source: readFileSync(d) }) },
})

// Uygulama GitHub Pages'te /satirbasi/ altında yayınlanır.
export default defineConfig({
  base: '/satirbasi/',
  define: { __SURUM__: JSON.stringify(paket.version), __PDFJS__: JSON.stringify(PDFJS), __OCR__: JSON.stringify(OCR) },
  worker: { format: 'es' },
  plugins: [
    react(),
    araclar(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/satirbasi/',
        name: 'Satırbaşı',
        short_name: 'Satırbaşı',
        description: 'Kitap okuma takibi ve nefes egzersizi',
        lang: 'tr',
        start_url: '/satirbasi/',
        scope: '/satirbasi/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0A322D',
        theme_color: '#FAF5E9',
        icons: [
          { src: 'simge-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'simge-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'simge-maske-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2}'],
        importScripts: [`bildirim.js?v=${paket.version}`], // akşam bildirimi
        globIgnores: ['bildirim.js', 'acilis/**', 'arac/**', 'ses/kulak*', 'node_modules/**'], // büyükler sadece gerekince iner
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.startsWith('/satirbasi/arac/'), handler: 'CacheFirst', options: { cacheName: 'satirbasi-arac', expiration: { maxEntries: 80 } } }],
      },
    }),
  ],
  test: { include: ['test/**/*.test.ts'] },
})
