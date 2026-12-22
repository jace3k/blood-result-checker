import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  // Relative paths, so the app can be hosted in any folder.
  base: './',
  worker: { format: 'es' },
  build: { target: 'es2023' },
  plugins: [
    // Browsers allow the camera only over HTTPS, except on localhost.
    ...(mode === 'phone' ? [basicSsl()] : []),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Skaner morfologii krwi',
        short_name: 'Morfologia',
        description: 'Odczytuje wydrukowaną morfologię krwi aparatem telefonu, na urządzeniu.',
        lang: 'pl',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f3f5f4',
        theme_color: '#f3f5f4',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything, including Tesseract's worker, cores and language file.
        globPatterns: ['**/*.{html,js,css,svg,png,gz,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
}));
