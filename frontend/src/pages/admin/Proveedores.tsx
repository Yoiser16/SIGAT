import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../../api/cliente';
import type { Proveedor } from '../../api/tipos';
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina, Modal } from '../../components/ui';
import { useSesion } from '../../hooks/useSesion';

type Edicion = Partial<Proveedor> & { nuevo?: boolean };

const CAMPOS: { campo: keyof Proveedor; etiqueta: string; ayuda?: string; tipo?: string }[] = [
  {
    campo: 'nit',
    etiqueta: 'NIT',
    ayuda: 'Con el dígito de verificación, por ejemplo 900123456-7.',
  },
  { campo: 'razonSocial', etiqueta: 'Razón social' },
  { campo: 'contacto', etiqueta: 'Persona de contacto' },
  { campo: 'correo', etiqueta: 'Correo', tipo: 'email' },
  { campo: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
];

// HU-30: proveedores de arrendamiento. Coordinador y administrador los gestionan.
export default function Proveedores() {
  const { puede } = useSesion();
  const gestiona = puede('contratos:gestionar');
  const cliente = useQueryClient();
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [error, setError] = useState<ErrorApi | null>(null);

  const proveedores = useQuery({
    queryKey: ['proveedores'],
    queryFn: () => api.get<Proveedor[]>('/proveedores'),
  });

  const guardar = useMutation({
    mutationFn: (p: Edicion) => {
      const datos = Object.fromEntries(CAMPOS.map((c) => [c.campo, p[c.campo] ?? '']));
      return p.nuevo ? api.post('/proveedores', datos) : api.patch(`/proveedores/${p.id}`, datos);
    },
    onSuccess: () => {
      setEdicion(null);
      cliente.invalidateQueries({ queryKey: ['proveedores'] });
    },
    onError: (e) =>
      setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', 'No se pudo guardar.')),
  });

  const abrir = (p: Edicion) => {
    setError(null);
    setEdicion(p);
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate(edicion!);
  };
  const errores = error?.porCampo ?? {};

  return (
    <>
      <EncabezadoPagina
        titulo="Proveedores"
        descripcion="Empresas que arriendan equipos a Altovalle."
        acciones={gestiona && <Boton onClick={() => abrir({ nuevo: true })}>Nuevo proveedor</Boton>}
      />
      {proveedores.isLoading ? (
        <Cargando />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Razón social</th>
                <th>NIT</th>
                <th>Contacto</th>
                <th>Contratos</th>
                <th className="sr-only">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {proveedores.data?.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium">{p.razonSocial}</td>
                  <td className="font-mono">{p.nit}</td>
                  <td>
                    {p.contacto}
                    <div className="text-xs text-stone-500">
                      {p.correo} · {p.telefono}
                    </div>
                  </td>
                  <td>{p._count?.contratos ?? 0}</td>
                  <td className="text-right">
                    {gestiona && (
                      <Boton variante="fantasma" onClick={() => abrir(p)}>
                        Editar
                      </Boton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        abierto={!!edicion}
        titulo={edicion?.nuevo ? 'Nuevo proveedor' : 'Editar proveedor'}
        onCerrar={() => setEdicion(null)}
      >
        {edicion && (
          <form onSubmit={enviar} className="space-y-4" noValidate>
            {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
            {CAMPOS.map((c) => (
              <Campo
                key={c.campo}
                etiqueta={c.etiqueta}
                obligatorio
                error={errores[c.campo]}
                ayuda={c.ayuda}
              >
                {(p) => (
                  <input
                    {...p}
                    type={c.tipo ?? 'text'}
                    className="campo-texto"
                    value={String(edicion[c.campo] ?? '')}
                    onChange={(e) => setEdicion({ ...edicion, [c.campo]: e.target.value })}
                  />
                )}
              </Campo>
            ))}
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={() => setEdicion(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" cargando={guardar.isPending}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
