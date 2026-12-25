import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon-32x32.png', 'favicon-16x16.png', 'icons/icon-180.png'],
      manifest: {
        name: 'Plane of Inertia — 3D Earth Explorer',
        short_name: 'Plane of Inertia',
        description: 'Morphing Earth disk and globe explorer, flight simulator and racing game.',
        theme_color: '#070c18', background_color: '#070c18', display: 'standalone', start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,png,json,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          { urlPattern: /^https:\/\/api\.open-meteo\.com\//, handler: 'NetworkFirst', options: { cacheName: 'weather', expiration: { maxEntries: 60, maxAgeSeconds: 3600 } } },
          { urlPattern: /elevation-tiles-prod/, handler: 'CacheFirst', options: { cacheName: 'terrain', expiration: { maxEntries: 300, maxAgeSeconds: 2592000 } } },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 2500, target: 'es2022' },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
