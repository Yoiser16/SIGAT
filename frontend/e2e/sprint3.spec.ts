/**
 * Flujos extremo a extremo del Sprint 3: asignación con acta firmada en pantalla,
 * traslado con recepción en el celular y bajas. Guardan capturas para el informe.
 */
import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { CAPTURAS } from './constantes';
import { ingresar, ingresarApi, referencias } from './utilidades';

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

/** Crea un activo nuevo y disponible por la API y devuelve su id y código. */
async function activoDisponible(page: Page, prefijo: string, sede: string) {
  const ref = await referencias(page.request);
  const r = await page.request.post('/api/activos', {
    data: {
      categoriaId: ref.categorias.find((c) => c.prefijo === prefijo)!.id,
      sedeId: ref.sedes.find((s) => s.codigo === sede)!.id,
      marca: 'Lenovo',
      modelo: 'ThinkPad E14 Gen 4',
      serie: `E2E${Date.now()}`,
    },
  });
  expect(r.ok()).toBe(true);
  return (await r.json()) as { id: string; codigo: string };
}

/** Dibuja una firma en el lienzo (con el mouse o, en el celular, como si fuera el dedo). */
async function firmarEnLienzo(page: Page) {
  const lienzo = page.getByLabel('Recuadro para firmar');
  // Como haría la persona: primero se desplaza hasta ver el recuadro.
  await lienzo.scrollIntoViewIfNeeded();
  const caja = (await lienzo.boundingBox())!;
  const y = caja.y + caja.height / 2;

  // En un celular se firma con el dedo: se envían eventos táctiles reales.
  if (page.context().browser() && (await page.evaluate(() => navigator.maxTouchPoints > 0))) {
    const cdp = await page.context().newCDPSession(page);
    const trazo = async (puntos: { x: number; y: number }[]) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [puntos[0]] });
      for (const p of puntos.slice(1))
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await trazo(
      Array.from({ length: 40 }, (_, i) => ({
        x: caja.x + 25 + i * ((caja.width - 50) / 39),
        y: y + Math.sin(i * 0.5) * (caja.height / 4),
      })),
    );
    await trazo(
      Array.from({ length: 12 }, (_, i) => ({
        x: caja.x + caja.width * (0.3 + i * 0.03),
        y: y + 20 - i * 4,
      })),
    );
    return;
  }

  await page.mouse.move(caja.x + 25, y);
  await page.mouse.down();
  for (let i = 1; i <= 24; i++) {
    await page.mouse.move(
      caja.x + 25 + i * ((caja.width - 50) / 24),
      y + Math.sin(i * 0.9) * (caja.height / 4),
      { steps: 3 },
    );
  }
  await page.mouse.up();
  await page.mouse.move(caja.x + caja.width * 0.3, y + 20);
  await page.mouse.down();
  await page.mouse.move(caja.x + caja.width * 0.6, y - 25, { steps: 8 });
  await page.mouse.up();
}

test('E2E-10 [HU-18][HU-19][HU-20][HU-24] asignar un activo, firmar el acta en pantalla y descargar el PDF', async ({
  page,
}) => {
  await ingresar(page, 'tecnico1@altovalle.co');
  const activo = await activoDisponible(page, 'POR', 'ITA');
  const ref = await referencias(page.request);
  const documento = `10${Date.now().toString().slice(-8)}`;
  const nuevo = await page.request.post('/api/colaboradores', {
    data: {
      documento,
      nombres: 'Camilo Andrés',
      apellidos: 'Pineda Ruiz',
      cargo: 'Analista de cartera',
      areaId: (
        await (
          await page.request.get('/api/areas', {
            params: { sedeId: ref.sedes.find((s) => s.codigo === 'ITA')!.id },
          })
        ).json()
      ).find((a: { nombre: string }) => a.nombre === 'Administrativa y Financiera').id,
    },
  });
  const colaborador = await nuevo.json();

  await page.goto(`/admin/activos/${activo.id}`);
  await page.getByRole('button', { name: 'Asignar' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Asignar activo' });
  await dialogo.getByLabel('Colaborador que recibe').fill(documento);
  await page
    .getByRole('listbox')
    .getByRole('button', { name: /Camilo Andrés Pineda Ruiz/ })
    .click();
  await dialogo.getByLabel('Observaciones').fill('Portátil para cierre contable');
  await dialogo.getByRole('button', { name: 'Continuar a la firma' }).click();

  // Pantalla de firma: nombre y documento prellenados con los del colaborador.
  await expect(page.getByRole('heading', { name: 'Firma del acta · Asignación' })).toBeVisible();
  await expect(page.getByLabel(/Nombre de quien firma/)).toHaveValue('Camilo Andrés Pineda Ruiz');
  await expect(page.getByLabel(/Documento de quien firma/)).toHaveValue(documento);
  await page.getByLabel(/Estado del equipo/).fill('Bueno, sin daños visibles');
  await page.getByLabel(/^Accesorios/).fill('Cargador original y maletín');
  const confirmar = page.getByRole('button', { name: 'Confirmar y generar acta' });
  await expect(confirmar).toBeDisabled(); // sin firma no se puede confirmar
  await firmarEnLienzo(page);
  await expect(confirmar).toBeEnabled();
  await page.screenshot({ path: path.join(CAPTURAS, 'firma-acta-escritorio.png'), fullPage: true });
  await confirmar.click();

  const exito = page.getByText(/Acta ACT-\d{4}-\d{5} firmada y guardada\./);
  await expect(exito).toBeVisible();
  const numero = (await exito.textContent())!.match(/ACT-\d{4}-\d{5}/)![0];

  // HU-20: el PDF se puede descargar.
  const enlace = await page
    .getByRole('link', { name: 'Ver o descargar el PDF' })
    .getAttribute('href');
  const pdf = await page.request.get(enlace!);
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  const cuerpo = await pdf.body();
  expect(cuerpo.subarray(0, 5).toString()).toBe('%PDF-');
  writeFileSync(path.join(CAPTURAS, 'acta-ejemplo.pdf'), cuerpo);

  // La hoja de vida muestra el activo asignado y el acta.
  await page.getByRole('link', { name: 'Volver a la hoja de vida' }).click();
  await expect(page.getByText('Asignado').first()).toBeVisible();
  await expect(page.getByRole('link', { name: `${numero} (PDF)` })).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'hoja-de-vida-con-acta.png'), fullPage: true });

  // HU-24: el historial del colaborador muestra el movimiento con su acta.
  await page.goto(`/admin/colaboradores/${colaborador.id}`);
  await expect(page.getByRole('link', { name: activo.codigo })).toHaveCount(2); // activos a cargo + historial
  await expect(page.getByRole('link', { name: numero })).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'colaborador-historial.png'), fullPage: true });
});

test('E2E-11 [HU-22][HU-23][HU-19] trasladar a otra sede y recibir en el celular con acta firmada', async ({
  page,
  browser,
}) => {
  await ingresar(page, 'tecnico1@altovalle.co');
  const activo = await activoDisponible(page, 'ESC', 'ITA');
  await page.goto(`/admin/activos/${activo.id}`);
  await page.getByRole('button', { name: 'Trasladar' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Trasladar a otra sede' });
  await dialogo.getByLabel(/Sede destino/).selectOption({ label: 'Rionegro' });
  await dialogo.getByLabel('Observaciones').fill('Refuerzo para inventario de fin de mes');
  await dialogo.getByRole('button', { name: 'Registrar salida' }).click();
  await expect(page.getByText('En tránsito').first()).toBeVisible();
  await expect(page.getByText(/En tránsito de Itagüí \(sede principal\) a Rionegro/)).toBeVisible();

  await page.goto('/admin/movimientos?vista=traslados');
  await expect(page.getByRole('link', { name: activo.codigo })).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'traslados-por-recibir.png') });

  // En la sede destino, el técnico 2 recibe desde el celular.
  const movil = await contextoCelular(browser);
  const cel = await movil.newPage();
  await ingresar(cel, 'tecnico2@altovalle.co');
  await cel.getByRole('link', { name: /Traslados por recibir/ }).click();
  await cel.getByRole('link', { name: new RegExp(activo.codigo) }).click();
  await cel.getByRole('button', { name: 'Recibir traslado' }).click();
  await cel
    .getByRole('dialog', { name: 'Recibir traslado' })
    .getByLabel(/Observaciones/)
    .fill('Llegó en buen estado');
  await cel.getByRole('button', { name: 'Continuar a la firma' }).click();
  await expect(
    cel.getByRole('heading', { name: 'Firma del acta · Recepción de traslado' }),
  ).toBeVisible();
  await cel.getByLabel(/Estado del equipo/).fill('Bueno');
  await cel.getByLabel(/^Accesorios/).fill('Teclado, mouse y cable de poder');
  await cel.getByLabel(/Documento de quien firma/).fill('71234567');
  await firmarEnLienzo(cel);
  await cel.screenshot({ path: path.join(CAPTURAS, 'firma-acta-celular.png'), fullPage: true });
  await cel.getByRole('button', { name: 'Confirmar y generar acta' }).click();
  await expect(cel.getByText(/Acta ACT-\d{4}-\d{5} firmada y guardada\./)).toBeVisible();

  const hoja = await (await page.request.get(`/api/activos/${activo.codigo}/hoja-de-vida`)).json();
  expect(hoja.activo.estado).toBe('DISPONIBLE');
  expect(hoja.activo.sede.codigo).toBe('RIO');
  expect(hoja.movimientos.map((m: { tipo: string }) => m.tipo)).toEqual([
    'TRASLADO_RECEPCION',
    'TRASLADO_SALIDA',
  ]);
});

test('E2E-12 [HU-25] un técnico solicita la baja y el coordinador la aprueba', async ({ page }) => {
  await ingresar(page, 'tecnico1@altovalle.co');
  const activo = await activoDisponible(page, 'IMP', 'BEL');
  await page.goto(`/admin/activos/${activo.id}`);
  await page.getByRole('button', { name: 'Solicitar baja' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Solicitar baja' });
  await dialogo.getByLabel(/Motivo/).selectOption({ label: 'Daño irreparable' });
  await dialogo
    .getByLabel(/Justificación/)
    .fill('Tarjeta lógica quemada; el proveedor no tiene repuesto.');
  await dialogo.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(page.getByText(/Tiene una solicitud de baja pendiente/)).toBeVisible();
  // El técnico no ve los botones de aprobación.
  await page.goto('/admin/bajas');
  await expect(page.getByRole('button', { name: 'Aprobar baja' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();

  await ingresarApi(page.request, 'coordinador.ti@altovalle.co');
  await page.goto('/admin/bajas');
  const tarjeta = page.locator('article', { hasText: activo.codigo });
  await page.screenshot({ path: path.join(CAPTURAS, 'bajas-pendientes.png') });
  await tarjeta.getByRole('button', { name: 'Aprobar baja' }).click();
  await page
    .getByRole('dialog', { name: 'Aprobar la baja' })
    .getByLabel(/Comentario/)
    .fill('Verificado por el coordinador de TI');
  await page.getByRole('button', { name: 'Sí, dar de baja' }).click();
  await expect(tarjeta).toHaveCount(0); // sale de la lista de pendientes

  const hoja = await (await page.request.get(`/api/activos/${activo.codigo}/hoja-de-vida`)).json();
  expect(hoja.activo.estado).toBe('DADO_DE_BAJA');
  // No aparece en el listado por defecto.
  await page.goto(`/admin/activos?q=${activo.codigo}`);
  await expect(page.getByText('Ningún activo coincide con los filtros.')).toBeVisible();
});
