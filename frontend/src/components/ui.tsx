/** Componentes básicos de la interfaz (botones, campos, avisos, insignias, modal). */
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { EstadoActivo } from '../api/tipos';
import { COLORES_ESTADO, NOMBRES_ESTADO } from '../lib/formato';

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma';

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-acento-700 text-white hover:bg-acento-800 disabled:bg-acento-700/50',
  secundario:
    'bg-white text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50 disabled:text-stone-400',
  peligro: 'bg-red-700 text-white hover:bg-red-800 disabled:bg-red-700/50',
  fantasma: 'text-stone-700 hover:bg-stone-100 disabled:text-stone-400',
};

export function Boton({
  variante = 'primario',
  cargando,
  className = '',
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || cargando}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed ${VARIANTES[variante]} ${className}`}
    >
      {cargando && (
        <span
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden
        />
      )}
      {children}
    </button>
  );
}

/** Etiqueta + control + mensaje de error, con los atributos de accesibilidad enlazados. */
export function Campo({
  etiqueta,
  error,
  ayuda,
  obligatorio,
  children,
}: {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  obligatorio?: boolean;
  children: (props: {
    id: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  return (
    <div>
      <label htmlFor={id} className="etiqueta">
        {etiqueta}
        {obligatorio && <span className="text-red-700"> *</span>}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || ayuda ? idAyuda : undefined,
      })}
      {(error || ayuda) && (
        <p id={idAyuda} className={`mt-1 text-xs ${error ? 'text-red-700' : 'text-stone-500'}`}>
          {error ?? ayuda}
        </p>
      )}
    </div>
  );
}

export function Aviso({
  tipo = 'error',
  children,
}: {
  tipo?: 'error' | 'exito' | 'info' | 'advertencia';
  children: ReactNode;
}) {
  const estilos = {
    error: 'border-red-200 bg-red-50 text-red-800',
    exito: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-sky-200 bg-sky-50 text-sky-800',
    advertencia: 'border-amber-200 bg-amber-50 text-amber-900',
  }[tipo];
  return (
    <div
      role={tipo === 'error' ? 'alert' : 'status'}
      className={`rounded-md border px-4 py-3 text-sm ${estilos}`}
    >
      {children}
    </div>
  );
}

export function Insignia({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  );
}

export function EstadoActivoBadge({ estado }: { estado: EstadoActivo }) {
  return <Insignia className={COLORES_ESTADO[estado]}>{NOMBRES_ESTADO[estado]}</Insignia>;
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-sm text-stone-500" role="status">
      <span
        className="size-5 animate-spin rounded-full border-2 border-stone-300 border-t-acento-700"
        aria-hidden
      />
      {texto}
    </div>
  );
}

export function EncabezadoPagina({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-stone-600">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

/** Ventana modal accesible (usa <dialog> nativo: cierra con Esc y atrapa el foco). */
export function Modal({
  abierto,
  titulo,
  onCerrar,
  children,
  ancho = 'max-w-lg',
}: {
  abierto: boolean;
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  ancho?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      aria-label={titulo}
      className={`m-auto w-[calc(100%-2rem)] ${ancho} rounded-lg bg-white p-0 shadow-xl backdrop:bg-stone-900/40`}
    >
      {abierto && (
        <div>
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
            <h2 className="text-lg font-semibold">{titulo}</h2>
            <button
              type="button"
              onClick={onCerrar}
              className="rounded p-1 text-stone-500 hover:bg-stone-100"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>
          <div className="px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Paginacion({
  pagina,
  tamano,
  total,
  onCambiar,
}: {
  pagina: number;
  tamano: number;
  total: number;
  onCambiar: (p: number) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / tamano));
  const desde = total === 0 ? 0 : (pagina - 1) * tamano + 1;
  const hasta = Math.min(pagina * tamano, total);
  return (
    <div className="flex items-center justify-between gap-4 border-t border-stone-200 px-4 py-3 text-sm text-stone-600">
      <span>
        {desde}–{hasta} de {total.toLocaleString('es-CO')}
      </span>
      <div className="flex items-center gap-2">
        <Boton variante="secundario" onClick={() => onCambiar(pagina - 1)} disabled={pagina <= 1}>
          Anterior
        </Boton>
        <span>
          Página {pagina} de {paginas}
        </span>
        <Boton
          variante="secundario"
          onClick={() => onCambiar(pagina + 1)}
          disabled={pagina >= paginas}
        >
          Siguiente
        </Boton>
      </div>
    </div>
  );
}
