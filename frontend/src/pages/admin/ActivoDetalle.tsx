import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { HojaDeVida } from '../../api/tipos';
import { Aviso, Boton, Cargando, EncabezadoPagina } from '../../components/ui';
import { AccionesActivo } from '../../components/AccionesActivo';
import { VistaHojaDeVida } from '../../components/VistaHojaDeVida';
import { useSesion } from '../../hooks/useSesion';

// HU-14: hoja de vida del activo en el escritorio. La ruta acepta el id o el código.
export default function ActivoDetalle() {
  const { id } = useParams();
  const { puede } = useSesion();
  const { state } = useLocation() as { state?: { mensaje?: string } };
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['hoja-de-vida', id],
    queryFn: () => api.get<HojaDeVida>(`/activos/${encodeURIComponent(id!)}/hoja-de-vida`),
  });

  // HU-11: etiqueta de este activo.
  const etiqueta = useMutation({
    mutationFn: () => api.descargar('/etiquetas/pdf', { ids: [data!.activo.id] }),
  });

  if (isLoading) return <Cargando />;
  if (isError || !data)
    return <Aviso>{(error as Error)?.message ?? 'No se encontró el activo.'}</Aviso>;
  const a = data.activo;

  return (
    <>
      <EncabezadoPagina
        titulo={a.codigo}
        descripcion={`${a.categoria.nombre} · ${a.marca} ${a.modelo}`}
        acciones={
          <>
            <Link to="/admin/activos">
              <Boton variante="secundario">Volver al listado</Boton>
            </Link>
            {puede('etiquetas:generar') && (
              <Boton
                variante="secundario"
                onClick={() => etiqueta.mutate()}
                cargando={etiqueta.isPending}
              >
                Imprimir etiqueta
              </Boton>
            )}
            {puede('activos:editar') &&
              !['DADO_DE_BAJA', 'DEVUELTO_PROVEEDOR'].includes(a.estado) && (
                <Link to={`/admin/activos/${a.id}/editar`}>
                  <Boton>Editar</Boton>
                </Link>
              )}
          </>
        }
      />
      {state?.mensaje && (
        <div className="mb-4">
          <Aviso tipo="exito">{state.mensaje}</Aviso>
        </div>
      )}
      {etiqueta.isError && (
        <div className="mb-4">
          <Aviso>{(etiqueta.error as ErrorApi).message}</Aviso>
        </div>
      )}
      <div className="mb-4">
        <AccionesActivo hoja={data} />
      </div>
      <VistaHojaDeVida hoja={data} />
    </>
  );
}
