import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { Rol, SesionListado, SesionVerificacion } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  EncabezadoPagina,
  Insignia,
  Modal,
} from '../../components/ui';
import { useSedes } from '../../hooks/useCatalogos';
import { useSesion } from '../../hooks/useSesion';
import { formatearFechaHora, NOMBRES_ROL, nombreCompleto } from '../../lib/formato';

interface Disponible {
  id: string;
  correo: string;
  rol: Rol;
  colaborador: { nombres: string; apellidos: string; cargo: string };
}

// HU-16 y HU-17: sesiones de verificación de inventario por sede.
export default function Verificaciones() {
  const { usuario, puede } = useSesion();
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const sesiones = useQuery({
    queryKey: ['verificaciones'],
    queryFn: () => api.get<SesionListado[]>('/verificaciones'),
  });
  const { data: sedes } = useSedes();
  const [abierto, setAbierto] = useState(false);
  const [sedeId, setSedeId] = useState('');
  const [participantes, setParticipantes] = useState<Set<string>>(new Set());
  const disponibles = useQuery({
    queryKey: ['verificaciones', 'participantes'],
    queryFn: () => api.get<Disponible[]>('/verificaciones/participantes-disponibles'),
    enabled: abierto,
  });

  const crear = useMutation({
    mutationFn: () =>
      api.post<SesionVerificacion>('/verificaciones', {
        sedeId,
        participantesIds: [...participantes],
      }),
    onSuccess: (s) => {
      cliente.invalidateQueries({ queryKey: ['verificaciones'] });
      navegar(`/admin/verificaciones/${s.id}`);
    },
  });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    crear.mutate();
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Verificaciones de inventario"
        descripcion="Sesiones por sede: se escanean los equipos y el sistema concilia faltantes y sobrantes."
        acciones={
          puede('verificaciones:ejecutar') && (
            <Boton
              onClick={() => {
                crear.reset();
                setParticipantes(new Set());
                setAbierto(true);
              }}
            >
              Nueva verificación
            </Boton>
          )
        }
      />

      {sesiones.isLoading ? (
        <Cargando />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
              <tr>
                <th className="px-4 py-3">Sede</th>
                <th className="px-4 py-3">Inicio</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Lecturas</th>
                <th className="px-4 py-3">Faltantes</th>
                <th className="px-4 py-3">Índice de discrepancia</th>
                <th className="px-4 py-3">Horas-técnico</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {sesiones.data?.map((s) => (
                <tr key={s.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <Link
                      to={`/admin/verificaciones/${s.id}`}
                      className="font-medium text-acento-700 hover:underline"
                    >
                      {s.sede.nombre}
                    </Link>
                    <div className="text-xs text-stone-500">
                      Abrió: {nombreCompleto(s.creadaPor.colaborador)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">{formatearFechaHora(s.inicio)}</td>
                  <td className="px-4 py-3">
                    {s.estado === 'ABIERTA' ? (
                      <Insignia className="bg-amber-50 text-amber-800 ring-amber-600/20">
                        En curso
                      </Insignia>
                    ) : (
                      <Insignia className="bg-stone-100 text-stone-700 ring-stone-500/20">
                        Cerrada
                      </Insignia>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{s._count.lecturas}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {s.estado === 'CERRADA' ? s.totalFaltantes : '—'}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {s.indiceDiscrepancia !== null
                      ? `${Number(s.indiceDiscrepancia).toLocaleString('es-CO')} %`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {s.horasTecnico !== null ? Number(s.horasTecnico).toLocaleString('es-CO') : '—'}
                  </td>
                </tr>
              ))}
              {!sesiones.data?.length && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-stone-500">
                    Aún no hay sesiones de verificación.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal abierto={abierto} titulo="Nueva verificación" onCerrar={() => setAbierto(false)}>
        <form onSubmit={enviar} className="space-y-4">
          {crear.isError && <Aviso>{(crear.error as ErrorApi).message}</Aviso>}
          <Campo
            etiqueta="Sede"
            obligatorio
            ayuda="Se congelará la lista de activos esperados de la sede al abrir la sesión."
          >
            {(p) => (
              <select
                {...p}
                className="campo-texto"
                value={sedeId}
                onChange={(e) => setSedeId(e.target.value)}
              >
                <option value="">Seleccione…</option>
                {sedes?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <fieldset>
            <legend className="etiqueta">Participantes (usted queda incluido)</legend>
            <div className="max-h-48 space-y-1 overflow-auto rounded-md border border-stone-200 p-2">
              {disponibles.data
                ?.filter((d) => d.id !== usuario?.id)
                .map((d) => (
                  <label
                    key={d.id}
                    className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-stone-50"
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-acento-700"
                      checked={participantes.has(d.id)}
                      onChange={() =>
                        setParticipantes((s) => {
                          const n = new Set(s);
                          if (n.has(d.id)) n.delete(d.id);
                          else n.add(d.id);
                          return n;
                        })
                      }
                    />
                    {nombreCompleto(d.colaborador)}
                    <span className="text-xs text-stone-500">· {NOMBRES_ROL[d.rol]}</span>
                  </label>
                ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" disabled={!sedeId} cargando={crear.isPending}>
              Abrir sesión
            </Boton>
          </div>
        </form>
      </Modal>
    </>
  );
}
