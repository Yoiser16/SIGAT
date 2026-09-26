/**
 * HU-19: lienzo para firmar con el dedo (celular) o el mouse (computador),
 * basado en signature_pad. Entrega la firma como imagen PNG en base64.
 */
import SignaturePad from 'signature_pad';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

export interface ControlFirma {
  /** PNG en base64, o null si no se ha firmado. */
  imagen: () => string | null;
  borrar: () => void;
}

export const PanelFirma = forwardRef<ControlFirma, { onCambio?: (vacia: boolean) => void }>(
  function PanelFirma({ onCambio }, ref) {
    const lienzo = useRef<HTMLCanvasElement>(null);
    const pad = useRef<SignaturePad | null>(null);
    const [vacia, setVacia] = useState(true);
    const avisar = useRef(onCambio);
    avisar.current = onCambio;

    useEffect(() => {
      const canvas = lienzo.current!;
      const firma = new SignaturePad(canvas, { penColor: '#111827', minWidth: 0.8, maxWidth: 2.4 });
      pad.current = firma;
      const alTerminar = () => {
        setVacia(firma.isEmpty());
        avisar.current?.(firma.isEmpty());
      };
      firma.addEventListener('endStroke', alTerminar);

      // Ajusta la resolución del lienzo a la pantalla (nitidez en celulares) sin perder lo dibujado.
      const ajustar = () => {
        const datos = firma.toData();
        const escala = Math.max(window.devicePixelRatio || 1, 1);
        canvas.width = canvas.offsetWidth * escala;
        canvas.height = canvas.offsetHeight * escala;
        canvas.getContext('2d')!.scale(escala, escala);
        firma.fromData(datos);
      };
      ajustar();
      window.addEventListener('resize', ajustar);
      return () => {
        window.removeEventListener('resize', ajustar);
        firma.removeEventListener('endStroke', alTerminar);
        firma.off();
      };
    }, []);

    useImperativeHandle(ref, () => ({
      imagen: () =>
        pad.current && !pad.current.isEmpty() ? pad.current.toDataURL('image/png') : null,
      borrar: () => {
        pad.current?.clear();
        setVacia(true);
        avisar.current?.(true);
      },
    }));

    return (
      <div>
        <div className="relative rounded-lg border-2 border-dashed border-stone-300 bg-white">
          <canvas
            ref={lienzo}
            className="block h-48 w-full touch-none rounded-lg"
            aria-label="Recuadro para firmar"
          />
          {vacia && (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-stone-400">
              Firme aquí con el dedo o el mouse
            </span>
          )}
          <span
            className="pointer-events-none absolute right-4 bottom-10 left-4 border-b border-stone-300"
            aria-hidden
          />
        </div>
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            className="min-h-11 rounded-md px-3 text-sm font-medium text-stone-600 hover:bg-stone-100"
            onClick={() => {
              pad.current?.clear();
              setVacia(true);
              avisar.current?.(true);
            }}
          >
            Borrar firma
          </button>
        </div>
      </div>
    );
  },
);
