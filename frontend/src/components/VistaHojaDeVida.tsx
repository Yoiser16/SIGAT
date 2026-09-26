/**
 * HU-14: hoja de vida del activo. La misma información se muestra en el
 * escritorio (dos columnas) y en el celular (una columna, compacta).
 */
import type { ReactNode } from 'react';
import type {
  Especificaciones,
  HojaDeVida,
  RegistroArrendamiento,
  ResultadoLectura,
} from '../api/tipos';
import { describirEvento } from '../lib/eventos';
import {
  describirPlazo,
  NOMBRES_TIPO_MANTENIMIENTO,
  situacion,
  SITUACIONES,
  urlFotoArrendamiento,
} from '../lib/mantenimientos';
import {
  descripcionMovimiento,
  ESTADOS_BAJA,
  ESTADOS_FIRMA,
  NOMBRES_MOTIVO_BAJA,
  NOMBRES_MOVIMIENTO,
  urlActaPdf,
} from '../lib/movimientos';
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

function RegistroEstado({
  titulo,
  registro: r,
  tipo,
}: {
  titulo: string;
  registro: RegistroArrendamiento;
  tipo: 'recepciones' | 'devoluciones';
}) {
  return (
    <li className="text-sm">
      <div className="font-medium">
        {titulo} el {formatearFecha(r.fecha)}
      </div>
      <div className="text-xs text-stone-600">
        Estado: {r.estadoFisico} · Accesorios: {r.accesorios}
        {r.observaciones && ` · ${r.observaciones}`}
      </div>
      {r.fotos.length > 0 && (
        <div className="mt-1 flex gap-2">
          {r.fotos.map((_, i) => (
            <a
              key={i}
              href={urlFotoArrendamiento(tipo, r.id, i)}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-acento-700 hover:underline"
            >
              Foto {i + 1}
            </a>
          ))}
        </div>
      )}
    </li>
  );
}

export function VistaHojaDeVida({ hoja, movil = false }: { hoja: HojaDeVida; movil?: boolean }) {
  const { activo: a, garantia, eventos, verificaciones, movimientos, bajas } = hoja;
  const { mantenimientos, recepciones, devoluciones } = hoja;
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

      <Seccion titulo="Movimientos y actas">
        {movimientos.length ? (
          <ul className="divide-y divide-stone-100">
            {movimientos.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium">
                    {NOMBRES_MOVIMIENTO[m.tipo]} ·{' '}
                    <span className="font-normal">{descripcionMovimiento(m)}</span>
                  </div>
                  <div className="text-xs text-stone-500">
                    {formatearFechaHora(m.fecha)} · Registró{' '}
                    {nombreCompleto(m.registradoPor.colaborador)}
                  </div>
                  {m.observaciones && (
                    <div className="text-xs text-stone-600">{m.observaciones}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {m.estadoFirma !== 'NO_APLICA' && (
                    <Insignia className={ESTADOS_FIRMA[m.estadoFirma].clase}>
                      {ESTADOS_FIRMA[m.estadoFirma].texto}
                    </Insignia>
                  )}
                  {m.acta && (
                    <a
                      href={urlActaPdf(m.acta.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-medium text-acento-700 hover:underline"
                    >
                      {m.acta.numero} (PDF)
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">Aún no tiene movimientos registrados.</p>
        )}
      </Seccion>

      <Seccion titulo="Mantenimientos">
        {mantenimientos.length ? (
          <ul className="divide-y divide-stone-100">
            {mantenimientos.map((m) => {
              const s = SITUACIONES[situacion(m)];
              return (
                <li key={m.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{NOMBRES_TIPO_MANTENIMIENTO[m.tipo]}</span>
                    <Insignia className={s.clase}>{s.texto}</Insignia>
                    {m.aTiempo !== null && (
                      <Insignia
                        className={
                          m.aTiempo
                            ? 'bg-emerald-50 text-emerald-800 ring-emerald-600/20'
                            : 'bg-red-50 text-red-800 ring-red-600/20'
                        }
                      >
                        {m.aTiempo ? 'A tiempo' : 'Fuera de tiempo'}
                      </Insignia>
                    )}
                  </div>
                  <div className="text-xs text-stone-500">
                    {m.estado === 'EJECUTADO'
                      ? `Ejecutado el ${formatearFecha(m.fechaEjecucion)}${m.tecnico ? ` por ${nombreCompleto(m.tecnico.colaborador)}` : ''}${m.costo ? ` · ${formatearMoneda(m.costo)}` : ''}`
                      : m.estado === 'PROGRAMADO'
                        ? `Programado para el ${formatearFecha(m.fechaProgramada)} (${describirPlazo(m.fechaProgramada)})`
                        : `Programado para el ${formatearFecha(m.fechaProgramada)}`}
                  </div>
                  {m.diagnostico && (
                    <div className="text-xs text-stone-600">Diagnóstico: {m.diagnostico}</div>
                  )}
                  {m.actividades && (
                    <div className="text-xs text-stone-600">Actividades: {m.actividades}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">
            Sin mantenimientos. Los preventivos se programan según la frecuencia de la categoría.
          </p>
        )}
      </Seccion>

      {(recepciones.length > 0 || devoluciones.length > 0) && (
        <Seccion titulo="Arrendamiento: recepción y devolución">
          <ul className="space-y-3">
            {recepciones.map((r) => (
              <RegistroEstado
                key={r.id}
                titulo="Recibido del proveedor"
                registro={r}
                tipo="recepciones"
              />
            ))}
            {devoluciones.map((d) => (
              <RegistroEstado
                key={d.id}
                titulo="Devuelto al proveedor"
                registro={d}
                tipo="devoluciones"
              />
            ))}
          </ul>
        </Seccion>
      )}

      {bajas.length > 0 && (
        <Seccion titulo="Solicitudes de baja">
          <ul className="space-y-3 text-sm">
            {bajas.map((b) => (
              <li key={b.id}>
                <Insignia className={ESTADOS_BAJA[b.estado].clase}>
                  {ESTADOS_BAJA[b.estado].texto}
                </Insignia>{' '}
                <span className="font-medium">{NOMBRES_MOTIVO_BAJA[b.motivo]}</span>
                <div className="text-xs text-stone-500">
                  {formatearFechaHora(b.creadoEn)} · Solicitó{' '}
                  {nombreCompleto(b.solicitadaPor.colaborador)}
                </div>
                <div className="text-xs text-stone-600">{b.justificacion}</div>
                {b.comentarioResolucion && (
                  <div className="text-xs text-stone-600">Resolución: {b.comentarioResolucion}</div>
                )}
              </li>
            ))}
          </ul>
        </Seccion>
      )}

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
