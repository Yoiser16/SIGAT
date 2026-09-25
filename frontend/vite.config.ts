import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // En Windows, vigilar los reportes de Playwright bloquea archivos (EBUSY).
    watch: { ignored: ['**/playwright-report/**', '**/test-results/**', '**/e2e/**'] },
    // Todo sale por el mismo origen: el navegador llama a /api y Vite lo reenvía al backend.
    proxy: {
      '/api': { target: process.env.SIGAT_API_URL ?? 'http://localhost:3000', changeOrigin: false },
    },
  },
  test: {
    environment: 'happy-dom',
    // En equipos con antivirus activo, cargar el entorno puede tardar ~45 s por proceso;
    // en paralelo se supera el límite de arranque de Vitest. Un archivo a la vez.
    fileParallelism: false,
    setupFiles: ['src/pruebas.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
