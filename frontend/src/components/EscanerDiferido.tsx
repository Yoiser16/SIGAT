import { lazy, Suspense, type ComponentProps } from 'react';

// La librería de la cámara (html5-qrcode) pesa ~350 KB: se descarga solo cuando se
// abre el escáner, para que el resto de la aplicación cargue rápido en 4G (RNF-03).
const Escaner = lazy(() => import('./Escaner').then((m) => ({ default: m.Escaner })));

export function EscanerDiferido(props: ComponentProps<typeof Escaner>) {
  return (
    <Suspense
      fallback={
        <div
          className="flex items-center justify-center rounded-xl bg-stone-900 text-sm text-stone-300"
          style={{ minHeight: props.alto ?? 'min(60vh, 28rem)' }}
        >
          Preparando la cámara…
        </div>
      }
    >
      <Escaner {...props} />
    </Suspense>
  );
}
