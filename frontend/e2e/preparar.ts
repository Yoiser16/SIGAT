import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { CODIGO_EN_VIDEO, VIDEO_QR } from './constantes';

/**
 * Antes de las pruebas E2E:
 * 1. Base sigat_test limpia y con la semilla.
 * 2. Video MJPEG con el QR de una etiqueta real, que Chrome usa como cámara falsa (HU-12).
 */
export default async function preparar() {
  execSync('npm run db:reiniciar-pruebas', {
    cwd: path.join(process.cwd(), '..', 'backend'),
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL_TEST: process.env.SIGAT_E2E_DATABASE_URL,
      RUTA_STORAGE: process.env.SIGAT_E2E_STORAGE,
    },
  });

  // Fotograma: el QR (nivel Q, igual al de la etiqueta) sobre fondo blanco, en 640 × 480.
  const qr = await QRCode.toDataURL(`http://localhost:5174/a/${CODIGO_EN_VIDEO}`, {
    errorCorrectionLevel: 'Q',
    margin: 2,
    width: 300,
  });
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 640, height: 480 } });
  await pagina.setContent(
    `<body style="margin:0;background:#fff;display:grid;place-items:center;height:480px"><img src="${qr}" width="300" height="300"></body>`,
  );
  const fotograma = await pagina.screenshot({ type: 'jpeg', quality: 90 });
  await navegador.close();
  // Un archivo MJPEG es una secuencia de imágenes JPEG; Chrome la repite en bucle.
  writeFileSync(VIDEO_QR, Buffer.concat(Array.from({ length: 30 }, () => fotograma)));
}
