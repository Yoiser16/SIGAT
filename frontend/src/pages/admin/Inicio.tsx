import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import type { Activo, Pagina, Permiso } from '../../api/tipos';
import { EncabezadoPagina } from '../../components/ui';
import { useSesion } from '../../hooks/useSesion';
import { formatearFechaHora } from '../../lib/formato';

const ACCESOS: { a: string; titulo: string; texto: string; permiso: Permiso }[] = [
  {
    a: '/admin/activos',
    titulo: 'Activos',
    texto: 'Consulte, filtre y busque equipos por código, serie o responsable.',
    permiso: 'activos:ver',
  },
  {
    a: '/admin/activos/nuevo',
    titulo: 'Registrar activo',
    texto: 'Registre un equipo nuevo; el código se genera solo.',
    permiso: 'activos:editar',
  },
  {
    a: '/admin/importar',
    titulo: 'Importar inventario',
    texto: 'Migre la hoja de cálculo heredada con vista previa.',
    permiso: 'activos:editar',
  },
  {
    a: '/admin/colaboradores',
    titulo: 'Colaboradores',
    texto: 'Personas que pueden tener equipos a cargo.',
    permiso: 'catalogos:ver',
  },
  {
    a: '/admin/usuarios',
    titulo: 'Usuarios',
    texto: 'Cuentas de acceso y roles.',
    permiso: 'usuarios:gestionar',
  },
];

function useTotal(parametros: Record<string, string>) {
  return useQuery({
    queryKey: ['activos', 'total', parametros],
    queryFn: () =>
      api.get<Pagina<Activo>>('/activos', { ...parametros, tamano: 1 }).then((p) => p.total),
  });
}

export default function Inicio() {
  const { usuario, puede } = useSesion();
  const total = useTotal({});
  const revision = useTotal({ requiereRevision: 'true' });

  return (
    <>
      <EncabezadoPagina
        titulo={`Hola, ${usuario?.nombre.split(' ')[0]}`}
        descripcion={
          usuario?.ultimoAcceso
            ? `Sesión iniciada · ${formatearFechaHora(usuario.ultimoAcceso)}`
            : undefined
        }
      />
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <Link to="/admin/activos" className="tarjeta p-5 hover:border-acento-600">
          <div className="text-3xl font-semibold tabular-nums">
            {total.data?.toLocaleString('es-CO') ?? '…'}
          </div>
          <div className="mt-1 text-sm text-stone-600">Activos vigentes registrados</div>
        </Link>
        <Link
          to="/admin/activos?requiereRevision=true"
          className="tarjeta p-5 hover:border-acento-600"
        >
          <div
            className={`text-3xl font-semibold tabular-nums ${revision.data ? 'text-amber-700' : ''}`}
          >
            {revision.data?.toLocaleString('es-CO') ?? '…'}
          </div>
          <div className="mt-1 text-sm text-stone-600">
            Activos que requieren revisión (datos incompletos)
          </div>
        </Link>
      </div>
      <h2 className="mb-3 text-sm font-semibold text-stone-700">Accesos rápidos</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ACCESOS.filter((x) => puede(x.permiso)).map((x) => (
          <Link
            key={x.a}
            to={x.a}
            className="tarjeta p-5 transition-colors hover:border-acento-600"
          >
            <div className="font-semibold text-acento-800">{x.titulo}</div>
            <p className="mt-1 text-sm text-stone-600">{x.texto}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
