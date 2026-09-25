import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { api } from '../api/cliente';
import type { Colaborador, Pagina } from '../api/tipos';
import { nombreCompleto } from '../lib/formato';

export interface ColaboradorElegido {
  id: string;
  nombres: string;
  apellidos: string;
  documento: string;
}

/** Buscador de colaboradores activos por nombre o documento. */
export function SelectorColaborador({
  valor,
  onCambiar,
  sedeId,
  id,
  disabled,
  placeholder = 'Escriba nombre o documento…',
}: {
  valor: ColaboradorElegido | null;
  onCambiar: (c: ColaboradorElegido | null) => void;
  sedeId?: string;
  id?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const idLista = useId();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setBusqueda(texto.trim()), 250);
    return () => clearTimeout(t);
  }, [texto]);

  const { data, isFetching } = useQuery({
    queryKey: ['colaboradores', 'selector', busqueda, sedeId],
    queryFn: () =>
      api.get<Pagina<Colaborador>>('/colaboradores', {
        q: busqueda,
        sedeId,
        activo: true,
        tamano: 8,
      }),
    enabled: abierto && busqueda.length >= 2,
  });

  if (valor) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-stone-300 bg-stone-50 px-3 py-2 text-sm">
        <span>
          <span className="font-medium">{nombreCompleto(valor)}</span>
          <span className="text-stone-500"> · CC {valor.documento}</span>
        </span>
        {!disabled && (
          <button
            type="button"
            className="text-xs font-medium text-acento-700 hover:underline"
            onClick={() => onCambiar(null)}
          >
            Quitar
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        id={id}
        className="campo-texto"
        role="combobox"
        aria-expanded={abierto}
        aria-controls={idLista}
        aria-autocomplete="list"
        placeholder={placeholder}
        value={texto}
        disabled={disabled}
        onChange={(e) => {
          setTexto(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setTimeout(() => setAbierto(false), 150)}
      />
      {abierto && busqueda.length >= 2 && (
        <ul
          id={idLista}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-stone-200 bg-white py-1 text-sm shadow-lg"
        >
          {isFetching && !data && <li className="px-3 py-2 text-stone-500">Buscando…</li>}
          {data?.datos.map((c) => (
            <li key={c.id} role="option" aria-selected={false}>
              <button
                type="button"
                className="block w-full px-3 py-2 text-left hover:bg-acento-50"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onCambiar({
                    id: c.id,
                    nombres: c.nombres,
                    apellidos: c.apellidos,
                    documento: c.documento,
                  });
                  setTexto('');
                  setAbierto(false);
                }}
              >
                <div className="font-medium">{nombreCompleto(c)}</div>
                <div className="text-xs text-stone-500">
                  CC {c.documento} · {c.cargo} · {c.area.nombre} ({c.area.sede.codigo})
                </div>
              </button>
            </li>
          ))}
          {data && !data.datos.length && (
            <li className="px-3 py-2 text-stone-500">Sin resultados.</li>
          )}
        </ul>
      )}
    </div>
  );
}
