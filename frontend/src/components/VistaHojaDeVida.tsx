/**
 * HU-14: hoja de vida del activo. La misma información se muestra en el
 * escritorio (dos columnas) y en el celular (una columna, compacta).
 */
import type { ReactNode } from 'react';
import type { Especificaciones, HojaDeVida, ResultadoLectura } from '../api/tipos';
import { describirEvento } from '../lib/eventos';
import {
  formatearFecha,
  formatearFechaHora,
  formatearMoneda,
  nombreCompleto,
} from '../lib/formato';
import { Aviso, EstadoActivoBadge, Insignia } from './ui';

const ETIQUETAS: Record<keyof Especificaciones, string> = {
  procesador: 'Procesador',
  ram: 'Memoria RAM',
  almacenamiento: 'Almacenamiento',
  sistemaOperativo: 'Sistema operativo',
  imei: 'IMEI',
  mac: 'MAC',
  ip: 'IP',
  otros: 'Otros',
};

export const NOMBRES_RESULTADO: Record<ResultadoLectura, string> = {
  ENCONTRADO: 'Encontrado',
  ENCONTRADO_CON_DIFERENCIA: 'Encontrado con diferencia',
  OTRA_SEDE: 'Registrado en otra sede',
  NO_REGISTRADO: 'No registrado',
};

export const COLORES_RESULTADO: Record<ResultadoLectura, string> = {
  ENCONTRADO: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  ENCONTRADO_CON_DIFERENCIA: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  OTRA_SEDE: 'bg-violet-50 text-violet-800 ring-violet-600/20',
  NO_REGISTRADO: 'bg-red-50 text-red-800 ring-red-600/20',
};

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-stone-500">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm text-stone-900">{children}</dd>
    </div>
  );
}

function Seccion({
  titulo,
  children,
  className = '',
}: {
  titulo: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`tarjeta p-5 ${className}`}>
      <h2 className="mb-4 font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

export function VistaHojaDeVida({ hoja, movil = false }: { hoja: HojaDeVida; movil?: boolean }) {
  const { activo: a, garantia, eventos, verificaciones } = hoja;
  const especificaciones = Object.entries(a.especificaciones ?? {}) as [
    keyof Especificaciones,
    string,
  ][];
  const columnas = movil ? '' : 'sm:grid-cols-2';

  return (
    <div className="space-y-4">
      {a.requiereRevision && (
        <Aviso tipo="advertencia">
          Requiere revisión: tiene datos incompletos (por ejemplo, la serie). Verifíquelo
          físicamente y complete la información.
        </Aviso>
      )}

      <div className={movil ? 'space-y-4' : 'grid gap-4 lg:grid-cols-3'}>
        <Seccion titulo="Ubicación y responsable" className={movil ? '' : 'lg:col-span-2'}>
          <dl className={`grid gap-4 ${columnas}`}>
            <Dato etiqueta="Estado">
              <EstadoActivoBadge estado={a.estado} />
            </Dato>
            <Dato etiqueta="Sede y área">
              {a.sede.nombre}
              <span className="text-stone-500"> · {a.area?.nombre ?? 'Sin área'}</span>
            </Dato>
            <Dato etiqueta="Responsable">
              {a.responsable ? (
                <>
                  {nombreCompleto(a.responsable)}
                  <div className="text-xs text-stone-500">
                    CC {a.responsable.documento} · {a.responsable.cargo} ·{' '}
                    {a.responsable.area.nombre}
                  </div>
                  {a.responsable.telefono && (
                    <a
                      className="text-xs font-medium text-acento-700"
                      href={`tel:${a.responsable.telefono}`}
                    >
                      Llamar: {a.responsable.telefono}
                    </a>
                  )}
                </>
              ) : (
                'Sin responsable'
              )}
            </Dato>
            <Dato etiqueta="Propiedad">
              {a.propiedad === 'ARRENDADO' ? (
                <>
                  <Insignia className="bg-indigo-50 text-indigo-700 ring-indigo-600/20">
                    Arrendado
                  </Insignia>
                  {a.contrato && (
                    <div className="mt-1 text-xs text-stone-600">
                      Contrato {a.contrato.numero} · {a.contrato.proveedor.razonSocial} · hasta{' '}
                      {formatearFecha(a.contrato.fechaFin)}
                    </div>
                  )}
                </>
              ) : (
                'Propio'
              )}
            </Dato>
            <Dato etiqueta="Serie">
              <span className="font-mono">{a.serie ?? 'Sin serie'}</span>
            </Dato>
            <Dato etiqueta="Categoría">{a.categoria.nombre}</Dato>
            {a.observaciones && <Dato etiqueta="Observaciones">{a.observaciones}</Dato>}
          </dl>
        </Seccion>

        <Seccion titulo="Compra y garantía">
          <dl className="space-y-4">
            <Dato etiqueta="Valor de compra">{formatearMoneda(a.valorCompra)}</Dato>
            <Dato etiqueta="Fecha de compra">{formatearFecha(a.fechaCompra)}</Dato>
            <Dato etiqueta="Garantía">
              {garantia ? (
                <>
                  Hasta {formatearFecha(a.fechaFinGarantia)}{' '}
                  {garantia.vigente ? (
                    <Insignia className="ml-1 bg-emerald-50 text-emerald-800 ring-emerald-600/20">
                      {garantia.diasRestantes <= 30
                        ? `Vence en ${garantia.diasRestantes} días`
                        : 'Vigente'}
                    </Insignia>
                  ) : (
                    <Insignia className="ml-1 bg-stone-100 text-stone-600 ring-stone-500/20">
                      Vencida
                    </Insignia>
                  )}
                </>
              ) : (
                'Sin información'
              )}
            </Dato>
          </dl>
        </Seccion>

        {especificaciones.length > 0 && (
          <Seccion titulo="Datos técnicos" className={movil ? '' : 'lg:col-span-2'}>
            <dl className={`grid gap-4 ${columnas}`}>
              {especificaciones.map(([k, v]) => (
                <Dato key={k} etiqueta={ETIQUETAS[k] ?? k}>
                  {v}
                </Dato>
              ))}
            </dl>
          </Seccion>
        )}

        <Seccion titulo="Verificaciones de inventario">
          {verificaciones.length ? (
            <ul className="space-y-3 text-sm">
              {verificaciones.map((v) => (
                <li key={v.id}>
                  <Insignia className={COLORES_RESULTADO[v.resultado]}>
                    {NOMBRES_RESULTADO[v.resultado]}
                  </Insignia>
                  <div className="mt-1 text-xs text-stone-600">
                    {formatearFechaHora(v.fecha)} · {v.sesion.sede.nombre}
                  </div>
                  {v.detalleDiferencia && (
                    <div className="text-xs text-stone-500">{v.detalleDiferencia}</div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">Aún no se ha leído en una verificación.</p>
          )}
        </Seccion>
      </div>

      <Seccion titulo="Línea de tiempo">
        <ol className="relative space-y-4 border-l border-stone-200 pl-5">
          {eventos.map((e) => (
            <li key={e.id} className="relative">
              <span
                className="absolute top-1.5 -left-[1.4rem] size-2.5 rounded-full bg-acento-600 ring-4 ring-white"
                aria-hidden
              />
              <div className="text-sm font-medium">{describirEvento(e)}</div>
              <div className="text-xs text-stone-500">
                {formatearFechaHora(e.fecha)} · {e.usuario}
              </div>
            </li>
          ))}
        </ol>
      </Seccion>
    </div>
  );
}
