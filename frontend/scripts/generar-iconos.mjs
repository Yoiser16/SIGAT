/**
 * Genera los íconos PNG de la PWA (HU-15) a partir del logotipo SVG, usando el
 * navegador de Playwright (no requiere programas de edición de imágenes).
 * Uso: node scripts/generar-iconos.mjs   (desde frontend/)
 */
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const svg = readFileSync(path.join('public', 'favicon.svg'), 'utf8');

const iconos = [
  { archivo: 'pwa-192.png', lado: 192, relleno: 0 },
  { archivo: 'pwa-512.png', lado: 512, relleno: 0 },
  // "maskable": el sistema puede recortarlo en círculo; se deja un margen seguro del 12 %.
  { archivo: 'pwa-maskable-512.png', lado: 512, relleno: 0.12, fondo: '#0f766e' },
  { archivo: 'apple-touch-icon.png', lado: 180, relleno: 0.08, fondo: '#0f766e' },
];

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
for (const i of iconos) {
  const interior = Math.round(i.lado * (1 - 2 * i.relleno));
  await pagina.setViewportSize({ width: i.lado, height: i.lado });
  await pagina.setContent(
    `<html><body style="margin:0;display:grid;place-items:center;width:${i.lado}px;height:${i.lado}px;background:${i.fondo ?? 'transparent'}">
       <div style="width:${interior}px;height:${interior}px">${svg.replace('<svg ', `<svg width="${interior}" height="${interior}" `)}</div>
     </body></html>`,
  );
  await pagina.screenshot({ path: path.join('public', i.archivo), omitBackground: !i.fondo });
  console.log(`✔ public/${i.archivo}`);
}
await navegador.close();
