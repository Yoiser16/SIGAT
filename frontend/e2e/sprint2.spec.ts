/**
 * Flujos extremo a extremo del Sprint 2: etiquetas, código digitado, hoja de vida,
 * PWA, rendimiento (RNF-03) y verificación de inventario.
 */
import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CAPTURAS } from './constantes';
import { asegurarActivos, ingresar, ingresarApi, referencias } from './utilidades';

// Los contextos de celular se cierran siempre, aunque la prueba falle, para que un
// escáner que quedó abierto no interfiera con la prueba siguiente.
const contextos: BrowserContext[] = [];
async function contextoCelular(browser: Browser) {
  const c = await browser.newContext({
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:5174',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  });
  contextos.push(c);
  return c;
}
test.afterEach(async () => {
  await Promise.all(contextos.splice(0).map((c) => c.close().catch(() => undefined)));
});

test('E2E-05 [HU-11] imprime etiquetas QR de un lote y de un activo desde la hoja de vida', async ({
  page,
}) => {
  await ingresar(page, 'tecnico1@altovalle.co');
  const codigos = await asegurarActivos(page.request, 'TAB', 'ITA', 3);

  await page.goto('/admin/activos?q=ALT-TAB');
  await page.getByLabel(`Seleccionar ${codigos[0]}`).check();
  await page.getByLabel(`Seleccionar ${codigos[1]}`).check();
  const [lote] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Imprimir seleccionados (2)' }).click(),
  ]);
  expect(lote.suggestedFilename()).toBe('etiquetas-2.pdf');
  const rutaLote = await lote.path();
  expect(readFileSync(rutaLote).subarray(0, 5).toString()).toBe('%PDF-');

  // Hoja completa (30 etiquetas) para el informe.
  const [hoja] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Imprimir todo el resultado/ }).click(),
  ]);
  mkdirSync(CAPTURAS, { recursive: true });
  copyFileSync(await hoja.path(), path.join(CAPTURAS, 'hoja-etiquetas-qr.pdf'));
  await page.screenshot({ path: path.join(CAPTURAS, 'listado-activos-etiquetas.png') });

  await page.getByRole('link', { name: codigos[0] }).click();
  await expect(page.getByRole('heading', { name: codigos[0] })).toBeVisible();
  const [una] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Imprimir etiqueta' }).click(),
  ]);
  expect(una.suggestedFilename()).toBe(`etiqueta-${codigos[0]}.pdf`);
  await expect(page.getByRole('heading', { name: 'Línea de tiempo' })).toBeVisible();
  await page.screenshot({
    path: path.join(CAPTURAS, 'hoja-de-vida-escritorio.png'),
    fullPage: true,
  });
});

test('E2E-06 [HU-14] la URL de la etiqueta pide iniciar sesión y luego abre la hoja de vida', async ({
  page,
}) => {
  // Datos propios: no depende de que otra prueba haya importado el inventario.
  await ingresarApi(page.request, 'tecnico1@altovalle.co');
  const [codigo] = await asegurarActivos(page.request, 'ESC', 'ITA', 1);
  await page.request.post('/api/auth/logout');
  await page.context().clearCookies();

  await page.goto(`/a/${codigo}`);
  await expect(page).toHaveURL(new RegExp(`/login\\?volver=%2Fa%2F${codigo}`));
  await expect(page.getByText(codigo)).toHaveCount(0); // ningún dato sin autenticación
  await page.getByLabel('Correo').fill('contabilidad@altovalle.co');
  await page.getByLabel('Contraseña').fill('Altovalle2026*');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/activos/${codigo}`), { timeout: 45_000 });
  await expect(page.getByRole('heading', { name: codigo })).toBeVisible();
  // CONSULTA ve la hoja de vida pero sin acciones.
  await expect(page.getByRole('button', { name: 'Imprimir etiqueta' })).toHaveCount(0);
});

test('E2E-07 [HU-13][HU-14][HU-15][RNF-02][RNF-03] celular: inicio de campo, código digitado y hoja de vida en menos de 2 s', async ({
  browser,
}) => {
  test.setTimeout(300_000); // la red y el procesador limitados hacen lenta esta prueba
  const contexto = await contextoCelular(browser);
  const page = await contexto.newPage();
  const codigos = await (async () => {
    await ingresarApi(page.request, 'tecnico1@altovalle.co');
    return asegurarActivos(page.request, 'ESC', 'ITA', 21);
  })();

  // En el celular, el inicio de sesión lleva al inicio de campo.
  await page.request.post('/api/auth/logout');
  await ingresar(page, 'tecnico1@altovalle.co');
  await expect(page).toHaveURL(/\/campo$/);
  const escanear = page.getByRole('link', { name: 'Escanear' });
  await expect(escanear).toBeVisible();
  const caja = (await escanear.boundingBox())!;
  expect(caja.height).toBeGreaterThanOrEqual(44); // RNF-02: botón grande
  await page.screenshot({ path: path.join(CAPTURAS, 'campo-inicio-celular.png') });

  // RNF-02: Inicio → Escanear (1 toque) → la cámara se abre sola.
  await escanear.click();
  await expect(page).toHaveURL(/\/campo\/escanear/);

  // HU-13: código digitado en forma abreviada.
  await page.getByLabel(/Digite el código/).fill('esc-1');
  await page.getByRole('button', { name: 'Ver', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'ALT-ESC-0001' })).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'hoja-de-vida-celular.png'), fullPage: true });

  // HU-15: la aplicación es instalable (manifiesto e íconos) y registra el service worker.
  const manifiesto = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifiesto).toMatchObject({
    short_name: 'SIGAT',
    start_url: '/campo',
    display: 'standalone',
    lang: 'es-CO',
  });
  expect(manifiesto.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );
  expect(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active)).toBe(
    true,
  );

  // RNF-03: la hoja de vida debe mostrarse en menos de 2 s tras el escaneo con red 4G.
  // Método: perfil "Fast 4G" de Chrome DevTools. Se mide el flujo real de campo: en el
  // escáner se envía el código (igual que al leer el QR) y se cronometra con el reloj de
  // la propia página, desde el envío hasta que el título de la hoja de vida está en
  // pantalla (el reloj de Playwright suma su propia demora). Luego "Escanear otro".
  const cdp = await contexto.newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 165, // 60 ms × 2,75 (perfil "Fast 4G" de Chrome DevTools)
    downloadThroughput: ((9000 * 1000) / 8) * 0.9,
    uploadThroughput: ((1500 * 1000) / 8) * 0.9,
  });

  async function medirLecturas(lista: string[]) {
    const tiempos: number[] = [];
    for (const codigo of lista) {
      await page.getByRole('link', { name: 'Escanear otro' }).click();
      await page.getByLabel(/Digite el código/).fill(codigo);
      await page.evaluate((c) => {
        const w = window as unknown as { __medicion: Promise<number> };
        w.__medicion = new Promise((resolver) => {
          document.addEventListener(
            'submit',
            () => {
              const inicio = performance.now();
              const observador = new MutationObserver(() => {
                if ([...document.querySelectorAll('h1')].some((h) => h.textContent === c)) {
                  observador.disconnect();
                  requestAnimationFrame(() => resolver(Math.round(performance.now() - inicio)));
                }
              });
              observador.observe(document.body, {
                childList: true,
                subtree: true,
                characterData: true,
              });
            },
            { once: true, capture: true },
          );
        });
      }, codigo);
      await page.getByRole('button', { name: 'Ver', exact: true }).click();
      await expect(page.getByRole('heading', { name: codigo })).toBeVisible({ timeout: 15_000 });
      tiempos.push(
        await page.evaluate(
          () => (window as unknown as { __medicion: Promise<number> }).__medicion,
        ),
      );
    }
    const ordenados = [...tiempos].sort((a, b) => a - b);
    return {
      tiemposMs: tiempos,
      mediana: ordenados[Math.floor(ordenados.length / 2)],
      maximo: ordenados[ordenados.length - 1],
      promedio: Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length),
    };
  }

  // 1) Criterio de la especificación: red Fast 4G.
  const red4g = await medirLecturas(codigos.slice(1, 11));

  // 2) Prueba de esfuerzo (solo se registra): además, procesador 4× más lento (celular de gama media).
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Otros 10 activos, para que la caché de la primera medición no favorezca a esta.
  const esfuerzo = await medirLecturas(codigos.slice(11, 21));

  // 3) Apertura en frío desde la cámara nativa del celular (/a/{codigo}), con red 4G y CPU 4×:
  //    incluye descargar la aplicación si no está instalada ni en caché.
  const inicioFrio = Date.now();
  await page.goto(`/a/${codigos[0]}`);
  await expect(page.getByRole('heading', { name: codigos[0] })).toBeVisible({ timeout: 30_000 });
  const frio = Date.now() - inicioFrio;

  const medicion = {
    fecha: new Date().toISOString(),
    dispositivo: 'Pixel 7 emulado (Chromium), compilación de producción (vite build + preview)',
    red4g: {
      perfil: 'Fast 4G: latencia 165 ms, 8,1 Mbps de bajada, 1,35 Mbps de subida',
      ...red4g,
    },
    red4gYCpu4x: { perfil: 'Fast 4G + procesador 4× más lento', ...esfuerzo },
    aperturaEnFrioDesdeUrlMs: frio,
  };
  mkdirSync('test-results', { recursive: true });
  writeFileSync(
    path.join('test-results', 'rnf03-medicion.json'),
    JSON.stringify(medicion, null, 2),
  );
  test.info().annotations.push({ type: 'RNF-03', description: JSON.stringify(medicion) });
  expect(red4g.maximo).toBeLessThan(2000);
  await contexto.close();
});

async function leerPorApi(page: Page, sesionId: string, texto: string) {
  const r = await page.request.post(`/api/verificaciones/${sesionId}/lecturas`, {
    data: { texto },
  });
  expect(r.ok()).toBe(true);
  return r.json();
}

test('E2E-08 [HU-16][HU-17] sesión de verificación completa: lecturas, diferencia, sin etiqueta, cierre e índice correcto', async ({
  page,
  browser,
}) => {
  // 1) El técnico 1 abre la sesión en el escritorio para Envigado, con el técnico 2.
  await ingresar(page, 'tecnico1@altovalle.co');
  await asegurarActivos(page.request, 'TAB', 'ENV', 6); // garantiza activos en Envigado
  const deItagui = (await asegurarActivos(page.request, 'ESC', 'ITA', 1))[0];
  const sedeEnv = (await referencias(page.request)).sedes.find((s) => s.codigo === 'ENV')!;
  const abiertas = await (
    await page.request.get('/api/verificaciones', {
      params: { sedeId: sedeEnv.id, estado: 'ABIERTA' },
    })
  ).json();
  for (const s of abiertas) await page.request.post(`/api/verificaciones/${s.id}/cerrar`);

  await page.goto('/admin/verificaciones');
  await page.getByRole('button', { name: 'Nueva verificación' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nueva verificación' });
  await dialogo.getByLabel('Sede').selectOption({ label: 'Envigado' });
  await dialogo
    .getByLabel(/Técnico de soporte/)
    .first()
    .check();
  await dialogo.getByRole('button', { name: 'Abrir sesión' }).click();
  await expect(page).toHaveURL(/\/admin\/verificaciones\/[0-9a-f-]{36}/);
  const sesionId = page.url().split('/').pop()!;
  const esperados = Number(
    await page
      .locator('.tarjeta', { hasText: 'Esperados' })
      .first()
      .locator('div')
      .first()
      .textContent(),
  );
  expect(esperados).toBeGreaterThanOrEqual(6);

  // 2) Lecturas simuladas: todos los esperados menos 3 (se registran por la API, como las haría la cámara).
  const lista = await (await page.request.get(`/api/verificaciones/${sesionId}`)).json();
  const codigosEsperados: string[] = lista.conciliacion.faltantes.map(
    (a: { codigo: string }) => a.codigo,
  );
  const aLeerPorApi = codigosEsperados.slice(0, esperados - 4);
  for (const c of aLeerPorApi) await leerPorApi(page, sesionId, `http://localhost:5174/a/${c}`);

  // 3) En el celular: una lectura digitada, una marcada con diferencia, una de otra sede y un equipo sin etiqueta.
  const movil = await contextoCelular(browser);
  const cel = await movil.newPage();
  await ingresar(cel, 'tecnico1@altovalle.co');
  await cel.getByRole('link', { name: /Verificación en curso/ }).click();
  await expect(cel.getByRole('heading', { name: /Verificación · Envigado/ })).toBeVisible();

  const penultimo = codigosEsperados[esperados - 4];
  await cel.getByLabel('Digitar código').fill(penultimo);
  await cel.getByRole('button', { name: 'Registrar' }).click();
  await expect(cel.getByRole('status').filter({ hasText: 'Encontrado' })).toBeVisible();
  await cel.getByRole('button', { name: 'Área o responsable diferente' }).click();
  await cel
    .getByLabel('¿Qué es diferente?')
    .fill('Responsable diferente: la usa el administrador de sala');
  await cel.getByRole('button', { name: 'Guardar diferencia' }).click();
  await expect(
    cel.getByRole('status').filter({ hasText: 'Encontrado con diferencia' }),
  ).toBeVisible();

  await cel.getByLabel('Digitar código').fill(deItagui);
  await cel.getByRole('button', { name: 'Registrar' }).click();
  await expect(
    cel.getByRole('status').filter({ hasText: 'Registrado en otra sede' }),
  ).toBeVisible();

  await cel.getByRole('button', { name: 'Equipo sin etiqueta' }).click();
  await cel.getByLabel(/Describa el equipo/).fill('Impresora Epson L3250 sin placa, en caja 2');
  await cel.getByRole('button', { name: 'Registrar lectura manual' }).click();
  await expect(cel.getByRole('status').filter({ hasText: 'No registrado' })).toBeVisible();

  // Lectura repetida: se ignora con aviso.
  await cel.getByLabel('Digitar código').fill(penultimo);
  await cel.getByRole('button', { name: 'Registrar' }).click();
  await expect(cel.getByRole('status').filter({ hasText: 'Ya se había leído' })).toBeVisible();
  await expect(
    cel.locator('.tarjeta', { hasText: 'Por encontrar' }).locator('div').first(),
  ).toHaveText('3');
  await cel.screenshot({
    path: path.join(CAPTURAS, 'verificacion-en-curso-celular.png'),
    fullPage: true,
  });

  // 4) Cierre con confirmación: índice = (3 faltantes + 1 con diferencia) ÷ esperados × 100.
  await cel.getByRole('button', { name: 'Cerrar sesión de verificación' }).click();
  await cel.getByRole('button', { name: 'Sí, cerrar' }).click();
  const indice = Math.round(((3 + 1) / esperados) * 100 * 100) / 100;
  await expect(cel.getByText(`${indice.toLocaleString('es-CO')} %`)).toBeVisible();
  await movil.close();

  // 5) Conciliación en el escritorio.
  await page.reload();
  await expect(page.getByText('Cierre:')).toBeVisible();
  const cifra = (etiqueta: string) =>
    page
      .locator('.tarjeta', { hasText: new RegExp(`^.*${etiqueta}$`) })
      .locator('div')
      .first();
  await expect(cifra('Faltantes')).toHaveText('3');
  await expect(cifra('Con diferencia')).toHaveText('1');
  await expect(cifra('De otra sede')).toHaveText('1');
  await expect(cifra('No registrados')).toHaveText('1');
  await expect(cifra('Índice de discrepancia')).toHaveText(`${indice.toLocaleString('es-CO')} %`);
  await expect(
    page.getByText('Buscar el equipo; si no aparece, solicitar la baja por pérdida.'),
  ).toBeVisible();
  await page.screenshot({
    path: path.join(CAPTURAS, 'verificacion-conciliacion.png'),
    fullPage: true,
  });
});
