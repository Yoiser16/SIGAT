import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// HTTPS local para probar la cámara desde el celular (opción A del README):
// si existen frontend/certs/cert.pem y key.pem (generados con mkcert), Vite los usa.
const certificado = path.join(__dirname, 'certs', 'cert.pem');
const llave = path.join(__dirname, 'certs', 'key.pem');
const https =
  existsSync(certificado) && existsSync(llave)
    ? { cert: readFileSync(certificado), key: readFileSync(llave) }
    : undefined;

const proxy = {
  '/api': { target: process.env.SIGAT_API_URL ?? 'http://localhost:3000', changeOrigin: false },
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // HU-15: aplicación instalable en el celular (manifiesto, íconos y service worker).
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'SIGAT · Activos Altovalle',
        short_name: 'SIGAT',
        description:
          'Gestión de activos tecnológicos de Distribuciones Altovalle: escanee etiquetas QR y consulte la hoja de vida de cada equipo.',
        lang: 'es-CO',
        start_url: '/campo',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0f766e',
        background_color: '#fafaf9',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // La interfaz queda en caché para abrir rápido; los datos (/api) siempre van al servidor.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    port: 5173,
    https,
    // Túnel HTTPS con cloudflared (opción B del README).
    allowedHosts: ['.trycloudflare.com'],
    // En Windows, vigilar los reportes de Playwright bloquea archivos (EBUSY).
    watch: { ignored: ['**/playwright-report/**', '**/test-results/**', '**/e2e/**'] },
    // Todo sale por el mismo origen: el navegador llama a /api y Vite lo reenvía al backend.
    proxy,
  },
  preview: { proxy, https, allowedHosts: ['.trycloudflare.com'] },
  test: {
    environment: 'happy-dom',
    // En equipos con antivirus activo, cargar el entorno puede tardar ~45 s por proceso;
    // en paralelo se supera el límite de arranque de Vitest. Un archivo a la vez.
    fileParallelism: false,
    // Además, todos los archivos comparten un solo proceso: el entorno se carga una vez.
    isolate: false,
    setupFiles: ['src/pruebas.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
