/**
 * HU-12 con cámara simulada: Chrome recibe como "cámara trasera" un video con el QR
 * de una etiqueta real (ver e2e/preparar.ts) y el escáner debe decodificarlo.
 */
import { expect, test } from '@playwright/test';
import path from 'node:path';
import { CAPTURAS, CODIGO_EN_VIDEO } from './constantes';
import { asegurarActivos, ingresar, ingresarApi } from './utilidades';

test('E2E-09 [HU-12][HU-14][RNF-02] escanea la etiqueta con la cámara y abre la hoja de vida', async ({
  page,
}) => {
  await ingresarApi(page.request, 'tecnico1@altovalle.co');
  await asegurarActivos(page.request, 'ESC', 'ITA', 1); // garantiza que exista ALT-ESC-0001
  await page.request.post('/api/auth/logout');

  await ingresar(page, 'tecnico1@altovalle.co');
  await expect(page).toHaveURL(/\/campo$/);
  // RNF-02: desde el inicio, un toque en "Escanear" y apuntar.
  await page.getByRole('link', { name: 'Escanear' }).click();
  await expect(page.getByLabel('Vista de la cámara').locator('video')).toBeVisible({
    timeout: 40_000, // tras la suite completa el equipo está cargado; no se pulsa «Reintentar»
  });
  await page
    .screenshot({ path: path.join(CAPTURAS, 'escaner-celular.png') })
    .catch(() => undefined);
  await expect(page).toHaveURL(new RegExp(`/campo/activo/${CODIGO_EN_VIDEO}`), { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: CODIGO_EN_VIDEO })).toBeVisible();
});
