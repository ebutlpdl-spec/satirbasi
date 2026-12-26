import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import paket from './package.json' with { type: 'json' }
import { VitePWA } from 'vite-plugin-pwa'

// Uygulama GitHub Pages'te /satirbasi/ altında yayınlanır.
export default defineConfig({
  base: '/satirbasi/',
  define: { __SURUM__: JSON.stringify(paket.version) },
  plugins: [
    react(),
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
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
  test: { include: ['test/**/*.test.ts'] },
})
