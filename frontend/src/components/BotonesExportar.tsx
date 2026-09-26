/**
 * HU-35, HU-36 y HU-38: botones para descargar un reporte en Excel, CSV o PDF.
 * Los filtros vacíos no se envían, así se exporta lo mismo que se ve en pantalla.
 */
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api, conParametros, ErrorApi } from '../api/cliente';
import { Boton } from './ui';

type Formato = 'xlsx' | 'csv' | 'pdf';
const NOMBRES: Record<Formato, string> = { xlsx: 'Excel', csv: 'CSV', pdf: 'PDF' };

export function BotonesExportar({
  ruta,
  filtros = {},
  formatos = ['xlsx', 'csv'],
  etiqueta = 'Exportar',
}: {
  ruta: string;
  filtros?: Record<string, string | number | boolean | null | undefined>;
  formatos?: Formato[];
  etiqueta?: string;
}) {
  const [error, setError] = useState('');
  const descargar = useMutation({
    mutationFn: (formato: Formato) => api.descargar(conParametros(ruta, { ...filtros, formato })),
    onSuccess: () => setError(''),
    onError: (e) =>
      setError(e instanceof ErrorApi ? e.message : 'No fue posible generar el archivo.'),
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {formatos.map((f) => (
        <Boton
          key={f}
          variante="secundario"
          cargando={descargar.isPending && descargar.variables === f}
          disabled={descargar.isPending}
          onClick={() => descargar.mutate(f)}
        >
          {etiqueta} {NOMBRES[f]}
        </Boton>
      ))}
      {error && (
        <span role="alert" className="text-sm text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}
